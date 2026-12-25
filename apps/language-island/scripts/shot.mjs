// node scripts/shot.mjs <name> [w] [h] [dpr] [touch] ; reads scenes from scripts/scenes.mjs
import { chromium } from "playwright-core";
import { readdirSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { scenes } from "./scenes.mjs";
const root = homedir() + "/.cache/ms-playwright/", dir = readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().at(-1), exe = root + dir + "/" + readdirSync(root + dir).find((d) => d.startsWith("chrome-linux")) + "/chrome";
export async function open({ w = 1280, h = 800, dpr = 1, touch = false, dark = false, args = [] } = {}) {
  const b = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", "--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-gpu", "--autoplay-policy=no-user-gesture-required", ...args] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch, colorScheme: dark ? "dark" : "light" }); const p = await c.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(String(e))); p.on("console", (m) => { if (m.type() === "error" || /THREE|shader/i.test(m.text())) errors.push(m.text().slice(0, 900)); });
  const page = process.env.PAGE ?? process.cwd() + "/dist/index.html"; await p.goto("file://" + page + "#debug", { waitUntil: "commit", timeout: 400000 }); p.setDefaultTimeout(400000); await p.waitForFunction(() => window.omanke && omanke.world.t > 0.1, undefined, { timeout: 400000 }); return { b, p, errors };
}
if (process.argv[1].endsWith("shot.mjs")) {
  const [, , names, w, h, dpr, touch, dark] = process.argv; mkdirSync(".cache", { recursive: true });
  const { b, p, errors } = await open({ w: +w || 1280, h: +h || 800, dpr: +dpr || 1, touch: touch === "1", dark: dark === "1" });
  console.log(await p.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info"); return g ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "no webgl2"; }));
  for (const n of names.split(",")) { await scenes[n](p); await p.screenshot({ path: `.cache/${n}${w ? "-" + w : ""}${dark === "1" ? "-dark" : ""}.png` }); console.log(n, JSON.stringify(await p.evaluate(() => ({ ms: +(omanke.view.slow * 1000).toFixed(1), ratio: omanke.view.ratio, calls: omanke.view.info.render.calls, stage: omanke.world.stage, tod: +omanke.world.tod.toFixed(2) })))); }
  if (errors.length) console.log("ERRORS", errors.slice(0, 4)); await b.close();
}
