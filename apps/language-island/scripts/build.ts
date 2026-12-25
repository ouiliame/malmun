// One self-contained page: dist/index.html opens from any folder, or from disk.
import { letters } from "./font";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const r = await Bun.build({ entrypoints: ["src/start.ts"], minify: true, target: "browser", format: "iife" });
if (!r.success) { console.error(r.logs); process.exit(1); }
const js = (await r.outputs[0].text()).replaceAll("</script", "<\\/script"), css = readFileSync("src/style.css", "utf8").replace("/*FONT*/", () => Buffer.from(letters()).toString("base64"));
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", readFileSync("src/index.html", "utf8").replace("/*CSS*/", () => css).replace("/*JS*/", () => js));
console.log("dist/index.html", (js.length / 1024).toFixed(0) + " KB");
