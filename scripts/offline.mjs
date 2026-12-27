// After `next build`: writes out/sw.js, which keeps this build in the browser, so the installed game also opens without a connection.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// The old .woff is only for browsers that cannot run the game anyway.
const files = readdirSync("out/_next/static", { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.endsWith(".woff")).map((f) => `/${f.parentPath}/${f.name}`.replaceAll("\\", "/").replace("/out/", "/")).sort();
const name = `basiru-${createHash("sha256").update(files.join() + readFileSync("out/index.html")).digest("hex").slice(0, 12)}`;
writeFileSync("out/sw.js", `const NAME = ${JSON.stringify(name)}, FILES = ${JSON.stringify(files)};
// It takes over once every page of the old version is closed: until then that page may still need its own files.
addEventListener("install", (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll([new Request("/", { cache: "reload" }), ...FILES]))));
addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith("basiru-") && n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener("fetch", (e) => {
  const { request: r } = e, url = new URL(r.url);
  // Accounts and saves live elsewhere and are never kept.
  if (r.method !== "GET" || url.origin !== location.origin) return;
  // The newest page if there is a connection, the kept one if not.
  if (r.mode === "navigate" && url.pathname === "/") e.respondWith(fetch(r).catch(() => caches.match("/")));
  // A plain copy keeps the address that was asked for: the workers read their settings from behind its question mark.
  else if (FILES.includes(url.pathname)) e.respondWith(caches.match(url.pathname).then((hit) => (hit ? new Response(hit.body, hit) : fetch(r))));
});
`);
writeFileSync("out/version.txt", JSON.parse(readFileSync("package.json", "utf8")).version);
console.log(`sw.js: ${files.length} files, ${name}`);
