import { FISH, FISH_IDS, type FishId } from "../art/fish";
import { hash } from "../art/noise";
import { def, ITEMS, type ItemId } from "../art/registry";
import { freshTale, REASON_IDS, type Tale } from "./tale";

/** The people of the village. `who` picks the outfit; `home` is where they potter about, in tiles. */
export const PEOPLE = {
  yuki: { name: "Yuki", who: 4, home: { a: 51.4, b: 49.6 } },
  jiro: { name: "Old Jiro", who: 2, home: { a: 61.6, b: 55.8 } },
  haru: { name: "Haru", who: 1, home: { a: 56.5, b: 73.2 } },
  mika: { name: "Mika", who: 3, home: { a: 77, b: 82 } },
} as const;
export type PersonId = keyof typeof PEOPLE;
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

export type Need =
  | { kind: "fish"; fish: FishId | "any"; n: number }
  | { kind: "rice"; n: number }
  /** Things the player put within ten tiles of their home. */
  | { kind: "near"; item: ItemId; n: number }
  | { kind: "did"; what: "bell" | "feed"; n: number };
export type Request = { need: Need; ask: string; thanks: string; coins: number };

const REQUESTS: Record<PersonId, Request[]> = {
  yuki: [
    { need: { kind: "did", what: "bell", n: 1 }, coins: 10, ask: "Welcome! Would you ring the shrine bell? It wakes the whole island.", thanks: "What a clear sound. The birds heard it too." },
    { need: { kind: "near", item: "stoneLantern", n: 2 }, coins: 25, ask: "The path gets dark at night. Could you set up two stone lanterns near the shrine?", thanks: "Now nobody will trip on the steps. Thank you." },
    { need: { kind: "near", item: "sakura", n: 3 }, coins: 35, ask: "I dream of more blossom here. Would you plant three sakura near the shrine?", thanks: "It smells like spring already." },
  ],
  jiro: [
    { need: { kind: "fish", fish: "any", n: 1 }, coins: 12, ask: "My old hands shake too much to fish. Catch me anything you like. Wait for the real bite!", thanks: "Ha! You have the touch." },
    { need: { kind: "did", what: "feed", n: 2 }, coins: 12, ask: "The koi look thin. Feed them twice for me, will you?", thanks: "See how they shine now?" },
    { need: { kind: "fish", fish: "funa", n: 2 }, coins: 24, ask: "Two crucian carp from the pond or river would make a fine stew.", thanks: "Come by for a bowl any time." },
    { need: { kind: "fish", fish: "unagi", n: 1 }, coins: 45, ask: "Eel! It only bites in the river at night. Bring me one before I forget the taste.", thanks: "Seventy years old and still my favourite." },
  ],
  haru: [
    { need: { kind: "near", item: "flowers", n: 4 }, coins: 15, ask: "Hi! Our yard is so plain. Can you plant four flower patches near the house?", thanks: "So pretty! The butterflies found them." },
    { need: { kind: "fish", fish: "aji", n: 2 }, coins: 24, ask: "I want to cook something from the sea. Two horse mackerel, please!", thanks: "Fried, with lots of salt. Yum." },
    { need: { kind: "near", item: "bench", n: 1 }, coins: 18, ask: "Grandma needs somewhere to sit. Could you put a bench near our house?", thanks: "She is already asleep on it." },
    { need: { kind: "near", item: "paperLantern", n: 3 }, coins: 32, ask: "It's festival time! Three paper lanterns near the house, please!", thanks: "It looks like a real festival!" },
  ],
  mika: [
    { need: { kind: "rice", n: 6 }, coins: 24, ask: "Can you help with the harvest? Rice turns golden in autumn. Six bundles would do.", thanks: "Many hands make light work." },
    { need: { kind: "near", item: "fence", n: 3 }, coins: 20, ask: "Something keeps trampling my rows. Three pieces of fence near the house?", thanks: "Let them try to get past that." },
    { need: { kind: "rice", n: 12 }, coins: 45, ask: "We're making rice cakes for everyone. Twelve bundles of rice, if you can.", thanks: "The first one is yours." },
    { need: { kind: "fish", fish: "tai", n: 1 }, coins: 50, ask: "My sister is getting married! A red sea bream brings luck. They bite by day, in the sea.", thanks: "What a beauty. She will be so happy." },
  ],
};
/** After the written requests each person keeps asking for small things. */
export function requestOf(id: PersonId, stage: number): Request {
  const list = REQUESTS[id];
  if (stage < list.length) return list[stage];
  const seed = PERSON_IDS.indexOf(id) * 100 + stage, r = hash(seed, 1, 700);
  if (r < 0.35) {
    const n = 4 + Math.floor(hash(seed, 2, 700) * 6);
    return { need: { kind: "rice", n }, coins: n * 4, ask: `The rice jar is empty again. Could you bring ${n} bundles?`, thanks: "Dinner is saved." };
  }
  const fish = FISH_IDS[Math.floor(hash(seed, 3, 700) * FISH_IDS.length)], f = FISH[fish];
  return { need: { kind: "fish", fish, n: 1 }, coins: f.value * 2 + 4, ask: `I'm in the mood for ${f.name.toLowerCase()}. ${hint(fish)}`, thanks: "Just what I wanted!" };
}
export const hint = (id: FishId): string => {
  const f: { where: string; when?: string; rain?: boolean } = FISH[id];
  return `It lives in the ${f.where === "sea" ? "sea" : "river and pond"}${f.when ? `, and bites by ${f.when}` : f.rain ? ", and bites in rain or at night" : ""}.`;
};

export type Story = {
  version: 1; coins: number; rice: number;
  fish: Record<FishId, number>;
  /** Kinds caught at least once. */
  seen: FishId[];
  owned: ItemId[];
  did: { bell: number; feed: number };
  /** `mark` is the count of `did` when a request was taken. */
  people: Record<PersonId, { stage: number; taken: boolean; mark: number }>;
  tale: Tale;
};
const each = <K extends string, V>(keys: readonly K[], make: () => V) => Object.fromEntries(keys.map((k) => [k, make()])) as Record<K, V>;
export const freshStory = (): Story => ({
  version: 1, coins: 0, rice: 0, fish: each(FISH_IDS, () => 0), seen: [], owned: [], did: { bell: 0, feed: 0 }, people: each(PERSON_IDS, () => ({ stage: 0, taken: false, mark: 0 })), tale: freshTale(),
});

/** How far a request is. `near` counts come from the island itself. */
export function progress(s: Story, id: PersonId, near: (id: PersonId, item: ItemId) => number): { have: number; need: number } {
  const p = s.people[id], { need } = requestOf(id, p.stage);
  const have = need.kind === "rice" ? s.rice : need.kind === "fish" ? (need.fish === "any" ? FISH_IDS.reduce((t, f) => t + s.fish[f], 0) : s.fish[need.fish]) : need.kind === "near" ? near(id, need.item) : s.did[need.what] - p.mark;
  return { have: Math.max(0, Math.min(need.n, have)), need: need.n };
}
export const needText = (n: Need): string =>
  n.kind === "rice" ? "rice" : n.kind === "fish" ? (n.fish === "any" ? "any fish" : FISH[n.fish].name.toLowerCase()) : n.kind === "near" ? `${def(n.item).name.toLowerCase()} near home` : n.what === "bell" ? "ring the bell" : "feed the koi";

export const accept = (s: Story, id: PersonId): Story => {
  const { need } = requestOf(id, s.people[id].stage);
  return { ...s, people: { ...s.people, [id]: { ...s.people[id], taken: true, mark: need.kind === "did" ? s.did[need.what] : 0 } } };
};
/** Hand things over and collect the pay. */
export function finish(s: Story, id: PersonId): Story {
  const p = s.people[id], { need, coins } = requestOf(id, p.stage), fish = { ...s.fish };
  if (need.kind === "fish") for (let left = need.n; left > 0; left--) {
    // "Any fish" takes the cheapest one.
    const f = need.fish !== "any" ? need.fish : FISH_IDS.filter((q) => fish[q] > 0).sort((x, y) => FISH[x].value - FISH[y].value)[0];
    fish[f]--;
  }
  return { ...s, fish, rice: s.rice - (need.kind === "rice" ? need.n : 0), coins: s.coins + coins, people: { ...s.people, [id]: { stage: p.stage + 1, taken: false, mark: 0 } } };
}
/** Sell what no open request needs. */
export function sale(s: Story): { story: Story; earned: number; count: number } {
  const keep = each(FISH_IDS, () => 0);
  let rice = 0, any = 0, earned = 0, count = 0;
  for (const id of PERSON_IDS) if (s.people[id].taken) {
    const { need } = requestOf(id, s.people[id].stage);
    if (need.kind === "rice") rice += need.n; else if (need.kind === "fish") { if (need.fish === "any") any += need.n; else keep[need.fish] += need.n; }
  }
  const fish = { ...s.fish };
  for (const f of [...FISH_IDS].sort((x, y) => FISH[x].value - FISH[y].value)) {
    let spare = Math.max(0, fish[f] - keep[f]);
    const held = Math.min(spare, any);
    any -= held; spare -= held;
    fish[f] -= spare; earned += spare * FISH[f].value; count += spare;
  }
  const grain = Math.max(0, s.rice - rice);
  return { story: { ...s, fish, rice: s.rice - grain, coins: s.coins + earned + grain * 2 }, earned: earned + grain * 2, count: count + grain };
}

/** What takes the bait here and now. */
export function bite(sea: boolean, hour: number, raining: boolean, roll: number): FishId {
  const night = hour < 5.5 || hour >= 19;
  const pool = FISH_IDS.filter((id) => {
    const f: { where: string; when?: string; rain?: boolean } = FISH[id];
    return (f.where === "sea") === sea && (!f.when || (f.when === "night") === night) && (!f.rain || raining || night);
  });
  let r = roll * pool.reduce((t, id) => t + FISH[id].rare, 0);
  return pool.find((id) => (r -= FISH[id].rare) <= 0) ?? pool[0];
}

const KEY = "pixel-island-story";
export function saveStory(s: Story): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not kept */ }
}
const count = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1e7;
const goodTale = (t: Tale): boolean => [0, 1, 2, 3, 4].includes(t.step) && t.lights.every((p) => PERSON_IDS.includes(p)) && new Set(t.lights).size === t.lights.length
  && (t.step === 4 ? REASON_IDS.includes(t.reason!) : t.reason === null) && [t.base, t.tier, t.caught, t.reaped].every(count);
export function loadStory(): Story {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Story | null;
    // Saves from before the main story existed begin it now, with everything they had.
    if (s) s.tale ??= freshTale();
    const ok = s && s.version === 1 && count(s.coins) && count(s.rice) && FISH_IDS.every((f) => count(s.fish[f])) && s.seen.every((f) => FISH_IDS.includes(f)) && s.owned.every((i) => ITEMS.includes(i))
      && count(s.did.bell) && count(s.did.feed) && PERSON_IDS.every((p) => count(s.people[p].stage) && typeof s.people[p].taken === "boolean" && count(s.people[p].mark)) && goodTale(s.tale);
    return ok ? s : freshStory();
  } catch { return freshStory(); }
}
