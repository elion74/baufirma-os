#!/usr/bin/env node
/**
 * Foresight – E2E-Smoke-Test (plain Playwright, kein Test-Runner).
 *
 * Fährt die ECHTE UI von der Landing bis zur Notiz in der Akquise durch,
 * mobil (390x844) und desktop (1440x900), macht pro Schritt einen Screenshot
 * und sammelt Konsolen-/Seitenfehler sowie fehlgeschlagene Requests.
 * Exit-Code 0 = alles grün, 1 = mindestens ein Schritt/Fehler, 2 = Setup-Problem.
 *
 * Mock-Modus (Standard):
 *   NEXT_PUBLIC_USE_MOCKS=true npm run dev -- -p 3109
 *   node scripts/e2e-smoke.mjs
 *
 * Live-Modus (echtes Backend, DB läuft, GEMINI_API_KEY leer):
 *   NEXT_PUBLIC_USE_MOCKS=false npm run dev -- -p 3107
 *   BASE=http://localhost:3107 node scripts/e2e-smoke.mjs --live
 *
 * Hinweis: Dev-Server mit `npm run dev` starten. `npx next dev` aus Git-Bash geriet bei uns in eine
 * Fast-Refresh-Reload-Schleife (jede Seite lädt endlos neu) – das ist kein App-Fehler.
 *
 * Optionen / ENV:
 *   BASE=<url>            Basis-URL (Default http://localhost:3109)
 *   --live                Live-Flow (KI-Fehler müssen sauber angezeigt werden)
 *   --only=mobile|desktop nur ein Viewport
 *   --headed              Browser sichtbar
 *   SHOTS=<dir>           Screenshot-Ordner (Default shots/e2e)
 *
 * Screenshots: <SHOTS>/<viewport>/NN-name.png (Live: <SHOTS>/live-<viewport>/…)
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const LIVE = args.includes("--live");
const HEADED = args.includes("--headed");
const ONLY = args.find((a) => a.startsWith("--only="))?.split("=")[1] ?? null;
const BASE = (process.env.BASE ?? "http://localhost:3109").replace(/\/$/, "");
const SHOTS = path.resolve(ROOT, process.env.SHOTS ?? "shots/e2e");

const T = { nav: 60_000, ui: 20_000, ai: 45_000 };
const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1440, height: 900, isMobile: false, hasTouch: false },
].filter((v) => !ONLY || v.name === ONLY);

/** Erwartbare Fehler, die nicht als Bug zählen. */
const IGNORE = [
  /tile|basemaps|openstreetmap|maptiler|carto|\.pbf|sprite|glyphs/i, // Kartenkacheln
  /favicon/i,
  /_next\/webpack-hmr|__nextjs|hot-update/i, // Dev-Server
  /Download the React DevTools/i,
];
/** Live: AI-Aufrufe ohne GEMINI_API_KEY liefern 412 – das ist erwartet und muss in der UI sichtbar sein. */
const LIVE_EXPECTED = [/status of 412/i, /^412 POST .*\/api\/trpc\//, /PRECONDITION_FAILED/i, /GEMINI_API_KEY/i];

const results = []; // { viewport, step, ok, note, shot }
const bugs = []; // { viewport, kind, text }

function log(...a) {
  console.log(...a);
}

function attachCollectors(page, vp) {
  const collected = [];
  const push = (kind, text) => {
    if (IGNORE.some((r) => r.test(text))) return;
    if (LIVE && LIVE_EXPECTED.some((r) => r.test(text))) return;
    collected.push({ kind, text: text.slice(0, 400) });
  };
  page.on("console", (m) => {
    if (m.type() === "error") push("console", m.text());
  });
  page.on("pageerror", (e) => push("pageerror", `${e.name}: ${e.message}`));
  page.on("requestfailed", (r) => {
    const f = r.failure()?.errorText ?? "";
    if (/ERR_ABORTED/.test(f)) return; // Navigation/Abbruch durch Router
    push("requestfailed", `${r.method()} ${r.url()} – ${f}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) push("http", `${r.status()} ${r.request().method()} ${r.url()}`);
  });
  return {
    drain() {
      const out = collected.splice(0);
      for (const c of out) bugs.push({ viewport: vp, ...c });
      return out;
    },
  };
}

function runner(page, vpName, collectors) {
  let n = 0;
  const dir = path.join(SHOTS, (LIVE ? "live-" : "") + vpName);
  fs.mkdirSync(dir, { recursive: true });
  let aborted = false;
  return async function step(name, fn, { optional = false } = {}) {
    if (aborted) {
      results.push({ viewport: vpName, step: name, ok: false, note: "übersprungen (vorheriger Schritt fehlgeschlagen)" });
      return null;
    }
    n += 1;
    const shot = path.join(dir, `${String(n).padStart(2, "0")}-${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`);
    const t0 = Date.now();
    try {
      const r = await fn();
      const note = typeof r === "string" ? r : "";
      await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
      const errs = collectors.drain();
      results.push({
        viewport: vpName,
        step: name,
        ok: true,
        note: `${Date.now() - t0} ms${note ? ` · ${note}` : ""}${errs.length ? ` · ${errs.length} Fehler gesammelt` : ""}`,
        shot,
      });
      log(`  ✔ ${name}${note ? ` (${note})` : ""}`);
      return r ?? true;
    } catch (e) {
      await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
      collectors.drain();
      const msg = String(e?.message ?? e).split("\n")[0].slice(0, 300);
      results.push({ viewport: vpName, step: name, ok: optional, note: (optional ? "WARN: " : "") + msg, shot });
      log(`  ${optional ? "⚠" : "✘"} ${name}: ${msg}\n     → ${path.relative(ROOT, shot)}`);
      if (!optional) aborted = true;
      return null;
    }
  };
}

async function waitAnyText(page, patterns, timeout) {
  const loc = page.getByText(patterns[0]);
  let combined = loc;
  for (const p of patterns.slice(1)) combined = combined.or(page.getByText(p));
  await combined.first().waitFor({ state: "visible", timeout });
}

/* ─────────────────────────── Hauptflow ─────────────────────────── */

async function mainFlow(browser, vp) {
  log(`\n▶ ${LIVE ? "LIVE" : "MOCK"} · ${vp.name} ${vp.width}x${vp.height}`);
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    locale: "de-DE",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(T.ui);
  const collectors = attachCollectors(page, vp.name);
  const step = runner(page, vp.name, collectors);
  const sessionPosts = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/session") && r.method() === "POST") sessionPosts.push(r.url());
    if (r.url().includes("session.create")) sessionPosts.push(r.url());
  });

  await step("landing", async () => {
    await page.goto(`${BASE}/${LIVE ? "" : "?scenario=fresh"}`, { waitUntil: "load", timeout: T.nav });
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await page.waitForTimeout(800);
    if (sessionPosts.length) throw new Error("Landing hat eine Session angelegt");
    if (!LIVE) {
      const mock = await page.evaluate(() => localStorage.getItem("foresight.mock.v1"));
      if (mock && JSON.parse(mock).session) throw new Error("Landing hat eine Mock-Session angelegt");
    }
    return "keine Session angelegt";
  });

  await step("join", async () => {
    // /join leitet clientseitig sofort weiter → goto kann mit ERR_ABORTED enden.
    await page.goto(`${BASE}/join`, { waitUntil: "domcontentloaded", timeout: T.nav }).catch((e) => {
      if (!/ERR_ABORTED|interrupted/.test(String(e))) throw e;
    });
    await page.waitForURL(/\/onboarding/, { timeout: T.nav });
  });

  await step("onboarding-preset", async () => {
    await page.getByRole("heading", { name: "Ihr Unternehmen" }).waitFor({ timeout: T.nav });
    const preset = page.getByRole("radiogroup", { name: "Unternehmen" }).getByRole("radio").first();
    await preset.click();
    await page.waitForFunction(() => document.querySelector("[role=radio][aria-checked='true']"));
    return ((await preset.textContent()) ?? "").trim().slice(0, 60);
  });

  await step("analyse-start", async () => {
    await page.getByRole("button", { name: /^Analysieren/ }).click();
    await page
      .getByRole("heading", { name: /Ihr Profil wird erstellt|Auswertung nicht möglich|Profil bestätigen/ })
      .first()
      .waitFor({ timeout: T.nav });
  });

  const confirmProfile = async () => {
    const cta = page.getByRole("button", { name: "Passende Ausschreibungen entdecken" });
    await cta.waitFor({ timeout: T.ai });
    await cta.click();
    await page.waitForURL(/\/overview(\?|$)/, { timeout: T.nav });
  };

  if (!LIVE) {
    await step("analyse-done", async () => {
      await page.getByRole("button", { name: "Passende Ausschreibungen entdecken" }).waitFor({ timeout: T.ai });
    });
    await step("profil-bestaetigen", confirmProfile);
  } else {
    await step("analyse-fehler-sichtbar", async () => {
      await waitAnyText(page, [/Auswertung nicht möglich/i, /GEMINI_API_KEY/i, /Profil bestätigen/i], T.ai);
      const cont = page.getByRole("button", { name: "Mit Ihren Angaben fortfahren" });
      if (await cont.count()) return "Auswertung nicht möglich – Fortfahren angeboten";
      return "Auswertung abgeschlossen";
    });
    await step("mit-eingaben-fortfahren", async () => {
      const cont = page.getByRole("button", { name: "Mit Ihren Angaben fortfahren" });
      if (await cont.count()) await cont.click();
      await confirmProfile();
    });
  }

  await step("overview-kpis", async () => {
    await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: T.nav });
    await page
      .getByText("Passende Ausschreibungen", { exact: true })
      .or(page.getByText(/Bewertung läuft|keine|Noch keine/i))
      .first()
      .waitFor({ timeout: T.nav });
  });

  await step("nav-ausschreibungen", async () => {
    await page.getByRole("link", { name: "Ausschreibungen", exact: true }).first().click();
    await page.waitForURL(/\/opportunities(\?|$)/, { timeout: T.nav });
  });

  const rows = page.getByRole("list", { name: "Ausschreibungen" }).getByRole("link");

  if (LIVE) {
    const panel = page.getByRole("region", { name: "Noch keine Bewertungen für Ihr Profil" });
    await step(
      "first-run-ted-import",
      async () => {
        await panel.or(rows).first().waitFor({ timeout: T.nav }).catch(() => {});
        if (!(await panel.count())) return "WARN: kein First-Run-Panel gefunden – übersprungen";
        const btn = panel.getByRole("button", { name: /Import starten|Erneut importieren|Erneut versuchen/ });
        await btn.click();
        // Import läuft synchron gegen TED (einige Sekunden).
        await panel.getByText(/\d+ abgerufen · \d+ neu/).or(panel.getByText(/^Fehler:/)).first().waitFor({ timeout: T.ai * 2 });
        const status = (await panel.getByText(/\d+ abgerufen · \d+ neu|^Fehler:/).first().textContent())?.trim() ?? "";
        if (/^Fehler:/.test(status)) throw new Error(`Import fehlgeschlagen: ${status}`);
        if (!/offene Ausschreibung/.test(status)) throw new Error(`Bestandszahl fehlt im Panel: "${status}"`);
        return status.slice(0, 110);
      },
      { optional: true },
    );
    await step(
      "first-run-matching-ohne-ki",
      async () => {
        if (!(await panel.count())) return "WARN: kein First-Run-Panel – übersprungen";
        await panel.getByRole("button", { name: /Matching starten|Erneut versuchen/ }).last().click();
        const msg = panel.getByText(/Bewertung benötigt KI|^Fehler:/).first();
        await msg.waitFor({ timeout: T.ai });
        const text = (await msg.textContent())?.trim() ?? "";
        if (!/Bewertung benötigt KI/.test(text)) {
          if (/GEMINI|KI/i.test(text)) throw new Error(`KI-Fehler nur roh angezeigt: "${text.slice(0, 120)}"`);
          return `WARN: Matching-Fehler: ${text.slice(0, 120)} (evtl. KI-Schlüssel gesetzt?)`;
        }
        if (!(await panel.getByText(/Server: .*GEMINI_API_KEY/).count())) throw new Error("Backend-Fehlertext fehlt");
        return text.slice(0, 110);
      },
      { optional: true },
    );
  }

  const listeOk = await step("liste", async () => {
    await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: T.nav });
    if (LIVE) {
      // Live ohne KI: Liste darf leer sein, muss aber ohne Fehler rendern.
      await rows
        .or(page.getByText(/keine Bekanntmachungen|Matching starten|Noch keine|keine Treffer/i))
        .first()
        .waitFor({ timeout: T.nav });
      return `${await rows.count()} Zeilen`;
    }
    await rows.first().waitFor({ timeout: T.nav });
    const c = await rows.count();
    if (c < 1) throw new Error("keine Zeilen");
    return `${c} Zeilen`;
  });

  if (LIVE && listeOk && !(await rows.count())) {
    results.push({ viewport: vp.name, step: "detail…akquise", ok: true, note: "WARN: Live-Liste leer (ohne KI keine Matches) – Rest übersprungen" });
    log("  ⚠ Live-Liste leer – Detail/Akquise übersprungen");
    await context.close();
    return;
  }

  await step("detail", async () => {
    await rows.first().click();
    await page.waitForURL(/\/opportunities\/[^/?]+/, { timeout: T.nav });
    await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: T.nav });
  });

  await step("anschreiben-erstellen", async () => {
    const gen = page.getByRole("button", { name: /Anschreiben-Entwurf erstellen/ });
    await gen.scrollIntoViewIfNeeded();
    await gen.click();
    if (LIVE) {
      await waitAnyText(page, [/GEMINI_API_KEY/i, /nicht (erstellt|erzeugt)/i, /fehlgeschlagen/i], T.ai);
      return "Fehler sichtbar (erwartet ohne KI)";
    }
    const ta = page.locator("textarea[id^='cl-']");
    await ta.waitFor({ timeout: T.ai });
    const v = await ta.inputValue();
    if (v.trim().length < 50) throw new Error(`Anschreiben zu kurz (${v.length})`);
    return `${v.length} Zeichen`;
  });

  if (!LIVE) {
    await step("anschreiben-speichern", async () => {
      const ta = page.locator("textarea[id^='cl-']");
      await ta.click();
      await ta.press("End");
      await page.keyboard.press("Control+End");
      await page.keyboard.type("\n\nE2E-Ergänzung.");
      const save = page.getByRole("button", { name: /^Speichern$/ });
      await save.click();
      await page.getByRole("button", { name: /^Gespeichert$/ }).waitFor({ timeout: T.ui });
      // Persistenz prüfen
      await page.reload({ waitUntil: "load" });
      const ta2 = page.locator("textarea[id^='cl-']");
      await ta2.waitFor();
      if (!(await ta2.inputValue()).includes("E2E-Ergänzung.")) throw new Error("Änderung nach Reload verloren");
    });
  }

  await step("in-akquise-uebernehmen", async () => {
    const btn = page.getByRole("button", { name: /In Akquise übernehmen/ }).first();
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await page
      .getByRole("link", { name: /In Akquise ansehen|Zur Akquise|Ansehen|in Akquise/i })
      .or(page.getByText("In Akquise übernommen"))
      .first()
      .waitFor({ timeout: T.ui });
  });

  let cardTitle = null;
  await step("akquise-01", async () => {
    await page.goto(`${BASE}/acquisition`, { waitUntil: "load", timeout: T.nav });
    await page.getByRole("heading", { name: "Akquise", exact: true }).waitFor();
    if (vp.isMobile) {
      await page.getByRole("tab", { name: /^Interessant/ }).click();
      const card = page.getByRole("tabpanel").getByRole("link").first();
      await card.waitFor();
      cardTitle = (await card.textContent())?.trim().slice(0, 40) ?? null;
    } else {
      const col = page.getByRole("listitem", { name: /^Interessant,/ });
      await col.getByRole("link").first().waitFor();
      cardTitle = (await col.getByRole("link").first().textContent())?.trim().slice(0, 40) ?? null;
    }
    return cardTitle ?? "";
  });

  await step("akquise-nach-02", async () => {
    if (vp.isMobile) {
      await page.getByRole("tabpanel").getByRole("button", { name: /^Status ändern/ }).first().click();
      await page.getByRole("menuitem", { name: /^In Prüfung/ }).click();
      await page.getByRole("tab", { name: /^In Prüfung/ }).click();
      await page.getByRole("tabpanel").getByRole("link").first().waitFor({ timeout: T.ui });
      return "über Status-Menü";
    }
    // Desktop: Tastatur-Drag (dnd-kit KeyboardSensor)
    const col1 = page.getByRole("listitem", { name: /^Interessant,/ });
    const col2 = page.getByRole("listitem", { name: /^In Prüfung,/ });
    const before2 = await col2.getByRole("link").count();
    const handle = col1.locator("[aria-roledescription]").first();
    await handle.focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    const live = () => page.evaluate(() => document.querySelector('[id^="DndLiveRegion"]')?.textContent?.trim() ?? "");
    const picked = await live();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
    const moved = await live();
    await page.keyboard.press("Space");
    try {
      await page.waitForFunction(
        ([n]) => {
          const c = [...document.querySelectorAll("[role=listitem]")].find((e) => e.getAttribute("aria-label")?.startsWith("In Prüfung,"));
          return c && c.querySelectorAll("a").length > n;
        },
        [before2],
        { timeout: 8000 },
      );
      return "über Tastatur-Drag";
    } catch {
      bugs.push({ viewport: vp.name, kind: "ux", text: `Desktop: Tastatur-Drag (Space → ArrowRight → Space) verschiebt Karte nicht nach 02 (leere Spalte). Ansage nach Space: "${picked.slice(0, 90)}" · nach ArrowRight: "${moved.slice(0, 90)}"` });
      await page.screenshot({ path: path.join(SHOTS, (LIVE ? "live-" : "") + vp.name, "xx-keyboard-drag-failed.png") });
      await page.keyboard.press("Escape").catch(() => {});
      await col1.getByRole("button", { name: /^Status ändern/ }).first().click();
      await page.getByRole("menuitem", { name: /^In Prüfung/ }).click();
      await col2.getByRole("link").nth(before2).waitFor({ timeout: T.ui });
      return "WARN: Tastatur-Drag fehlgeschlagen, Status-Menü-Fallback ok";
    }
  });

  await step("chance-detail", async () => {
    const link = vp.isMobile
      ? page.getByRole("tabpanel").getByRole("link").first()
      : page.getByRole("listitem", { name: /^In Prüfung,/ }).getByRole("link").first();
    await link.click();
    await page.waitForURL(/\/acquisition\/[^/?]+/, { timeout: T.nav });
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    const status = await page.getByRole("combobox", { name: "Status" }).textContent().catch(() => "");
    if (status && !/Prüfung|02/.test(status)) throw new Error(`Status im Detail ist "${status.trim()}", erwartet 02 In Prüfung`);
    return (status ?? "").trim();
  });

  await step("notiz-hinzufuegen", async () => {
    const text = `E2E-Notiz ${vp.name} ${new Date().toISOString().slice(11, 19)}`;
    const ta = page.locator("#note-body");
    await ta.scrollIntoViewIfNeeded();
    await ta.fill(text);
    await page.getByRole("button", { name: /Notiz speichern/ }).click();
    await page.getByText(text).first().waitFor({ timeout: T.ui });
    const t0 = Date.now();
    while ((await ta.inputValue()) && Date.now() - t0 < 5000) await page.waitForTimeout(200);
    if (await ta.inputValue()) throw new Error("Notizfeld 5 s nach dem Speichern nicht geleert");
    return text;
  });

  await context.close();
}

/* ─────────────────────────── Nebenseiten ─────────────────────────── */

async function sidePages(browser, vp) {
  log(`\n▶ Nebenseiten · ${vp.name}`);
  for (const [name, fn] of [
    [
      "present",
      async (page) => {
        await page.goto(`${BASE}/present`, { waitUntil: "load", timeout: T.nav });
        await page.getByText(/Teilnehmer|Unternehmen analysiert|Kennzahlen/i).first().waitFor({ timeout: T.nav });
        await page.waitForTimeout(1500);
        const labels = ["Teilnehmer", "Analysierte Unternehmen", "Gefundene Treffer"];
        const found = [];
        for (const l of labels) if (await page.getByText(l, { exact: true }).first().isVisible().catch(() => false)) found.push(l);
        const unavailable = await page.getByText(/Live-Daten sind noch nicht verfügbar/).count();
        if (!found.length && !unavailable) throw new Error("keine Kennzahlen gefunden");
        return found.length ? `Kennzahlen: ${found.join(", ")}` : "Live-Daten nicht verfügbar (ehrlicher Zustand)";
      },
    ],
    ...(LIVE
      ? []
      : [
          [
            "join-limit",
            async (page) => {
              await page.goto(`${BASE}/join?scenario=limit`, { waitUntil: "load", timeout: T.nav });
              await page.getByText(/Live-Demo ist gerade voll|Alle Plätze der Live-Demo sind belegt/).waitFor({ timeout: T.nav });
              await page.getByRole("link", { name: "Live-Ansicht öffnen" }).waitFor();
              if (/onboarding/.test(page.url())) throw new Error("trotz Limit weitergeleitet");
            },
          ],
        ]),
  ]) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      locale: "de-DE",
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(T.ui);
    const collectors = attachCollectors(page, vp.name);
    const step = runner(page, `${vp.name}-side`, collectors);
    await step(name, () => fn(page));
    await context.close();
  }
}

/* ─────────────────────────── main ─────────────────────────── */

async function main() {
  try {
    const r = await fetch(`${BASE}/`, { redirect: "manual" });
    if (r.status >= 500) throw new Error(`HTTP ${r.status}`);
  } catch (e) {
    console.error(`Server unter ${BASE} nicht erreichbar: ${e.message}`);
    process.exit(2);
  }
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ headless: !HEADED });
  try {
    for (const vp of VIEWPORTS) {
      await mainFlow(browser, vp);
      await sidePages(browser, vp);
    }
  } finally {
    await browser.close();
  }

  log("\n════════ Ergebnis ════════");
  for (const r of results) log(`${r.ok ? (r.note?.includes("WARN") ? "WARN" : "PASS") : "FAIL"}  ${r.viewport.padEnd(12)} ${r.step.padEnd(26)} ${r.note ?? ""}`);
  if (bugs.length) {
    log("\n──── Gesammelte Fehler (Konsole/Seite/Netz) ────");
    for (const b of bugs) log(`[${b.viewport}] ${b.kind}: ${b.text}`);
  }
  const failed = results.filter((r) => !r.ok).length;
  const report = { base: BASE, live: LIVE, at: new Date().toISOString(), results, bugs };
  fs.writeFileSync(path.join(SHOTS, LIVE ? "report-live.json" : "report.json"), JSON.stringify(report, null, 2));
  log(`\n${failed ? "✘" : "✔"} ${results.length - failed}/${results.length} Schritte ok, ${bugs.length} gesammelte Fehler. Report: ${path.relative(ROOT, SHOTS)}`);
  process.exit(failed || bugs.some((b) => b.kind !== "ux") ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
