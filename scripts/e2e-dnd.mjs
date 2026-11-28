#!/usr/bin/env node
/**
 * Foresight – E2E-Test Kanban Drag & Drop (plain Playwright, echte Zeigerereignisse).
 *
 *   NEXT_PUBLIC_USE_MOCKS=true npm run dev -- -p 3302
 *   BASE=http://localhost:3302 node scripts/e2e-dnd.mjs [--headed] [--video] [--width=1440]
 *
 * Abgedeckt: Spaltenwechsel 01→03, Umsortieren in einer Spalte, Ablegen in leerer Spalte,
 * Abbrechen mit Esc, Overlay bleibt unter dem Zeiger (±4 px), Reload → Zustand gespeichert,
 * Touch-Drag (CDP-Touch-Ereignisse), Board bei 1280/1024 horizontal scrollbar.
 * --video nimmt einen Drag bei 1440 auf (shots/dnd/video) und speichert Zwischenbilder.
 * Exit 0 = grün, 1 = mindestens ein Fehler.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const BASE = (process.env.BASE ?? "http://localhost:3302").replace(/\/$/, "");
const HEADED = args.includes("--headed");
const VIDEO = args.includes("--video");
const SHOTS = path.resolve(ROOT, process.env.SHOTS ?? "shots/dnd");
fs.mkdirSync(SHOTS, { recursive: true });

const STATE = {
  session: { sessionId: "s-test", expiresAt: "2099-01-01T00:00:00.000Z" },
  company: {
    companyId: "co-test",
    name: "Testbau GmbH (Demo)",
    website: null,
    location: { label: "Regensburg", point: { lat: 49.0134, lng: 12.1016 } },
    locations: [],
    services: ["Straßenbau", "Kanalbau", "Erdarbeiten", "Brückenbau"],
    specializations: [],
    searchRadiusKm: 80,
    profileStatus: "done",
    profileError: null,
    confirmed: true,
    updatedAt: "2026-11-28T10:00:00.000Z",
    createdAtMs: 0,
  },
  coverLetters: {},
  opportunities: [],
};

const COLS = ["Interessant", "In Prüfung", "Kontakt aufgenommen", "Angebot erstellt", "Gewonnen", "Verloren"];
const results = [];
const ok = (name, pass, info = "") => {
  results.push({ name, pass, info });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${info ? "  — " + info : ""}`);
};

const col = (page, i) => page.locator(`section[role=listitem][aria-label^="${COLS[i]},"]`);
const cards = (page, i) => col(page, i).locator('[aria-roledescription="verschiebbare Karte"]');
const titles = (page, i) => cards(page, i).locator("a span").allTextContents();
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const wait = (page, ms) => page.waitForTimeout(ms);

async function newContext(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("foresight.mock.v1")) localStorage.setItem("foresight.mock.v1", JSON.stringify(s));
  }, STATE);
  return ctx;
}

async function seed(page) {
  await page.goto(BASE + "/lab/kanban-seed", { waitUntil: "networkidle", timeout: 90_000 });
  await page.click("[data-testid=seed]");
  await page.waitForSelector("[data-testid=done]", { timeout: 30_000 });
  await page.goto(BASE + "/acquisition", { waitUntil: "networkidle", timeout: 90_000 });
  await cards(page, 0).first().waitFor({ timeout: 30_000 });
  await wait(page, 600); // Seitenübergang abklingen lassen
}

/** Echter Maus-Drag; `during` wird bei jedem Zwischenschritt aufgerufen. */
async function mouseDrag(page, from, to, { steps = 14, during, release = "up", beforeRelease } = {}) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // Aktivierung (distance) überwinden
  await page.mouse.move(from.x + 4, from.y + 4, { steps: 2 });
  await page.mouse.move(from.x + 10, from.y + 10, { steps: 2 });
  for (let i = 1; i <= steps; i++) {
    const p = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
    await page.mouse.move(p.x, p.y);
    await wait(page, 16);
    if (during) await during(p, i);
  }
  await wait(page, 120);
  if (beforeRelease) await beforeRelease();
  if (release === "esc") {
    await page.keyboard.press("Escape");
    await wait(page, 120);
  }
  await page.mouse.up();
  await wait(page, 450); // Drop-Animation
}

async function main() {
  const browser = await chromium.launch({ headless: !HEADED });
  const errors = [];
  try {
    /* ───────── Desktop 1440 ───────── */
    const ctx = await newContext(browser, VIDEO ? { recordVideo: { dir: path.join(SHOTS, "video"), size: { width: 1440, height: 900 } } } : {});
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && !/favicon|hmr|DevTools/i.test(m.text()) && errors.push(m.text()));
    await seed(page);

    const before = await Promise.all(COLS.map((_, i) => titles(page, i)));
    ok("seed: 6 Spalten mit Karten", before[0].length === 2 && before[1].length === 2 && before[5].length === 0, before.map((c) => c.length).join("/"));

    // 1) 01 → 03 über die Spalten, Overlay bleibt unter dem Zeiger
    {
      const src = cards(page, 0).first();
      const title = (await titles(page, 0))[0];
      const b = await src.boundingBox();
      const grab = { x: b.x + 40, y: b.y + 22 };
      const off = { x: grab.x - b.x, y: grab.y - b.y };
      const target = await cards(page, 2).first().boundingBox();
      const to = { x: target.x + target.width / 2, y: target.y + target.height * 0.25 };
      let maxDev = 0;
      let samples = 0;
      let widthDelta = 0;
      let highlighted = false;
      // Drop-Animation per rAF mitschreiben: das Overlay muss am Ziel landen, nicht zur Ausgangsspalte fliegen
      const sampleDrop = () =>
        page.evaluate(() => {
          window.__drop = [];
          const t0 = performance.now();
          const f = () => {
            const o = document.querySelector("[data-testid=drag-overlay]")?.getBoundingClientRect();
            if (o) window.__drop.push(o.x);
            if (performance.now() - t0 < 500) requestAnimationFrame(f);
          };
          requestAnimationFrame(f);
        });
      await mouseDrag(page, grab, to, {
        beforeRelease: sampleDrop,
        steps: 16,
        during: async (p, i) => {
          const ov = await page.locator("[data-testid=drag-overlay]").boundingBox();
          if (!ov) return;
          samples++;
          maxDev = Math.max(maxDev, Math.abs(ov.x + off.x - p.x), Math.abs(ov.y + off.y - p.y));
          widthDelta = Math.max(widthDelta, Math.abs(ov.width - b.width));
          if (i >= 14 && !highlighted) highlighted = await col(page, 2).evaluate((el) => el.className.includes("bg-brand-50"));
          if (VIDEO && i === 12) await page.screenshot({ path: path.join(SHOTS, "mid-drag-1440.png") });
          if (VIDEO && i === 6) await page.screenshot({ path: path.join(SHOTS, "early-drag-1440.png") });
        },
      });
      ok("overlay folgt dem Zeiger (±4 px)", samples > 5 && maxDev <= 4, `max Abweichung ${maxDev.toFixed(1)} px, ${samples} Messungen`);
      ok("overlay gleiche Breite wie Karte (±3 px, Scale 1.02)", widthDelta <= 3 + b.width * 0.021, `Δ ${widthDelta.toFixed(1)} px`);
      ok("Zielspalte hervorgehoben", highlighted);
      const xs = await page.evaluate(() => window.__drop);
      const colX = (await col(page, 2).boundingBox()).x;
      ok("Drop-Animation landet in der Zielspalte", xs.length > 3 && Math.min(...xs) >= colX - 4, `min x ${Math.round(Math.min(...xs))} vs Spalte ${Math.round(colX)}`);
      const c3 = await titles(page, 2);
      ok("drag 01→03", c3[0] === title && !(await titles(page, 0)).includes(title), `03 = [${c3.join(" | ").slice(0, 80)}]`);
    }

    // 2) Umsortieren in einer Spalte (In Prüfung: 2. Karte nach oben)
    {
      const list = await titles(page, 1);
      const b2 = await cards(page, 1).nth(1).boundingBox();
      const b1 = await cards(page, 1).nth(0).boundingBox();
      await mouseDrag(page, center(b2), { x: b1.x + b1.width / 2, y: b1.y + 8 });
      const after = await titles(page, 1);
      ok("reorder in Spalte", after[0] === list[1] && after[1] === list[0], `[${after.map((t) => t.slice(0, 20)).join(" | ")}]`);
    }

    // 3) In leere Spalte (Verloren) ablegen – Zeiger auf leeren Spaltenbereich, nicht auf den Platzhalter
    {
      const t = (await titles(page, 3))[0];
      const b = await cards(page, 3).first().boundingBox();
      const lost = await col(page, 5).boundingBox();
      await mouseDrag(page, center(b), { x: lost.x + lost.width / 2, y: lost.y + lost.height * 0.6 });
      const after = await titles(page, 5);
      ok("drop in leere Spalte", after.length === 1 && after[0] === t, `Verloren = ${after.length}`);
    }

    // 4) Esc bricht ab
    {
      const snap = await Promise.all(COLS.map((_, i) => titles(page, i)));
      const b = await cards(page, 0).first().boundingBox();
      const target = await col(page, 4).boundingBox();
      await mouseDrag(page, center(b), center(target), { release: "esc" });
      const now = await Promise.all(COLS.map((_, i) => titles(page, i)));
      ok("Esc stellt Ausgangszustand her", JSON.stringify(now) === JSON.stringify(snap));
      ok("nach Esc kein Overlay", (await page.locator("[data-testid=drag-overlay]").count()) === 0);
    }

    // 5) Reload → persistiert (Reihenfolge je Spalte)
    {
      const snap = await Promise.all(COLS.map((_, i) => titles(page, i)));
      await page.reload({ waitUntil: "networkidle" });
      await cards(page, 1).first().waitFor();
      await wait(page, 400);
      const now = await Promise.all(COLS.map((_, i) => titles(page, i)));
      ok("reload: Status + Reihenfolge gespeichert", JSON.stringify(now) === JSON.stringify(snap), now.map((c) => c.length).join("/"));
    }

    // 6) Mehrfaches Umsortieren derselben Spalte bleibt stabil (Positionen ohne Kollision)
    {
      for (let k = 0; k < 3; k++) {
        const bLast = await cards(page, 2).last().boundingBox();
        const bFirst = await cards(page, 2).first().boundingBox();
        await mouseDrag(page, center(bLast), { x: bFirst.x + bFirst.width / 2, y: bFirst.y + 6 });
      }
      const snap = await titles(page, 2);
      await page.reload({ waitUntil: "networkidle" });
      await cards(page, 2).first().waitFor();
      await wait(page, 400);
      const now = await titles(page, 2);
      ok("wiederholtes Umsortieren stabil nach Reload", JSON.stringify(now) === JSON.stringify(snap), `${now.length} Karten`);
    }

    // 7) Tastatur: Leertaste, →, Leertaste
    {
      const t = (await titles(page, 0))[0];
      await cards(page, 0).first().focus();
      await page.keyboard.press("Space");
      await wait(page, 150);
      await page.keyboard.press("ArrowRight");
      await wait(page, 250);
      await page.keyboard.press("Space");
      await wait(page, 450);
      ok("Tastatur: Karte in Nachbarspalte", (await titles(page, 1)).includes(t));
    }

    await page.screenshot({ path: path.join(SHOTS, "after-1440.png") });
    await ctx.close();
    if (VIDEO) console.log("video:", path.join(SHOTS, "video"));

    /* ───────── Schmalere Viewports: horizontal scrollbar, kein Seiten-Scroll ───────── */
    for (const width of [1280, 1024]) {
      const c = await newContext(browser, { viewport: { width, height: 800 } });
      const p = await c.newPage();
      await seed(p);
      const m = await p.evaluate(() => {
        const board = document.querySelector('[aria-label="Akquise-Pipeline"]');
        const sc = board?.parentElement;
        return {
          pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
          scrollable: sc ? sc.scrollWidth > sc.clientWidth : false,
          colW: board?.firstElementChild?.getBoundingClientRect().width ?? 0,
        };
      });
      ok(`${width}: kein horizontaler Seiten-Scroll`, m.pageOverflow <= 0, `overflow ${m.pageOverflow}px, Spalte ${Math.round(m.colW)}px`);
      ok(`${width}: Spalten ≥ 180 px`, m.colW >= 180);
      // Drag in die (außerhalb sichtbare) letzte Spalte → Auto-Scroll
      const b = await cards(p, 0).first().boundingBox();
      const t = (await titles(p, 0))[0];
      await p.mouse.move(b.x + 30, b.y + 20);
      await p.mouse.down();
      await p.mouse.move(b.x + 40, b.y + 30, { steps: 3 });
      await p.mouse.move(width - 6, b.y + 120, { steps: 20 });
      for (let i = 0; i < 40; i++) {
        await p.mouse.move(width - 6 + (i % 2), b.y + 120);
        await wait(p, 40);
      }
      const scrolled = await p.evaluate(() => document.querySelector('[aria-label="Akquise-Pipeline"]').parentElement.scrollLeft);
      const lost = await col(p, 5).boundingBox();
      await p.mouse.move(Math.min(lost.x + lost.width / 2, width - 10), lost.y + 200, { steps: 6 });
      await wait(p, 150);
      await p.mouse.up();
      await wait(p, 450);
      if (m.scrollable) ok(`${width}: Auto-Scroll beim Ziehen`, scrolled > 50, `scrollLeft ${scrolled}`);
      ok(`${width}: Drop in letzte Spalte`, (await titles(p, 5)).includes(t));
      await p.screenshot({ path: path.join(SHOTS, `after-${width}.png`) });
      await c.close();
    }

    /* ───────── Touch (Tablet, CDP-Touch-Ereignisse) ───────── */
    {
      const c = await newContext(browser, { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: false });
      const p = await c.newPage();
      await seed(p);
      const cdp = await c.newCDPSession(p);
      const touch = (type, pt) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pt ? [{ x: Math.round(pt.x), y: Math.round(pt.y), id: 1 }] : [] });
      const t = (await titles(p, 0))[0];
      const b = await cards(p, 0).first().boundingBox();
      const tgt = await col(p, 1).boundingBox();
      const from = { x: b.x + 30, y: b.y + 20 };
      const to = { x: tgt.x + tgt.width / 2, y: tgt.y + 60 };
      const scrollY0 = await p.evaluate(() => window.scrollY);
      await touch("touchStart", from);
      await wait(p, 320); // > 200 ms Verzögerung
      let overlaySeen = false;
      for (let i = 1; i <= 12; i++) {
        await touch("touchMove", { x: from.x + ((to.x - from.x) * i) / 12, y: from.y + ((to.y - from.y) * i) / 12 });
        await wait(p, 20);
        if (!overlaySeen) overlaySeen = (await p.locator("[data-testid=drag-overlay]").count()) > 0;
      }
      await touch("touchEnd");
      await wait(p, 450);
      const scrollY1 = await p.evaluate(() => window.scrollY);
      ok("touch: Overlay erscheint nach Long-Press", overlaySeen);
      ok("touch: Karte verschoben", (await titles(p, 1)).includes(t));
      ok("touch: Seite scrollt nicht mit", Math.abs(scrollY1 - scrollY0) < 2, `Δy ${scrollY1 - scrollY0}`);
      // Kurzes Wischen (ohne Halten) darf keinen Drag starten
      const b2 = await cards(p, 0).first().boundingBox();
      const before = await Promise.all(COLS.map((_, i) => titles(p, i)));
      await touch("touchStart", { x: b2.x + 30, y: b2.y + 20 });
      for (let i = 1; i <= 6; i++) {
        await touch("touchMove", { x: b2.x + 30 + i * 30, y: b2.y + 20 });
        await wait(p, 10);
      }
      await touch("touchEnd");
      await wait(p, 300);
      const after = await Promise.all(COLS.map((_, i) => titles(p, i)));
      ok("touch: schnelles Wischen startet keinen Drag", JSON.stringify(after) === JSON.stringify(before));
      await c.close();
    }

    ok("keine Konsolen-/Seitenfehler", errors.length === 0, errors.slice(0, 3).join(" | ").slice(0, 300));
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} grün`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
