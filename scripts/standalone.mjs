// Bundle the island into one HTML file that runs without Next.js.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const shared = { bundle: true, minify: true, write: false, target: "es2022", define: { "process.env.NODE_ENV": '"production"', /* A single file has no accounts. */ "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NEXT_PUBLIC_SUPABASE_KEY": '""' }, legalComments: "none" };
const worker = await build({ ...shared, entryPoints: ["src/engine/bake.worker.ts"], format: "iife" });
const inlineWorker = {
  name: "inline-worker",
  setup(b) {
    b.onLoad({ filter: /makeWorker\.ts$/ }, () => ({
      contents: `const code = ${JSON.stringify(worker.outputFiles[0].text)};
        export const makeWorker = () => new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));`, loader: "js",
    }));
  },
};
const out = await build({
  ...shared, entryPoints: ["scripts/standalone.tsx"], format: "esm", jsx: "automatic", plugins: [inlineWorker],
});
const js = out.outputFiles[0].text.replaceAll("</script", "<\\/script").replaceAll("<!--", "<\\!--");
const font = readFileSync("node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2").toString("base64");
const css = `@font-face{font-family:"Jersey 10";src:url(data:font/woff2;base64,${font}) format("woff2")}\n${readFileSync("app/globals.css", "utf8").split("\n.lab {")[0]}`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Basiru Island</title>
<meta name="claude:search" content="Basiru Island, an explorable, decoratable isometric pixel-art island game with a shrine, forests, a river, rice paddies and villages. Place trees, houses, torii and lanterns, paint paths and water, raise hills, undo, and watch the light and seasons change. A cozy building game that saves in the browser.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>${css}</style></head>
<body><div id="root"><div class="title"><h1>Basiru Island</h1><p>Today we build yours, tomorrow someone else's</p></div><p class="glass notice">Planting the island<b>...</b></p></div>
<script type="module">${js}</script></body></html>
`);
