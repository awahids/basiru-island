// Review screenshots of a running server: npm run shots [-- outdir]
// Needs a browser: npx playwright install chromium, or CHROME=/path/to/chrome.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2] ?? "shots", url = process.env.URL ?? "http://localhost:3000";
mkdirSync(out, { recursive: true });
const VIEWS: { name: string; w?: number; h?: number; zoom?: number; press?: string[]; panel?: string }[] = [
  { name: "main-2x" }, { name: "main-4x", zoom: 4 }, { name: "build", panel: "Build" }, { name: "dusk", press: ["dusk"] }, { name: "night", press: ["night"] },
  { name: "summer", press: ["noon", "summer"] }, { name: "autumn", press: ["autumn"] }, { name: "winter", press: ["winter"] },
  { name: "phone", w: 360, h: 740, panel: "Build" },
];
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const v of VIEWS) {
  const page = await browser.newPage({ viewport: { width: v.w ?? 1440, height: v.h ?? 900 } });
  page.on("pageerror", (e) => console.error(v.name, e.message));
  page.on("console", (m) => { if (m.type() === "error") console.error(v.name, m.text()); });
  await page.goto(url);
  await page.waitForSelector("[role=toolbar]", { timeout: 90_000 });
  const now = 2, zoom = v.zoom ?? now;
  for (let i = now; i !== zoom; i += Math.sign(zoom - now)) await page.getByRole("button", { name: zoom > now ? "Zoom in" : "Zoom out" }).click();
  if (v.press) await page.getByRole("button", { name: "Time, weather and season" }).click();
  for (const name of v.press ?? []) await page.getByRole("button", { name, exact: false }).click();
  if (v.press) await page.getByRole("button", { name: "Time, weather and season" }).click();
  if (v.panel) await page.getByRole("button", { name: v.panel }).click();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${out}/${v.name}.png` });
  await page.close();
}
const lab = await browser.newPage({ viewport: { width: 1900, height: 1200 } });
lab.on("pageerror", (e) => console.error("sprites", e.message));
const res = await lab.goto(`${url}/dev/sprites`);
if (res?.ok()) {
  await lab.waitForSelector("canvas");
  await lab.waitForTimeout(6000);
  await lab.screenshot({ path: `${out}/sprites.png`, fullPage: true });
}
await browser.close();
