// Screenshot-Helfer für visuelle Prüfungen.
// Nutzung: node scripts/shot.mjs <url> <out.png> [breite] [höhe] [wartezeitMs] [--full]
// Beispiel: node scripts/shot.mjs http://localhost:3101/opportunities shots/list-375.png 375 812 2500
import { chromium } from "playwright";

const [url, out, w = "1440", h = "900", wait = "2000", ...flags] = process.argv.slice(2);
if (!url || !out) {
  console.error("usage: node scripts/shot.mjs <url> <out.png> [w] [h] [waitMs] [--full] [--dark]");
  process.exit(1);
}
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({
  viewport: { width: Number(w), height: Number(h) },
  deviceScaleFactor: Number(w) < 600 ? 2 : 1,
  colorScheme: flags.includes("--dark") ? "dark" : "light",
  reducedMotion: flags.includes("--reduced") ? "reduce" : "no-preference",
});
const logs = [];
page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && logs.push(`[${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url, { waitUntil: "networkidle", timeout: 60000 }).catch((e) => logs.push(`[goto] ${e.message}`));
await page.waitForTimeout(Number(wait));
const scrollTo = flags.find((f) => f.startsWith("--scroll="));
if (scrollTo) {
  await page.evaluate((y) => window.scrollTo(0, y), Number(scrollTo.split("=")[1]));
  await page.waitForTimeout(1500);
}
await page.screenshot({ path: out, fullPage: flags.includes("--full") });
await browser.close();
if (logs.length) console.log(logs.slice(0, 30).join("\n"));
console.log(`saved ${out}`);
