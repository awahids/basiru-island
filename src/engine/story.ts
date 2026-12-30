import { freshAsh, goodAsh, type Ash } from "./ash";
import { freshFour, goodFour, type Four } from "./four";
import { FISH, FISH_IDS, type FishId } from "../art/fish";
import { hash } from "../art/noise";
import { t } from "../lang";
import { BARNS, PALACE, RACE } from "./world";
import { def, ITEMS, type ItemId } from "../art/registry";
import { freshYears, goodYears, type Years } from "./years";
import { goodLedger, openLedger, type Ledger } from "./stock";
import { freshCrew, goodCrew, type Crew } from "./crew";
import { levelFor, TOP, total } from "./level";
import { freshTrade, goodTrade, type Trade } from "./trade";
import { freshRule, METERS, NODE_IDS, type Rule } from "./rule";
import { freshBonds, goodBonds, type Bonds } from "./bonds";
import { freshFate, goodFate, type Fate } from "./fate";
import { freshWater, goodWater, type Water } from "./water";
import { freshLife, goodLife, type Life } from "./living";
import { freshTale, REASON_IDS, type Tale } from "./tale";

/** The people of the village. `who` picks the outfit; `home` is where they potter about, in tiles. */
export const PEOPLE = {
  yuki: { name: "Yuki", role: "shrine keeper", who: 4, home: { a: 51.4, b: 49.6 } },
  jiro: { name: "Old Jiro", role: "retired fisherman", who: 2, home: { a: 61.6, b: 55.8 } },
  haru: { name: "Haru", role: "gardener", who: 1, home: { a: 81.4, b: 79.2 } },
  mika: { name: "Mika", role: "rice farmer", who: 3, home: { a: 56, b: 85.2 } },
  kenji: { name: "Kenji", role: "boat builder", who: 5, home: { a: 43.8, b: 108.8 } },
  nami: { name: "Nami", role: "noodle cook", who: 6, home: { a: 80.4, b: 159.6 } },
  goro: { name: "Goro", role: "innkeeper and mapmaker", who: 7, home: { a: 72.4, b: 159.6 } },
  ren: { name: "Ren", role: "travelling musician", who: 8, home: { a: 86.4, b: 161 } },
  isamu: { name: "Isamu", role: "lantern keeper", who: 9, home: { a: 149.6, b: 130.6 } },
  sayo: { name: "Sayo", role: "your grandmother", who: 10, home: { a: 47.2, b: 48.8 } },
  /** Comes with the boats from the far reef, if she is let in. */
  aoi: { name: "Aoi", role: "carpenter", who: 11, home: { a: 50.2, b: 105 } },
  salim: { name: "Pak Salim", role: "keeper of Arunika", who: 12, home: { a: 166.8, b: 72.4 } },
  rahman: { name: "Pak Rahman", role: "keeper of the old palace", who: 13, home: { a: PALACE.a + 1.5, b: PALACE.b + 5 } },
  udin: { name: "Udin", role: "buffalo jockey", who: 14, home: { a: RACE.a0 - 1, b: RACE.b - 3.2 } },
  siti: { name: "Ina Siti", role: "keeper of the rice barns", who: 15, home: { a: BARNS.a + 3, b: BARNS.b + 2.4 } },
  /** These two move in when the hamlet becomes a village, and the village a harbour town. */
  laila: { name: "Laila", role: "weaver", who: 22, home: { a: 49.5, b: 82.5 } },
  hamid: { name: "Pak Hamid", role: "keeper of the musala", who: 29, home: { a: 46.2, b: 66.6 } },
  /** Haru's sister. She comes back from the city after the ash year. */
  naya: { name: "Naya", role: "teacher", who: 30, home: { a: 45.8, b: 64.4 } },
  daeng: { name: "Pak Daeng", role: "harbour master", who: 23, home: { a: 37.5, b: 104.5 } },
} as const;
export type PersonId = keyof typeof PEOPLE;
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
/** The four who hold the lights of the first lantern. */
export const KEEPERS: PersonId[] = ["yuki", "jiro", "haru", "mika"];
/** Not cheap: about a month of favours. */
export const BOAT_PRICE = 500;

type Need =
  | { kind: "fish"; fish: FishId | "any"; n: number }
  | { kind: "rice"; n: number }
  /** Things the player put within ten tiles of their home. */
  | { kind: "near"; item: ItemId; n: number }
  | { kind: "did"; what: "bell" | "feed" | "race" | "store"; n: number };
type Request = { need: Need; ask: string; thanks: string; coins: number };

const REQUESTS: Record<PersonId, Request[]> = {
  yuki: [
    { need: { kind: "did", what: "bell", n: 1 }, coins: 10, ask: "Welcome! Would you do something for Pak Hamid? He has hurt his shoulder. Beat the drum at the musala, down the steps and to the west. The whole island tells the time by it.", thanks: "What a deep sound. The birds heard it too." },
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
    { need: { kind: "fish", fish: "tai", n: 1 }, coins: 50, ask: "My sister is getting married! I want a red sea bream for the guests. They bite by day, in the sea.", thanks: "What a beauty. She will be so happy." },
  ],
  kenji: [
    { need: { kind: "fish", fish: "aji", n: 2 }, coins: 26, ask: "I've glue on both hands and nothing in my stomach. Two horse mackerel, if you're out there anyway.", thanks: "Straight from the boat I built. Tastes better." },
    { need: { kind: "near", item: "paperLantern", n: 2 }, coins: 26, ask: "Two paper lanterns by my workplace, so that late boats can find the pier.", thanks: "Now even my cousin could land here." },
    { need: { kind: "fish", fish: "ika", n: 1 }, coins: 40, ask: "A squid. The ink is for drawing plans. The rest is for me.", thanks: "The next boat will be drawn in this." },
  ],
  nami: [
    { need: { kind: "fish", fish: "any", n: 3 }, coins: 30, ask: "The pot's on and the fish isn't in it. Any three will do. The broth forgives everything.", thanks: "In they go. Sit down, you're thin." },
    { need: { kind: "rice", n: 8 }, coins: 40, ask: "I ran out of rice in front of a customer. Eight bundles, quickly, before he tells anyone.", thanks: "This never happened." },
    { need: { kind: "fish", fish: "tai", n: 1 }, coins: 55, ask: "Someone is coming to propose at table two. I want a red sea bream on it. By day, in the sea.", thanks: "She said yes. Then she asked for seconds." },
  ],
  goro: [
    { need: { kind: "near", item: "flowers", n: 3 }, coins: 28, ask: "Guests say the inn looks severe. Three flower patches out front. Nothing cheerful, just flowers.", thanks: "A guest smiled at them. I pretended not to see." },
    { need: { kind: "near", item: "bench", n: 1 }, coins: 24, ask: "People stand about waiting for the boat. One more bench would make it look intentional.", thanks: "Now they sit about. Much better." },
    { need: { kind: "fish", fish: "fugu", n: 1 }, coins: 70, ask: "A pufferfish. I have the licence. I've had it for thirty years and never dared.", thanks: "I shall frame it instead." },
  ],
  ren: [
    { need: { kind: "fish", fish: "ika", n: 1 }, coins: 36, ask: "I'm writing a song about a squid, but I've never met one. Bring me one from the sea?", thanks: "He's quieter than I imagined. That changes the second verse." },
    { need: { kind: "near", item: "sakura", n: 2 }, coins: 34, ask: "I only play under blossom. Two sakura near here and you'll have a concert.", thanks: "Listen. No, listen. That was the wind, but it was in tune." },
    { need: { kind: "rice", n: 5 }, coins: 26, ask: "Songs don't fill you up. I've checked. Five bundles of rice?", thanks: "You are now in the chorus." },
  ],
  isamu: [
    { need: { kind: "rice", n: 6 }, coins: 30, ask: "Is that field by the river still there? Bring me six bundles of its rice. I'd know the smell anywhere.", thanks: "There it is. Mud and sun. That's home." },
    { need: { kind: "fish", fish: "ayu", n: 1 }, coins: 30, ask: "We used to catch ayu under the bridge, my sister and I. One would do. From the river, by day.", thanks: "She always let the small ones go. She thought I didn't notice." },
    { need: { kind: "near", item: "stoneLantern", n: 2 }, coins: 32, ask: "Put two stone lanterns by my path. Not for me. For whoever comes looking for me.", thanks: "I counted the steps. They're in the right place." },
  ],
  sayo: [],
  aoi: [
    { need: { kind: "near", item: "pine", n: 2 }, coins: 30, ask: "Whoever built these doors had never met a door. Bring me some bamboo's worth of shade: two pines near my house will do.", thanks: "Good. Now it smells like a workshop." },
    { need: { kind: "fish", fish: "aji", n: 2 }, coins: 30, ask: "On the reef we ate mackerel on the first cool day of the year. Two would be enough for all of us.", thanks: "Nobody spoke while we ate. That's the highest praise we have." },
    { need: { kind: "rice", n: 4 }, coins: 24, ask: "Four bundles of rice. I'd like to be the one who cooks for the neighbours, this once.", thanks: "They came. All of them. I ran out of bowls." },
  ],
  salim: [
    { need: { kind: "fish", fish: "any", n: 2 }, coins: 28, ask: "Welcome to Arunika! No spring, no field, only grass and wind. Bring me two fish and I'll light the coconut husks.", thanks: "Grilled, with lime and chilli. Eat with your hands. The sea will wash them. And if you like noise, sail east: on Baramaya they race buffalo." },
    { need: { kind: "near", item: "mangrove", n: 3 }, coins: 34, ask: "The waves take a little of the beach every year. Three mangroves near the huts would hold it.", thanks: "In ten years they'll be taller than me. That isn't hard, but still." },
    { need: { kind: "near", item: "bench", n: 1 }, coins: 30, ask: "Guests climb the hill before dawn and come down with weak knees. Could you put a bench near the village?", thanks: "Go up yourself tomorrow. When the sun comes, the whole grass turns gold." },
  ],
  rahman: [
    { need: { kind: "near", item: "palm", n: 3 }, coins: 34, ask: "Two halls, one roof beam each, ninety-nine posts. I count them every morning. Three palms in front would give the old house some shade.", thanks: "Still ninety-nine. And now they have company." },
    { need: { kind: "fish", fish: "tai", n: 1 }, coins: 55, ask: "Guests are coming to the palace, and I have only rice. A red sea bream would save my honour. By day, in the sea.", thanks: "The guests ate first, as they should. I had the head. It's the best part, don't tell them." },
    { need: { kind: "near", item: "bench", n: 1 }, coins: 26, ask: "Old people come here to remember and young people to rest. Both need a bench.", thanks: "They sat down side by side. That's how stories move house." },
  ],
  udin: [
    { need: { kind: "did", what: "race", n: 1 }, coins: 25, ask: "Two buffalo, one board, and you in between! Keep them straight and touch the post at the end. One hit, and I'll call you a jockey.", thanks: "Ha! Look at you. There's mud in your ears." },
    { need: { kind: "fish", fish: "any", n: 3 }, coins: 30, ask: "My buffalo eat before I do. Three fish of any kind, so that I'm not the thinnest one in the stable?", thanks: "I ate two. The cat chose the third." },
    { need: { kind: "did", what: "race", n: 3 }, coins: 60, ask: "Planting time is close, and the whole village wants to watch. Touch the post three times. Slowly is fine. No, it isn't.", thanks: "They were shouting your name. Mostly the right one." },
  ],
  siti: [
    { need: { kind: "did", what: "store", n: 1 }, coins: 20, ask: "What we harvest goes up into the lengge before anyone eats. Bring five bundles and put them in a barn yourself.", thanks: "Now you eat with us in the dry months. That's the rule." },
    { need: { kind: "rice", n: 8 }, coins: 40, ask: "My sister's barn stands empty this year. Eight bundles, and nobody has to know who brought them.", thanks: "She knows. She says thank you by pretending not to." },
    { need: { kind: "did", what: "store", n: 2 }, coins: 36, ask: "Two more loads for the barns. A full roof makes a quiet village.", thanks: "Listen. Not one worried voice." },
  ],
  laila: [
    { need: { kind: "near", item: "flowers", n: 3 }, coins: 30, ask: "I dye my thread with whatever grows outside the door. Outside this door grows nothing. Three flower patches?", thanks: "Red, white and a yellow I have no name for. That one goes in the border." },
    { need: { kind: "near", item: "berugak", n: 1 }, coins: 45, ask: "A loom needs a floor, a roof and people walking past with gossip. Would you build a berugak near my house?", thanks: "Four people sat down before I'd hung up my thread. I'll never be alone or finished again." },
    { need: { kind: "rice", n: 6 }, coins: 34, ask: "Six bundles of rice. I starch the warp with rice water, and then I eat the rest. Nothing is wasted.", thanks: "The next cloth has a small boat in it. That's you. You're the one leaning the wrong way." },
  ],
  hamid: [
    { need: { kind: "near", item: "fox", n: 1 }, coins: 26, ask: "People wash before they pray, and here they queue at the well. One more water jar near the musala would help. You'll find it under Build.", thanks: "Cool, clean, and with a ladle. You've no idea how happy a ladle can make an old man." },
    { need: { kind: "fish", fish: "any", n: 3 }, coins: 28, ask: "The children stay for supper after reading, and they've noticed that I can't cook. Three fish of any kind?", thanks: "They asked if you are coming tomorrow, too. I tried not to take it personally." },
    { need: { kind: "near", item: "paperLantern", n: 2 }, coins: 32, ask: "The way home from evening prayer is dark. Two paper lanterns near the musala, so that people linger and talk?", thanks: "They lingered until ten. Half of this island's quarrels were settled under that lamp." },
  ],
  naya: [
    { need: { kind: "near", item: "bench", n: 2 }, coins: 32, ask: "I've got five children and one step to sit on. Two benches near the musala, please. Low ones. No, any will do, they grow.", thanks: "Now they fight over who sits in front. In the city they fought over who sits at the back." },
    { need: { kind: "fish", fish: "ika", n: 1 }, coins: 44, ask: "A squid, please. For the lesson. We need the ink, and I'd like them to see that a book begins with something slippery.", thanks: "Everybody is blue. They wrote their names on the paper, on the table and on Haru." },
    { need: { kind: "near", item: "flowers", n: 4 }, coins: 30, ask: "We're counting petals tomorrow. Four flower patches near the musala? It's for arithmetic. Mostly.", thanks: "Eight, thirteen, twenty-one. The little ones found it before I'd said a word." },
  ],
  daeng: [
    { need: { kind: "near", item: "paperLantern", n: 3 }, coins: 36, ask: "I have listed what this harbour lacks. The list is long, so we begin with light. Three paper lanterns near my post.", thanks: "Item one: done. You've no idea how rarely I write that." },
    { need: { kind: "fish", fish: "ika", n: 2 }, coins: 70, ask: "A captain wagers that nobody here can catch two squid. I don't wager. I merely wrote his name down. Two squid, please.", thanks: "He paid. He also apologised to the squid. A strange man." },
    { need: { kind: "near", item: "gapura", n: 1 }, coins: 60, ask: "People step off a ship and don't know that they have arrived. A town gate near my post would tell them.", thanks: "A boy walked through it eleven times. I counted him as eleven visitors." },
  ],
};
/** After the written requests each person keeps asking for small things. */
export function requestOf(id: PersonId, stage: number): Request {
  const list = REQUESTS[id];
  if (stage < list.length) return { ...list[stage], ask: t(list[stage].ask), thanks: t(list[stage].thanks) };
  const seed = PERSON_IDS.indexOf(id) * 100 + stage, r = hash(seed, 1, 700);
  if (r < 0.35) {
    const n = 4 + Math.floor(hash(seed, 2, 700) * 6);
    return { need: { kind: "rice", n }, coins: n * 4, ask: t("The rice jar is empty again. Could you bring {n} bundles?", { n }), thanks: t("Dinner is saved.") };
  }
  const fish = FISH_IDS[Math.floor(hash(seed, 3, 700) * FISH_IDS.length)], f = FISH[fish];
  return { need: { kind: "fish", fish, n: 1 }, coins: f.value * 2 + 4, ask: t("I'm in the mood for {fish}. {hint}", { fish: t(f.name).toLowerCase(), hint: hint(fish) }), thanks: t("Just what I wanted!") };
}
export const hint = (id: FishId): string => {
  const f: { where: string; when?: string; rain?: boolean } = FISH[id];
  return t(`It lives in the ${f.where === "sea" ? "sea" : "river and pond"}${f.when ? `, and bites by ${f.when}` : f.rain ? ", and bites in rain or at night" : ""}.`);
};

export type Story = {
  version: 1; coins: number; rice: number;
  fish: Record<FishId, number>;
  /** Kinds caught at least once. */
  seen: FishId[];
  owned: ItemId[];
  /** The boat, once it is paid for, and the pier it waits at. */
  boat: boolean; pier: number;
  did: { bell: number; feed: number; /** Race posts touched. */ race: number; /** Times rice went into a barn. */ store: number; /** Games of congklak won from Old Jiro. */ dakon: number };
  /** `mark` is the count of `did` when a request was taken. */
  people: Record<PersonId, { stage: number; taken: boolean; mark: number }>;
  tale: Tale;
  /** Leading the island. */
  rule: Rule;
  /** Hired hands, the shared store and the public works. */
  crew: Crew;
  /** The ash year, the third part of the story. */
  ash: Ash;
  /** Four seasons, the fourth part. */
  four: Four;
  /** The years after that, the fifth part. */
  years: Years;
  /** Where the things in store came from. */
  from: Ledger;
  /** Boats to the other islands, and what those have left. */
  trade: Trade;
  /** The highest level the island has reached. */
  level: number;
  /** Getting through the winter: jars, stoves, and who is ill. */
  life: Life;
  /** The weir. */
  water: Water;
  /** The signs of this year, once the story is told. */
  fate: Fate;
  /** What the other islands think of this one. */
  bonds: Bonds;
};
const each = <K extends string, V>(keys: readonly K[], make: () => V) => Object.fromEntries(keys.map((k) => [k, make()])) as Record<K, V>;
export const freshStory = (): Story => { const s = blank(); return { ...s, from: openLedger(s) }; };
const blank = (): Omit<Story, "from"> => ({
  version: 1, coins: 0, rice: 0, fish: each(FISH_IDS, () => 0), seen: [], owned: [], boat: false, pier: 0, did: { bell: 0, feed: 0, race: 0, store: 0, dakon: 0 }, people: each(PERSON_IDS, () => ({ stage: 0, taken: false, mark: 0 })), tale: freshTale(), rule: freshRule(), crew: freshCrew(), ash: freshAsh(), four: freshFour(), years: freshYears(), trade: freshTrade(), level: 1, life: freshLife(), water: freshWater(), fate: freshFate(), bonds: freshBonds(),
});

/** How far a request is. `near` counts come from the island itself. */
export function progress(s: Story, id: PersonId, near: (id: PersonId, item: ItemId) => number): { have: number; need: number } {
  const p = s.people[id], { need } = requestOf(id, p.stage);
  const have = need.kind === "rice" ? s.rice : need.kind === "fish" ? (need.fish === "any" ? FISH_IDS.reduce((t, f) => t + s.fish[f], 0) : s.fish[need.fish]) : need.kind === "near" ? near(id, need.item) : s.did[need.what] - p.mark;
  return { have: Math.max(0, Math.min(need.n, have)), need: need.n };
}
export const needText = (n: Need): string =>
  n.kind === "rice" ? t("rice") : n.kind === "fish" ? (n.fish === "any" ? t("any fish") : t(FISH[n.fish].name).toLowerCase()) : n.kind === "near" ? t("{thing} within ten tiles of home", { thing: t(def(n.item).name).toLowerCase() }) : t({ bell: "beat the drum", feed: "feed the koi", race: "touch the race post", store: "rice stored" }[n.what]);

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
/** `rate`: what the market here pays for fish, compared with home. */
export function sale(s: Story, rate = 1): { story: Story; earned: number; count: number } {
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
    fish[f] -= spare; earned += Math.round(spare * FISH[f].value * rate); count += spare;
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
  && (t.step === 4 ? REASON_IDS.includes(t.reason!) : t.reason === null) && [t.base, t.tier, t.caught, t.reaped, t.told].every(count) && count(t.chapter) && t.chapter <= 8 && (t.chapter > 0) === (t.step === 4)
  && Array.isArray(t.keeps) && (t.word === null || ["honest", "gentle", "patient"].includes(t.word));
const goodRule = (r: Rule): boolean => METERS.every((m) => count(r[m]) && r[m] <= 100) && (r.node === null || NODE_IDS.includes(r.node)) && (r.node === null) === (r.end !== null) && (r.end === null || ["again", "lost", "rich", "council"].includes(r.end))
  && typeof r.on === "boolean" && Number.isInteger(r.honest) && typeof r.picks === "object" && r.low.every((m) => METERS.includes(m)) && count(r.votes) && count(r.term) && r.later.every((l) => NODE_IDS.includes(l.at) && typeof l.echo === "string" && METERS.every((m) => Number.isFinite(l.d[m] ?? 0)));
export function loadStory(): Story {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Story | null;
    // Saves from before the main story existed begin it now, with everything they had.
    // The same goes for people and places added since.
    if (s) {
      const fresh = freshStory();
      s.tale = { ...fresh.tale, ...s.tale };
      s.people = { ...fresh.people, ...s.people };
      s.rule = { ...fresh.rule, ...s.rule };
      s.did = { ...fresh.did, ...s.did };
      s.crew = { ...fresh.crew, ...s.crew, hands: { ...fresh.crew.hands, ...s.crew?.hands }, skill: { ...fresh.crew.skill, ...s.crew?.skill }, /** Whoever was hired before there were tools brings their own. */ tools: s.crew?.tools ? { ...fresh.crew.tools, ...s.crew.tools } : { ...fresh.crew.hands, ...s.crew?.hands }, wear: { ...fresh.crew.wear, ...s.crew?.wear } };
      s.ash = { ...fresh.ash, ...s.ash };
      s.four = { ...fresh.four, ...s.four };
      s.from ??= openLedger(s);
      s.years = { ...fresh.years, ...s.years };
      // An island from before the winters counted gets one that only warns.
      s.life = s.life ? { ...fresh.life, ...s.life, jars: { ...fresh.life.jars, ...s.life.jars } } : { ...fresh.life, spared: s.rule.on };
      s.bonds = { ...fresh.bonds, ...s.bonds, trust: { ...fresh.bonds.trust, ...s.bonds?.trust } };
      s.fate = { ...fresh.fate, ...s.fate };
      s.water = { ...fresh.water, ...s.water };
      if (!goodTrade(s.trade)) s.trade = fresh.trade;
      if (!(Number.isInteger(s.level) && s.level > 0 && s.level <= TOP)) s.level = levelFor(total(s));
      if (s.four.at === "done") s.ash.back = true;
      // Leading once meant the same year again and again. Whoever was in a second one has it behind them.
      if (s.rule.term > 1) s.rule = s.rule.node ? { ...s.rule, node: null, end: "again", votes: Math.max(21, s.rule.votes), later: [] } : s.rule;
      s.boat ??= false; s.pier ??= 0;
      if (s.tale.step === 4) s.tale.chapter ||= 1;
      // Whoever had the boat before the notebook asked for one was stuck at buying it.
      if (s.boat && s.tale.chapter === 2) s.tale.chapter = 3;
    }
    const ok = s && s.version === 1 && count(s.coins) && count(s.rice) && FISH_IDS.every((f) => count(s.fish[f])) && s.seen.every((f) => FISH_IDS.includes(f)) && s.owned.every((i) => ITEMS.includes(i))
      && Object.values(s.did).every(count) && PERSON_IDS.every((p) => count(s.people[p].stage) && typeof s.people[p].taken === "boolean" && count(s.people[p].mark)) && typeof s.boat === "boolean" && [0, 1, 2, 3, 4].includes(s.pier) && goodTale(s.tale) && goodRule(s.rule) && goodCrew(s.crew) && goodAsh(s.ash) && goodFour(s.four) && goodLedger(s.from) && goodYears(s.years) && goodLife(s.life) && goodWater(s.water) && goodFate(s.fate) && goodBonds(s.bonds);
    if (ok) return s;
    // A save that is not understood is put aside, not lost.
    if (s) localStorage.setItem(`${KEY}-refused`, JSON.stringify(s));
    return freshStory();
  } catch { return freshStory(); }
}
