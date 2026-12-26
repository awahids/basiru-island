// Accounts from start to end, against the real table and its access rules in an in-process Postgres.
// `npm run check:account` runs the checks. With `--serve` it stays up on :54321 as a stand-in for Supabase, to click through a login in the browser.
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";

const pg = new PGlite(), PORT = 54321;
await pg.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;`);
for (const f of readdirSync("supabase/migrations").sort()) await pg.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
const WHO = { ani: "00000000-0000-4000-8000-000000000001", budi: "00000000-0000-4000-8000-000000000002" } as const;
for (const id of Object.values(WHO)) await pg.query("insert into auth.users values ($1)", [id]);
/** One request, with the rights the real service gives it. */
const as = <T,>(uid: string | null, sql: string, args: unknown[] = []) => pg.transaction(async (q) => {
  await q.exec(`set local role ${uid ? "authenticated" : "anon"}; set local request.uid = '${uid ?? ""}'`);
  return (await q.query<T>(sql, args)).rows;
});

export const state = { who: "ani" as keyof typeof WHO, refuse: false, down: false, /** Do the work, then lose the answer. */ mute: false };
const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const session = (id: string) => {
  const user = { id, aud: "authenticated", role: "authenticated", email: `${Object.entries(WHO).find(([, v]) => v === id)![0]}@example.com`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  return { access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: id, exp: Date.now() / 1000 + 3600 | 0, role: "authenticated" })}.${part({ s: 1 })}`, refresh_token: id, token_type: "bearer", expires_in: 3600, expires_at: Date.now() / 1000 + 3600 | 0, user };
};
const server = createServer(async (q, r) => {
  const url = new URL(q.url!, `http://localhost:${PORT}`), p = url.searchParams, at = url.pathname;
  const end = (code: number, body?: unknown) => { r.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }); r.end(body === undefined ? "" : JSON.stringify(body)); };
  let text = ""; for await (const c of q) text += c;
  if (q.method === "OPTIONS") return end(204);
  if (at === "/test") { const { free, ...rest } = JSON.parse(text); if (free) await pg.query("update public.basiru_saves set free = true where user_id = $1", [WHO[free as keyof typeof WHO]]); Object.assign(state, rest); return end(200, state); }
  if (state.down) return r.destroy();
  if (at === "/auth/v1/authorize") { r.writeHead(302, { location: `${p.get("redirect_to")}?${state.refuse ? "error=access_denied&error_description=no" : `code=${WHO[state.who]}`}` }); return r.end(); }
  if (at === "/auth/v1/token") { const b = JSON.parse(text); return end(200, session(b.auth_code ?? b.refresh_token)); }
  if (at === "/auth/v1/logout") return end(204);
  if (at !== "/rest/v1/basiru_saves") return end(404, { message: at });
  const token = (q.headers.authorization ?? "").replace("Bearer ", "").split(".")[1], uid = token ? (JSON.parse(Buffer.from(token, "base64url").toString()) as { sub: string }).sub : null;
  const eq = (k: string) => p.get(k)?.replace("eq.", "");
  try {
    let rows: unknown[] = [];
    if (q.method === "GET") rows = await as(uid, "select data, rev, updated_at, free from public.basiru_saves where user_id = $1", [eq("user_id")]);
    if (q.method === "POST") { await as(uid, "insert into public.basiru_saves (data) values ($1)", [JSON.parse(text).data]); if (state.mute) return r.destroy(); return end(201); }
    if (q.method === "PATCH") { const b = JSON.parse(text); rows = await as(uid, "update public.basiru_saves set data = $1, rev = $2 where user_id = $3 and rev = $4 returning rev", [b.data, b.rev, eq("user_id"), eq("rev")]); if (state.mute) return r.destroy(); }
    end(200, rows);
  } catch (e) { end(400, { message: (e as Error).message, code: (e as { code?: string }).code }); }
}).listen(PORT);

if (process.argv.includes("--serve")) console.log(`stand-in for Supabase on http://localhost:${PORT}`);
else {
  process.env.NEXT_PUBLIC_SUPABASE_URL = `http://localhost:${PORT}`; process.env.NEXT_PUBLIC_SUPABASE_KEY = "test";
  console.error = console.warn = () => {};
  type Cloud = typeof import("../src/cloud");
  /** A browser: its own storage, and a fresh page whenever it opens. */
  const require = createRequire(import.meta.url), page = { href: "", search: "" };
  const browser = () => {
    const kept = new Map<string, string>(), b = {
      kept,
      use() { const localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
        const location = { origin: "http://game.test", pathname: "/", get search() { return page.search; }, get href() { return `http://game.test/${page.search}`; }, reload() {}, assign(to: string) { page.href = to; } };
        const g = { localStorage, location, history: { state: null, replaceState() { page.search = ""; } }, document: { hidden: false, visibilityState: "visible", addEventListener() {}, removeEventListener() {} } };
        Object.assign(globalThis, g, { window: { ...g, addEventListener() {}, removeEventListener() {} } }); },
      async open() { b.use(); delete require.cache[require.resolve("../src/cloud.ts")]; const c = require("../src/cloud.ts") as Cloud; return { c, how: await c.open() }; },
      async login(c: Cloud, who: keyof typeof WHO, refuse = false) { b.use(); Object.assign(state, { who, refuse }); assert(await c.login()); const back = await fetch(page.href, { redirect: "manual" }); page.search = new globalThis.URL(back.headers.get("location")!).search; return b.open(); },
      play(coins: number, item = 1) { kept.set("pixel-island-story", JSON.stringify({ coins, tale: { lights: [] } })); kept.set("pixel-island", JSON.stringify({ tiles: [], props: Array(item).fill(5) })); },
      coins: () => (JSON.parse(kept.get("pixel-island-story") ?? "{}") as { coins?: number }).coins,
    };
    return b;
  };
  const stored = async (who: keyof typeof WHO) => (await pg.query<{ rev: number; data: Record<string, string> }>("select rev, data from public.basiru_saves where user_id = $1", [WHO[who]])).rows[0];

  // A guest plays, is stopped after half an hour, logs in, and has everything.
  const phone = browser(); let { c, how } = await phone.open();
  assert.equal(how, "play"); phone.play(40);
  assert.equal(c.guestTick(c.GUEST_SECONDS - 1), 1); assert.equal(c.guestTick(1), 0);
  assert.equal((await phone.open()).how, "time", "a reload does not give more time");
  ({ c, how } = await phone.login(c, "ani", true)); assert.equal(how, "time"); assert(c.refused()); assert.equal(phone.coins(), 40);
  ({ c, how } = await phone.login(c, "ani")); assert.equal(how, "play"); assert.equal(page.search, "", "the code leaves the address");
  assert.equal(phone.coins(), 40); assert.equal(JSON.parse((await stored("ani")).data["pixel-island-story"]).coins, 40, "the guest's island is in the account");
  assert.equal(await c.send(), "saved"); assert.equal((await stored("ani")).rev, 1, "nothing changed, nothing sent");
  phone.play(55); assert.equal(await c.send(), "saved"); assert.equal((await stored("ani")).rev, 2);

  // A second device gets it, and plays on. The first one notices instead of overwriting.
  const laptop = browser(); let l = await laptop.open(); l = await laptop.login(l.c, "ani");
  assert.equal(l.how, "play"); assert.equal(laptop.coins(), 55); laptop.play(90); assert.equal(await l.c.send(), "saved");
  phone.use(); phone.play(60); assert.equal(await c.send(), "clash"); assert.equal(phone.coins(), 60);
  let again = await phone.open(); assert.equal(again.how, "choose");
  assert.deepEqual([again.c.bothSaves().device.coins, again.c.bothSaves().account.coins], [60, 90]);
  assert(await again.c.choose("device")); assert.equal(JSON.parse((await stored("ani")).data["pixel-island-story"]).coins, 60);
  assert.equal((await laptop.open()).how, "play"); assert.equal(laptop.coins(), 60, "a device without new changes simply catches up");

  // No connection: play goes on, is sent later, and a lost answer is not taken for another device.
  again = await phone.open(); phone.play(61); state.down = true; assert.equal(await again.c.send(), "failed"); assert.equal(await again.c.logout(), false, "no logout that loses something");
  assert.equal((await phone.open()).how, "play"); state.down = false; state.mute = true; assert.equal(await again.c.send(), "failed"); state.mute = false;
  phone.play(62); again = await phone.open(); assert.equal(again.how, "play"); assert.equal(phone.coins(), 62); assert.equal(await again.c.send(), "saved");
  phone.play(63); state.mute = true; await again.c.send(); state.mute = false; phone.play(64); await again.c.send(); assert.equal(await again.c.send(), "saved", "the same without a reload"); assert.equal(phone.coins(), 64);

  // Logging out clears the browser; the next person sees nothing of it, and a guest's time does not start again.
  assert(await again.c.logout()); phone.play(64); again = await phone.open(); assert.equal(again.how, "time"); assert.equal(phone.coins(), undefined);
  again = await phone.login(again.c, "budi"); assert.equal(again.how, "play"); assert.equal(phone.coins(), undefined);
  // An existing account and a guest who did something: ask. A guest who did nothing: do not.
  const third = browser(); let g = await third.open(); third.play(7, 3); g = await third.login(g.c, "ani"); assert.equal(g.how, "choose"); assert(await g.c.choose("account")); assert.equal(third.coins(), 64);
  // The login ends by itself: the island waits for the same person.
  for (const k of [...third.kept.keys()]) if (k.startsWith("sb-")) third.kept.delete(k);
  third.play(65); g = await third.open(); assert.equal(g.how, "back"); g = await third.login(g.c, "ani"); assert.equal(g.how, "play"); assert.equal(await g.c.send(), "saved"); assert.equal(third.coins(), 65);

  // An account marked free is so on every device, also without a connection, and nobody else is.
  assert(!g.c.free());
  // Nobody can give themselves the mark, not with their own row and not with a new one.
  for (const q of ["update public.basiru_saves set free = true where user_id = auth.uid()", "insert into public.basiru_saves (data, free) values ('{}', true)"]) await assert.rejects(as(WHO.ani, q, []), /permission denied/);
  await pg.query("update public.basiru_saves set free = true where user_id = $1", [WHO.ani]);
  g = await third.open(); assert(g.c.free()); third.play(66); assert.equal(await g.c.send(), "saved"); assert.equal((await stored("ani")).rev > 1, true);
  state.down = true; g = await third.open(); assert.equal(g.how, "play"); assert(g.c.free(), "offline too"); state.down = false;
  again = await phone.open(); assert(!again.c.free(), "budi is not");
  third.use(); assert(await g.c.logout()); g = await third.open(); assert(!g.c.free(), "a guest is not");

  // The table itself: nobody reads or writes someone else's row, and guests nothing at all.
  assert.equal((await as(WHO.budi, "select * from public.basiru_saves where user_id = $1", [WHO.ani])).length, 0);
  assert.equal((await as(WHO.budi, "update public.basiru_saves set rev = 99 where user_id = $1 returning rev", [WHO.ani])).length, 0);
  await assert.rejects(as(WHO.budi, "update public.basiru_saves set user_id = $1", [WHO.ani]));
  await assert.rejects(as(WHO.budi, "insert into public.basiru_saves (user_id, data) values ($1, '{}')", [WHO.ani]));
  await assert.rejects(as(null, "select * from public.basiru_saves")); await assert.rejects(as(null, "insert into public.basiru_saves (user_id, data) values ($1, '{}')", [WHO.ani]));
  await assert.rejects(as(WHO.budi, "update public.basiru_saves set data = jsonb_build_object('x', repeat('x', 2100000))"), /check/);
  console.log("accounts: guest island moves along, devices do not overwrite each other, rows are private");
  process.exit(0);
}
