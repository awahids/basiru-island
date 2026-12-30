import { hash } from "../art/noise";
import { L } from "../lang";
import { ashOn } from "./ash";
import type { JobId } from "./crew";
import { p } from "./script";
import { SHARED, type Shared } from "./stock";
import type { PersonId, Story } from "./story";
import type { Page } from "./tale";
import { ISLES, LOW, stockNow, type Isle } from "./trade";

/** What the other islands think of this one. They remember who came when something was missing, and come themselves when it is winter here. */
export const FRIEND = 40, SWORN = 75, TERM = 10;
export type Bonds = {
  trust: Record<Isle, number>;
  /** What one of them asks for now: `until` in days of the hands. */
  want: { to: Isle; good: Shared; n: number; got: number; until: number } | null;
  /** The day from which somebody may ask again, and requests met. */ next: number; met: number;
  /** Islands that helped this winter. */ aided: Isle[]; told: string[];
};
export const freshBonds = (): Bonds => ({ trust: { 1: 0, 2: 0, 3: 0, 4: 0 }, want: null, next: 0, met: 0, aided: [], told: [] });
/** Who speaks for an island. */
export const VOICE: Record<Isle, PersonId> = { 1: "goro", 2: "isamu", 3: "salim", 4: "siti" };
const FOLKS: Record<Isle, readonly PersonId[]> = { 1: ["nami", "goro", "ren"], 2: ["isamu"], 3: ["salim"], 4: ["rahman", "udin", "siti"] };
type Now = Pick<Story, "bonds" | "people">;
/** Favours for their people count as well, but only boats make friends. */
export const trustOf = (s: Now, i: Isle): number => Math.min(100, Math.round(s.bonds.trust[i] + Math.min(20, 4 * FOLKS[i].reduce((n, q) => n + s.people[q].stage, 0))));
export const standing = (n: number): string => (n >= SWORN ? L("like family", "seperti keluarga") : n >= FRIEND ? L("friends", "berteman") : n >= 15 ? L("neighbours", "bertetangga") : L("strangers", "belum kenal"));
export const PERK: Record<Isle, string> = { 1: L("Freight costs half", "Ongkos kirim separuh"), 2: L("Boats find their way faster", "Perahu lebih cepat sampai"), 3: L("Fishers bring in more", "Hasil nelayan bertambah"), 4: L("Farmers bring in more", "Hasil petani bertambah") };
export const sworn = (s: Now, i: Isle): boolean => trustOf(s, i) >= SWORN;
export const perks = (s: Now): Partial<Record<JobId, number>> => ({ ...(sworn(s, 3) ? { fisher: 1.2 } : {}), ...(sworn(s, 4) ? { farmer: 1.2 } : {}) });
/** Goods are ashore. Something they had run out of, or had asked for, counts more than something they had anyway. */
export function delivered(b: Bonds, to: Isle, good: Shared, n: number, low: boolean, day: number): { b: Bonds; met: boolean } {
  const w = b.want, asked = w?.to === to && w.good === good, got = asked ? w.got + n : 0, met = asked && got >= w.n;
  return { b: { ...b, trust: { ...b.trust, [to]: Math.min(100, b.trust[to] + n / 10 + (low ? 4 : 0) + (met ? 15 : 0)) }, want: met ? null : asked ? { ...w, got } : w, next: met ? day + 4 : b.next, met: b.met + (met ? 1 : 0) }, met };
}
/** Which islands can be reached, and ask. */
const reach = (s: Story, i: Isle): boolean => (i === 2 ? s.tale.keeps.includes("chart") : i !== 4 || !ashOn(s));
/** A day goes by: a request runs out, or somebody asks for what they have least of. */
export function dawn(s: Story, now: number): { b: Bonds; news: "asks" | "missed" | null } {
  const b = s.bonds, { day } = s.crew;
  if (b.want) return day <= b.want.until ? { b, news: null } : { b: { ...b, want: null, next: day + 5, trust: { ...b.trust, [b.want.to]: /** Family stays family. */ b.told.includes(`sworn${b.want.to}`) ? b.trust[b.want.to] : Math.max(0, b.trust[b.want.to] - 5) } }, news: "missed" };
  if (day < b.next || !s.crew.hands.sailor || !b.told.includes("bond")) return { b, news: null };
  const stock = stockNow(s.trade, now), all = ISLES.filter((i) => reach(s, i)).flatMap((i) => SHARED.map((g) => ({ i, g, has: stock[i][g] }))).sort((x, y) => x.has - y.has), low = all.filter((x) => x.has <= all[0].has + LOW), pick = low[Math.floor(hash(day, 7, 813) * low.length)];
  return { b: { ...b, want: { to: pick.i, good: pick.g, n: s.crew.hands.sailor > 1 ? 30 : 20, got: 0, until: day + TERM } }, news: "asks" };
}
/** How they ask. */
export const ASKS: Record<Isle, string> = {
  1: L("Goro writes: \"Purely as a matter of business. We need {n} {what}. All right, it's not business. {days} days.\"", "Goro menulis: \"Murni urusan dagang. Kami butuh {n} {what}. Baiklah, ini bukan urusan dagang. {days} hari.\""),
  2: L("Isamu's lamp blinks for a long time. Kenji counts along: {n} {what}, within {days} days.", "Lampu Isamu berkedip lama sekali. Kenji ikut menghitung: {n} {what}, dalam {days} hari."),
  3: L("Pak Salim sends a shell with a note inside: \"{n} {what}, if you have it. {days} days. The shell is a present.\"", "Pak Salim mengirim kerang berisi surat: \"{n} {what}, kalau ada. {days} hari. Kerangnya buat kamu.\""),
  4: L("Ina Siti lets you know: \"{n} {what}, within {days} days. I don't ask twice. I'm asking once.\"", "Ina Siti memberi kabar: \"{n} {what}, dalam {days} hari. Aku tidak meminta dua kali. Ini yang pertama.\""),
};
/** Whoever is a friend and has not come yet this winter. */
export const helper = (s: Now): Isle | null => [...ISLES].sort((x, y) => trustOf(s, y) - trustOf(s, x)).find((i) => trustOf(s, i) >= FRIEND && !s.bonds.aided.includes(i)) ?? null;
/** What they bring. */
export const AID: Record<Isle, { food?: number; wood?: number; fish?: number; rice?: number; well?: number }> = { 1: { food: 15, wood: 10 }, 2: { food: 8, well: 5 }, 3: { fish: 16 }, 4: { rice: 20 } };
export const TEXTS = {
  bond: () => [
    p("goro", "I'm here on business, so sit down. You send boats, and they come home with coins. But have you ever asked anybody over there what they need?", "Aku datang untuk urusan dagang, jadi duduklah. Kamu mengirim perahu, dan perahunya pulang membawa koin. Tapi pernahkah kamu bertanya kepada orang di sana, mereka butuh apa?"),
    p("goro", "An island forgets who sold it something. It never forgets who came when the jar was empty. I keep two books, and the second one is thin.", "Sebuah pulau lupa siapa yang pernah menjual kepadanya. Tapi tidak pernah lupa siapa yang datang waktu gentongnya kosong. Aku punya dua buku catatan, dan yang kedua itu tipis."),
    p("goro", "From time to time one of us will ask for something. You'll see it under Island, Harbour. Come when you're asked, and they'll come when it's snowing here.", "Sesekali salah satu dari kami akan meminta sesuatu. Lihat saja di Pulau, Pelabuhan. Datanglah kalau diminta, dan mereka akan datang waktu di sini turun salju."),
  ],
  aid: (s: Now) => {
    const i = helper(s) ?? 1;
    return [
      p(null, "Through the snow comes a boat that nobody was expecting. A lamp in front, and so low in the water that Kenji holds his breath.", "Dari balik salju muncul perahu yang tidak ditunggu siapa pun. Ada lampu di haluan, dan muatannya begitu sarat sampai Kenji menahan napas."),
      { 1: p("goro", "Sacks from the kitchen of the inn, and firewood. It's on the house. I've never said that sentence before. It hurts a little.", "Karung dari dapur penginapan, dan kayu bakar. Gratis. Kalimat itu belum pernah kuucapkan. Agak sakit rasanya."),
        2: p("isamu", "I saw how few lamps were burning here. So I've brought broth. Three hours I sat beside the pot, telling it about Sayo.", "Kulihat sedikit sekali lampu yang menyala di sini. Jadi kubawakan kaldu. Tiga jam aku duduk di samping pancinya, bercerita tentang Sayo."),
        3: p("salim", "Fish, dried over coconut husks! Eat it by the stove, and tell the children that it grew up in the sun.", "Ikan, dikeringkan di atas sabut kelapa! Makan di dekat tungku, dan bilang ke anak-anak bahwa ikan ini besar di bawah matahari."),
        4: p("siti", "Rice, straight out of the barn. My sister wanted to count the bundles. I told her: over there they never counted either.", "Beras, langsung dari lengge. Saudaraku mau menghitung ikatannya. Kubilang: di sana mereka juga tidak pernah menghitung.") }[i],
      p("mika", "I've got a list of what we owe to whom. I'm going to use it for lighting the stove now.", "Aku punya daftar utang kita kepada siapa saja. Sekarang mau kupakai menyalakan tungku."),
    ];
  },
  sworn: (s: Now) => {
    const i = family(s) ?? 1;
    return [
      { 1: p("goro", "I've closed the first book, the one with the debts. Your island isn't in it any more. You're in the thin one now.", "Buku pertama sudah kututup, yang berisi utang. Pulaumu tidak ada lagi di situ. Sekarang kalian di buku yang tipis."),
        2: p("isamu", "I've put a second lamp in my window. The left one is for Sayo. The right one is for all of you, so that you know somebody is counting.", "Di jendelaku ada lampu kedua. Yang kiri untuk Sayo. Yang kanan untuk kalian semua, supaya kalian tahu ada yang menghitung."),
        3: p("salim", "The children have painted your boat on the big stone by the pier. With far too many oars. When they see a sail now, they ask: is it ours?", "Anak-anak melukis perahumu di batu besar dekat dermaga. Dayungnya kebanyakan. Kalau melihat layar, sekarang mereka bertanya: itu perahu kita, bukan?"),
        4: p("siti", "We've cut a notch for you into the beam of the barn, where only family goes. My brother-in-law complained. Then he cut it deeper.", "Kami menoreh tanda untukmu di balok lengge, di tempat yang cuma untuk keluarga. Iparku protes. Lalu dia torehkan lebih dalam.") }[i],
      p(null, "You don't know what to say to that. It doesn't matter. The kettle is on already.", "Kamu tidak tahu harus menjawab apa. Tidak apa-apa. Air tehnya sudah dijerang."),
    ];
  },
  five: () => [
    p(null, "One evening five lights are burning, one on each island, all at the same moment. Nobody arranged it. Everybody says so.", "Suatu malam lima cahaya menyala, satu di tiap pulau, semuanya pada saat yang sama. Tidak ada yang mengatur. Semua orang bilang begitu."),
    p("isamu", "In my day two lights were enough to get through the night. Now it's so bright that I can't sleep. Wonderful.", "Di zamanku dua cahaya cukup untuk melewati malam. Sekarang terangnya sampai aku tidak bisa tidur. Indah sekali."),
    p("sayo", "I only wanted to see the other side of the sea, just once. I didn't know that it had four. And that they'd all come to eat.", "Aku cuma ingin melihat seberang laut, sekali saja. Aku tidak tahu seberangnya ada empat. Dan bahwa semuanya bakal datang makan."),
  ],
} satisfies Record<string, (s: Now) => Page[]>;
/** An island that has become family, and has not said so yet. */
export const family = (s: Now): Isle | null => ISLES.find((i) => sworn(s, i) && !s.bonds.told.includes(`sworn${i}`)) ?? null;
export const goodBonds = (b: Bonds): boolean => !!b && ISLES.every((i) => Number.isFinite(b.trust?.[i]) && b.trust[i] >= 0 && b.trust[i] <= 100) && (b.want === null || (ISLES.includes(b.want.to) && SHARED.includes(b.want.good) && [b.want.n, b.want.got, b.want.until].every(Number.isFinite))) && [b.next, b.met].every((v) => Number.isInteger(v) && v >= 0) && Array.isArray(b.aided) && b.aided.every((i) => ISLES.includes(i)) && Array.isArray(b.told) && b.told.every((x) => typeof x === "string");
