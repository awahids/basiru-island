import { L } from "../lang";
import { STEPS, type AshStep } from "./ash";
import type { Season } from "../art/palette";
import { FOUR, FOUR_SEASON, type FourBeat, type FourStep } from "./four";
import { NODE_IDS, NODES, type NodeId } from "./rule";
import type { Story } from "./story";
import { over, SETTING, YEARS, type YearBeat } from "./years";
import type { SceneId } from "./tale";
import type { PageId } from "./living";

/** Moments of the story that can be watched once more, in the order they happen. `since`: from here on it has been seen. */
type Moment = { id: SceneId; name: string; seen(s: Story): boolean };
const tale = (id: SceneId, name: string, seen: Moment["seen"]): Moment => ({ id, name, seen });
const rule = (id: NodeId, name: string): Moment => ({ id: `rule:${id}`, name, seen: ({ rule: r, ash }) => ash.at !== "calm" || !!r.end || (r.on && (r.node ? NODE_IDS.indexOf(r.node) > NODE_IDS.indexOf(id) : true)) });
const ash = (id: string, name: string, after: AshStep): Moment => ({ id: `ash:${id}` as SceneId, name, seen: (s) => STEPS.indexOf(s.ash.at) >= STEPS.indexOf(after) });
const four = (id: string, name: string, after: FourStep): Moment => ({ id: `four:${id}` as SceneId, name, seen: (s) => FOUR.indexOf(s.four.at) >= FOUR.indexOf(after) });
const year = (id: YearBeat, name: string): Moment => ({ id: `year:${id}`, name, seen: (s) => over(s.years, id) });
export const REEL: { part: string; moments: Moment[] }[] = [
  { part: L("Grandmother", "Nenek"), moments: [
    tale("letter", L("The first letter", "Surat pertama"), () => true), tale("welcome", L("Yuki at the shrine", "Yuki di kuil"), (s) => s.tale.step > 1),
    tale("question", L("Four lights", "Empat cahaya"), (s) => s.tale.step > 3), tale("lit", L("The lantern burns", "Lentera menyala"), (s) => s.tale.step > 3),
    tale("view", L("The notebook on the peak", "Buku catatan di puncak"), (s) => s.tale.chapter > 1), tale("nami", L("The lamp on the pier", "Lampu di dermaga"), (s) => s.tale.chapter > 3),
    tale("isamu", L("Isamu", "Isamu"), (s) => s.tale.chapter > 5), tale("relit", L("The second lantern", "Lentera kedua"), (s) => s.tale.chapter > 6), tale("reunion", L("Brother and sister", "Kakak dan adik"), (s) => s.tale.chapter > 7)] },
  { part: L("The year as leader", "Tahun memimpin"), moments: [
    rule("seal", L("The seal", "Stempel pulau")), rule("budget", L("Three are waiting", "Tiga orang menunggu")), rule("tax", L("Seven fishermen", "Tujuh nelayan")), rule("inn", L("Ribbons on the trees", "Pita di pohon")),
    rule("storm", L("The night of the flood", "Malam banjir")), rule("dawn", L("The morning after", "Pagi sesudahnya")), rule("shelter", L("The drum in the dark", "Bedug dalam gelap")), rule("loan", L("Mud, and a pen", "Lumpur dan sebuah pena")), rule("boats", L("Two boats, lashed together", "Dua perahu diikat jadi satu")), rule("beach", L("On the sand", "Di atas pasir")),
    rule("opening", L("Lamps by the cedars", "Lampu di tepi hutan")), rule("theft", L("Twelve sacks", "Dua belas karung")), rule("night", L("Midnight at the store", "Tengah malam di gudang")), rule("hall", L("Before everyone", "Di depan semua orang")), rule("rival", L("The song of your year", "Lagu tentang tahunmu")), rule("count", L("Forty-one votes", "Empat puluh satu suara"))] },
  { part: L("The ash year", "Tahun Abu"), moments: [
    ash("signal", L("Three times dark", "Tiga kali padam"), "salim"), ash("smoke", L("The second sunrise", "Matahari terbit kedua"), "rahman"), ash("noon", L("Dark at noon", "Gelap di tengah hari"), "load"), ash("board", L("The loaded boat", "Perahu bermuatan"), "isamu"), ash("shore", L("The grey shore", "Pantai kelabu"), "palace"),
    ash("udin", L("Udin on the mountain road", "Udin di jalan gunung"), "barn"), ash("kin", L("Two of the same", "Dua yang serupa"), "feed"), ash("exodus", L("Nineteen boats", "Sembilan belas perahu"), "feed"), ash("winter", L("One pot for all", "Satu panci untuk semua"), "spring"), ash("song", L("The other half of the song", "Separuh lagu yang lain"), "spring"),
    ash("thaw", L("A shadow on the wall", "Bayangan di dinding"), "ask"), ash("wax", L("Three sticks of wax", "Tiga batang lilin"), "raise"), { id: "ash:riku", name: L("The first ship", "Kapal pertama"), seen: (s) => !!s.ash.picks.riku }, ash("gather", L("Everyone comes", "Semua datang"), "letter"), ash("raised", L("The sixth barn", "Lumbung keenam"), "letter"), ash("after", L("The last letter", "Surat terakhir"), "done")] },
  { part: L("Four seasons", "Empat Musim"), moments: [
    four("cloud", L("Samsu under the bench", "Samsu di bawah bangku"), "naya"), four("night", L("A lesson in the dark", "Pelajaran dalam gelap"), "after"), four("deer", L("The last deer", "Rusa terakhir"), "law"), four("edge", L("Seven deer", "Tujuh rusa"), "rice"),
    four("aunt", L("Drums or tea", "Rebana atau teh"), "yes"), four("wed", L("The wedding", "Pernikahan"), "moon"), four("hilal", L("The new moon", "Bulan baru"), "fast"), four("fast", L("Before the first light", "Sebelum fajar"), "table"), four("iftar", L("The long table", "Meja panjang"), "takbir"), four("takbir", L("The last evening", "Malam takbiran"), "eid"), four("eid", L("The feast", "Lebaran"), "done")] },
  { part: L("The years after", "Tahun-tahun sesudahnya"), moments: [
    year("guests", L("Forty guests", "Empat puluh tamu")), year("deed", L("The lowest drawer", "Laci paling bawah")), year("meet", L("Whose beach?", "Pantai siapa?")), year("net", L("Forty windows", "Empat puluh jendela")),
    year("dry", L("No rain", "Tanpa hujan")), year("jars", L("Empty jars", "Gentong kosong")), year("cloths", L("Washing day on the mountain", "Gunung menjemur kain")), year("pray", L("The bare field", "Di tanah lapang")), year("cloud", L("Cloud!", "Awan!")),
    year("bench", L("Who comes after?", "Siapa sesudah ini?")), year("letter", L("A line of your own", "Satu baris milikmu")), year("hand", L("Across the table", "Ke seberang meja")), year("small", L("Is there room?", "Masih muat?")), year("steps", L("Four steps", "Empat langkah")), year("rod", L("Old Jiro's rod", "Pancing Pak Jiro")), year("wood", L("A wood in the way", "Terhalang hutan")), year("boat", L("A boat in the morning", "Perahu pagi")), year("quiet", L("Nothing happens today", "Hari ini tidak terjadi apa-apa"))] },
  { part: L("Winters", "Musim dingin"), moments: [
    tale("life:count", L("Look into the jars", "Melihat isi gentong"), (s) => s.life.at !== "count"), tale("life:first", L("The first snow", "Salju pertama"), (s) => !!s.life.picks.hearth), tale("life:mid", L("Jiro's good hat", "Topi bagus Pak Jiro"), (s) => !!s.life.picks.sea), tale("life:thaw", L("Something is dripping", "Ada yang menetes"), (s) => s.life.at === "done"),
    ...([["nami", L("The page behind the stove", "Halaman di balik tungku")], ["salim", L("Smoke, not flame", "Asap, bukan api")], ["siti", L("The mouse in the margin", "Tikus di tepi halaman")], ["isamu", L("Broth", "Kaldu")]] as [PageId, string][]).map(([id, name]) => tale(`life:page:${id}`, name, (s) => s.life.pages.includes(id))), tale("life:book", L("The empty page", "Halaman kosong"), (s) => s.life.book),
    tale("life:river", L("A dog in the river", "Anjing menyeberang sungai"), (s) => s.water.told.includes("river")), tale("life:gate", L("Who has the crank?", "Siapa pegang engkolnya?"), (s) => !!s.water.key), tale("life:bond", L("Two books", "Dua buku catatan"), (s) => s.bonds.told.includes("bond")), tale("life:five", L("Five lights", "Lima cahaya"), (s) => s.bonds.told.includes("five")), tale("life:flood", L("A carp in the rice jar", "Ikan mas di gentong beras"), (s) => s.water.told.includes("flood"))] },
];
/** The story a moment is told with: the player's own, with something in the places that are still empty. */
export const retold = (s: Story): Story => ({
  ...s, tale: { ...s.tale, reason: s.tale.reason ?? "care", word: s.tale.word ?? "patient" },
  rule: { ...s.rule, on: true, picks: { inn: "terms", storm: "house", boats: "limit", list: "self", theft: "watch", night: "change", ...s.rule.picks }, later: [] },
  ash: { ...s.ash, picks: { udin: "cart", noon: "half", ...s.ash.picks } }, four: { ...s.four, picks: { teacher: "isamu", dark: "truth", ...s.four.picks } }, years: { ...s.years, picks: { told: "self", beach: "share", water: "turns", jars: "half", next: "haru", line: "eat", ...s.years.picks } }, life: { ...s.life, picks: { hearth: "homes", sea: "with", ...s.life.picks } },
});
/** The season a scene plays in, for when it is watched again in another one. Null: it does not matter. */
export function seasonOf(id: SceneId): Season | null {
  const [part, beat] = id.split(":"), last = <T extends string>(all: readonly T[], of: (t: T) => Season | undefined): Season | null => all.slice(0, all.indexOf(beat as T) + 1).map(of).filter(Boolean).at(-1) ?? null;
  if (part === "rule") return last(NODE_IDS, (n) => NODES[n].season);
  if (part === "four") return last(FOUR, (f) => FOUR_SEASON[(f === "quiet" ? "cloud" : f) as FourBeat]);
  if (part === "year") return last(YEARS, (y) => SETTING[y as YearBeat]?.season);
  if (part === "life") return ["first", "mid", "again", "leave", "aid"].includes(beat) ? "winter" : ["thaw", "back"].includes(beat) ? "spring" : beat === "river" ? "summer" : null;
  if (part !== "ash") return null;
  return ["exodus", "winter", "song"].includes(beat) ? "winter" : ["thaw", "said", "seed", "wax", "goro", "rope", "bamboo", "riku", "gather", "raised", "night"].includes(beat) ? "spring" : null;
}
