import type { Season } from "../art/palette";
import { L } from "../lang";
import { ashOn } from "./ash";
import type { Meter } from "./rule";
import type { PersonId, Story } from "./story";
import { ask, one, p, later } from "./script";
import type { Page } from "./tale";

/** Part five: the years after the four seasons. The calendar only goes forward; nothing that has happened comes again. A year of guests, a year without rain, a year to hand the island on, and then one small thing each spring until there is nothing left to tell.
 *  Every step is one scene, called like the step. */
export const YEARS = ["guests", "rope", "deed", "sold", "meet", "racks", "net", "dry", "sluice", "jars", "cistern", "cloths", "pray", "cloud", "bench", "haru", "naya", "third", "choose", "letter", "hand", "small", "steps", "rod", "wood", "boat", "quiet", "end"] as const;
type YearStep = (typeof YEARS)[number];
export type YearBeat = Exclude<YearStep, "end">;
export type YearScene = `year:${YearBeat}`;
type YearPick = "told" | "beach" | "water" | "jars" | "next" | "line";
/** `more`: springs since the last scene. */
export type Years = { at: YearStep; picks: Partial<Record<YearPick, string>>; more: number };
export const freshYears = (): Years => ({ at: "guests", picks: {}, more: 0 });
export const goodYears = (y: Years): boolean => !!y && YEARS.includes(y.at) && typeof y.picks === "object" && !!y.picks && Number.isInteger(y.more) && y.more >= 0;
type Now = Pick<Story, "years" | "four" | "ash" | "rule" | "crew">;

const nth = (y: YearStep): number => YEARS.indexOf(y);
/** The step is over. */
export const over = (y: Years, step: YearStep): boolean => nth(y.at) > nth(step);
export const yearsMay = (s: Pick<Story, "four">): boolean => s.four.at === "done";
/** From the first dry morning until the cloud. */
export const drought = (s: Pick<Story, "years" | "four">): boolean => yearsMay(s) && over(s.years, "dry") && !over(s.years, "cloud");
/** In a dry year rivers and ponds draw back this far from their banks, and only the field by the river has water, in tiles. */
export const LOW = 21, WATERED = { a0: 85, a1: 95, b0: 72, b1: 81 };
/** Which year it is, over the whole story: leading, the ash, the four seasons, and on from there. */
export function yearOf(s: Pick<Story, "years" | "four" | "ash" | "rule">): number {
  if (!yearsMay(s)) return s.ash.at === "done" ? 3 : ashOn(s) || s.rule.end ? 2 : 1;
  const k = nth(s.years.at);
  return k < nth("dry") ? 4 : k < nth("bench") ? 5 : k < nth("small") ? 6 : 6 + k - nth("small") + s.years.more;
}
/** Whoever is asked last: the carpenter from the reef, or Kenji where she was never let in. */
export const third = (s: Pick<Story, "rule">): PersonId => (s.rule.picks.boats === "all" || s.rule.picks.boats === "limit" ? "aoi" : "kenji");

export type Goods = { wood?: number; stone?: number; food?: number };
/** `wait`: by itself at home, so many seconds later and between two hours. `spring`: with the next spring. `go`: stand there. `bring`: out of the store, to somebody. */
type YearCue = { talk: PersonId } | { wait: number; from: number; to: number } | { spring: true } | { go: "hall" | "field"; from: number; to: number } | { bring: Goods; to: PersonId };
export function yearCue(s: Pick<Story, "years" | "rule">): { by: YearCue; scene: YearBeat } | null {
  const { at, picks } = s.years, day = { from: 8, to: 16 };
  const by = ((): YearCue | null => {
    switch (at) {
      case "guests": return { wait: 60, ...day };
      case "rope": return { talk: "jiro" };
      case "deed": return { talk: "goro" };
      case "sold": return { talk: "sayo" };
      case "meet": return { go: "hall", from: 17, to: 24 };
      case "racks": return picks.beach === "back" ? { bring: { food: 12 }, to: "jiro" } : picks.beach === "keep" ? { bring: { wood: 6, stone: 8 }, to: "kenji" } : { bring: { wood: 10 }, to: "jiro" };
      case "net": return { wait: 40, from: 4, to: 24 };
      case "dry": return { wait: 90, ...day };
      case "sluice": return { talk: "mika" };
      case "jars": return { wait: 45, ...day };
      case "cistern": return { bring: { stone: 12 }, to: "kenji" };
      case "cloths": return { wait: 40, from: 18, to: 24 };
      case "pray": return { go: "field", from: 6, to: 17 };
      case "cloud": return { wait: 45, ...day };
      case "bench": return { wait: 90, from: 14, to: 20 };
      case "haru": return { talk: "haru" };
      case "naya": return { talk: "naya" };
      case "third": return { talk: third(s) };
      case "choose": return { talk: "sayo" };
      case "letter": return { wait: 20, from: 18, to: 24 };
      case "hand": return { go: "hall", from: 16, to: 24 };
      case "end": return null;
      default: return { spring: true };
    }
  })();
  return by && { by, scene: at as YearBeat };
}
export const yearScene = (s: Story, id: PersonId): YearScene | null => {
  const c = yearsMay(s) && !ashOn(s) ? yearCue(s) : null;
  return c && (("talk" in c.by && c.by.talk === id) || ("bring" in c.by && c.by.to === id)) ? `year:${c.scene}` : null;
};
/** Light, season and sky a scene needs. */
export const SETTING: Partial<Record<YearBeat, { season?: "spring" | "summer" | "autumn" | "winter"; hour?: number; sky?: "clear" | "rain" | "auto" }>> = {
  guests: { season: "spring" }, meet: { hour: 18.5 }, net: { season: "summer", hour: 5.4 }, dry: { season: "summer", sky: "clear" }, jars: { sky: "clear" }, cloths: { hour: 21, sky: "clear" }, pray: { hour: 8.5, sky: "clear" }, cloud: { sky: "rain" },
  bench: { season: "autumn", hour: 16.6, sky: "auto" }, letter: { hour: 21 }, hand: { hour: 18.4 }, small: { season: "spring" }, steps: { season: "spring" }, rod: { season: "spring" }, wood: { season: "spring" }, boat: { season: "spring", hour: 8.4 }, quiet: { season: "spring", hour: 10 },
};

const inn = (s: Now): boolean => s.rule.picks.inn === "yes" || s.rule.picks.inn === "terms";

const BEATS: Record<YearBeat, (s: Now) => Page[]> = {
  // --- the fourth year: guests, and a rope
  guests: (s) => [
    ...(inn(s) ? [
      p(null, "Forty guests come up the pier, with umbrellas and very clean shoes. They all say the same thing: how quiet it is here. They say it loudly.", "Empat puluh tamu naik dari dermaga, membawa payung dan bersepatu bersih sekali. Semuanya bilang hal yang sama: di sini tenang sekali. Bilangnya keras-keras."),
      p("kenji", "My nephew earns more in a week than I do in a month. He's bought me a hat. I don't know whether I'm proud or insulted. It's a good hat.", "Keponakanku sepekan dapat lebih banyak daripada aku sebulan. Aku dibelikan topi. Aku tidak tahu harus bangga atau tersinggung. Topinya bagus."),
    ] : [
      p(null, "Goro has respected your no. There's no inn. There are eleven white tents on the beach, with flags on them, and forty guests who say how quiet it is here. They say it loudly.", "Goro menghormati penolakanmu. Tidak ada penginapan. Yang ada sebelas tenda putih di pantai, lengkap dengan bendera, dan empat puluh tamu yang bilang di sini tenang sekali. Bilangnya keras-keras."),
      p("kenji", "He says you turned down an inn, and that nobody said a word about tents. I told him to ask you. He says he's asking you now. They're already up.", "Katanya yang kamu tolak itu penginapan, dan tidak ada yang menyebut tenda. Kusuruh dia tanya kamu. Katanya, ini sedang bertanya. Tendanya sudah berdiri."),
    ]),
    p("mika", "One of them has picked my rice. To look at it. Then he asked me what it's for.", "Ada yang memetik padiku. Mau dilihat-lihat. Lalu dia bertanya, ini gunanya buat apa."),
    p(null, "In the evening there is a rope along the beach, from the pier to the cedars. A little board hangs on it, beautifully lettered: For guests.", "Sore harinya ada tali membentang di pantai, dari dermaga sampai hutan cedar. Di situ tergantung papan kecil dengan tulisan indah: Khusus tamu."),
  ],
  rope: () => [
    p("jiro", "Sixty years I've dried my nets on that sand. My father did, and his father. This morning a young man in white gloves asked me if I was a guest.", "Enam puluh tahun aku menjemur jala di pasir itu. Ayahku juga, kakekku juga. Tadi pagi ada anak muda bersarung tangan putih bertanya apakah aku tamu."),
    p("jiro", "I couldn't even be angry. He was polite. He moved my racks to one side as carefully as if they were somebody's grandmother.", "Mau marah saja tidak bisa. Dia sopan. Rak jalaku digesernya pelan-pelan, seperti memapah nenek orang."),
    p("jiro", "A rope doesn't know anything. But somebody tied it. Find out who says that the beach is his. And sit down a minute first. On this side it's free.", "Tali itu tidak tahu apa-apa. Tapi ada yang mengikatnya. Cari tahu siapa yang bilang pantai itu miliknya. Tapi duduk dulu sebentar. Di sebelah sini gratis."),
  ],
  deed: (s) => [
    p("goro", "I hoped that you wouldn't ask. I hoped it a great deal. Sit down. Not there, that's the wet chair.", "Aku berharap kamu tidak bertanya. Berharap sekali. Duduklah. Jangan di situ, kursinya basah."),
    p(null, "From the lowest drawer he takes a paper that has been folded eight times. The sand from the pier to the cedars, sold to his father for twelve sacks of rice. Thirty-one winters ago. Below it stands Sayo's name.", "Dari laci paling bawah dia mengeluarkan kertas yang dilipat delapan kali. Pasir dari dermaga sampai hutan cedar, dijual kepada ayahnya seharga dua belas karung beras. Tiga puluh satu musim dingin yang lalu. Di bawahnya ada nama Sayo."),
    inn(s) ? p("goro", "My father thought he'd bought a joke. I never used it. Then thirty people wanted wages, and the guests wanted sand without nets on it. So I opened the drawer.", "Ayahku merasa membeli lelucon. Aku tidak pernah memakainya. Lalu tiga puluh orang butuh upah, dan tamu ingin pasir tanpa jala. Jadi laci itu kubuka.")
      : p("goro", "My father thought he'd bought a joke. I never used it. Then you said no to the inn, and I still had forty guests who had paid. So I opened the drawer.", "Ayahku merasa membeli lelucon. Aku tidak pernah memakainya. Lalu kamu menolak penginapan, padahal ada empat puluh tamu yang sudah bayar. Jadi laci itu kubuka."),
    p("goro", "I could tear it up. Then it would be gone, and she would still have signed it. Ask her. I'll stay here and be embarrassed.", "Bisa saja kurobek. Kertasnya hilang, tapi dia tetap pernah menandatanganinya. Tanyalah dia. Aku di sini saja, menanggung malu."),
  ],
  sold: () => [
    p("sayo", "Twelve sacks. ...So he kept it. I always hoped that the mice had got it.", "Dua belas karung. ...Jadi masih disimpannya. Aku selalu berharap kertas itu sudah dimakan tikus."),
    p("sayo", "It was the winter without fish. Nine days of rice left for the whole island. I rowed over alone, at night, and sold the only thing that nobody would miss before summer.", "Waktu itu musim dingin tanpa ikan. Beras tinggal sembilan hari untuk satu pulau. Malam-malam aku mendayung sendirian ke seberang, dan menjual satu-satunya yang tidak akan dicari orang sebelum musim panas."),
    p("sayo", "Nobody starved. In spring I told them that the rice had been a gift. They made a song about it. I've walked along that beach every morning since then as if it were ours.", "Tidak ada yang kelaparan. Musim seminya kubilang beras itu hadiah. Mereka sampai membuat lagunya. Sejak itu tiap pagi aku berjalan di pantai itu seolah masih milik kita."),
    ask("sayo", "I put everything into that notebook, little one. Every mistake. Except this one. What do we do with it?", "Semua sudah kutulis di buku catatan itu, Cucuku. Semua kesalahanku. Kecuali yang ini. Kita apakan?",
      ["self", "Tell them yourself. I'll be standing next to you", "Ceritakan sendiri. Aku berdiri di sebelah Nenek"],
      ["me", "I'll tell them. You've carried it long enough", "Biar aku yang cerita. Nenek sudah cukup lama menanggungnya"],
      ["wait", "First we settle the beach. The rice can wait", "Kita selesaikan pantainya dulu. Soal beras bisa menunggu"]),
  ],
  meet: (s) => [
    one(s.years.picks.told, {
      self: p(null, "Sayo stands up. It takes a while, and because of the way she looks, nobody helps. \"I sold the beach,\" she says. \"You ate it.\" It's very quiet. Then Old Jiro says: \"It was good rice.\"", "Sayo berdiri. Agak lama, dan melihat raut wajahnya, tidak ada yang berani membantu. \"Pantai itu kujual,\" katanya. \"Kalian yang memakannya.\" Hening sekali. Lalu Pak Jiro berkata: \"Berasnya enak.\""),
      me: p(null, "You say it in three sentences. Nobody looks at Sayo. Everyone looks into their bowl. Then Old Jiro gets up, fills another one, and puts it down in front of her. \"It was good rice,\" he says.", "Kamu menceritakannya dalam tiga kalimat. Tidak ada yang menatap Sayo. Semua menatap mangkuknya. Lalu Pak Jiro berdiri, mengisi satu mangkuk lagi, dan menaruhnya di depan Sayo. \"Berasnya enak,\" katanya."),
      wait: p(null, "You say that Goro has a paper, and that it's genuine. You don't say whose name is on it. Old Jiro looks at Sayo. Sayo looks at the floor.", "Kamu bilang Goro punya surat, dan surat itu asli. Kamu tidak bilang nama siapa yang tertulis di situ. Pak Jiro menatap Sayo. Sayo menatap lantai."),
    }),
    p("mika", "So it's his. Fine. Then he can have the storms as well. And the jellyfish.", "Jadi itu punya dia. Baik. Kalau begitu badainya sekalian punya dia. Ubur-uburnya juga."),
    p("haru", "Can you even own sand? It's never in the same place twice.", "Memangnya pasir bisa dimiliki? Tempatnya saja tidak pernah sama."),
    p("kenji", "My nephew eats from that beach. So did my father, only with a net. I don't want either of them to be wrong.", "Keponakanku makan dari pantai itu. Ayahku dulu juga, cuma pakai jala. Aku tidak mau salah satunya dianggap keliru."),
    ask(null, "They all look at you. Outside, the rope is still up. What happens to the beach?", "Semua menatapmu. Di luar, talinya masih terpasang. Pantainya mau diapakan?",
      ["back", "We buy it back, for the same twelve sacks. Everyone brings something", "Kita beli kembali, dengan dua belas karung yang sama. Semua orang ikut menyumbang"],
      ["share", "The rope goes. Nets in the morning, guests in the afternoon", "Talinya dilepas. Pagi untuk jala, siang untuk tamu"],
      ["keep", "It stays Goro's, with a gate that is never locked, and half the takings for the island", "Tetap milik Goro, dengan gerbang yang tidak pernah dikunci, dan separuh hasilnya untuk pulau"]),
  ],
  racks: (s) => [
    one(s.years.picks.beach, {
      back: p("jiro", "Twelve sacks. He won't take a grain more, he says, and not a grain less. Mika carried the first one down herself. Don't ask me what she said on the way.", "Dua belas karung. Katanya tidak mau lebih sebutir pun, tidak mau kurang sebutir pun. Karung pertama dipanggul Mika sendiri. Jangan tanya dia bilang apa sepanjang jalan."),
      share: p("jiro", "Racks on wheels! Sixty years, and nobody ever thought of wheels. In the morning I push them down. At noon the one with the white gloves pushes them back.", "Rak pakai roda! Enam puluh tahun, tidak ada yang kepikiran roda. Pagi kudorong turun. Siang yang bersarung tangan putih itu mendorongnya balik."),
      keep: p("kenji", "A gate without a lock. Thirty years I've been building, and nobody has ever ordered one. I've hung a bell on it. So that people can at least hear who's coming home.", "Gerbang tanpa kunci. Tiga puluh tahun aku jadi tukang, belum pernah ada yang pesan begini. Kugantungi lonceng. Biar setidaknya kedengaran siapa yang pulang."),
    }),
    one(s.years.picks.beach, {
      back: p(null, "Goro unfolds the paper for the last time and gives it to Sayo. She folds it once more. Nine times; it doesn't want to get any smaller. Then she lays it in the notebook, between two pages that had been empty.", "Goro membuka lipatan kertas itu untuk terakhir kali dan memberikannya kepada Sayo. Sayo melipatnya sekali lagi. Sembilan kali, sudah tidak bisa lebih kecil. Lalu diselipkannya di buku catatan, di antara dua halaman yang dulu kosong."),
      share: p("jiro", "We've started to race. He's younger, but I know the sand. Yesterday he took off his jacket. I give him until summer, and then he'll take off the gloves.", "Sekarang kami malah balapan. Dia lebih muda, tapi aku lebih kenal pasirnya. Kemarin dia melepas jasnya. Kuberi waktu sampai musim panas, sarung tangannya pasti ikut lepas."),
      keep: p(null, "On the first evening Old Jiro stands in front of the gate for a long time. Then he walks through it with his nets on his shoulder. The bell rings. Nobody asks him if he's a guest.", "Di sore pertama Pak Jiro lama berdiri di depan gerbang. Lalu dia melewatinya dengan jala di pundak. Loncengnya berbunyi. Tidak ada yang bertanya apakah dia tamu."),
    }),
  ],
  net: (s) => [
    p(null, "Five in the morning. The net is out, and it's heavy, and three of the men are ill. Old Jiro stands in the water up to his belt and calls. There is nobody there but forty guests at forty windows.", "Pukul lima pagi. Jala sudah ditebar, berat pula, dan tiga orang sedang sakit. Pak Jiro berdiri di air setinggi pinggang dan berteriak memanggil. Yang ada cuma empat puluh tamu di empat puluh jendela."),
    p(null, "The one with the white gloves comes first. He takes them off. Then a woman in a hat. Then all of them, barefoot. The rope they pull on was once stretched along the beach. It's good rope.", "Yang datang pertama si sarung tangan putih. Sarung tangannya dilepas. Lalu seorang perempuan bertopi. Lalu semuanya, tanpa alas kaki. Tali yang mereka tarik dulu membentang di pantai. Talinya memang bagus."),
    p("jiro", "Pull! No, not like that! Pull like people who want breakfast!", "Tarik! Bukan begitu! Tarik seperti orang yang belum sarapan!"),
    p("goro", "I'm not going to charge them for this. ...I'm thinking about not charging them for this.", "Yang ini tidak akan kutagih. ...Aku sedang memikirkan untuk tidak menagih yang ini."),
    s.years.picks.told === "wait"
      ? p("sayo", "Tonight I'll tell them about the rice. The beach is settled, so now it's my turn. ...Jiro says he's known since that winter. Thirty-one years he let me carry it, the old fox. He says I looked so proud.", "Nanti malam akan kuceritakan soal beras itu. Pantainya sudah beres, sekarang giliranku. ...Kata Jiro dia sudah tahu sejak musim dingin itu. Tiga puluh satu tahun dibiarkannya aku menanggung sendiri. Katanya aku kelihatan bangga sekali.")
      : p("sayo", "I used to walk here every morning as if it were ours. Today I noticed that I was only walking.", "Dulu tiap pagi aku berjalan di sini seolah pantai ini milik kita. Hari ini aku sadar, aku cuma sedang berjalan."),
    p(null, "They eat on the sand, guests and nets and children, on both sides of where the rope used to be. Nobody says how quiet it is.", "Mereka makan di atas pasir, tamu, jala, dan anak-anak, di kedua sisi bekas tali itu. Tidak ada yang bilang di sini tenang."),
  ],
  // --- the fifth year: no rain
  dry: () => [
    p(null, "It hasn't rained since the cherry trees were in flower. Dust rises when a hen crosses the path. Up at the spring somebody has put a cup, and it takes as long as a song to fill it.", "Hujan belum turun sejak sakura berbunga. Ayam menyeberang jalan saja debunya naik. Di mata air ada yang menaruh cangkir, dan butuh satu lagu penuh sampai cangkir itu terisi."),
    p("mika", "Three fields, and the river has water for one. The lake? The lake is what keeps the river alive. If we empty it now, both are gone before it rains. I've done the sum forwards and backwards. Backwards it's worse.", "Tiga petak sawah, air sungai tinggal cukup untuk satu. Danau? Dari danau itulah sungainya hidup. Kalau kita kuras sekarang, dua-duanya habis sebelum hujan. Sudah kuhitung dari depan dan dari belakang. Dari belakang lebih parah."),
    p("jiro", "The river's so low that the eels are walking. I met one on the path. We both acted as if it hadn't happened.", "Sungainya surut sampai belut-belut jalan kaki. Kemarin aku berpapasan dengan satu di jalan. Kami sama-sama pura-pura tidak lihat."),
    p(null, "In the evening people come to your door with their buckets. They don't knock. They only stand there for a while, so that you know.", "Sore harinya orang-orang datang ke depan pintumu membawa ember. Mereka tidak mengetuk. Cuma berdiri sebentar, supaya kamu tahu."),
  ],
  sluice: (s) => [
    p("mika", "Somebody's been at the sluice again last night. I won't say who. But I know the footprints. I've known those feet since they were that small.", "Semalam ada yang membuka pintu air lagi. Tidak akan kubilang siapa. Tapi aku kenal jejaknya. Kaki itu kukenal sejak masih segini."),
    inn(s) ? p("mika", "If the rice gets it, the wells are mud by midsummer. If the wells get it, there's no harvest. And Goro has asked, very politely, about hot baths.", "Kalau untuk padi, pertengahan musim sumur tinggal lumpur. Kalau untuk sumur, tidak ada panen. Dan Goro bertanya, sopan sekali, soal air panas untuk mandi.")
      : p("mika", "If the rice gets it, the wells are mud by midsummer. If the wells get it, there's no harvest. I can't cut a bucket in two. I've tried.", "Kalau untuk padi, pertengahan musim sumur tinggal lumpur. Kalau untuk sumur, tidak ada panen. Satu ember tidak bisa kubelah dua. Sudah kucoba."),
    ask("mika", "So tell me. Who drinks first?", "Jadi bagaimana. Siapa yang minum duluan?",
      ["rice", "The rice. What grows now is what we'll eat in winter", "Padi. Yang tumbuh sekarang itulah yang kita makan nanti"],
      ["wells", "People and animals. A field can be sown again", "Orang dan hewan. Sawah bisa ditanami lagi"],
      ["turns", "Everyone in turn, an hour each, by day and by night", "Semua bergiliran, satu jam masing-masing, siang dan malam"]),
  ],
  jars: () => [
    p(null, "Nineteen boats from Baramaya. You know the number. They ride high in the water, because there's nothing in them but jars, and there's nothing in the jars.", "Sembilan belas perahu dari Baramaya. Jumlah itu kamu kenal. Lambungnya tinggi di atas air, karena isinya cuma gentong, dan gentongnya kosong."),
    p("siti", "The ash went into our wells, back then. We've cleaned them. But the springs have found another way down, and with no rain they don't come back. I'm not asking for anything. I'm only showing you that they're empty.", "Dulu abu masuk ke sumur-sumur kami. Sudah kami bersihkan. Tapi mata airnya mencari jalan lain, dan tanpa hujan tidak kembali. Aku tidak minta apa-apa. Aku cuma memperlihatkan bahwa ini kosong."),
    p(null, "Behind her stand people whose names you know. They once lifted a barn with you. Nobody mentions it. That's the worst part.", "Di belakangnya berdiri orang-orang yang kamu kenal namanya. Mereka pernah mengangkat lumbung bersamamu. Tidak ada yang menyinggungnya. Justru itu yang paling berat."),
    p("mika", "We have water for one field. One! We can't possibly... Oh, don't all look at me like that. Give me that jar. No, the big one.", "Air kita cuma cukup untuk satu petak. Satu! Mana mungkin kita... Aduh, jangan menatapku begitu semua. Sini gentongnya. Bukan, yang besar."),
    ask(null, "What do you say to Siti?", "Apa yang kamu katakan kepada Siti?",
      ["half", "Half of what we have. Then we'll all be a little thirsty", "Separuh dari yang kami punya. Biar sama-sama haus sedikit"],
      ["them", "We fill yours first. We know where our cup is", "Punya kalian kami isi duluan. Kami tahu di mana cangkir kami"],
      ["stay", "Stay here until it rains. People are easier to move than water", "Tinggallah di sini sampai hujan. Memindahkan orang lebih gampang daripada memindahkan air"]),
  ],
  cistern: () => [
    p("kenji", "Every time it rains, it all runs into the sea. For three hundred years we've stood at the window and watched it go. So I'm building a box for rain. People laugh. They say there isn't any rain.", "Tiap kali hujan, semuanya lari ke laut. Tiga ratus tahun kita berdiri di jendela dan melihatnya pergi. Jadi aku membuat kotak untuk hujan. Orang-orang tertawa. Katanya, hujannya saja tidak ada."),
    p(null, "Two islands dig. After an hour you can't tell any more who comes from where. They're all the same colour.", "Dua pulau menggali bersama. Setelah satu jam tidak kelihatan lagi siapa dari mana. Warnanya sama semua."),
    p("naya", "I've brought the class along. It's arithmetic: how many jars fit into a hole? Samsu says, one more than you'd think.", "Kelasku kubawa ke sini. Ini pelajaran berhitung: berapa gentong yang muat di satu lubang? Kata Samsu, satu lebih banyak dari yang kamu kira."),
  ],
  cloths: () => [
    p("naya", "At night the fog comes up the mountain, and in the morning it's gone, and nobody has ever asked it to leave something here. I've read about people who hang up cloths.", "Malam hari kabut naik ke gunung, paginya hilang, dan tidak pernah ada yang memintanya meninggalkan sesuatu. Aku pernah baca, ada orang yang menjemur kain untuk itu."),
    p(null, "They hang up everything they have: sails, the feast cloth, four blankets from the winter of ash. The mountain looks as if it had done its washing.", "Semua digantung: layar perahu, kain pesta, empat selimut dari musim dingin abu. Gunungnya seperti habis mencuci baju."),
    p(null, "At dawn every hem is dripping. It makes eleven jars. It isn't enough. It's eleven jars.", "Waktu fajar, semua ujung kainnya menetes. Jadinya sebelas gentong. Tidak cukup. Tapi sebelas gentong."),
    p(null, "Samsu hasn't been to bed. He's sitting on the highest rock, looking out for clouds. He used to count under a bench until they were gone. \"What will you do if one comes?\" you ask. \"Wave,\" he says.", "Samsu belum tidur. Dia duduk di batu paling tinggi, mencari awan. Dulu dia menghitung di bawah bangku sampai awannya lewat. \"Kalau ada yang datang, kamu mau apa?\" tanyamu. \"Melambai,\" katanya."),
  ],
  pray: () => [
    p("hamid", "There's a prayer for this. You say it outside, on bare ground, all together, the small ones too, and the animals if they'll stand still. It doesn't give orders to the rain. It admits that we need it.", "Untuk ini ada salatnya. Dikerjakan di luar, di tanah lapang, bersama-sama, anak kecil juga, hewan juga kalau mau diam. Salat ini tidak memerintah hujan. Kita cuma mengaku bahwa kita butuh."),
    p(null, "They stand in rows in the dry field, both islands. Pak Hamid turns his shawl around, as one does on this day: may things turn. There's a buffalo in the last row. Nobody sends it away.", "Mereka berdiri bersaf-saf di sawah kering, kedua pulau. Pak Hamid membalik selendangnya, seperti lazimnya di hari ini: semoga keadaan berbalik. Di saf paling belakang ada kerbau. Tidak ada yang mengusirnya."),
    p("yuki", "And I've swept the path up to the spring. That's what we do at mine. I don't know if it helps. But now it's swept.", "Aku menyapu jalan ke mata air. Begitu kebiasaan di tempatku. Aku tidak tahu itu membantu atau tidak. Yang jelas sekarang sudah bersih."),
    p(null, "It doesn't rain. They wait for a little while. Then the water for the day is shared out, and today everybody pours a bit of theirs back.", "Hujan tidak turun. Mereka menunggu sebentar. Lalu air untuk hari itu dibagikan, dan hari ini semua orang menuangkan sedikit bagiannya kembali."),
  ],
  cloud: (s) => [
    p(null, "\"CLOUD!\" Somebody is running down the mountain so fast that he loses a shoe. He isn't running away from it. He's running ahead of it, so as to be there first.", "\"AWAN!\" Ada yang berlari turun dari gunung, kencang sekali sampai sepatunya lepas sebelah. Dia tidak lari menjauh. Dia lari mendahului, supaya sampai duluan."),
    p(null, "The first drop falls on the lid of a jar. You can hear it through the whole village. Then the second. Then you can't hear anything else at all.", "Tetes pertama jatuh di tutup gentong. Terdengar sampai ke seluruh kampung. Lalu yang kedua. Lalu tidak terdengar apa-apa lagi selain itu."),
    p("kenji", "It's running in! Look at it! It's running IN! Into the box!", "Airnya masuk! Lihat! Airnya MASUK! Ke dalam kotak!"),
    one(s.years.picks.water, {
      rice: p("mika", "There'll be rice. Not much, but there'll be rice. And whoever had to walk to the far well because of it gets the first bowl. I've made a list. It's long.", "Bakal ada beras. Tidak banyak, tapi ada. Dan siapa pun yang gara-gara itu harus jalan ke sumur jauh, dapat mangkuk pertama. Sudah kubuat daftarnya. Panjang."),
      wells: p("mika", "No harvest this year. But I've counted, and everybody's here. The buffalo too. That's something you can't sow again.", "Tahun ini tidak ada panen. Tapi sudah kuhitung, semuanya masih di sini. Kerbaunya juga. Yang begitu tidak bisa ditanam lagi."),
      turns: p("mika", "An hour each. Hamid beat the drum for it, forty nights long. He says that he now knows who snores. And whose feet those were at the sluice. They came to say it themselves.", "Satu jam masing-masing. Hamid memukul bedug untuk itu, empat puluh malam. Katanya sekarang dia tahu siapa yang mendengkur. Dan kaki siapa yang di pintu air itu. Orangnya mengaku sendiri."),
    }),
    one(s.years.picks.jars, {
      half: p("siti", "Half, you said. We kept count, on both sides, and we both cheated. Every time I measured, there was more in my jar than I had taken.", "Separuh, katamu. Kami sama-sama menghitung, dan sama-sama curang. Tiap kali kuukur, isi gentongku lebih banyak dari yang kuambil."),
      them: p("siti", "You filled ours first. So here's one back, full. From now on one of our jars stands at your pier. It isn't payment. It's so that you'll know where to find it.", "Punya kami kalian isi duluan. Jadi ini satu kukembalikan, penuh. Mulai sekarang satu gentong kami berdiri di dermaga kalian. Bukan bayaran. Biar kalian tahu di mana mencarinya."),
      stay: p("siti", "Tomorrow we're going home. The children have cut marks into your door frame, to show how much they've grown. Don't paint over them.", "Besok kami pulang. Anak-anak membuat torehan di kusen pintumu, tanda tinggi badan mereka. Jangan dicat, ya."),
    }),
    p(null, "Everybody stands outside without an umbrella until they're cold. Samsu stands in the very middle with his face turned up. \"I know that one, too,\" he says.", "Semua orang berdiri di luar tanpa payung sampai kedinginan. Samsu berdiri tepat di tengah, wajahnya menengadah. \"Yang itu aku juga kenal,\" katanya."),
  ],
  // --- the sixth year: who comes after
  bench: ({ rule }) => [
    p("sayo", "Help me up, little one. ...No. Sit down again. It's better if I ask you this sitting.", "Bantu aku berdiri, Cucuku. ...Tidak. Duduk lagi saja. Yang ini lebih baik kutanyakan sambil duduk."),
    rule.end === "lost" ? p("sayo", "Ren has been to see me. All these years he's led the island, and in all that time he's written one song. He'd like it to be the other way round.", "Ren datang menemuiku. Bertahun-tahun dia memimpin pulau, dan selama itu lagunya cuma jadi satu. Dia ingin kebalikannya.")
      : rule.end === "council" ? p("sayo", "Seven houses, seven pieces of a seal. And in two of those houses they've begun to forget where they put it. Seven tired people aren't fresher than one.", "Tujuh rumah, tujuh potong stempel. Dan di dua rumah sudah mulai lupa menaruhnya di mana. Tujuh orang lelah tidak lebih segar daripada satu.")
      : p("sayo", "You've carried that seal for so long that your hand has a mark from it. Mine had one, too. I thought it was a part of me.", "Stempel itu sudah lama sekali kamu pegang, sampai membekas di tanganmu. Tanganku dulu juga begitu. Kukira bekas itu bagian dari diriku."),
    p("sayo", "I waited too long. I was gone before I'd asked anybody. That's why you got a letter, and not a grandmother who shows you how it's done.", "Aku menunggu terlalu lama. Aku sudah pergi sebelum sempat bertanya kepada siapa pun. Makanya kamu cuma dapat surat, bukan nenek yang menunjukkan caranya."),
    p("sayo", "So. Who comes after? Don't tell me yet. Go and ask them. And listen to what they say when they say no.", "Jadi, siapa sesudah ini? Jangan jawab dulu. Pergilah, tanyai mereka. Dan dengarkan apa yang mereka katakan waktu mereka menolak."),
  ],
  haru: () => [
    p("haru", "Me? No! I'm the one with the ribbons. I'm the one who... You know what I did. Twelve sacks.", "Aku? Jangan! Aku kan cuma yang mengikat pita. Aku yang... Kamu tahu apa yang kulakukan. Dua belas karung."),
    p("haru", "It was for Grandma, yes. But I let somebody else be looked at for it, for a whole day. I counted the hours. Someone who's done that can't be the one who decides what's fair.", "Memang untuk Nenek. Tapi kubiarkan orang lain yang dicurigai, sehari penuh. Jamnya kuhitung. Orang yang pernah begitu tidak pantas menentukan apa yang adil."),
    p("haru", "...Did Sayo really sell the whole beach? And afterwards they still filled her bowl?", "...Nenek Sayo benar-benar pernah menjual satu pantai? Dan setelah itu mangkuknya tetap diisi orang?"),
  ],
  naya: () => [
    p("naya", "I'd be good at it. I'd make lists. Everyone would have a number and be treated fairly, and in three years you'd all be very polite to one another.", "Aku pasti bisa. Akan kubuat daftar. Semua orang punya nomor dan diperlakukan adil, dan tiga tahun lagi kalian semua jadi sopan sekali satu sama lain."),
    p("naya", "That isn't modesty. I know what I'm like with forty names in front of me. Here I've got nine children, and I can tell which of them is lying when they say they've already eaten.", "Ini bukan merendah. Aku tahu diriku kalau di depanku ada empat puluh nama. Di sini muridku sembilan, dan aku tahu siapa yang bohong waktu bilang sudah makan."),
    p("naya", "Ask me again once they're grown. Or ask one of them.", "Tanya aku lagi kalau mereka sudah besar. Atau tanya salah satu dari mereka."),
  ],
  third: (s) => third(s) === "aoi" ? [
    p("aoi", "I came here over the water at night, with an axe and other people's children.", "Aku datang ke sini lewat laut, malam-malam, membawa kapak dan anak-anak orang lain."),
    p("aoi", "I've built thirty doors on this island. I know who locks theirs at night, and who's stopped. That's all I know about leading.", "Sudah tiga puluh pintu kubuat di pulau ini. Aku tahu siapa yang masih menguncinya di malam hari, dan siapa yang sudah tidak lagi. Cuma itu yang kutahu soal memimpin."),
    p("aoi", "But I wasn't born here. They'd always say: she does it well, for someone from the reef. ...Would they? Still?", "Tapi aku tidak lahir di sini. Mereka akan selalu bilang: lumayan, untuk orang karang. ...Masih begitu, tidak, ya?"),
  ] : [
    p("kenji", "Me? I build things so that they float away. That's the whole of my trade.", "Aku? Aku membuat barang supaya hanyut menjauh. Pekerjaanku memang itu."),
    p("kenji", "I've stood on that pier and waved to everybody who left. I know who looked back and who didn't. That's all I know about leading.", "Aku berdiri di dermaga itu dan melambai kepada semua yang pergi. Aku tahu siapa yang menoleh dan siapa yang tidak. Cuma itu yang kutahu soal memimpin."),
    p("kenji", "They'd say: he's only got wood in his head. And they'd be right. ...It's good wood, though.", "Orang bakal bilang: isi kepalanya cuma kayu. Dan mereka benar. ...Tapi kayunya bagus, lho."),
  ],
  choose: (s) => [
    p("sayo", "Well? What did they say?", "Bagaimana? Apa kata mereka?"),
    p(null, "You tell her. One thinks she has done something too bad. One thinks she would do it too well. And one thinks the others would never quite mean it.", "Kamu ceritakan. Yang satu merasa kesalahannya terlalu besar. Yang satu merasa akan terlalu pandai melakukannya. Dan yang satu lagi merasa orang-orang tidak akan benar-benar mau."),
    p("sayo", "Good. If somebody says yes at once, take the seal and run.", "Bagus. Kalau ada yang langsung bilang mau, ambil stempelnya lalu lari."),
    ask("sayo", "And whom will you put forward?", "Jadi siapa yang kamu usulkan?",
      ["haru", "Haru. She knows what it is to put something right", "Haru. Dia tahu rasanya memperbaiki kesalahan"],
      ["naya", "Naya. She knows when somebody hasn't eaten", "Naya. Dia tahu kalau ada yang belum makan"],
      third(s) === "aoi" ? ["third", "Aoi. She knows who has stopped locking their door", "Aoi. Dia tahu siapa yang sudah tidak mengunci pintu"] : ["third", "Kenji. He knows who looked back", "Kenji. Dia tahu siapa yang menoleh"],
      ["none", "Nobody. Let them work it out without me", "Tidak ada. Biar mereka tentukan sendiri tanpa aku"]),
  ],
  letter: (s) => [
    s.rule.end === "lost" ? p(null, "Ren has the seal, but he has asked you for the letter that goes with it. With him everything turns into a song. The beginning is easy; you know it by heart. Somebody once wrote it to you.", "Stempelnya ada pada Ren, tapi dia memintamu menulis surat pengantarnya. Kalau dia yang menulis, semuanya jadi lagu. Awalnya gampang, kamu hafal. Dulu seseorang menuliskannya untukmu.")
      : p(null, "At night you take out some paper. It's a long time since you wrote a letter. The beginning is easy; you know it by heart. Somebody once wrote it to you.", "Malam hari kamu mengeluarkan kertas. Sudah lama kamu tidak menulis surat. Awalnya gampang, kamu hafal. Dulu seseorang menuliskannya untukmu."),
    p(null, "This is the island's seal. Borrow it. You will make mistakes. Make them in the open.", "Ini stempel pulau. Pinjamlah. Kamu akan berbuat salah. Berbuat salahlah secara terbuka."),
    ask(null, "And then one line that is your own. Which?", "Lalu satu baris milikmu sendiri. Yang mana?",
      ["eat", "Before anything else, ask who hasn't eaten", "Sebelum apa pun, tanyakan siapa yang belum makan"],
      ["open", "Say your mistakes aloud, before somebody has to find them", "Sebutkan kesalahanmu keras-keras, sebelum ada yang harus menemukannya"],
      ["bench", "Sit down next to people, and not across from them", "Duduklah di sebelah orang, jangan di seberangnya"]),
  ],
  hand: (s) => [
    p(null, "This time nobody asks who has been here long enough to vote. Whoever comes gets a slip of paper. Samsu gets one as well, and spends a very long time writing on it.", "Kali ini tidak ada yang bertanya siapa yang sudah cukup lama di sini untuk ikut memilih. Siapa pun yang datang dapat selembar kertas. Samsu juga dapat, dan lama sekali menulisnya."),
    ...(s.years.picks.next === "naya" ? [
      p("naya", "I've made a list of reasons against me. Nobody wants to read it. Udin has folded it into a boat.", "Sudah kubuat daftar alasan kenapa jangan aku. Tidak ada yang mau membacanya. Udin melipatnya jadi perahu."),
      p("haru", "My sister! Now everybody's going to have homework.", "Kakakku! Sekarang semua orang bakal dapat PR."),
    ] : s.years.picks.next === "third" ? third(s) === "aoi" ? [
      p("aoi", "They all put up their hands. Also those who stood on the beach that night and said there was no room. I've counted. I'm from here. ...I'm just going outside for a moment.", "Semuanya mengangkat tangan. Juga mereka yang malam itu berdiri di pantai dan bilang tidak ada tempat. Sudah kuhitung. Aku orang sini. ...Aku keluar sebentar, ya."),
      p("jiro", "Leave her. She's building something. She always does when she's happy.", "Biarkan. Dia sedang membuat sesuatu. Kalau senang memang begitu."),
    ] : [
      p("kenji", "Me. They've really gone and done it. I'll have to take off the hat. Or do I keep it on for this?", "Aku. Mereka benar-benar memilihku. Topinya harus kulepas. Atau justru dipakai?"),
      p("jiro", "Keep it on. Then we'll know which one is you.", "Pakai saja. Biar kami tahu yang mana orangnya."),
    ] : s.years.picks.next === "none" ? [
      p(null, "They argue until midnight without you. It's dreadful. It's about chairs, about fish, and once about a buffalo. Then they come out: Haru until spring, after her Naya, and after that whoever has learned it by watching.", "Mereka berdebat sampai tengah malam tanpa kamu. Kacau sekali. Soal kursi, soal ikan, sekali soal kerbau. Lalu mereka keluar: Haru sampai musim semi, sesudah itu Naya, dan seterusnya siapa pun yang sudah belajar dengan melihat."),
      p("mika", "By turns. Like the water. Don't look so surprised. We were paying attention.", "Bergiliran. Seperti air. Jangan heran begitu. Kami kan memperhatikan."),
    ] : [
      p("haru", "But I told them everything! The sacks, and that I let somebody else be blamed for it! ...And then they voted for me?", "Padahal sudah kuceritakan semuanya! Soal karung itu, dan soal orang lain yang kubiarkan dituduh! ...Lalu mereka malah memilihku?"),
      p("mika", "Because of that, you silly thing. Sit up straight.", "Justru karena itu, dasar. Duduk yang tegak."),
    ]),
    s.rule.end === "council" ? p(null, "Seven pieces of a seal are laid on the table. For one evening they fit together again. Then somebody new divides them up.", "Tujuh potong stempel diletakkan di meja. Untuk semalam semuanya menyatu lagi. Lalu orang baru yang membagikannya.")
      : s.rule.end === "lost" ? p(null, "Ren lays the seal on the table and pushes it across. A bowl, a coin, a smile, a tree. Then he looks at his hands, and one of them is already beating time.", "Ren meletakkan stempel di meja, lalu mendorongnya ke seberang. Mangkuk, koin, senyum, pohon. Lalu dia memandang tangannya, dan yang satu sudah mengetuk irama.")
      : p(null, "The seal goes across the table. A bowl, a coin, a smile, a tree. Your hand is lighter afterwards. It takes you days to get used to it.", "Stempel itu berpindah ke seberang meja. Mangkuk, koin, senyum, pohon. Setelah itu tanganmu terasa ringan. Butuh berhari-hari untuk terbiasa."),
    one(s.years.picks.line, {
      eat: p(null, "Your letter is read out, as far as your own line. Then a voice asks into the room: \"Who hasn't eaten yet?\" Eleven hands go up. One of them is Goro's. He has eaten.", "Suratmu dibacakan, sampai ke barismu sendiri. Lalu ada suara bertanya ke seisi ruangan: \"Siapa yang belum makan?\" Sebelas tangan terangkat. Salah satunya tangan Goro. Dia sudah makan."),
      open: p(null, "Your letter is read out, as far as your own line. There's a pause. \"Then I'll begin at once,\" says a voice. \"I've lost the envelope. It had something on it.\"", "Suratmu dibacakan, sampai ke barismu sendiri. Ada jeda. \"Kalau begitu kumulai sekarang,\" kata sebuah suara. \"Amplopnya hilang. Padahal ada tulisannya.\""),
      bench: p(null, "Your letter is read out, as far as your own line. Then somebody picks up the big chair, carries it all the way round the table, and puts it down next to Old Jiro.", "Suratmu dibacakan, sampai ke barismu sendiri. Lalu kursi besar itu diangkat, dibawa memutari meja, dan diletakkan di sebelah Pak Jiro."),
    }),
    p("ren", "I always thought my song was finished. It's got a second part. I only didn't know that somebody else was going to sing it.", "Kukira laguku sudah selesai. Ternyata ada bagian keduanya. Aku cuma tidak tahu bahwa yang menyanyikannya orang lain."),
    p("sayo", "There. Now you're like me: no use at all, and invited everywhere.", "Nah. Sekarang kamu sama seperti aku: tidak berguna sama sekali, dan diundang ke mana-mana."),
    p(null, "Outside, somebody has lit the old lantern. It wasn't you. You stand there for a while and look at how well it burns.", "Di luar, seseorang menyalakan lentera tua. Bukan kamu. Kamu berdiri sebentar dan memandang nyalanya yang terang."),
  ],
  // --- one small thing each spring
  small: () => [
    p(null, "A cloud moves across the sun. A little girl disappears under the bench. Samsu closes his book, lies down on his stomach and looks in at her. \"Is there room?\" he asks.", "Awan lewat di depan matahari. Seorang anak perempuan menghilang ke bawah bangku. Samsu menutup bukunya, tengkurap, dan menengok ke dalam. \"Masih muat?\" tanyanya."),
    p(null, "His legs have got long. They stick out on the other side. They count together, and he counts a little more slowly than she does.", "Kakinya sudah panjang. Menyembul di sisi sebelah. Mereka menghitung berdua, dan dia menghitung sedikit lebih pelan daripada anak itu."),
    p("naya", "I didn't teach him that. I only know where he got it from.", "Itu bukan aku yang mengajari. Aku cuma tahu dari mana dia belajar."),
  ],
  steps: () => [
    p("udin", "She can walk! From Naya to me, four steps. Naya calls it the living room. She calls it sailing over.", "Dia sudah bisa jalan! Dari Naya ke aku, empat langkah. Kata Naya itu ruang tamu. Kata dia itu menyeberang laut."),
    p(null, "In the middle of the sea the child sits down and is very pleased with herself.", "Di tengah laut anak itu duduk, dan kelihatan puas sekali."),
    p("sayo", "I'd have done it just the same. Got halfway, and waited to see who comes.", "Aku juga akan begitu. Jalan setengah, lalu menunggu siapa yang datang menjemput."),
  ],
  rod: () => [
    p("jiro", "That's it. I'm giving up fishing. My hands shake so much that the fish get seasick.", "Sudah. Aku berhenti memancing. Tanganku gemetar sampai ikannya mabuk laut."),
    p("jiro", "From now on I'll sit on the pier and tell the others what they're doing wrong. I've been practising for sixty years.", "Mulai sekarang aku duduk di dermaga dan memberi tahu orang lain apa salahnya. Sudah enam puluh tahun aku latihan."),
    p(null, "He gives you his rod. In the evening he comes by to ask if you're treating it well. The next evening, too.", "Pancingnya diberikan kepadamu. Sorenya dia mampir, bertanya apakah pancing itu kamu rawat baik-baik. Besok sorenya juga."),
  ],
  wood: ({ rule }) => [
    rule.picks.inn === "yes" ? p("haru", "Ninety-four stumps, do you remember? I wanted to count them again today, and I couldn't find them. There's a wood in the way.", "Sembilan puluh empat tunggul, ingat? Hari ini mau kuhitung lagi, tapi tidak ketemu. Terhalang hutan.")
      : rule.picks.inn === "terms" ? p("haru", "The crooked one is the tallest now! I told Goro. He came over specially, to stand next to it.", "Yang bengkok itu sekarang paling tinggi! Kuberi tahu Goro. Dia sengaja menyeberang, cuma untuk berdiri di sebelahnya.")
        : p("haru", "I've still got the ribbons, all ninety-four. The trees have grown so thick that they don't go round any more. I had to tie two together.", "Pitanya masih kusimpan, sembilan puluh empat. Pohonnya sudah gemuk sampai pitanya tidak cukup lagi. Terpaksa kusambung dua-dua."),
    p(null, "At the edge of the wood stand deer. You stop counting at eleven. They look at you as if you were the one who's visiting.", "Di tepi hutan berdiri rusa. Kamu berhenti menghitung di sebelas. Mereka memandangmu seolah kamulah yang sedang bertamu."),
  ],
  boat: () => [
    p(null, "A boat, early in the morning. Somebody gets out with one bag and a letter, walking as if they were late for something.", "Pagi-pagi ada perahu. Seseorang turun membawa satu tas dan sepucuk surat, jalannya seperti orang yang terlambat."),
    p("yuki", "Don't look at me. I'm only the one with the broom. This time it's you who's got something to say.", "Jangan lihat aku. Aku cuma tukang sapu. Kali ini kamu yang harus bicara."),
    p(null, "There's so much to explain. The lantern. The drum. The rope and the twelve sacks. \"You've come just at the right time,\" you say. \"We're about to eat.\"", "Banyak sekali yang harus dijelaskan. Lentera. Bedug. Tali, dan dua belas karung itu. \"Kamu datang tepat waktu,\" katamu. \"Kami baru mau makan.\""),
  ],
  quiet: () => [
    p(null, "Nothing happens today.", "Hari ini tidak terjadi apa-apa."),
    p(null, "The rice is growing. Two people are quarrelling about a chair. Somebody is mending a net, and his foot is keeping time to a song that has two parts now.", "Padi sedang tumbuh. Ada dua orang bertengkar soal kursi. Ada yang menambal jala, kakinya mengetuk irama lagu yang sekarang sudah punya dua bagian."),
    p("sayo", "Were you waiting for something, little one? So was I, for years. Look. There it is.", "Kamu sedang menunggu sesuatu, Cucuku? Aku dulu juga, bertahun-tahun. Lihat. Itu dia."),
    p(null, "The sea lies there and does what it always does. This day is yours. So is the next one.", "Laut terhampar dan berbuat seperti biasanya. Hari ini milikmu. Besok juga."),
  ],
};
export const yearPages = (id: YearScene, s: Now): Page[] => BEATS[id.slice(5) as YearBeat](s);

const PICKED: Partial<Record<YearBeat, YearPick>> = { sold: "told", meet: "beach", sluice: "water", jars: "jars", choose: "next", letter: "line" };
/** What a finished scene changes. The same scene comes back if it still waits for an answer. */
export function yearTurn(y: Years, id: YearScene, choice?: string): Years {
  const beat = id.slice(5) as YearBeat, key = PICKED[beat];
  if ((key && !choice) || beat !== y.at) return y;
  return { ...y, at: YEARS[nth(beat) + 1], picks: key ? { ...y.picks, [key]: choice } : y.picks };
}
/** What it does to the island. */
export const YEAR_GAIN: Partial<Record<string, Partial<Record<Meter, number>>>> = {
  "meet:back": { purse: -6, joy: 6 }, "meet:share": { purse: 3, joy: 4 }, "meet:keep": { purse: 9, joy: 1 }, net: { joy: 6 },
  "sluice:rice": { food: 5, joy: -4 }, "sluice:wells": { food: -7, joy: 5 }, "sluice:turns": { food: -2, joy: 2 }, "jars:half": { food: -3, joy: 3 }, "jars:them": { food: -5, joy: 6 }, "jars:stay": { food: -4, joy: 5 },
  cistern: { nature: 4 }, cloths: { joy: 3 }, cloud: { food: 8, joy: 8, nature: 8 }, hand: { joy: 10 }, wood: { nature: 6 }, quiet: { joy: 5 },
};

const AIMS: Partial<Record<YearStep, string>> = {
  rope: L("Talk to Old Jiro about the rope on the beach", "Bicara dengan Pak Jiro soal tali di pantai"), deed: L("Sail to Harbor Isle and talk to Goro", "Berlayar ke Pulau Bandar dan bicara dengan Goro"), sold: L("Ask Grandmother about the twelve sacks", "Tanyakan dua belas karung itu kepada Nenek"),
  meet: L("Come to the eating house in the evening", "Datang ke warung makan sore hari"), sluice: L("Talk to Mika about the water", "Bicara dengan Mika soal air"), pray: L("Go to the dry field in the morning, south of the houses", "Pergi pagi hari ke sawah yang kering, di selatan rumah-rumah"),
  haru: L("Ask Haru if she would lead", "Tanya Haru apakah dia mau memimpin"), naya: L("Ask Naya if she would lead", "Tanya Naya apakah dia mau memimpin"), choose: L("Tell Grandmother what they said", "Ceritakan jawaban mereka kepada Nenek"), hand: L("Come to the eating house in the evening. Everyone votes", "Datang ke warung makan sore hari. Semua orang memilih"),
};
const BRING: Record<string, string> = { back: L("Bring Old Jiro 12 food from the store, to buy the beach back", "Bawakan Pak Jiro 12 pangan dari Gudang, untuk membeli kembali pantai"), share: L("Bring Old Jiro 10 wood for racks on wheels", "Bawakan Pak Jiro 10 kayu untuk rak beroda"), keep: L("Bring Kenji 6 wood and 8 stone for the gate", "Bawakan Kenji 6 kayu dan 8 batu untuk gerbang") };
const CISTERN = L("Bring Kenji 12 stone for the rain box", "Bawakan Kenji 12 batu untuk kotak hujan"), THIRD: Record<string, string> = { aoi: L("Ask Aoi if she would lead", "Tanya Aoi apakah dia mau memimpin"), kenji: L("Ask Kenji if he would lead", "Tanya Kenji apakah dia mau memimpin") };
/** What the story asks for now, or what it waits for. */
export function yearAim(s: Pick<Story, "years" | "four" | "ash" | "rule">): string | null {
  if (!yearsMay(s) || ashOn(s)) return null;
  const { at, picks } = s.years, c = yearCue(s);
  if (c && ("wait" in c.by || "spring" in c.by)) return "wait" in c.by ? later(SETTING[c.scene]?.season, c.by.from) : L("Next part: the coming spring. Wait on the home island", "Babak berikutnya: musim semi tahun depan. Tunggu di pulau asal");
  return at === "racks" ? BRING[picks.beach ?? "share"] : at === "cistern" ? CISTERN : at === "third" ? THIRD[third(s)] : AIMS[at] ?? null;
}
/** The answers so far, for the journal. */
export const yearAnswers = (s: Now): string[] => (Object.entries(PICKED) as [YearBeat, YearPick][]).flatMap(([b, k]) => (s.years.picks[k] ? BEATS[b](s).at(-1)!.choices!.filter((c) => c.id === s.years.picks[k]).map((c) => c.text) : []));
/** Who leads now that the seal has been handed on, or null as long as it has not. */
export const LEADS: Record<string, string> = { haru: L("Haru leads the island now, and asks you far too often.", "Sekarang Haru yang memimpin pulau, dan terlalu sering bertanya kepadamu."), naya: L("Naya leads the island now. There are lists. They're good lists.", "Sekarang Naya yang memimpin pulau. Ada daftar di mana-mana. Daftarnya bagus."), aoi: L("Aoi leads the island now. Hardly anybody locks their door.", "Sekarang Aoi yang memimpin pulau. Hampir tidak ada lagi yang mengunci pintu."), kenji: L("Kenji leads the island now, with his hat on.", "Sekarang Kenji yang memimpin pulau, dengan topinya."), none: L("They lead by turns now, like the water in the dry year.", "Sekarang mereka memimpin bergiliran, seperti air di tahun kering.") };
export const leads = (s: Pick<Story, "years" | "rule">): string | null => (over(s.years, "hand") ? LEADS[s.years.picks.next === "third" ? third(s) : s.years.picks.next ?? "haru"] : null);
/** The season the next scene plays in, or null while it does not matter or a new spring is waited for. */
export function yearSeason(s: Pick<Story, "years" | "rule">): Season | null {
  for (const at of YEARS.slice(nth(s.years.at))) {
    const c = yearCue({ ...s, years: { ...s.years, at } }), season = c && SETTING[c.scene]?.season;
    if (!c || "spring" in c.by) return null;
    if (season) return season;
  }
  return null;
}
