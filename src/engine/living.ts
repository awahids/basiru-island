import type { Season } from "../art/palette";
import { L } from "../lang";
import { ashOn, gloom } from "./ash";
import { headcount, JOB_IDS, room, workday, type Crew, type Site } from "./crew";
import { change, type Meter } from "./rule";
import { ask, one, p } from "./script";
import type { PersonId, Story } from "./story";
import type { Page } from "./tale";
import { AID, family, helper, sworn, TEXTS } from "./bonds";
import { ISLES } from "./trade";
import { begin, bite, omen, spell, strike, strikes, struck, unread } from "./fate";
import { dammed, tide, type Water } from "./water";

/** Getting through the winter: everybody eats from the store, stoves want wood, fresh food goes bad, and what is dried or pounded keeps. Nobody dies of it. People fall ill, stay in bed, and in the end move away until it is warm. */
/** What keeps. Ketupat feeds two. */
export const JARS = ["fish", "rice", "ketupat"] as const;
export type Jar = (typeof JARS)[number];
export const FEEDS: Record<Jar, number> = { fish: 1, rice: 1, ketupat: 2 };
/** The four pages of Grandmother's cookbook, and who has them. */
export const PAGES = ["nami", "salim", "siti", "isamu"] as const satisfies readonly PersonId[];
export type PageId = (typeof PAGES)[number];
const STEPS = ["count", "first", "mid", "thaw", "done"] as const;
type Step = (typeof STEPS)[number];
export type Life = {
  at: Step; picks: { hearth?: string; sea?: string };
  jars: Record<Jar, number>;
  /** People in bed, days in a row on which something was missing, people who moved away until spring, and the most who were ill at once this winter. */
  ill: number; short: number; gone: number; worst: number;
  /** The day of the winter, 0 outside of it, and the winters that are over. */
  cold: number; winters: number;
  /** An island from before these rules: its first winter only warns. */
  spared: boolean;
  pages: PageId[]; /** The book is whole again. */ book: boolean;
  /** Racks used today. */ dried: number;
  /** Told this winter: how to heat, and that somebody left. */ asked: boolean; left: boolean;
};
export const freshLife = (): Life => ({ at: "count", picks: {}, jars: { fish: 0, rice: 0, ketupat: 0 }, ill: 0, short: 0, gone: 0, worst: 0, cold: 0, winters: 0, spared: false, pages: [], book: false, dried: 0, asked: false, left: false });
type Now = Pick<Story, "rule" | "ash" | "crew" | "life" | "water" | "years" | "fate" | "bonds" | "people" | "tale" | "trade">;

/** The store feeds everybody from the day the player leads. The ash year has a winter of its own. */
export const living = (s: Pick<Story, "rule" | "ash">): boolean => s.rule.on && !ashOn(s) && gloom(s.ash) === 0;
/** The sea is rough and nothing grows. A winter that a story holds on to does not get longer than this. */
export const bitter = (s: Now, season: Season): boolean => living(s) && season === "winter" && s.life.cold <= spell(s);
/** What all houses together use up in a day. The first winter is half as hard, and until the fourth each one is a little harder. */
export function needs(s: Now, season: Season): { food: number; wood: number } {
  const { rank } = s.crew, { life } = s, cold = bitter(s, season), mild = [0.5, 1, 1.25][life.winters] ?? 1.5, few = 1 - life.gone / 41, year = bite(s);
  // Hands have families too.
  const n = headcount(s.crew);
  return cold ? { food: (4 + 2 * rank + n / 2) * mild * few * year.food, wood: (3 + rank + n / 4) * mild * year.wood * (life.picks.hearth === "hall" ? 0.6 : 1) } : { food: (1 + rank + n / 4) * Math.min(1, mild) * few, wood: 0 };
}
/** How much of each fits into the jars. */
export const jarRoom = (site: Site): number => (room(site) > 40 ? 80 : 30);
export const kept = (l: Life): number => JARS.reduce((n, j) => n + l.jars[j] * FEEDS[j], 0);
/** Take food for `n`: fresh first, then what keeps longest last. */
function eat(s: Story, n: number): { s: Story; lack: number } {
  const fresh = Math.min(s.crew.food, n), jars = { ...s.life.jars };
  let lack = n - fresh;
  for (const j of ["ketupat", "fish", "rice"] as const) { const k = Math.min(jars[j], lack / FEEDS[j]); jars[j] -= k; lack -= k * FEEDS[j]; }
  return { s: { ...s, crew: { ...s.crew, food: s.crew.food - fresh }, life: { ...s.life, jars } }, lack: lack < 1e-6 ? 0 : lack };
}
/** Hands who stay in bed: half of those who are ill work for you. */
export const abed = (s: Pick<Story, "crew" | "life">): number => Math.min(headcount(s.crew), Math.ceil(s.life.ill / 2));
/** The hands without `n` of them, from the largest groups. Sailors at sea do not fall ill. */
function without(hands: Crew["hands"], n: number): Crew["hands"] {
  const h = { ...hands };
  for (; n > 0; n--) { const j = JOB_IDS.filter((x) => x !== "sailor").sort((x, y) => h[y] - h[x])[0]; if (!h[j]) break; h[j]--; }
  return h;
}
export type LifeNews = "cold" | "hungry" | "ill" | "left" | "over" | "flood";
/** The weather of a day: rain, and a year in which none falls. */
export type Sky = { rain: boolean; parched: boolean };
/** One day for the hands and for everybody. */
export function day(from: Story, site: Site, sky: Sky = { rain: false, parched: false }): { s: Story; notes: ReturnType<typeof workday>["notes"]; news: LifeNews[] } {
  let s = from;
  const news: LifeNews[] = [], on = living(s);
  // The hands eat from the same jars.
  if (on && s.crew.food < headcount(s.crew)) { const n = Math.min(kept(s.life), headcount(s.crew) - s.crew.food), r = eat({ ...s, crew: { ...s.crew, food: 0 } }, n); s = { ...r.s, crew: { ...s.crew, food: s.crew.food + n } }; }
  const { hands } = s.crew, w = workday(on ? { ...s.crew, hands: without(hands, abed(s)) } : s.crew, s.coins, site);
  s = { ...s, coins: w.coins, crew: { ...w.crew, hands } };
  if (!on) return { s, notes: w.notes, news };
  const { season } = site, winter = season === "winter";
  const river = tide(s, site, sky.rain, sky.parched);
  s = river.s;
  if (river.flood) { news.push("flood"); s = { ...s, rule: change(s.rule, { joy: -4 }) }; } else if (river.wells && s.rule.joy < 70) s = { ...s, rule: change(s.rule, { joy: 1 }) };
  let life: Life = { ...s.life, dried: 0 };
  if (winter) life.cold++;
  else if (life.cold) { life = { ...life, cold: 0, winters: life.winters + 1, short: 0, asked: false }; news.push("over"); s = { ...s, bonds: { ...s.bonds, aided: [] } }; }
  // Fresh food goes bad, slower in a good storehouse, and not at all in the frost.
  const food = winter ? s.crew.food : s.crew.food * (site.up.includes("granary") ? 0.985 : 0.97), need = needs({ ...s, life }, season), r = eat({ ...s, life, crew: { ...s.crew, food } }, need.food), burnt = Math.min(r.s.crew.wood, need.wood);
  s = { ...r.s, crew: { ...r.s.crew, wood: r.s.crew.wood - burnt } };
  life = { ...s.life };
  const hungry = r.lack > 0, freezing = need.wood - burnt > 1e-6, spared = life.spared && !life.winters;
  if (hungry) news.push("hungry");
  if (freezing) news.push("cold");
  if ((hungry || freezing) && !spared) {
    life.short++;
    // Around one fire nobody is lonely, and everybody coughs. Outside of winter people only grumble.
    if (winter) { life.ill = Math.min(14, life.ill + (hungry && freezing ? 2 : 1) + (life.picks.hearth === "hall" ? 1 : 0)); news.push("ill"); }
    if (winter && life.winters && life.short > 3 && life.ill > 4 && life.gone < 10) { life.gone += 2; news.push("left"); }
    s = { ...s, rule: change(s.rule, { food: -4, joy: news.includes("left") ? -5 : -2 }) };
  } else if (!hungry && !freezing) {
    life.short = 0;
    if (s.rule.food < 50) s = { ...s, rule: change(s.rule, { food: 1 }) };
  }
  // In bed until they are warm and fed; the clinic helps, and so does the spring.
  if (!winter || !(hungry || freezing)) life.ill = Math.max(0, life.ill - (!winter || s.rule.picks.budget === "clinic" ? 2 : 1) - (river.wells ? 1 : 0));
  life.worst = Math.max(life.worst, life.ill);
  return { s: { ...s, life }, notes: w.notes, news };
}
/** For how many days of winter food and wood would do, if everybody goes on working as now. During winter: of the days that are left. */
export function outlook(s: Story, site: Site): { food: number; wood: number; of: number } {
  const of = site.season === "winter" ? Math.max(0, spell(s) - s.life.cold) : spell(s), out = { food: of, wood: of, of }, icy: Site = { ...site, season: "winter", hard: true };
  let now: Story = { ...s, life: { ...s.life, spared: false } };
  for (let d = 0; d < of; d++) { const r = day(now, icy); if (out.food === of && r.news.includes("hungry")) out.food = d; if (out.wood === of && r.news.includes("cold")) out.wood = d; now = r.s; }
  return out;
}

// --- the kitchen --------------------------------------------------------------------------------------------
export const COOKS = ["dry", "pound", "plait", "broth"] as const;
export type Cook = (typeof COOKS)[number];
/** What it takes, and what comes of it. A page of the cookbook makes it better, or teaches it. */
export function recipe(c: Cook, l: Life): { food?: number; grain?: number; rice?: number; wood?: number; jar?: Jar; n: number; /** The page that is still missing. */ page?: PageId } {
  const more = l.book ? 1 : 0, has = (q: PageId) => l.pages.includes(q);
  if (c === "dry") return { food: 10, wood: 1, jar: "fish", n: (has("salim") ? 10 : 8) + more };
  if (c === "pound") return { grain: 5, jar: "rice", n: (has("siti") ? 7 : 5) + more };
  if (c === "plait") return { rice: 4, wood: 1, jar: "ketupat", n: 4 + more, page: has("nami") ? undefined : "nami" };
  return { food: 4, wood: 1, n: 2 + more, page: has("isamu") ? undefined : "isamu" };
}
/** Why this cannot be cooked now, or null. */
export function hitch(s: Story, c: Cook, site: Site, racks: number, wet: boolean): string | null {
  const r = recipe(c, s.life);
  if (r.page) return L("A page of the cookbook is missing", "Satu halaman buku masak masih hilang");
  if (c === "dry" && !racks) return L("Build a drying rack first. It is under Build, Decor", "Bangun para-para jemur dulu. Ada di Bangun, Hiasan");
  if (c === "dry" && wet) return L("Nothing dries in this weather", "Tidak ada yang kering di cuaca begini");
  if (c === "dry" && s.life.dried >= racks) return L("Every rack is full until tomorrow", "Semua para-para penuh sampai besok");
  if (c === "broth" && s.life.ill < 1) return L("Nobody is ill", "Tidak ada yang sakit");
  if (s.crew.food < (r.food ?? 0)) return L("Not enough food in the store", "Pangan di Gudang kurang");
  if (s.rice < (r.grain ?? 0)) return L("Not enough rice in your bag. Cut some in autumn", "Padi di tasmu kurang. Panen di musim gugur");
  if (s.life.jars.rice < (r.rice ?? 0)) return L("Not enough pounded rice", "Beras kurang");
  if (s.crew.wood < (r.wood ?? 0)) return L("Not enough wood in the store", "Kayu di Gudang kurang");
  return r.jar && s.life.jars[r.jar] + r.n > jarRoom(site) ? L("The jars are full", "Gentongnya penuh") : null;
}
export function cook(s: Story, c: Cook): Story {
  const r = recipe(c, s.life), jars = { ...s.life.jars };
  jars.rice -= r.rice ?? 0;
  if (r.jar) jars[r.jar] += r.n;
  return { ...s, rice: s.rice - (r.grain ?? 0), crew: { ...s.crew, food: s.crew.food - (r.food ?? 0), wood: s.crew.wood - (r.wood ?? 0) }, life: { ...s.life, jars, ill: c === "broth" ? Math.max(0, s.life.ill - r.n) : s.life.ill, dried: s.life.dried + (c === "dry" ? 1 : 0) } };
}
/** What ten of it fetch on the market here. More than the fresh food that went in, but never enough to live from buying and drying. */
export const jarPrice = (j: Jar, site: Site, boom = false): number => Math.floor({ fish: 20, rice: 28, ketupat: 56 }[j] * (boom ? 1.5 : 1) * (site.up.includes("market") ? 1.5 : 1));

// --- the story ----------------------------------------------------------------------------------------------
export const LIFE_SCENES = ["count", "first", "mid", "thaw", "again", "leave", "back", "page:nami", "page:salim", "page:siti", "page:isamu", "book", "river", "gate", "flood", "omen", "strike", "bond", "aid", "sworn", "five"] as const;
export type LifeScene = `life:${(typeof LIFE_SCENES)[number]}`;
const reefed = (s: Pick<Story, "rule">): boolean => s.rule.picks.boats === "all" || s.rule.picks.boats === "limit";
const heat = (): Page => ask("yuki", "Wood for every stove, or one big fire for everybody? You've got the seal.", "Kayu untuk tiap tungku, atau satu api besar untuk semua? Stempelnya ada padamu.",
  ["homes", "Every house keeps its own fire", "Tiap rumah menyalakan apinya sendiri"], ["hall", "One big fire: less wood, but whoever coughs coughs on all", "Satu api besar: kayu lebih hemat, tapi satu batuk, semua tertular"]);
const TEXT: Record<(typeof LIFE_SCENES)[number], (s: Now) => Page[]> = {
  count: () => [
    p("mika", "Come and look into the jars with me. No, right in. What do you see?", "Sini, lihat isi gentong bersamaku. Jangan cuma melongok, masukkan kepalamu. Kelihatan apa?"),
    p("mika", "The bottom. Until now every house got through the winter on its own luck. You've got the seal, so from today everybody eats from the store.", "Dasarnya. Selama ini tiap rumah melewati musim dingin dengan untung-untungan. Sekarang stempel ada padamu, jadi mulai hari ini semua makan dari Gudang."),
    p("mika", "In winter the sea is wild, nothing grows, and every stove wants wood. Eight days. I count them each year, and I've never once liked the number.", "Musim dingin lautnya ganas, tidak ada yang tumbuh, dan tiap tungku minta kayu. Delapan hari. Tiap tahun kuhitung, dan tidak sekali pun aku suka angkanya."),
    p("mika", "Fresh food goes bad. What's dried or pounded stays. Your grandmother had a cookbook for that. She tore out four pages and gave them away, one on each island. Ask her why one day. I did. She laughed.", "Pangan segar bisa busuk. Yang dijemur atau ditumbuk awet. Nenekmu punya buku masak soal itu. Empat halamannya dia sobek dan dibagikan, satu di tiap pulau. Kapan-kapan tanya kenapa. Aku pernah. Dia cuma tertawa."),
  ],
  first: (s) => [
    p(null, "In the night it snows. In the morning the island is so quiet that you can hear somebody three houses away putting down a spoon.", "Malam itu turun salju. Paginya pulau begitu sunyi sampai terdengar orang meletakkan sendok, tiga rumah dari sini."),
    p("haru", "I've pushed Grandma's bed next to the stove. And burned the crooked chair. We never liked it. The other three we do like, so please think of something.", "Ranjang Nenek sudah kudorong ke dekat tungku. Kursi yang miring sudah kubakar. Kami memang tidak pernah suka. Yang tiga lagi kami suka, jadi tolong pikirkan sesuatu."),
    reefed(s) ? p("aoi", "On the reef we had eleven stoves and one roof that didn't leak. In the last winter all of us slept under that one. I know forty people by their snoring.", "Di karang kami punya sebelas tungku dan satu atap yang tidak bocor. Musim dingin terakhir kami semua tidur di bawah atap itu. Empat puluh orang kukenal dari dengkurnya.")
      : p("jiro", "In the great winter we all lay around one fire, the whole village. I was eight. I know people to this day only by their snoring.", "Waktu musim dingin besar dulu, sekampung tidur mengelilingi satu api. Umurku delapan. Sampai sekarang ada orang yang cuma kukenal dari dengkurnya."),
    heat(),
  ],
  mid: () => [
    p(null, "The fourth day. The sea is grey like the lid of a pot. At the end of the pier stands Old Jiro, with his rod and his good hat.", "Hari keempat. Laut kelabu seperti tutup panci. Di ujung dermaga berdiri Pak Jiro, membawa pancing dan memakai topi bagusnya."),
    p("jiro", "When it snows they stand deep and bite like fools. My father brought home a whole basket on such a day. He talked about it all his life. A long life, mind you.", "Kalau turun salju, ikan berkumpul di dasar dan menyambar seperti orang bodoh. Bapakku pernah pulang membawa sekeranjang penuh di hari seperti ini. Seumur hidup itu saja ceritanya. Umurnya panjang, ingat itu."),
    p("haru", "He's over seventy! There's ice on the boat! Say something!", "Umurnya tujuh puluh lebih! Perahunya berlapis es! Kamu bilang sesuatu, dong!"),
    ask("jiro", "Well? You've got the seal. I've got the hat on already.", "Jadi? Stempelnya ada padamu. Topiku sudah terpasang.",
      ["go", "Go. But be back before dark", "Pergilah. Tapi pulang sebelum gelap"], ["with", "Not alone. I'll row", "Jangan sendirian. Aku yang mendayung"], ["stay", "No. Nobody goes out today", "Tidak. Hari ini tidak ada yang melaut"]),
  ],
  thaw: ({ life }) => [
    p(null, "One morning something is dripping. It's the roof of the eating house, and everybody comes outside to listen.", "Suatu pagi ada yang menetes. Ternyata atap warung makan, dan semua orang keluar untuk mendengarkan."),
    ...(life.picks.sea ? [one(life.picks.sea, {
      go: p("jiro", "A basket full, and a cough you could hear on Harbor Isle. It was worth it. Don't tell Haru I said so. She's holding the soup.", "Sekeranjang penuh, dan batuk yang terdengar sampai Pulau Bandar. Sepadan. Jangan bilang Haru aku ngomong begitu. Supnya dia yang pegang."),
      with: p("jiro", "You row like your grandmother: in circles, and with a lot of opinions. But we came home with fish. I'll be telling that for years, so you'd better get used to it.", "Kamu mendayung persis nenekmu: berputar-putar, sambil banyak berpendapat. Tapi kita pulang bawa ikan. Ini akan kuceritakan bertahun-tahun, jadi biasakan saja."),
      stay: p("jiro", "I was cross with you for three days. On the fourth I saw the ice drift past, as big as a house, just where I'd have been sitting. I'm still cross. A little.", "Tiga hari aku kesal padamu. Hari keempat kulihat bongkahan es sebesar rumah hanyut, persis di tempat aku mestinya duduk. Aku masih kesal. Sedikit."),
    })] : []),
    life.worst > 6 ? p("mika", "There were days with half a bowl. Nobody said a word about it. I've written every one of them down, so that we remember them in autumn, when we're full.", "Ada hari-hari yang mangkuknya cuma separuh. Tidak ada yang mengeluh. Semuanya kucatat, supaya kita ingat di musim gugur, waktu perut sedang kenyang.")
      : life.worst > 0 ? p("mika", "A few coughs, a few cold feet, and the jars down to the last hand's breadth. That's what I call exactly right. I didn't sleep once, but exactly right.", "Ada yang batuk, ada yang kakinya dingin, dan isi gentong tinggal sejengkal. Itu namanya pas. Aku tidak tidur sekali pun, tapi pas.")
        : p("mika", "Nobody ill, and there's still something in the jars. I've counted twice. I don't know what to do with my hands now.", "Tidak ada yang sakit, dan gentong masih berisi. Sudah kuhitung dua kali. Sekarang tanganku bingung mau mengerjakan apa."),
    life.picks.hearth === "hall" ? p("haru", "Grandma's sitting outside again. She says it was lovely by the big fire, and next year she wants the place far away from Kenji. He sings in his sleep.", "Nenek sudah duduk di luar lagi. Katanya enak di dekat api besar, tapi tahun depan dia minta tempat yang jauh dari Kenji. Orang itu menyanyi waktu tidur.")
      : p("haru", "Grandma's sitting outside again. All three chairs are still there. She's counted them, every evening, out loud, looking at me.", "Nenek sudah duduk di luar lagi. Ketiga kursinya masih ada. Tiap malam dia hitung, keras-keras, sambil memandangku."),
    p("mika", "And now the good news: it's only three seasons until the next one.", "Dan sekarang kabar baiknya: tinggal tiga musim lagi sampai musim dingin berikutnya."),
  ],
  again: () => [p("mika", "Snow. I'm not saying anything. I'm only looking at the jars, and then at you.", "Salju. Aku tidak bilang apa-apa. Aku cuma melihat gentong, lalu melihat kamu."), heat()],
  leave: () => [
    p(null, "Before sunrise a boat is lying at the pier. Two bags, a pot, a child who's still asleep. They had hoped that nobody would see it.", "Sebelum matahari terbit, ada perahu di dermaga. Dua tas, satu panci, satu anak yang masih tidur. Mereka berharap tidak ada yang melihat."),
    p("kenji", "They've got a sister on Harbor Isle, and she's got a full jar. They asked me not to wake you. So I woke you.", "Mereka punya saudara di Pulau Bandar, dan gentongnya penuh. Mereka minta aku tidak membangunkanmu. Jadi kubangunkan."),
    p(null, "The woman presses the key of her house into your hand. \"Until it's warm,\" she says. \"Air the rooms now and then.\" Then she looks straight ahead, and Kenji rows.", "Perempuan itu menaruh kunci rumahnya di tanganmu. \"Sampai hangat lagi,\" katanya. \"Sesekali buka jendelanya.\" Lalu dia memandang lurus ke depan, dan Kenji mendayung."),
  ],
  back: () => [
    p(null, "A boat comes in, low in the water. Two bags, a pot, a child who jumps ashore before anybody has tied up.", "Sebuah perahu merapat, sarat muatan. Dua tas, satu panci, satu anak yang melompat ke darat sebelum talinya terikat."),
    p(null, "The woman holds out her hand. You've been carrying the key with you all this time. It's quite warm.", "Perempuan itu mengulurkan tangan. Kuncinya selama ini kamu bawa ke mana-mana. Sudah hangat."),
    p("mika", "They've brought a sack of rice. \"For autumn,\" she says. \"So that you don't have to look like that again.\" How did I look?", "Mereka membawa sekarung beras. \"Buat musim gugur,\" katanya. \"Supaya mukamu tidak begitu lagi.\" Memangnya mukaku bagaimana?"),
  ],
  "page:nami": () => [
    p("nami", "Sayo's page? It's stuck to the wall behind the stove. It's been there for eleven years. By now it's mostly fat.", "Halaman dari Sayo? Menempel di dinding belakang tungku. Sudah sebelas tahun. Sekarang isinya lebih banyak minyak daripada tulisan."),
    p("nami", "Ketupat. You plait a little house from young palm leaf, fill it halfway with rice, and boil it until it's full. Halfway! Everybody gets that wrong once.", "Ketupat. Anyam rumah kecil dari janur, isi beras separuh saja, lalu rebus sampai penuh. Separuh! Semua orang pernah salah di situ, sekali."),
    p(null, "The page comes off the wall with a sigh. On the back, in Grandmother's hand: \"Nami takes too much salt. Don't tell her.\"", "Halaman itu lepas dari dinding seperti menghela napas. Di baliknya, tulisan tangan Nenek: \"Nami kebanyakan garam. Jangan bilang orangnya.\""),
    p("nami", "I can read, you know. Eleven years I've known that. I've been taking more ever since.", "Aku bisa baca, tahu. Sebelas tahun aku sudah tahu. Sejak itu malah kutambah."),
  ],
  "page:salim": () => [
    p("salim", "Over coconut husks! Not flame, smoke. The fish has to believe that it's being told a secret.", "Di atas sabut kelapa! Bukan api, asap. Ikannya harus merasa sedang dibisiki rahasia."),
    p("salim", "Your grandmother sat here for three evenings and wrote it down, with the tears running. From the smoke, she said. I was polite, and looked at the sea.", "Nenekmu duduk di sini tiga malam, mencatat sambil berlinang air mata. Kena asap, katanya. Aku sopan, jadi aku memandang laut."),
    p(null, "The page smells of husks and salt. Like this, nothing is lost when fish is dried. Pak Salim folds it for you, very small, so that the smell stays in.", "Halamannya berbau sabut dan garam. Dengan cara ini tidak ada ikan yang terbuang waktu dijemur. Pak Salim melipatnya kecil sekali, supaya baunya tidak pergi."),
  ],
  "page:siti": () => [
    p("siti", "Whoever pounds all the rice at once feeds the mice. Up in the barn, in the husk, it sleeps. You only wake as much as you need this week.", "Siapa yang menumbuk semua padi sekaligus, memberi makan tikus. Di lengge, dengan kulitnya, padi tidur. Bangunkan secukupnya saja untuk minggu ini."),
    p("siti", "She wrote that down as if I'd said something clever. It's only what one does. But she drew a little mouse beside it, and it does look like my brother-in-law.", "Dia mencatatnya seolah aku bilang sesuatu yang hebat. Padahal memang begitu caranya. Tapi di sampingnya dia gambar tikus kecil, dan mirip betul dengan iparku."),
    p(null, "Ina Siti gives you the page. She keeps the mouse. It's been cut out very neatly, a long time ago.", "Ina Siti memberikan halaman itu kepadamu. Tikusnya dia simpan. Sudah digunting rapi sekali, sejak dulu."),
  ],
  "page:isamu": () => [
    p("isamu", "That one I don't have to look for. Fish heads, ginger, a handful of rice, and three hours. Our mother made it whenever one of us was ill.", "Yang itu tidak perlu kucari. Kepala ikan, jahe, segenggam beras, dan tiga jam. Ibu kami membuatnya setiap kali salah satu dari kami sakit."),
    p("isamu", "Sayo was never ill. She only coughed very beautifully as soon as there was broth for me.", "Sayo tidak pernah sakit. Dia cuma batuk dengan indah sekali, begitu ada kaldu untukku."),
    p(null, "He knows it by heart. All the same he takes the page out from under his pillow. It has been folded and unfolded so often that you can see the sea through it.", "Dia hafal di luar kepala. Tetap saja halaman itu dia keluarkan dari bawah bantal. Sudah begitu sering dilipat dan dibuka, sampai laut terlihat menembusnya."),
  ],
  book: () => [
    p("sayo", "All four! Give them here. No, you hold them, my hands are full of flour.", "Keempatnya! Sini. Eh, kamu saja yang pegang, tanganku penuh tepung."),
    p("sayo", "You want to know why I tore them out? A recipe in one house is a secret. In five houses it's a reason to visit.", "Kamu mau tahu kenapa kusobek? Resep di satu rumah itu rahasia. Di lima rumah, itu alasan untuk berkunjung."),
    p(null, "She sews the pages in again, with blue thread. At the end there's one more, and it's empty. \"That one's yours,\" she says. \"But cook something first.\"", "Halaman-halaman itu dia jahit lagi dengan benang biru. Di belakang masih ada satu, kosong. \"Itu punyamu,\" katanya. \"Tapi masak sesuatu dulu.\""),
  ],
  river: () => [
    p(null, "The river has become narrow. In the places where you used to swim, a dog is walking across and not even getting his belly wet.", "Sungainya menyempit. Di tempat kamu dulu berenang, seekor anjing menyeberang tanpa basah perutnya."),
    p("mika", "Every summer the same. In spring we've got so much water that it carries off the fence, and three months later I'm counting drops for the rice.", "Tiap musim panas begini. Musim semi airnya berlebihan sampai pagar hanyut, tiga bulan kemudian aku menghitung tetesan untuk padi."),
    p("kenji", "So keep some of it. Boards between two banks, a crank, three gates. It's a boat that stays where it is. That's the only kind I've never built.", "Ya simpan sebagian. Papan di antara dua tepi, engkol, tiga pintu. Itu perahu yang diam di tempat. Cuma jenis itu yang belum pernah kubuat."),
    p("mika", "A weir. You'll find it under Build, among the public works. It has to go across the river, where both banks are low.", "Bendungan. Ada di Bangun, di bagian fasilitas umum. Pasangnya melintang di sungai, di tempat kedua tepinya rendah."),
  ],
  gate: () => [
    p("kenji", "She's tight. I've put my ear to every board. Only the crank is still missing somebody. It can't be me, I'd be opening it all day long, just for the noise.", "Rapat. Tiap papan sudah kutempeli telinga. Tinggal engkolnya, siapa yang pegang. Jangan aku. Nanti kubuka-tutup seharian, cuma demi bunyinya."),
    p("mika", "The rice needs it at five in the morning, a hand's breadth, no more. I'm up then anyway.", "Padi butuh air jam lima pagi, sejengkal saja, jangan lebih. Jam segitu aku memang sudah bangun."),
    ask("jiro", "And who's going to open when the great rain comes? I smell it two days ahead. In my knee.", "Lalu siapa yang membuka kalau hujan besar datang? Aku bisa menciumnya dua hari sebelumnya. Lewat lutut.",
      ["mika", "Mika. She won't waste a drop on the way to the rice", "Mika. Tidak setetes pun terbuang di jalan ke sawah"], ["jiro", "Jiro, and his knee. He'll open before it spills over", "Pak Jiro dan lututnya. Dia buka sebelum meluap"], ["turns", "By turns, a week each. Everybody should know how it's done", "Bergiliran, seminggu seorang. Semua harus bisa"]),
  ],
  flood: () => [
    p(null, "It isn't loud at first. A board groans. Then the whole lake decides to come and have a look at the village.", "Awalnya tidak keras. Sebilah papan mengerang. Lalu seluruh air di belakang bendungan memutuskan untuk menengok kampung."),
    p("mika", "Up to the second shelf in the store! A tenth of everything is gone, and a carp is sitting in the rice jar as if he'd paid rent.", "Sampai rak kedua di Gudang! Sepersepuluh isinya hilang, dan ada ikan mas duduk di gentong beras seperti sudah bayar sewa."),
    p("kenji", "She held. She was only too full. You can't keep everything, you know. When it's nearly up to the edge, let some of it run.", "Bendungannya kuat. Cuma kepenuhan. Tidak semua bisa ditahan, tahu. Kalau sudah hampir sampai tepi, lepaskan sebagian."),
  ],
  omen: (s) => omen(s), strike: (s) => strike(s), ...TEXTS,
};
export const lifePages = (id: LifeScene, s: Now): Page[] => TEXT[id.slice(5) as (typeof LIFE_SCENES)[number]](s);

/** What the year and the river tell. */
function waterCue(s: Now, season: Season): LifeScene | null {
  if (season === "spring" && unread(s)) return "life:omen";
  if (strikes(s, season)) return "life:strike";
  const { told } = s.water, fresh = (x: string) => !told.includes(x);
  if (dammed(s) && fresh("gate")) return "life:gate";
  if (told.includes("wet") && fresh("flood")) return "life:flood";
  const said = (x: string) => s.bonds.told.includes(x);
  if (s.trade.sent > 0 && !said("bond")) return "life:bond";
  if (family(s)) return "life:sworn";
  if (s.tale.chapter > 7 && !said("five") && ISLES.every((i) => sworn(s, i))) return "life:five";
  return season === "summer" && !dammed(s) && fresh("river") ? "life:river" : null;
}
/** What happens by itself, if the island is at rest. */
export function lifeCue(s: Now, season: Season): LifeScene | null {
  const { life } = s, winter = season === "winter";
  if (!living(s)) return null;
  if (life.at === "count") return "life:count";
  // Friends come on the second bad day, before anybody has to leave.
  if (winter && life.short > 1 && helper(s)) return "life:aid";
  if (life.gone && !winter) return "life:back";
  if (life.gone && !life.left) return "life:leave";
  if (life.at === "first" && winter) return "life:first";
  if (life.at === "first") return waterCue(s, season);
  if (life.at === "mid") return !winter ? "life:thaw" : life.cold > 3 ? "life:mid" : null;
  if (life.at === "thaw") return winter ? null : "life:thaw";
  if (winter && !life.asked && life.cold <= spell(s)) return "life:again";
  return waterCue(s, season);
}
/** What somebody has to say who keeps a page, or who tore them out. */
export function lifeScene(s: Now, id: PersonId): LifeScene | null {
  const { life } = s;
  if (!living(s) || life.at === "count") return null;
  if ((PAGES as readonly PersonId[]).includes(id)) return life.pages.includes(id as PageId) ? null : `life:page:${id as PageId}`;
  return id === "sayo" && life.pages.length === PAGES.length && !life.book ? "life:book" : null;
}
/** What a scene changes once it is over. Closed without an answer it comes back. */
export function lifeTurn(s: Story, id: LifeScene, choice?: string): Story {
  const what = id.slice(5), { life } = s, to = (more: Partial<Life>, rest: Partial<Story> = {}, d: Partial<Record<Meter, number>> = {}): Story => ({ ...s, ...rest, rule: change(s.rule, d), life: { ...life, ...more } });
  if (what.startsWith("page:")) return to({ pages: [...new Set([...life.pages, what.slice(5) as PageId])] }, {}, { joy: 2 });
  switch (what) {
    case "count": return to({ at: "first" });
    case "first": return choice ? to({ at: "mid", asked: true, picks: { ...life.picks, hearth: choice } }) : s;
    case "again": return choice ? to({ asked: true, worst: 0, left: false, picks: { ...life.picks, hearth: choice } }) : s;
    case "mid": return !choice ? s : to({ at: "thaw", ill: life.ill + ({ go: 2, with: 1 }[choice] ?? 0), jars: { ...life.jars, fish: life.jars.fish + ({ go: 14, with: 8 }[choice] ?? 0) }, picks: { ...life.picks, sea: choice } }, {}, { joy: { go: 1, with: 4 }[choice] ?? -2 });
    case "thaw": return to({ at: "done", worst: 0 }, {}, { joy: 4 });
    case "river": case "flood": return { ...s, water: { ...s.water, told: [...s.water.told, what] } };
    case "gate": return choice ? { ...s, rule: change(s.rule, { joy: choice === "turns" ? 6 : 2 }), water: { ...s.water, key: choice as Water["key"], told: [...s.water.told, what] } } : s;
    case "bond": return { ...s, bonds: { ...s.bonds, told: [...s.bonds.told, what] } };
    case "sworn": return { ...s, rule: change(s.rule, { joy: 4 }), bonds: { ...s.bonds, told: [...s.bonds.told, `sworn${family(s) ?? 1}`] } };
    case "five": return { ...s, coins: s.coins + 300, rule: change(s.rule, { joy: 10 }), bonds: { ...s.bonds, told: [...s.bonds.told, what] } };
    case "aid": {
      const i = helper(s);
      if (!i) return to({ short: 0 });
      const a = AID[i];
      return { ...to({ short: 0, ill: Math.max(0, life.ill - (a.well ?? 0)), jars: { ...life.jars, fish: life.jars.fish + (a.fish ?? 0), rice: life.jars.rice + (a.rice ?? 0) } }, { crew: { ...s.crew, food: s.crew.food + (a.food ?? 0), wood: s.crew.wood + (a.wood ?? 0) } }, { joy: 5 }), bonds: { ...s.bonds, aided: [...s.bonds.aided, i] } };
    }
    case "omen": return begin(s, choice);
    case "strike": return struck(s);
    case "leave": return to({ left: true });
    case "back": return to({ gone: 0, left: false, jars: { ...life.jars, rice: life.jars.rice + 5 } }, {}, { joy: 4 });
    default: return to({ book: true }, { coins: s.coins + 100 }, { joy: 6 });
  }
}
const num = (v: unknown, most = 1e6): boolean => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= most;
export const goodLife = (l: Life): boolean => !!l && STEPS.includes(l.at) && !!l.picks && typeof l.picks === "object" && JARS.every((j) => num(l.jars?.[j])) && [l.ill, l.short, l.gone, l.worst, l.cold, l.winters, l.dried].every((v) => num(v)) && Array.isArray(l.pages) && l.pages.every((q) => PAGES.includes(q)) && [l.spared, l.book, l.asked, l.left].every((v) => typeof v === "boolean");
