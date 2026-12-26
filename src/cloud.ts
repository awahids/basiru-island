import type { SupabaseClient, User } from "@supabase/supabase-js";

/** Accounts. This file must not import the store: the store reads the save as soon as it loads, and the right save has to be in place by then. */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY;
/** Without the two settings there are no accounts and guests play without a limit. */
export const online = !!(URL && KEY);
export const GUEST_SECONDS = 30 * 60;

const PARTS = ["pixel-island", "pixel-island-story", "pixel-island-sky"] as const, ACCOUNT = "pixel-island-account", CLOCK = "pixel-island-guest";
export type Save = Partial<Record<(typeof PARTS)[number], string>>;
type Row = { data: Save; rev: number; updated_at: string; free: boolean };
/** Whose island lies in this browser. `rev` and `sum` are the last save both sides agree on, `sent` the last one that went out. `left`: they logged out. */
type Account = { id: string; email: string; rev: number; sum: string; sent?: string; left?: true; free?: boolean };

const get = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null | undefined): void => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* not kept */ } };
export const account = (): Account | null => { try { return JSON.parse(get(ACCOUNT) ?? "null") as Account | null; } catch { return null; } };
const remember = (a: Account): void => put(ACCOUNT, JSON.stringify(a));

const here = (): Save => Object.fromEntries(PARTS.flatMap((k) => { const v = get(k); return v === null ? [] : [[k, v]]; }));
const lay = (s: Save): void => PARTS.forEach((k) => put(k, s[k]));
/** A short mark for a save. The clock and the weather change all the time and do not count. */
export function sumOf(s: Save): string {
  const text = `${s["pixel-island"] ?? ""}|${s["pixel-island-story"] ?? ""}`;
  let h = 7, g = 11;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h = Math.imul(h ^ c, 2654435761); g = Math.imul(g ^ c, 1597334677); }
  return `${text.length}.${h >>> 0}.${g >>> 0}`;
}

/** What a player would recognise a save by. */
export type Brief = { coins: number; lights: number; changes: number; at: string | null };
export function brief(s: Save, at: string | null): Brief {
  const read = (k: keyof Save): Record<string, never> => { try { return (JSON.parse(s[k] ?? "{}") ?? {}) as Record<string, never>; } catch { return {}; } };
  const island = read("pixel-island") as { tiles?: unknown[]; props?: unknown[] }, story = read("pixel-island-story") as { coins?: number; tale?: { lights?: unknown[] } };
  return { coins: Number(story.coins) || 0, lights: story.tale?.lights?.length ?? 0, changes: (island.tiles?.length ?? 0) + (island.props?.length ?? 0), at };
}
/** Someone who only opened the page has nothing to lose. */
const barely = (s: Save): boolean => { const b = brief(s, null); return !b.coins && !b.lights && !b.changes; };

// --- guest time ------------------------------------------------------------------------------------------
// ponytail: counted in this browser, so clearing its data starts the half hour again, and loses the island with it. A hard limit needs a server.
let spent = Number(get(CLOCK)) || 0;
export const guestLeft = (): number => Math.max(0, GUEST_SECONDS - spent);
export const guestTick = (seconds: number): number => { spent += seconds; put(CLOCK, String(Math.round(spent))); return guestLeft(); };

// --- account ---------------------------------------------------------------------------------------------
let db: SupabaseClient | null = null, user: User | null = null, clash: Row | null = null, gift = !!account()?.free;
/** Coins without end and as many hands as they like: the `free` mark on the account.
    ponytail: players can set it on their own row, just as they can edit their own save. Grant columns one by one if that ever matters. */
export const free = (): boolean => !!user && gift;
async function client(): Promise<SupabaseClient> {
  if (db) return db;
  // The one-file build has no settings, so the library drops out of it.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const { createClient } = await import("@supabase/supabase-js");
    return (db = createClient(URL!, KEY!, {
      auth: { flowType: "pkce" },
      // A small save still arrives when the page is being closed. Browsers refuse this for more than 64 KB.
      global: { fetch: (to, init) => fetch(to, { ...init, keepalive: typeof init?.body === "string" && init.body.length < 30000 }) },
    }));
  }
  throw new Error("no accounts here");
}
async function pull(): Promise<Row | null> {
  const { data, error } = await db!.from("basiru_saves").select("data, rev, updated_at, free").eq("user_id", user!.id).maybeSingle<Row>();
  if (error) throw new Error(error.message);
  gift = !!data?.free;
  return data;
}
const settle = (rev: number, s: Save): void => remember({ id: user!.id, email: user!.email ?? "", rev, sum: sumOf(s), free: gift });
function take(row: Row): void { lay(row.data); settle(row.rev, row.data); }

/** Google sent the player back without a login. */
let refusal = false;
export const refused = (): boolean => refusal;
export type Opening = "play" | "time" | "back" | "choose" | "failed";
/** Before the game loads: find out who plays, and put the right save in this browser. */
export async function open(): Promise<Opening> {
  let mine = account();
  if (mine?.left) { lay({}); put(ACCOUNT, null); mine = null; }
  const back = /[?&](code|error)=/.test(location.search);
  try {
    const { data, error } = await (await client()).auth.getSession();
    if (error) throw error;
    user = data.session?.user ?? null;
    if (back) { refusal = !user; history.replaceState(null, "", location.pathname); }
    if (!user) return mine ? "back" : guestLeft() ? "play" : "time";
    const row = await pull(), now = here();
    // ponytail: if someone else's login ended by itself on this device, their last unsent seconds are dropped here. Keep saves per account if families complain.
    if (mine && mine.id !== user.id) { if (row) take(row); else { lay({}); await first({}); } return "play"; }
    // A new account starts with whatever the guest did.
    if (!row) { await first(now); return "play"; }
    if (mine?.rev === row.rev) { remember({ ...mine, free: gift }); return "play"; }
    // The last save arrived, only its answer did not.
    if (mine?.sent && mine.sent === sumOf(row.data)) { settle(row.rev, row.data); return "play"; }
    if (barely(now) || sumOf(now) === mine?.sum || sumOf(now) === sumOf(row.data)) { take(row); return "play"; }
    clash = row;
    return "choose";
  } catch (e) {
    console.error("account:", e);
    // Without a connection the island of this account goes on from this browser, and is sent later.
    return mine && mine.id === user?.id ? "play" : "failed";
  }
}
async function first(s: Save): Promise<void> {
  const { error } = await db!.from("basiru_saves").insert({ data: s });
  if (error) throw new Error(error.message);
  settle(1, s);
}
export const bothSaves = (): { device: Brief; account: Brief } => ({ device: brief(here(), null), account: brief(clash!.data, clash!.updated_at) });
/** Go on with one of two saves. The other is replaced. */
export async function choose(which: "device" | "account"): Promise<boolean> {
  if (which === "account") { take(clash!); return true; }
  settle(clash!.rev, clash!.data);
  return (await send(true)) === "saved";
}

export const loggedIn = (): boolean => !!user;
export type Sent = "saved" | "failed" | "clash";
let sending: Promise<Sent> | null = null;
/** Send the save if it changed. `all` also sends when only the clock or the place moved. */
export const send = (all = false): Promise<Sent> => (sending ??= sendNow(all).finally(() => { sending = null; }));
async function sendNow(all: boolean): Promise<Sent> {
  const mine = account(), now = here(), sum = sumOf(now);
  if (!db || !user || mine?.id !== user.id) return "failed";
  if (!all && sum === mine.sum) return "saved";
  remember({ ...mine, sent: sum });
  try {
    const { data, error } = await db.from("basiru_saves").update({ data: now, rev: mine.rev + 1 }).eq("user_id", user.id).eq("rev", mine.rev).select("rev");
    if (error) throw new Error(error.message);
    if (data.length) { settle(mine.rev + 1, now); return "saved"; }
    const row = await pull();
    // Our own save got there before, and its answer was lost.
    if (row && mine.sent && sumOf(row.data) === mine.sent) { settle(row.rev, row.data); return "failed"; }
    return "clash";
  } catch (e) { console.warn("not saved to the account yet:", e); return "failed"; }
}

/** Leaves the page for Google and comes back to it. */
export async function login(): Promise<boolean> {
  try {
    const { error } = await (await client()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
    if (error) throw error;
    return true;
  } catch (e) { console.error("login:", e); return false; }
}
/** False if the last changes could not be saved: then they stay logged in. */
export async function logout(): Promise<boolean> {
  if ((await send(true)) !== "saved") return false;
  // The game writes its save once more while the page closes, so the browser is cleared when it opens again.
  remember({ ...account()!, left: true });
  await db!.auth.signOut({ scope: "local" });
  location.reload();
  return true;
}
/** Calls back when the login ends by itself. */
export const onEnded = (f: () => void): (() => void) => {
  const s = db?.auth.onAuthStateChange((e) => { if (e === "SIGNED_OUT" && !account()?.left) f(); });
  return () => s?.data.subscription.unsubscribe();
};
