import { hash } from "../art/noise";
import type { Season } from "../art/palette";
import { L, t } from "../lang";
import type { JobId } from "./crew";
import { ask, p } from "./script";
import type { Story } from "./story";
import type { Page } from "./tale";

/** Once everything is told, no year is like the last: each spring brings signs of one danger and one piece of luck, and the choice to prepare or to take the risk. */
type Cost = { food?: number; wood?: number; stone?: number };
type Danger = {
  name: string; season: Season; cost: Cost; omen: Page; ready: string; /** Told when it comes: prepared, and not. */ held: Page; hit: Page;
  /** What it takes at once from whoever is not prepared, as a share, and how many fall ill. */ loss?: { food?: number; wood?: number }; ill?: number;
  /** What the hands get done meanwhile, compared with a good day. */ slow?: Partial<Record<JobId, number>>;
};
export const DANGERS = {
  pests: { name: L("Leafhoppers", "Hama wereng"), season: "autumn", cost: { food: 10 }, slow: { farmer: 0.45 }, ready: L("Raise ducks: they eat everything that hops", "Pelihara bebek: semua yang melompat dimakannya"),
    omen: p("mika", "There's something small and brown on the seedlings, and when I blow, it hops. In my mother's day that meant half a harvest.", "Ada yang kecil dan cokelat di bibit padi, dan kalau kutiup, dia melompat. Di zaman ibuku, itu artinya panen tinggal separuh."),
    held: p("mika", "Forty ducks march through the rice every morning like an inspection. Not one leafhopper dares to look up.", "Empat puluh bebek berbaris masuk sawah tiap pagi seperti sedang inspeksi. Tidak ada satu wereng pun yang berani mendongak."),
    hit: p("mika", "The field is brown before it was ever gold. I'm cutting what's left. Don't say anything nice now.", "Sawahnya cokelat sebelum sempat keemasan. Sisanya kupotong. Jangan bilang yang manis-manis dulu.") },
  storm: { name: L("The great storm", "Badai besar"), season: "autumn", cost: { wood: 14 }, loss: { wood: 0.3, food: 0.15 }, slow: { fisher: 0.7 }, ready: L("Tie down every roof and pull up the boats", "Ikat semua atap dan tarik perahu ke darat"),
    omen: p("jiro", "The knee. Both knees! That's happened to me twice in my life, and after the second time we looked for our kitchen for a week.", "Lututku. Dua-duanya! Seumur hidup baru dua kali begini, dan sesudah yang kedua, seminggu kami mencari dapur."),
    held: p("jiro", "It howled all night and took nothing but my hat. And I'd tied that down as well. A thief, that wind.", "Semalaman anginnya melolong, dan yang dibawa cuma topiku. Padahal itu juga sudah kuikat. Maling, angin itu."),
    hit: p("jiro", "Three roofs, two boats, and the wood pile's in the sea. On the bright side: my knees are splendid.", "Tiga atap, dua perahu, dan tumpukan kayu hanyut ke laut. Sisi baiknya: lututku segar sekali.") },
  drought: { name: L("A dry year", "Tahun kering"), season: "summer", cost: { stone: 12 }, ready: L("Dig the wells deeper and line them with stone", "Perdalam sumur dan lapisi batu"),
    omen: p("yuki", "The swallows are flying high, and the moss on the steps is grey already. Grandmother's calendar says: the frogs keep silent.", "Burung layang-layang terbang tinggi, dan lumut di tangga sudah kelabu. Di penanggalan Nenek tertulis: kodok pada diam."),
    held: p("yuki", "No cloud for weeks. But the wells are deep enough, and in the evening everybody carries one bucket to the fields. It looks like a procession.", "Berminggu-minggu tanpa awan. Tapi sumurnya cukup dalam, dan tiap sore semua orang membawa satu ember ke sawah. Seperti pawai."),
    hit: p("yuki", "The river is a path now. Children walk up it to the lake, and come back disappointed.", "Sungainya sekarang jadi jalan setapak. Anak-anak menyusurinya sampai danau, dan pulang dengan kecewa.") },
  long: { name: L("A long winter", "Musim dingin panjang"), season: "winter", cost: { wood: 16 }, ready: L("Stuff every crack with straw, and stack wood under the eaves", "Sumbat semua celah dengan jerami, dan susun kayu di bawah atap"),
    omen: p("sayo", "The onions have nine skins this year. I've counted them. With seven I knit socks. With nine I begin in spring.", "Bawang tahun ini kulitnya sembilan lapis. Sudah kuhitung. Kalau tujuh, aku merajut kaus kaki. Kalau sembilan, aku mulai sejak musim semi."),
    held: p("sayo", "Twelve days of snow instead of eight. The straw keeps the wind out, and I've finished the last sock. It's for the lantern.", "Dua belas hari salju, bukan delapan. Jeraminya menahan angin, dan kaus kaki terakhir sudah selesai. Itu untuk lentera."),
    hit: p("sayo", "Twelve days, little one, not eight. Come and sit down by the stove. No, closer. We'll have to be clever now.", "Dua belas hari, Cucuku, bukan delapan. Duduk sini dekat tungku. Lebih dekat lagi. Sekarang kita harus pintar-pintar.") },
  fever: { name: L("Fever", "Demam"), season: "summer", cost: { food: 14 }, ill: 7, ready: L("Boil the water, and cook broth ahead", "Rebus air minum, dan siapkan kaldu"),
    omen: p("hamid", "On two ships people were coughing. The harbour master let them go on, politely, but one sneeze stayed here. I heard it.", "Di dua kapal ada yang batuk-batuk. Syahbandar menyuruh mereka lanjut, dengan sopan, tapi satu bersin tertinggal di sini. Aku dengar."),
    held: p("hamid", "Two children with red noses, that was all. Everybody's sick of broth, though. I count that as a cure.", "Dua anak hidungnya merah, cuma itu. Tapi semua orang sudah muak dengan kaldu. Kuanggap itu tanda sembuh."),
    hit: p("hamid", "In every second house somebody is lying down. I go round with the water jug. Come along, two jugs are quicker.", "Di tiap dua rumah ada yang terbaring. Aku keliling membawa kendi air. Ikut, yuk. Dua kendi lebih cepat.") },
  jelly: { name: L("Jellyfish", "Ubur-ubur"), season: "summer", cost: { wood: 10 }, slow: { fisher: 0.35 }, ready: L("Build a fence of stakes in front of the bay", "Pasang pagar pancang di depan teluk"),
    omen: p("kenji", "Out by the reef the water has gone thick. I put the oar in, and it wobbled. The whole sea is coming to visit, and it's got no bones.", "Di dekat karang airnya jadi kental. Dayung kucelupkan, dan dia bergoyang. Seluruh laut mau bertamu, dan tidak punya tulang."),
    held: p("kenji", "They're all hanging in the fence, like washing. The bay is clear. Don't touch the washing.", "Semuanya tersangkut di pagar, seperti jemuran. Teluknya bersih. Jemurannya jangan disentuh."),
    hit: p("kenji", "Every net comes up full. Full of the wrong thing. The fishers have gone home to put vinegar on their arms.", "Tiap jala naik penuh. Penuh yang salah. Para nelayan pulang mengompres tangan dengan cuka.") },
} as const satisfies Record<string, Danger>;
export type DangerId = keyof typeof DANGERS;
type Boon = { name: string; tell: Page; /** Comes at once. */ gift?: { wood?: number; coins?: number; food?: number }; fast?: Partial<Record<JobId, number>>; season?: Season; /** The market pays more. */ market?: true; /** Easier on stoves and jars. */ mild?: true; /** Not in a year of these. */ not?: readonly DangerId[] };
export const BOONS = {
  shoal: { name: L("A silver shoal", "Kawanan ikan perak"), fast: { fisher: 1.7 }, season: "spring", not: ["jelly"], tell: p("jiro", "And something good, so that you don't make that face: herring! The bay looks like a drawer full of spoons.", "Dan kabar baiknya, supaya mukamu tidak begitu: ikan tembang! Teluknya seperti laci penuh sendok.") },
  bumper: { name: L("Heavy ears", "Bulir gemuk"), fast: { farmer: 1.4 }, season: "autumn", not: ["pests", "drought"], tell: p("haru", "But look at the ears! They're so heavy that they lean on one another. Like us after the feast.", "Tapi lihat bulirnya! Berat sekali sampai saling bersandar. Seperti kita sehabis Lebaran.") },
  timber: { name: L("Driftwood", "Kayu hanyut"), gift: { wood: 30 }, tell: p("kenji", "The good news is lying on the beach. A whole raft of logs, and nobody's name on it. I've looked twice. All right, once.", "Kabar baiknya tergeletak di pantai. Satu rakit kayu gelondongan, tanpa nama pemilik. Sudah kuperiksa dua kali. Oke, sekali.") },
  traders: { name: L("Traders", "Musim dagang"), market: true, tell: p("goro", "I bring numbers, and for once they're cheerful. Ships are paying half as much again for everything that keeps. All year.", "Aku membawa angka, dan sekali ini angkanya gembira. Kapal-kapal membayar setengah kali lebih mahal untuk semua yang awet. Sepanjang tahun.") },
  mild: { name: L("A mild winter", "Musim dingin ringan"), mild: true, not: ["long"], tell: p("sayo", "And the bees have built low this year. That means a soft winter. The bees have been wrong only once, and then they apologised.", "Dan lebah tahun ini bersarang rendah. Artinya musim dinginnya lembut. Lebah baru sekali salah, dan waktu itu mereka minta maaf.") },
  singers: { name: L("Ren's tour", "Rombongan Ren"), gift: { coins: 150 }, tell: p("ren", "I sang about this island in nine harbours. People threw coins. I think they wanted me to stop. Here, it's your song as well.", "Aku menyanyikan pulau ini di sembilan pelabuhan. Orang melempar koin. Kurasa supaya aku berhenti. Nih, ini lagumu juga.") },
} as const satisfies Record<string, Boon>;
export type BoonId = keyof typeof BOONS;
const BAD = Object.keys(DANGERS) as DangerId[], GOOD = Object.keys(BOONS) as BoonId[];
const danger = (id: DangerId): Danger => DANGERS[id], boon = (id: BoonId): Boon => BOONS[id];

export type Fate = { /** The spring in which these signs were read; 0 before the first. */ year: number; bad: DangerId | null; good: BoonId | null; ready: boolean; /** It has come. */ struck: boolean; /** Years that went by without harm. */ safe: number };
export const freshFate = (): Fate => ({ year: 0, bad: null, good: null, ready: false, struck: false, safe: 0 });
type Now = Pick<Story, "years" | "fate" | "crew">;

/** What the year brings. The same for the same year, and never the danger of the year before. */
export function signs(year: number): { bad: DangerId; good: BoonId } {
  let bad: DangerId = BAD[0];
  for (let y = 1; y <= year; y++) { const all = BAD.filter((b) => y === 1 || b !== bad); bad = all[Math.floor(hash(y, 3, 811) * all.length)]; }
  const good = GOOD.filter((g) => !boon(g).not?.includes(bad));
  return { bad, good: good[Math.floor(hash(year, 5, 812) * good.length)] };
}
/** A new spring after the story, and nobody has read the signs yet. */
export const unread = (s: Pick<Story, "years" | "fate">): boolean => s.years.at === "end" && s.years.more > s.fate.year;
const affords = (s: Now, c: Cost): boolean => s.crew.food >= (c.food ?? 0) && s.crew.wood >= (c.wood ?? 0) && s.crew.stone >= (c.stone ?? 0);
export const costText = (c: Cost): [("food" | "wood" | "stone"), number][] => (["food", "wood", "stone"] as const).flatMap((k) => (c[k] ? [[k, c[k]!] as ["food", number]] : []));
export function omen(s: Now): Page[] {
  const { bad, good } = signs(Math.max(1, s.years.more)), d = danger(bad), [[what, n]] = costText(d.cost), can = affords(s, d.cost);
  const q = ask("yuki", "So that's how the year begins. What do you want to do about it?", "Jadi begitulah tahun ini dimulai. Mau kamu apakan?", ["risk", "Wait and see. Signs have been wrong before", "Tunggu dan lihat. Tanda-tanda pernah salah"]);
  return [d.omen, boon(good).tell, can ? { ...q, choices: [{ id: "ready", text: t("{what} ({n} {good})", { what: t(d.ready), n, good: t({ food: "Food", wood: "Wood", stone: "Stone" }[what]).toLowerCase() }) }, ...q.choices!] } : p("yuki", "To prepare for it we'd need more in the store than there is. So we'll keep our eyes open, and hope that the signs are wrong.", "Untuk bersiap, isi Gudang tidak cukup. Jadi kita buka mata lebar-lebar, dan berharap tanda-tandanya salah.")];
}
/** The signs were read. */
export function begin(s: Story, choice?: string): Story {
  const { bad, good } = signs(s.years.more), d = danger(bad), { gift } = boon(good), ready = choice === "ready" && affords(s, d.cost), c = ready ? d.cost : {};
  return { ...s, coins: s.coins + (gift?.coins ?? 0), crew: { ...s.crew, food: s.crew.food - (c.food ?? 0), wood: s.crew.wood - (c.wood ?? 0) + (gift?.wood ?? 0), stone: s.crew.stone - (c.stone ?? 0) }, fate: { ...s.fate, year: s.years.more, bad, good, ready, struck: false } };
}
export const strikes = (s: Now, season: Season): boolean => !!s.fate.bad && !s.fate.struck && s.fate.year === s.years.more && danger(s.fate.bad).season === season;
export const strike = (s: Now): Page[] => { const d = danger(s.fate.bad ?? "storm"); return [s.fate.ready ? d.held : d.hit]; };
export function struck(s: Story): Story {
  const d = danger(s.fate.bad ?? "storm"), hurt = !s.fate.ready, loss = hurt ? d.loss : undefined;
  return { ...s, crew: { ...s.crew, food: s.crew.food * (1 - (loss?.food ?? 0)), wood: s.crew.wood * (1 - (loss?.wood ?? 0)) }, life: { ...s.life, ill: s.life.ill + (hurt ? d.ill ?? 0 : 0) }, fate: { ...s.fate, struck: true, safe: s.fate.safe + (hurt ? 0 : 1) } };
}
/** How the hands get on this season. */
export function luck(s: Now, season: Season): Partial<Record<JobId, number>> {
  const { bad, good, ready, year } = s.fate, out: Partial<Record<JobId, number>> = {};
  if (!bad || !good || year !== s.years.more) return out;
  const d = danger(bad), b = boon(good);
  if (!ready && d.season === season) Object.assign(out, d.slow);
  if (b.season === season) for (const [j, v] of Object.entries(b.fast ?? {}) as [JobId, number][]) out[j] = (out[j] ?? 1) * v;
  return out;
}
const now = (s: Now) => s.fate.year === s.years.more;
/** No rain this summer, and wells that are not deep enough for the fields. */
export const barren = (s: Now, season: Season): boolean => now(s) && s.fate.bad === "drought" && !s.fate.ready && season === "summer";
/** Days that the winter lasts, and how much of the usual it takes. */
export const spell = (s: Now): number => (now(s) && s.fate.bad === "long" ? 12 : 8);
export const bite = (s: Now): { food: number; wood: number } => { const mild = now(s) && s.fate.good === "mild" ? 0.7 : 1; return { food: mild, wood: mild * (now(s) && s.fate.bad === "long" && s.fate.ready ? 0.7 : 1) }; };
export const booming = (s: Now): boolean => now(s) && s.fate.good === "traders";
export const goodFate = (f: Fate): boolean => !!f && Number.isInteger(f.year) && f.year >= 0 && (f.bad === null || f.bad in DANGERS) && (f.good === null || f.good in BOONS) && typeof f.ready === "boolean" && typeof f.struck === "boolean" && Number.isInteger(f.safe) && f.safe >= 0;
