// Seedet einen Mock-Zustand (Session + bestätigtes Profil) und macht einen Screenshot.
// node scripts/seed-shot.mjs <path> <name> [w h] [--full] [--wait=ms] [--click=selector] [--keep]   (BASE=http://localhost:3100)
import { chromium } from "playwright";
const [path, name, w = "1440", h = "900", ...flags] = process.argv.slice(2);
const STATE = {"session":{"sessionId":"s-test","expiresAt":"2099-01-01T00:00:00.000Z"},"company":{"companyId":"co-test","name":"Oberpfälzer Tief- und Straßenbau GmbH (Demo)","website":null,"location":{"label":"Regensburg","point":{"lat":49.0134,"lng":12.1016}},"locations":[],"services":["Straßenbau","Kanalbau","Erdarbeiten","Brückenbau"],"specializations":["Innerörtlicher Kanalbau"],"searchRadiusKm":80,"profileStatus":"done","profileError":null,"confirmed":true,"updatedAt":"2026-11-28T10:00:00.000Z","createdAtMs":0},"coverLetters":{},"opportunities":[]};
const base = process.env.BASE ?? "http://localhost:3100";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +w < 600 ? 2 : 1 });
const keep = flags.includes("--keep");
await ctx.addInitScript(([s, keep]) => {
  if (!keep || !localStorage.getItem("foresight.mock.v1")) localStorage.setItem("foresight.mock.v1", JSON.stringify(s));
}, [STATE, keep]);
const page = await ctx.newPage();
const logs = [];
page.on("console", async (m) => { if (m.type() === "error") { const a = await Promise.all(m.args().map((x) => x.jsonValue().catch(() => "?"))); logs.push("[err] " + JSON.stringify(a).slice(0, 1500)); } });
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(base + path, { waitUntil: "networkidle", timeout: 90000 });
const wait = flags.find((f) => f.startsWith("--wait="));
await page.waitForTimeout(wait ? +wait.split("=")[1] : 1800);
if (flags.includes("--then-error")) { await page.evaluate(() => sessionStorage.setItem("foresight.scenario", "error")); }
for (const f of flags.filter((f) => f.startsWith("--click="))) {
  await page.click(f.slice(8)); await page.waitForTimeout(wait ? +wait.split("=")[1] : 2500);
}
const sc = flags.find((f) => f.startsWith("--scroll="));
if (sc) { await page.evaluate((y) => window.scrollTo(0, y), +sc.split("=")[1]); await page.waitForTimeout(500); }
await page.screenshot({ path: `shots/${name}.png`, fullPage: flags.includes("--full") });
if (logs.length) console.log(logs.slice(0, 10).join("\n"));
console.log("saved", name);
await browser.close();
