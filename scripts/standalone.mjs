// Bundle the island into one HTML file that runs without Next.js.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = await build({
  entryPoints: ["scripts/standalone.tsx"], bundle: true, minify: true, write: false, format: "esm", target: "es2022", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' }, legalComments: "none",
});
const js = out.outputFiles[0].text.replaceAll("</script", "<\\/script").replaceAll("<!--", "<\\!--");
const font = readFileSync("node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2").toString("base64");
const css = `@font-face{font-family:"Jersey 10";src:url(data:font/woff2;base64,${font}) format("woff2")}\n${readFileSync("app/globals.css", "utf8").split("\n.lab {")[0]}`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Pixel island</title>
<meta name="claude:search" content="A small explorable isometric pixel-art island with a shrine, stone lanterns, a cedar grove, a cherry tree and a turquoise sea. Drag to pan, scroll or pinch to zoom, and move the clock through 24 hours and switch the season. Vertical slice of a cozy island-decorating game.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>${css}</style></head>
<body><div id="root"><p class="glass notice">Planting the island<b>...</b></p></div>
<script type="module">${js}</script></body></html>
`);
