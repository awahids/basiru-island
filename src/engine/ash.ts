import { L, t, words } from "../lang";
import { PEOPLE_COUNT } from "./rule";
import { ask, one, p } from "./script";
import { REASONS, type Page } from "./tale";
import type { PersonId, Story } from "./story";
import { BARNS, PALACE } from "./world";

/** Part three, the ash year. It ties the five islands together: why there is an empty place among the rice barns of Baramaya,
 *  where the people of the first island came from, and what "today yours, tomorrow someone else's" was always about.
 *  Clues lie in the earlier parts: the tune the player hums, Kenji's boat, the underside of Jiro's board, the umbrella, Isamu's eyes. */
export const STEPS = ["calm", "salim", "hill", "rahman", "siti", "return", "load", "isamu", "cross", "palace", "udin", "barn", "feed", "spring", "ask", "raise", "letter", "done"] as const;
export type AshStep = (typeof STEPS)[number];
export type Ash = {
  at: AshStep;
  picks: Partial<Record<Beat | "pot", string>>;
  /** Sacks already in the boat, who was asked for help, how far the barn is up, and whom of the south the player has met. */
  load: number; asked: PersonId[]; up: number; met: PersonId[];
  /** Lines Sayo has said on Baramaya; after a few she wants to go home. */
  told: number; back: boolean;
};
export const freshAsh = (): Ash => ({ at: "calm", picks: {}, load: 0, asked: [], up: 0, met: [], told: 0, back: false });
const HELLOS = ["salim", "rahman", "siti", "udin"] as const;
export type Beat = "signal" | "salim" | "smoke" | "book" | "stones" | "noon" | "board" | "isamu" | "shore" | "count" | "udin" | "kin" | "exodus" | "winter" | "song" | "thaw" | "said"
  | "seed" | "goro" | "rope" | "bamboo" | "wax" | "riku" | "gather" | "raised" | "night" | "after" | "stay" | "home";
export type AshScene = `ash:${Beat}` | `hello:${(typeof HELLOS)[number]}`;

const step = (a: Ash): number => STEPS.indexOf(a.at);
/** The story is under way: councils, postcards and new ranks wait. */
export const ashOn = (s: Pick<Story, "ash">): boolean => s.ash.at !== "calm" && s.ash.at !== "done";
const between = (a: Ash, from: AshStep, to: AshStep): boolean => step(a) >= STEPS.indexOf(from) && step(a) <= STEPS.indexOf(to);
/** 0..1: how much ash is in the air. */
export const gloom = (a: Ash): number => (between(a, "load", "barn") ? 1 : a.at === "feed" ? 0.45 : a.at === "spring" ? 0.2 : 0);
/** The boat finds its way by ear only. */
export const blind = (a: Ash): boolean => a.at === "cross";
/** Baramaya lies grey until the player is home again. The barn stands before that, and the first green is a finger wide. */
export const grey = (a: Ash): boolean => between(a, "load", "letter");
/** The mountain smokes, from the second sunrise until the sky is clear. */
export const smokes = (a: Ash): boolean => between(a, "hill", "spring");
/** Hard times: nobody is in the mood for feasts and full jars. */
export const hard = (a: Ash): boolean => between(a, "load", "ask");
/** Udin cannot walk until the months are over. */
export const lame = (a: Ash, id: PersonId): boolean => id === "udin" && between(a, "udin", "ask");
const BUSY: Partial<Record<PersonId, string>> = {
  rahman: L("I'd ask you for something, but everything I can think of has to wait until we're all home again.", "Ada yang ingin kuminta, tapi semuanya harus menunggu sampai kami semua pulang."),
  siti: L("Favours? Ask me again when I can see my own feet.", "Bantuan? Tanya lagi kalau aku sudah bisa melihat kakiku sendiri."),
  udin: L("My buffalo say: later. For once we agree.", "Kata kerbauku: nanti saja. Sekali ini kami sependapat."),
};
/** What somebody says instead of asking for a favour while there are more important things to do. */
export const busy = (a: Ash, id: PersonId): string | null => (BUSY[id] && between(a, "siti", "letter") ? BUSY[id]! : gloom(a) > 0 ? L("Not today. Today we only look after each other.", "Jangan hari ini. Hari ini kita saling menjaga saja.") : null);
/** It begins when Sayo is home and the first year of leading is over. */
export const mayBegin = (s: Story): boolean => s.ash.at === "calm" && s.tale.chapter === 8 && s.boat && s.rule.end !== null;

export const LOADS: Record<string, number> = { spare: 12, half: 24, all: 36 };
export const POT = { fish: 4, rice: 6 };
const HELPERS = ["mika", "goro", "salim", "isamu"] as const;
export const HEAVES = 5;
/** The empty place in the row of barns, in tiles. */
export const SIXTH = { a: BARNS.a - 1.5, b: BARNS.b - 3.5 };

/** Where people are while the story moves them. Null: at home. */
export function whereIs(s: Pick<Story, "ash">, id: PersonId): { a: number; b: number } | null {
  const { ash } = s;
  if (between(ash, "palace", "udin")) {
    if (id === "sayo") return { a: PALACE.a + 4, b: PALACE.b + 6 };
    if (id === "isamu") return { a: PALACE.a - 1, b: PALACE.b + 6.5 };
    if (id === "udin") return ROAD;
  }
  if (ash.at === "barn") return id === "sayo" ? { a: BARNS.a + 1.2, b: BARNS.b + 3.6 } : id === "isamu" ? { a: BARNS.a + 5, b: BARNS.b + 4 } : id === "udin" ? { a: PALACE.a + 4, b: PALACE.b + 6 } : null;
  if (between(ash, "feed", "ask")) {
    const guests: Partial<Record<PersonId, { a: number; b: number }>> = { rahman: { a: 57.5, b: 85.5 }, siti: { a: 54, b: 87.5 }, udin: { a: 60, b: 83.5 }, nami: { a: 55.5, b: 85 } };
    if (ash.at === "feed" && (id === "ren" || id === "isamu")) return { a: id === "ren" ? 52.5 : 58, b: id === "ren" ? 85.5 : 88 };
    if (id === "nami") return ash.at === "ask" ? null : guests.nami!;
    if (guests[id]) return guests[id]!;
  }
  // Everybody comes to lift, except Yuki. Someone has to answer the light.
  if (ash.at === "raise" && id !== "yuki") {
    const at = ROUND[RING.indexOf(id)];
    if (at) return { a: at[0], b: at[1] };
  }
  if (id === "sayo" && (ash.at === "letter" || (ash.at === "done" && !ash.back))) return { a: SIXTH.a + 1.6, b: SIXTH.b + 2.6 };
  return null;
}
const RING: PersonId[] = ["siti", "sayo", "isamu", "kenji", "salim", "mika", "jiro", "haru", "goro", "nami", "ren", "udin", "rahman", "aoi", "laila", "daeng", "hamid"];
/** Where they stand round the sixth place, clear of the shore and the other barns. */
const ROUND = [[240.6, 47.4], [238.6, 47.7], [239.7, 47.9], [240.5, 46.4], [240.6, 45.2], [240.4, 44.1], [241.6, 44.2], [241.9, 43], [240.7, 42.7], [239.4, 43.4], [243.2, 43.6], [243.6, 42.4], [242.6, 41.7], [244.8, 43.2], [238.2, 43.6], [241.5, 41.5], [239.1, 48.9]];
/** Isamu listens in the bow, and Udin is found on the mountain road. */
export const ROAD = { a: 0, b: 0 };
{ const x = 155 + (118.2 - 117.97) * 45, y = 150 - (-8.38 + 8.57) * 45; ROAD.a = y + x / 2; ROAD.b = y - x / 2; }


type Now = Pick<Story, "ash" | "rule" | "tale" | "crew">;
/** How many live on the first island: those of old, who was let in from the reef, and who came as the place grew. */
export const souls = ({ rule, crew }: Pick<Story, "rule" | "crew">): number => PEOPLE_COUNT + (rule.picks.boats === "all" ? 11 : rule.picks.boats === "limit" ? 6 : 0) + Math.min(2, crew.rank);
/** With the people of Baramaya. */
export const both = (s: Pick<Story, "rule" | "crew">): number => souls(s) + 63;
/** A page with the number of people in it, in words. */
const counted = (from: Page["from"], en: string, id: string, n: number, all = 0): Page => { const w = words(n), a = words(all || 1); return { from, text: t(L(en, id), { n: w, N: w[0].toUpperCase() + w.slice(1), all: a, All: a[0].toUpperCase() + a.slice(1) }) }; };

/** Where the trough stayed behind, she finds something else to knock on. */
const spoons = () => p(null, "Ina Siti sits by the pot, knocking on an upturned boat with two spoons. Three beats and a rest. Without noticing it, she hums along.", "Ina Siti duduk di dekat panci, mengetuk perahu terbalik dengan dua sendok. Tiga ketukan, lalu jeda. Tanpa sadar dia ikut bersenandung.");
/** Only the cart brought the seed home. */
export const seedLost = (a: Pick<Ash, "picks">): boolean => a.picks.udin === "carry" || a.picks.udin === "loose";

const BEATS: Record<Beat, (s: Now) => Page[]> = {
  signal: () => [
    p(null, "Good night comes at eight, as it always does. Your lantern first, then Isamu's, far out on the water. Tonight his goes dark, and burns, and goes dark. Three times.", "Selamat malam datang pukul delapan, seperti biasa. Lenteramu dulu, lalu lentera Isamu, jauh di tengah laut. Malam ini lenteranya padam, menyala, lalu padam lagi. Tiga kali."),
    p("sayo", "That isn't good night. When we were small, three meant: come and look, I can't tell what this is.", "Itu bukan selamat malam. Waktu kami kecil, tiga kali artinya: kemari dan lihat, aku tidak tahu ini apa."),
    p("kenji", "And this came with the mail boat. From Arunika. No seal, and the paper smells of lime.", "Dan ini datang bersama perahu pos. Dari Arunika. Tanpa segel, dan kertasnya bau jeruk nipis."),
    p(null, "\"Come before the sun does. I need someone else to see it, so that I know I'm not just old. Salim.\" Kenji reads it twice, although it isn't addressed to him.", "\"Datanglah sebelum matahari. Aku butuh orang lain untuk melihatnya, supaya aku tahu aku bukan cuma sudah tua. Salim.\" Kenji membacanya dua kali, padahal surat itu bukan untuknya."),
  ],
  salim: () => [
    p("salim", "You came. Good. Forty years I've kept this hill. That makes fourteen thousand sunrises. I know where the sun comes up.", "Kamu datang. Bagus. Empat puluh tahun aku menjaga bukit ini. Berarti empat belas ribu matahari terbit. Aku tahu dari mana matahari muncul."),
    p("salim", "For nine mornings now there have been two.", "Sudah sembilan pagi ini ada dua."),
    p("salim", "Go up before it's light. I'll wait down here. If you see it too, then it's real, and I'd like one more minute of not knowing.", "Naiklah sebelum terang. Aku tunggu di bawah saja. Kalau kamu juga melihatnya, berarti itu nyata, dan aku masih mau satu menit lagi untuk tidak tahu."),
  ],
  smoke: () => [
    p(null, "You wait in the wet grass. In the east the sky turns grey, then pink, then gold. That is the sun.", "Kamu menunggu di rumput yang basah. Langit timur berubah kelabu, lalu merah muda, lalu emas. Itu matahari."),
    p(null, "And over Baramaya, lower and redder and in the wrong place, is the other one.", "Dan di atas Baramaya, lebih rendah, lebih merah, dan di tempat yang salah, ada satu lagi."),
    p(null, "A line of smoke stands on the mountain, as straight as if somebody had used a ruler. When you put your hand on the ground, it hums. You feel it in your teeth.", "Segaris asap berdiri di atas gunung, lurus seperti ditarik dengan penggaris. Saat kamu menempelkan tangan ke tanah, tanahnya bergumam. Terasa sampai ke gigi."),
    p("salim", "...Two?", "...Dua?"),
    p("salim", "Then go to the palace. Pak Rahman has a book. It has happened before, and somebody will have written down what they did wrong.", "Kalau begitu pergilah ke istana. Pak Rahman punya sebuah buku. Ini pernah terjadi, dan pasti ada yang mencatat kesalahan mereka waktu itu."),
  ],
  book: (s) => [
    p("rahman", "Don't tell me. The wells are warm, the deer have come down to the beach, and this morning the cook's rooster walked into the sea up to its knees and just stood there.", "Tidak usah bilang. Sumur-sumur hangat, rusa turun ke pantai, dan tadi pagi ayam jago tukang masak berjalan ke laut sampai selutut, lalu berdiri saja di sana."),
    p(null, "He opens the book at a page that opens by itself. The ink has gone brown. \"The last ash year,\" he says. \"Eighty-two years ago. It's short.\"", "Dia membuka buku di halaman yang seolah terbuka sendiri. Tintanya sudah cokelat. \"Tahun abu yang terakhir,\" katanya. \"Delapan puluh dua tahun lalu. Tulisannya pendek.\""),
    p(null, "\"The mountain smoked for nine days. We waited for the harvest.\" He turns the page. The next one is empty. So are the eleven after it.", "\"Gunung berasap sembilan hari. Kami menunggu panen.\" Dia membalik halaman. Halaman berikutnya kosong. Begitu juga sebelas halaman setelahnya."),
    p("rahman", "The rice was nearly ready, you see. It's always nearly ready. Tonight I'll tell sixty-three people to walk to the harbour and leave it standing. They'll ask me only one thing. Where to?", "Padinya sudah hampir siap, begitulah. Padi memang selalu hampir siap. Malam ini aku akan menyuruh enam puluh tiga orang berjalan ke pelabuhan dan meninggalkannya. Mereka cuma akan bertanya satu hal. Ke mana?"),
    ask("rahman", t(L("Your island has {n} people and one good well. I know what I'm asking. What do I tell them?", "Pulaumu dihuni {n} orang dengan satu sumur yang bagus. Aku tahu apa yang kuminta. Apa yang harus kukatakan kepada mereka?"), { n: words(souls(s)) }), null,
      ["all", "\"To us. All of them.\"", "\"Ke tempat kami. Semuanya.\""],
      ["old", "\"The children and the old first. Then we'll see how many fit.\"", "\"Anak-anak dan orang tua dulu. Setelah itu kita lihat berapa yang muat.\""],
      ["ask", "\"I can't promise that alone. Let me ask at home.\"", "\"Aku tidak bisa menjanjikannya sendirian. Biar kutanya dulu di rumah.\""]),
  ],
  stones: () => [
    p("siti", "So he's opening the gate. Good. My sister can go, and the children, and the cat if anyone can catch it. I'm staying.", "Jadi dia membuka gerbang. Bagus. Adikku boleh pergi, anak-anak juga, dan kucingnya kalau ada yang bisa menangkap. Aku tinggal."),
    p("siti", "When people run, they run away from something. Nobody thinks about where back is. Somebody has to stay and make a noise, so that they can find it.", "Kalau orang lari, mereka lari dari sesuatu. Tidak ada yang memikirkan jalan pulang. Harus ada yang tinggal dan berbunyi, supaya mereka bisa menemukannya."),
    p(null, "She lays her hand on a long wooden trough, worn hollow by pestles. Rantok, they call it. They pound it when there is rice. When there is none they pound it anyway, so that nobody forgets the sound.", "Dia meletakkan tangan di atas lesung kayu yang panjang, cekung termakan alu. Mereka menyebutnya rantok. Dipukul kalau ada padi. Kalau tidak ada, tetap dipukul, supaya tak seorang pun lupa bunyinya."),
    p(null, "Next to the five barns lie four flat stones with nothing on them. The grass around them has been cut. The stones have been swept.", "Di sebelah kelima lumbung ada empat batu datar tanpa apa-apa di atasnya. Rumput di sekelilingnya dipotong. Batunya disapu."),
    p("siti", "My grandmother swept them, then my mother, now me. Once I asked her what had happened to the sixth barn. She said, nothing has happened to it. It isn't gone. It's out.", "Dulu nenekku yang menyapunya, lalu ibuku, sekarang aku. Pernah kutanya apa yang terjadi dengan lumbung keenam. Kata Nenek, tidak terjadi apa-apa. Dia bukan hilang. Dia sedang keluar."),
    p("siti", "Go home, child. When you hear it you'll know. And when you come back, wipe your feet.", "Pulanglah, Nak. Kalau sudah terdengar, kamu akan tahu. Dan kalau kamu kembali, bersihkan kakimu dulu."),
  ],
  noon: ({ ash, rule, crew }) => [
    p(null, "Halfway up the beach you notice that the birds have stopped.", "Di tengah pantai kamu baru sadar burung-burung sudah berhenti bersuara."),
    p(null, "Then a sound so deep that it isn't quite a sound. Every bowl on the island rings. When you turn round, the south-east is gone. A wall stands there, and the wall is coming closer.", "Lalu sebuah bunyi, begitu dalam sampai hampir bukan bunyi. Setiap mangkuk di pulau berdenting. Saat kamu menoleh, langit tenggara sudah tidak ada. Di sana berdiri tembok, dan tembok itu mendekat."),
    p(null, "By noon it is night. What falls isn't snow. It is warm, and it doesn't melt.", "Tengah hari sudah menjadi malam. Yang turun bukan salju. Hangat, dan tidak meleleh."),
    counted("yuki", "{N}. I've counted twice, everybody's here. It's very quiet for {n}.", "{N}. Sudah kuhitung dua kali, semuanya ada. Sepi sekali untuk {n} orang.", souls({ rule, crew })),
    p("hamid", "I've beaten the drum. It is noon, and at noon it is beaten. The sky can do as it likes.", "Bedugnya sudah kupukul. Ini tengah hari, dan tengah hari bedug dipukul. Langit boleh berbuat sesukanya."),
    rule.end === "lost" ? p("ren", "I have the seal, and no idea. You've been over there. You talk. I'll stand next to you and nod.", "Stempelnya ada padaku, tapi aku tidak punya bayangan sama sekali. Kamu sudah ke sana. Kamu saja yang bicara. Aku berdiri di sebelahmu dan mengangguk.")
      : rule.end === "council" ? p("kenji", "All seven pieces of the seal are on the table. That took four minutes. Last week we needed two hours for a fence.", "Ketujuh potong stempel sudah di atas meja. Cuma empat menit. Minggu lalu kita butuh dua jam untuk urusan pagar.")
      : p(null, "They look at you. Nobody asks if you've slept.", "Mereka menatapmu. Tidak ada yang bertanya apakah kamu sudah tidur."),
    one(ash.picks.book, {
      all: p("mika", "You told them to come. All of them. I'd have said the same, and then I'd have gone behind the shed and been sick.", "Kamu menyuruh mereka datang. Semuanya. Aku pasti bilang hal yang sama, lalu pergi ke belakang gudang dan muntah."),
      old: p("mika", "The children and the old, you said. And then who tells the others that the boat is full? I couldn't. Could you?", "Anak-anak dan orang tua, katamu. Lalu siapa yang bilang ke yang lain bahwa perahunya penuh? Aku tidak sanggup. Kamu sanggup?"),
      ask: p("mika", "You said you'd ask us. Nobody has ever come home from the sea and asked us. So: yes. There. That was quick.", "Kamu bilang mau bertanya dulu kepada kami. Belum pernah ada yang pulang dari laut dan bertanya kepada kami. Jadi: ya. Nah. Cepat, kan."),
    }),
    ask("mika", "Nothing will grow here this year either. What's in the store is all there is, for them and for us. How much goes into the boat?", "Tahun ini di sini juga tidak akan ada yang tumbuh. Isi gudang itu semua yang kita punya, untuk mereka dan untuk kita. Berapa yang masuk ke perahu?",
      ["half", "Half. Then we're all equally hungry", "Separuh. Biar sama-sama lapar"],
      ["all", "Everything. We can still fish, and they can't", "Semuanya. Kita masih bisa memancing, mereka tidak"],
      ["spare", "What we can spare. I have our own people to think of", "Yang bisa disisihkan. Aku harus memikirkan orang-orang kita sendiri"]),
  ],
  board: ({ ash, crew }) => [
    one(ash.picks.noon, {
      half: p("mika", "Half, to the grain. I weighed it twice, because the first time I was crying and it got wet.", "Separuh, tepat sampai butir terakhir. Kutimbang dua kali, karena yang pertama aku menangis dan padinya basah."),
      all: p("mika", "That's the floor of the store. I'd forgotten what colour it was.", "Itu lantai gudang. Aku sudah lupa warnanya."),
      spare: p("mika", "It isn't nothing. It isn't much. We'll both be awake tonight thinking of the number.", "Bukan tidak ada. Tapi juga tidak banyak. Malam ini kita berdua akan sulit tidur memikirkan jumlahnya."),
    }),
    ...(crew.rank > 1 ? [p("daeng", "I've put it in the ledger. Out: one boat of rice. In: nothing yet. I've left the line open. A harbour master ought to know what goes there, and I don't.", "Sudah kucatat di buku besar. Keluar: satu perahu beras. Masuk: belum ada. Barisnya kubiarkan terbuka. Syahbandar mestinya tahu apa isinya, dan aku tidak tahu.")] : []),
    p("jiro", "Wait. This goes too. You've only ever seen the top of it.", "Tunggu. Ini ikut juga. Selama ini kamu cuma melihat bagian atasnya."),
    p(null, "It is the congklak board. He turns it over. On the underside, burnt into the wood, is a tall roof on four legs. Below it are seven strokes, and seven more.", "Papan congklak itu. Dia membaliknya. Di sisi bawah, dibakar ke dalam kayu, ada gambar atap tinggi di atas empat kaki. Di bawahnya tujuh goresan, dan tujuh lagi."),
    p("jiro", "My wife's mother carried it across the water in her lap. She'd never say from where. Only this: if it ever gets dark at noon, take it back.", "Ibu mertuaku membawanya menyeberangi laut di pangkuannya. Dia tak pernah mau bilang dari mana. Cuma ini: kalau suatu hari tengah hari menjadi gelap, bawa ini pulang."),
    p("sayo", "My mother used to draw that. On steamed-up windows, in flour, in the sand. I always thought it was a table.", "Ibuku sering menggambar itu. Di jendela yang berembun, di tepung, di pasir. Selama ini kukira itu gambar meja."),
    p("sayo", "I'm coming with you. Don't argue. I'm eighty-two, I have an umbrella, and this is finally the weather for it.", "Aku ikut. Jangan membantah. Umurku delapan puluh dua, aku punya payung, dan akhirnya cuacanya cocok."),
    p("kenji", "And who's going to steer? You can't see the bow from the stern. No lantern gets through that.", "Lalu siapa yang mengemudi? Haluan saja tidak kelihatan dari buritan. Tidak ada lentera yang bisa menembus itu."),
    p("sayo", "Then nobody can see. So we need someone who's used to it.", "Berarti tidak ada yang bisa melihat. Jadi kita butuh orang yang sudah terbiasa."),
  ],
  isamu: () => [
    p("isamu", "Three nights ago all the sea birds went over, the wrong way round. I couldn't tell what it was. So I did the lantern three times. I thought, she'll remember.", "Tiga malam lalu semua burung laut lewat, ke arah yang salah. Aku tidak tahu itu apa. Jadi kunyalakan lentera tiga kali. Kupikir, dia pasti ingat."),
    p("sayo", "I remembered, you turnip.", "Aku ingat, dasar lobak."),
    p("isamu", "They tell me it's dark. At noon. Everyone's walking into doors. ...I don't mean to sound pleased.", "Katanya gelap. Tengah hari begini. Semua orang menabrak pintu. ...Maaf, bukan maksudku terdengar senang."),
    p(null, "He has not left this island since he was nineteen. One hand goes to the door frame, and stays there.", "Dia belum pernah meninggalkan pulau ini sejak umur sembilan belas. Satu tangannya meraih kusen pintu, dan tetap di sana."),
    p("isamu", "I know every wave from here to the reef. Beyond that I only know that somebody's afraid. It's me. Would you lend me your arm?", "Aku kenal setiap ombak dari sini sampai karang. Di luar itu aku cuma tahu ada yang ketakutan. Aku. Boleh pinjam lenganmu?"),
    p(null, "He steps into the boat and lifts his face. The wind, the oars, Sayo's umbrella. And then, far behind all of it, wood on wood. Three beats and a rest.", "Dia melangkah ke perahu dan mengangkat wajahnya. Angin, dayung, payung Sayo. Lalu, jauh di belakang semuanya, bunyi kayu dipukul kayu. Tiga ketukan, lalu jeda."),
    p("isamu", "There. Somebody over there is pounding rice. Go where I tell you, and hush.", "Itu dia. Di sana ada yang menumbuk padi. Ikuti kata-kataku, dan jangan berisik."),
  ],
  shore: () => [
    p(null, "The keel scrapes. You step out into something soft, up to the ankles. There are no colours here. Even your hands are grey.", "Lunas perahu bergesek dengan pasir. Kamu turun ke sesuatu yang lembut, sedalam mata kaki. Di sini tidak ada warna. Tanganmu sendiri pun kelabu."),
    p("sayo", "Three beats and a rest. My mother used to knock like that on the kitchen table, when she thought nobody was in.", "Tiga ketukan, lalu jeda. Ibuku sering mengetuk meja dapur seperti itu, kalau dikiranya tidak ada orang."),
    p("isamu", "The palace is that way. I can hear a great many people trying not to cough.", "Istananya ke arah sana. Aku mendengar banyak sekali orang yang berusaha tidak batuk."),
  ],
  count: ({ ash }) => [
    one(ash.picks.book, {
      all: p("rahman", "I told them an island had said yes. One word from you. I've never opened a gate with so little in my hand, and never one that went so easily.", "Kubilang kepada mereka, ada pulau yang bilang ya. Satu kata darimu. Belum pernah aku membuka gerbang dengan bekal sesedikit itu, dan belum pernah semudah itu."),
      old: p("rahman", "The children and the old were at the pier, as you'd said. Then all the others came and sat down beside them. So it's everyone after all. I think you knew that.", "Anak-anak dan orang tua sudah di dermaga, seperti katamu. Lalu yang lain datang dan duduk di sebelah mereka. Jadi tetap semuanya. Kurasa kamu sudah tahu."),
      ask: p("rahman", "I had no answer for them. So I said, someone has gone to ask. You'd be surprised how far people will walk for that.", "Aku tidak punya jawaban untuk mereka. Jadi kubilang, ada yang sedang pergi menanyakan. Kamu akan heran, sejauh apa orang mau berjalan demi itu."),
    }),
    one(ash.picks.noon, {
      half: p(null, "When the sacks come in, nobody cheers. An old woman weighs one in her arms and says, \"That's half of somebody's.\" She has carried enough of them to know.", "Saat karung-karung dibawa masuk, tidak ada yang bersorak. Seorang nenek menimbang satu karung di lengannya. \"Ini separuh milik seseorang,\" katanya. Dia sudah cukup sering memanggul karung untuk tahu."),
      all: p(null, "The sacks go in, and go on going in. Somebody finds a wooden spoon at the bottom of the last one. That is how they learn that you have swept the floor.", "Karung-karung dibawa masuk, tidak habis-habis. Di dasar karung terakhir ada yang menemukan sendok kayu. Dari situ mereka tahu gudangmu sudah kamu sapu habis."),
      spare: p(null, "Pak Rahman counts the sacks once, and thanks you, and doesn't count them again. That is politeness, and you both know it.", "Pak Rahman menghitung karungnya sekali, berterima kasih, lalu tidak menghitungnya lagi. Itu sopan santun, dan kalian berdua tahu."),
    }),
    p("rahman", "Every morning I count posts. Today I counted people. There are sixty-three in the book, and sixty-two under this roof.", "Tiap pagi aku menghitung tiang. Hari ini aku menghitung orang. Di buku ada enam puluh tiga, di bawah atap ini enam puluh dua."),
    p("rahman", "It's Udin. He turned round for his buffalo. The mountain road.", "Udin. Dia balik lagi demi kerbaunya. Di jalan ke gunung."),
  ],
  udin: () => [
    p(null, "You find him by the snorting. He is sitting in the middle of the road, between two grey hills that turn out to be buffalo. One of his feet points in a way that feet don't.", "Kamu menemukannya dari bunyi dengus. Dia duduk di tengah jalan, di antara dua bukit kelabu yang ternyata kerbau. Salah satu kakinya mengarah ke tempat yang tidak semestinya."),
    p("udin", "I told them to run. They looked at me. They've never once done what I told them, but I thought, just this one time.", "Sudah kusuruh lari. Mereka cuma menatapku. Memang belum pernah mereka menurut, tapi kupikir, sekali ini saja."),
    p("udin", "There's a cart behind them. That's the seed rice of the whole village. That's next year, that is. Everyone forgot it, so I went back.", "Di belakang mereka ada gerobak. Isinya benih padi seluruh desa. Itu tahun depan. Semua orang lupa, jadi aku balik."),
    ask("udin", "I can't walk, they won't, and that can't. So, jockey. What now?", "Aku tidak bisa jalan, mereka tidak mau, dan gerobaknya tidak mungkin. Jadi bagaimana, joki?",
      ["cart", "Up on the cart with you. They pull, and I walk in front", "Naik ke gerobak. Mereka yang menarik, aku berjalan di depan"],
      ["carry", "Leave all of it. Up on my back", "Tinggalkan semuanya. Naik ke punggungku"],
      ["loose", "Cut them loose, and hold on to a tail. They know the way", "Lepaskan talinya, lalu pegang ekornya. Mereka tahu jalan"]),
  ],
  kin: ({ ash }) => [
    one(ash.picks.udin, {
      cart: p(null, "It takes three hours to the palace, one step at a time. Nobody has left without you. On the cart lie eleven sacks of seed, and Udin, asleep, with his mouth full of ash.", "Tiga jam sampai istana, selangkah demi selangkah. Tidak ada yang berangkat tanpa kalian. Di atas gerobak ada sebelas karung benih, dan Udin, tertidur, mulutnya penuh abu."),
      carry: p(null, "He is heavier than he looks, and he talks to the buffalo over your shoulder until he can't hear them any more. After that he doesn't talk.", "Dia lebih berat dari kelihatannya. Lewat bahumu dia terus bicara kepada kerbaunya, sampai dengusnya tak terdengar lagi. Setelah itu dia diam."),
      loose: p(null, "They walk as if there were no hurry and no ash, and they turn off the road twice where you wouldn't have. Behind you, at both places, the bridge is gone.", "Mereka berjalan seolah tidak ada yang mendesak dan tidak ada abu, dan dua kali berbelok di tempat yang tidak akan kamu pilih. Di kedua tempat itu, jembatannya ternyata sudah runtuh."),
    }),
    p("siti", "You're late. Did you wipe your feet?", "Kalian terlambat. Sudah bersihkan kaki?"),
    p(null, "Her voice is nearly gone, and her hands are wrapped in cloth. Two days and two nights she has pounded an empty trough.", "Suaranya hampir habis, tangannya terbalut kain. Dua hari dua malam dia memukul lesung kosong."),
    p(null, "Sayo doesn't answer. She stands with her feet apart, as if the ground were about to ask her something. So does Ina Siti. You look from one to the other.", "Sayo tidak menjawab. Dia berdiri dengan kaki terbuka, seolah tanah hendak menanyakan sesuatu. Ina Siti juga begitu. Kamu memandang mereka bergantian."),
    p("isamu", "There are two of you. I can hear it. Why are there two of you?", "Kalian ada dua. Aku bisa mendengarnya. Kenapa kalian ada dua?"),
    p(null, "You hold the underside of Jiro's board against the door of the first barn. A tall roof on four legs, twice. The same hand burnt both of them.", "Kamu menempelkan sisi bawah papan Jiro ke pintu lumbung pertama. Atap tinggi di atas empat kaki, dua kali. Tangan yang sama membakar keduanya."),
    p("siti", "Fourteen families went, that time. There was no rice left to give them. So they took down the sixth barn in one night, every beam with its number, and laid it in the boats. So that wherever they came ashore, there'd be one roof.", "Waktu itu empat belas keluarga yang pergi. Tidak ada padi lagi untuk bekal mereka. Jadi lumbung keenam dibongkar dalam semalam, setiap balok diberi nomor, lalu dimuat ke perahu. Supaya di mana pun mereka mendarat, ada satu atap."),
    p("sayo", "There are numbers on the beams in my kitchen. I learnt to count on them.", "Di balok dapurku ada nomor-nomor. Aku belajar berhitung dari situ."),
    p("siti", "A woman called Ratna was with them, and she was expecting. Her sister Saniah stayed, to pound the trough. Saniah was my grandmother.", "Di antara mereka ada perempuan bernama Ratna, sedang mengandung. Kakaknya, Saniah, tinggal untuk memukul lesung. Saniah itu nenekku."),
    p("sayo", "Ratna was my mother.", "Ratna itu ibuku."),
    p(null, "For a while the only sound is the ash, and ash doesn't make one.", "Sesaat satu-satunya bunyi hanyalah abu, dan abu tidak berbunyi."),
    p("sayo", "All my life I looked at the sea and wondered what was on the other side.", "Seumur hidup aku memandang laut dan bertanya-tanya apa yang ada di seberang."),
    p("siti", "Us.", "Kami."),
    ask("siti", "Well. The boats are waiting. And I said I'd stay.", "Nah. Perahu sudah menunggu. Dan aku sudah bilang akan tinggal.",
      ["with", "\"Not this time. This time nobody stays behind to knock.\"", "\"Kali ini tidak. Kali ini tidak ada yang ditinggal untuk memukul lesung.\""],
      ["trough", "\"Then the trough comes too. Home is where it sounds.\"", "\"Kalau begitu lesungnya ikut. Rumah itu di mana dia berbunyi.\""],
      ["last", "\"Then I'll knock. You go.\"", "\"Kalau begitu biar aku yang memukul. Ibu pergilah.\""]),
  ],
  exodus: ({ ash }) => [
    one(ash.picks.kin, {
      with: p("siti", "Nobody to knock. ...Then we'll all have to remember the way ourselves. Fine. Take the other end of this bag.", "Tidak ada yang memukul. ...Berarti kita semua harus ingat jalannya sendiri. Baiklah. Pegang ujung tas ini."),
      trough: p(null, "It takes six people to carry the trough to the pier. Not one of them suggests leaving it.", "Butuh enam orang untuk menggotong lesung itu ke dermaga. Tak seorang pun mengusulkan untuk meninggalkannya."),
      last: p("siti", "And you'd do it, too. You're already rolling up your sleeves. No. Whoever offers that isn't to be left behind. Give me your arm.", "Dan kamu sungguh mau. Lengan bajumu sudah kamu gulung. Tidak. Orang yang menawarkan itu tidak boleh ditinggal. Sini, lenganmu."),
    }),
    p(null, "Nineteen boats, one rope through all of them, and in the first a blind man with his face to the wind, saying left, and saying right.", "Sembilan belas perahu, satu tali yang menghubungkan semuanya, dan di perahu paling depan seorang buta menghadap angin, berkata kiri, lalu berkata kanan."),
    p(null, "Sometime in the night there is a light ahead, small and yellow, exactly where it should be. Nobody points at it. Sixty-three people simply begin to breathe differently.", "Entah pukul berapa malam itu, ada cahaya di depan, kecil dan kuning, tepat di tempat seharusnya. Tak ada yang menunjuk. Enam puluh tiga orang hanya mulai bernapas dengan cara lain."),
    p("sayo", "It's there.", "Sudah kelihatan."),
    p("isamu", "I know. You've all gone quiet.", "Aku tahu. Kalian semua mendadak diam."),
  ],
  winter: ({ rule, crew }) => [
    counted(null, "{All} people on an island for {n}. There is snow, and under it ash, and under that the fields, waiting.", "{All} orang di pulau untuk {n} orang. Ada salju, di bawahnya abu, dan di bawahnya lagi sawah yang menunggu.", souls({ rule, crew }), both({ rule, crew })),
    p("haru", "There are seven in my bed. I'm not complaining. I've only learnt a great deal about feet.", "Di tempat tidurku ada tujuh orang. Aku tidak mengeluh. Aku cuma jadi tahu banyak soal kaki."),
    ...(crew.rank > 0 ? [p("laila", "I came with a loom and no furniture, so nine people fit in my room. I'm unpicking the red feast cloth. It makes four blankets. Don't tell anyone what it was going to be.", "Aku datang bawa alat tenun tanpa perabot, jadi kamarku muat sembilan orang. Kain merah untuk pesta kubongkar lagi. Jadi empat selimut. Jangan bilang siapa-siapa itu tadinya kain apa.")] : []),
    p("kenji", "Somebody's painted a question on the wall of the store. \"When are they leaving?\" It's good paint. It's mine. I didn't lend it to anyone.", "Ada yang mengecat pertanyaan di dinding gudang. \"Kapan mereka pergi?\" Catnya bagus. Cat punyaku. Aku tidak meminjamkannya ke siapa pun."),
    rule.picks.boats === "refuse" ? p(null, "You think of a beach, some while ago, and of people who swept away their own footprints as they left. You had hoped that you'd forgotten.", "Kamu teringat sebuah pantai, dulu, dan orang-orang yang menyapu jejak kaki mereka sendiri sebelum pergi. Kamu kira kamu sudah lupa.")
      : !rule.picks.boats ? p("mika", "They wash their bowls before we've finished ours. So as not to be in the way. I can't look at it.", "Mereka sudah mencuci mangkuk sebelum kita selesai makan. Supaya tidak merepotkan. Aku tidak tega melihatnya.")
      : p("aoi", "I've stood where they're standing. Nobody says \"full\". You hear them thinking it, and you start to eat more slowly.", "Aku pernah berdiri di tempat mereka. Tidak ada yang mengucapkan \"penuh\". Kamu mendengar mereka memikirkannya, lalu kamu mulai makan lebih pelan."),
    ask("nami", "I've closed the stall and brought the big pot. One pot a day, whatever we do. So: who gets how much?", "Warungku kututup, dan panci besarnya kubawa. Satu panci sehari, mau bagaimana pun. Jadi: siapa dapat berapa?",
      ["same", "The same bowl for everyone. That includes mine", "Mangkuk yang sama untuk semua. Termasuk mangkukku"],
      ["small", "Children and the sick first. The rest share what's left", "Anak-anak dan yang sakit dulu. Sisanya berbagi yang tersisa"],
      ["work", "Whoever chops wood and hauls water gets a full one", "Yang membelah kayu dan mengangkut air dapat mangkuk penuh"]),
  ],
  song: ({ ash, rule, crew }) => [
    one(ash.picks.winter, {
      same: p("nami", "The same ladle for all of them. One boy measured his with a stick. Then he measured yours. By evening everybody knew.", "Sendok yang sama untuk semua. Ada anak yang mengukur mangkuknya dengan lidi. Lalu dia mengukur mangkukmu. Sorenya semua orang sudah tahu."),
      small: p("nami", "The little ones eat first, and then they fall asleep, and the big ones talk quietly for once. As rules go, it's not a bad one.", "Yang kecil makan dulu, lalu tertidur, dan untuk sekali ini yang besar bicara pelan-pelan. Untuk ukuran aturan, lumayan."),
      work: p("nami", "The full bowls went to the strong ones, as you said. Last night three of them got up without a word and poured theirs back.", "Mangkuk penuh diberikan kepada yang kuat, seperti katamu. Semalam tiga orang di antaranya berdiri tanpa bicara, lalu menuangkannya kembali ke panci."),
    }),
    one(ash.picks.kin, {
      trough: p(null, "Ina Siti sits by the pot with one hand on her trough. Three beats and a rest. Without noticing it, she hums along.", "Ina Siti duduk di dekat panci bersama lesungnya. Tiga ketukan, lalu jeda. Tanpa sadar dia ikut bersenandung."),
      with: spoons(),
      last: spoons(),
    }),
    p("ren", "Stop. Go back. That's mine. I mean, it isn't, I had it from a sailor. I've carried it about for twenty years. It never ends. It goes up the stairs and then just stands there.", "Berhenti. Ulangi. Itu punyaku. Maksudku bukan, aku dapat dari seorang pelaut. Sudah dua puluh tahun kubawa ke mana-mana. Tidak pernah ada akhirnya. Naik tangga, lalu berdiri saja di atas."),
    p("siti", "That's because you've only got the half that went away.", "Itu karena yang kamu punya cuma separuh yang pergi."),
    p(null, "And she hums the other half. It comes down the stairs, crosses a yard, and opens a door.", "Lalu dia menyenandungkan separuh yang lain. Lagu itu menuruni tangga, melintasi halaman, dan membuka pintu."),
    p("haru", "That's what you hum. When you plant things. I told you, the very first week. That's it!", "Itu yang kamu senandungkan. Kalau sedang menanam. Sudah kubilang sejak minggu pertama. Itu lagunya!"),
    p(null, "You've hummed it all your life. You had always thought you'd made it up.", "Seumur hidup kamu menyenandungkannya. Selama ini kamu kira itu karanganmu sendiri."),
    counted(null, "First there are two voices, then twenty, then {all}. In the morning the wall of the store is white. Kenji swears that it wasn't him. His hands are white up to the wrists.", "Mula-mula dua suara, lalu dua puluh, lalu {all}. Paginya dinding gudang sudah putih. Kenji bersumpah bukan dia pelakunya. Tangannya putih sampai pergelangan.", souls({ rule, crew }), both({ rule, crew })),
  ],
  thaw: () => [
    p(null, "One morning there is a shadow on the wall. It takes you a moment to remember what makes those.", "Suatu pagi ada bayangan di dinding. Kamu butuh waktu sejenak untuk ingat apa yang membuat bayangan."),
    p("rahman", "I've been across with Isamu. Ninety-nine posts. The fields are grey up to the knee, and of the houses under the mountain there is nothing left to count.", "Aku sudah ke seberang bersama Isamu. Sembilan puluh sembilan tiang. Sawah tertutup kelabu sampai lutut, dan rumah-rumah di bawah gunung sudah tidak ada yang bisa dihitung."),
    p("siti", "Then it's time. You've done enough. We'll manage.", "Berarti sudah waktunya. Kalian sudah cukup banyak membantu. Kami bisa sendiri."),
    p(null, "She says it the way one says it with one's back against something that is about to fall.", "Dia mengatakannya seperti orang yang punggungnya menahan sesuatu yang hampir roboh."),
    ask("sayo", "Little one. I once wrote to you about things that are too heavy. Do you remember what you're supposed to do?", "Cucuku. Dulu aku pernah menulis kepadamu soal hal yang terlalu berat. Kamu ingat apa yang harus dilakukan?",
      ["i", "Say it out loud. \"I can't do this alone.\"", "Mengucapkannya. \"Aku tidak sanggup sendirian.\""],
      ["they", "Say it out loud. \"They can't do this alone.\"", "Mengucapkannya. \"Mereka tidak akan sanggup sendirian.\""],
      ["who", "Say it out loud. \"Who's coming with us?\"", "Mengucapkannya. \"Siapa yang mau ikut?\""]),
  ],
  said: ({ ash }) => [
    one(ash.picks.thaw, {
      i: p(null, "It is harder than lifting the pestle. It isn't loud, either. But now it has been said, and everybody has heard who said it.", "Rasanya lebih berat daripada mengangkat alu. Suaramu juga tidak keras. Tapi sekarang sudah terucap, dan semua orang mendengar siapa yang mengucapkannya."),
      they: p(null, "Ina Siti opens her mouth to say that it isn't so. Then she looks at her hands and shuts it again.", "Ina Siti membuka mulut hendak membantah. Lalu dia memandang tangannya, dan menutup mulutnya lagi."),
      who: p(null, "For a moment nobody moves. You have time to think that you've asked too much.", "Sesaat tidak ada yang bergerak. Kamu sempat berpikir permintaanmu terlalu besar."),
    }),
    p("mika", "Well, thank goodness. I've been standing here with my boots on since six. Where do we start?", "Nah, syukurlah. Aku sudah berdiri di sini pakai sepatu bot sejak jam enam. Kita mulai dari mana?"),
    p("sayo", "With the kitchen. It was only borrowed. And go and ask the others, all of them. In person. One doesn't send a letter for something like this.", "Dari dapurku. Itu kan cuma pinjaman. Dan pergilah meminta kepada yang lain, semuanya. Datang sendiri. Untuk hal seperti ini orang tidak mengirim surat."),
  ],
  seed: ({ ash }) => [
    p("mika", "Come and look at this. The red rice, with the short stalk. I've always said it grows nowhere but here. My mother had it from hers.", "Coba lihat ini. Padi merah, yang batangnya pendek. Dari dulu aku selalu bilang padi ini cuma tumbuh di sini. Ibuku mendapatnya dari ibunya."),
    p("mika", "Siti picked up a single grain this morning and had to sit down. It's from the slope under the mountain. They lost the last of it in the old ash year. They thought it was gone from the world.", "Tadi pagi Siti memungut satu butir, lalu terpaksa duduk. Itu padi dari lereng di bawah gunung. Mereka kehilangan yang terakhir di tahun abu dulu. Mereka kira padi itu sudah tidak ada lagi di dunia."),
    one(ash.picks.udin, {
      cart: p("mika", "So we were only minding it. For eighty-two years, and never knew whose it was. Nine sacks. They can go next to the eleven that Udin saved.", "Jadi selama ini kita cuma menjaganya. Delapan puluh dua tahun, tanpa tahu milik siapa. Sembilan karung. Taruh di sebelah sebelas karung yang diselamatkan Udin."),
      carry: p("mika", "So we were only minding it. For eighty-two years, and never knew whose it was. Nine sacks. You left the seed on the road to carry a boy. Good. Here's the seed.", "Jadi selama ini kita cuma menjaganya. Delapan puluh dua tahun, tanpa tahu milik siapa. Sembilan karung. Kamu meninggalkan benih di jalan demi menggendong Udin. Bagus. Ini benihnya."),
      loose: p("mika", "So we were only minding it. For eighty-two years, and never knew whose it was. Nine sacks. The cart stayed on the road, and Udin came home on a buffalo's tail. Good. Here's the seed.", "Jadi selama ini kita cuma menjaganya. Delapan puluh dua tahun, tanpa tahu milik siapa. Sembilan karung. Gerobaknya tertinggal di jalan, dan Udin pulang berpegangan ekor kerbau. Bagus. Ini benihnya."),
    }),
  ],
  /** Why Goro asks nothing for his ships. */
  wax: ({ rule }) => [
    p(null, "Goro doesn't look up. In front of him lie an empty sheet, a pen, and three sticks of sealing wax. They have been warm once today, and have gone hard again.", "Goro tidak mengangkat kepala. Di depannya ada kertas kosong, pena, dan tiga batang lilin segel. Lilinnya sempat dipanaskan hari ini, lalu mengeras lagi."),
    p("goro", "When it went dark at noon, I got these out before I'd even lit a lamp. My hands did it by themselves. A bad year, a loan, a harbour. That's how my father came by this one.", "Waktu siang jadi gelap, ini yang pertama kuambil. Lampu saja belum kunyalakan. Tanganku bergerak sendiri. Tahun buruk, pinjaman, dermaga. Begitulah ayahku mendapat dermaga ini."),
    one(rule.picks.loan, {
      none: p("goro", "I've lent to half the islands out here. I know what every one of them owes me. The other night I tried to remember what they're called, the people. I got as far as four.", "Separuh pulau di sini pernah meminjam padaku. Aku hafal utang mereka satu per satu. Tempo hari aku mencoba mengingat nama orang-orangnya. Cuma sampai empat."),
      borrow: p("goro", "You signed, and you paid. I sent a man to measure your pier all the same. Do you know what he told me? That people were mending it while he held the tape. At low tide. Unpaid.", "Kamu tanda tangan, dan kamu melunasi. Tapi aku tetap mengirim orang untuk mengukur dermagamu. Tahu apa laporannya? Warga sedang memperbaikinya sementara dia memegang meteran. Waktu air surut. Tanpa upah."),
      refuse: p("goro", "You told me no, up to your knees in mud. Your grandmother told my father no. He talked about it until he died. He called it pride. I called it that too, for a year.", "Kamu menolakku, dengan lumpur sampai lutut. Nenekmu dulu menolak ayahku. Sampai meninggal dia masih membicarakannya. Dia menyebutnya gengsi. Setahun ini aku juga menyebutnya begitu."),
      doors: p("goro", "You sent me home with a full ship, because every house had opened its door. I'd never carried timber back before. I didn't even know where to put it.", "Kamu menyuruhku pulang dengan kapal yang masih penuh, karena semua rumah sudah membuka pintunya. Belum pernah aku membawa pulang kayu. Aku sampai bingung mau ditaruh di mana."),
    }),
    p("goro", "The whole harbour came to my father's funeral. I was proud, until somebody told me why. They wanted to be sure that the papers were buried with him.", "Seluruh pelabuhan datang ke pemakaman ayahku. Aku bangga, sampai ada yang memberi tahu alasannya. Mereka mau memastikan surat-suratnya ikut dikubur."),
    p(null, "He pushes the wax across the table to you. All three sticks.", "Dia mendorong lilin itu ke arahmu. Ketiga batangnya."),
    p("goro", "There. Light a stove with it. And now come over here, I have to show you something on a chart.", "Ini. Pakai saja untuk menyalakan tungku. Sekarang sini, ada yang harus kutunjukkan di peta."),
  ],
  goro: ({ rule }) => [
    p("goro", "I put rocks where they are, you know that. But on my oldest chart there's a line from your island to Baramaya. I didn't draw it. I've rubbed it out three times. It's pricked right through the paper, with a needle.", "Aku menaruh karang di tempatnya, kamu tahu itu. Tapi di peta tertuaku ada garis dari pulaumu ke Baramaya. Bukan aku yang menggambar. Sudah tiga kali kuhapus. Ternyata garis itu ditusuk tembus kertas, dengan jarum."),
    p("goro", "I always thought it was a mistake. It's the way home. Somebody was afraid she'd forget it.", "Dari dulu kukira itu salah gambar. Ternyata itu jalan pulang. Ada yang takut melupakannya."),
    ...(rule.picks.boats === "limit" ? [p("goro", "Four ships, and no wax on the letter this time. The lad at the first helm is called Riku. He says he was number seven once. He's asked to be number one.", "Empat kapal, dan kali ini suratnya tanpa segel lilin. Pemuda di kemudi pertama namanya Riku. Katanya dulu dia nomor tujuh. Sekarang dia minta jadi nomor satu.")]
      : [p("goro", "Four ships, and no wax on the letter this time. I don't want anything for it. Write that down somewhere, nobody will believe me.", "Empat kapal, dan kali ini suratnya tanpa segel lilin. Aku tidak minta apa-apa. Catat itu di suatu tempat, soalnya tidak akan ada yang percaya.")]),
    p("nami", "And I'll keep the stall shut. The sign says, \"Back when they're full.\"", "Dan warungku tetap tutup. Di papannya kutulis, \"Buka lagi kalau mereka sudah kenyang.\""),
  ],
  rope: () => [
    p("salim", "Rope. That's all there is on this island, coconut rope. Forty years of evenings. I never knew what else to do with my hands. I measured it once. There's enough to go round the world.", "Tali. Cuma itu yang ada di pulau ini, tali sabut kelapa. Hasil empat puluh tahun malam-malamku. Aku tak pernah tahu tangan ini harus dipakai apa lagi. Pernah kuukur. Cukup untuk keliling dunia."),
    p("salim", "Will Kenji be there? ...Is he still angry?", "Kenji akan ada di sana? ...Dia masih marah?"),
    p(null, "You tell him that Kenji read his letter twice.", "Kamu bilang kepadanya bahwa Kenji membaca suratnya dua kali."),
    p("salim", "Twice.", "Dua kali."),
    p(null, "He takes his good shirt off the line. It is still wet. He puts it on.", "Dia mengambil kemeja bagusnya dari jemuran. Masih basah. Langsung dipakainya."),
  ],
  bamboo: () => [
    p("isamu", "Bamboo, for the roof. It's grown right up to my window. I've never seen it, I've only heard it getting closer.", "Bambu, untuk atapnya. Sudah tumbuh sampai ke jendelaku. Aku tak pernah melihatnya, cuma mendengarnya makin dekat."),
    p("isamu", "And when the barn is up, put a hook by the door. High up. I've oil enough for one more lantern.", "Dan kalau lumbungnya sudah berdiri, pasang kait di dekat pintu. Yang tinggi. Minyakku masih cukup untuk satu lentera lagi."),
    p("isamu", "Fifty years I said good night in one direction only. I never thought there might be someone behind me.", "Lima puluh tahun aku mengucapkan selamat malam ke satu arah saja. Tak pernah terpikir ada orang di belakangku."),
  ],
  /** Those who had to go on that day at the beach come back, with four ships. */
  riku: ({ rule }) => rule.picks.boats === "refuse" ? [
    p(null, "The woman at the second helm wears a carpenter's belt. You know the belt before you know the face.", "Perempuan di kemudi kedua memakai sabuk tukang kayu. Kamu mengenali sabuknya sebelum mengenali wajahnya."),
    p("aoi", "Yes. It's us. We found a harbour in the end. It took nineteen more days.", "Ya. Ini kami. Akhirnya kami menemukan pelabuhan juga. Butuh sembilan belas hari lagi."),
    p(null, "Behind her ten people climb out with saws and ropes. A child stops in front of you and looks up. It is the one who can draw.", "Di belakangnya sepuluh orang turun membawa gergaji dan tali. Seorang anak berhenti di depanmu dan mendongak. Dialah yang pandai menggambar."),
    p("aoi", "I'd thought about what I would say if I ever saw you again. It was rather long. Then somebody on the pier said that an island had lost its roofs, and we were in the boat before I'd got to the end of it.", "Aku sudah menyiapkan apa yang mau kukatakan kalau bertemu kamu lagi. Lumayan panjang. Lalu ada yang bilang di dermaga, sebuah pulau kehilangan atapnya, dan kami sudah di perahu sebelum aku sampai di akhir kalimat."),
    p("aoi", "I'm not here for you. But somebody has to hold this still.", "Aku datang bukan untukmu. Tapi harus ada yang memegang ini supaya tidak goyang."),
    p(null, "It is the end of a plumb line. She lets go only when it hangs quite straight.", "Itu ujung benang lot. Dia baru melepasnya setelah benangnya tergantung lurus."),
  ] : [
    p(null, "The first ship comes in much too fast. The lad at the helm has seen somebody on the pier, and forgotten that he is steering.", "Kapal pertama merapat terlalu cepat. Pemuda di kemudinya melihat seseorang di dermaga, dan lupa bahwa dia sedang mengemudi."),
    p("aoi", "You're too thin. You hold that tiller like a broom. And you never answered! I wrote to you every week.", "Kamu terlalu kurus. Kemudi kamu pegang seperti sapu. Dan kamu tidak pernah membalas! Tiap minggu aku menulis."),
    p(null, "\"I can't read,\" says Riku. He opens his jacket. They are all there, forty-four of them, and not one has been opened. \"I was waiting for somebody who'd read them to me in the right voice.\"", "\"Aku tidak bisa membaca,\" kata Riku. Dia membuka jaketnya. Semuanya ada, empat puluh empat surat, belum satu pun dibuka. \"Aku menunggu orang yang bisa membacakannya dengan suara yang benar.\""),
    p(null, "Aoi says nothing. She takes the hammer from her belt, the one he gave her on the beach, and lays it in his hand.", "Aoi tidak berkata apa-apa. Dia mengambil palu dari sabuknya, palu pemberian Riku di pantai, lalu meletakkannya di tangan adiknya."),
    rule.picks.rival === "beach"
      ? p(null, "Then he looks at you. \"You're the one who said my name,\" he says. \"In front of everybody. They still tell that at the harbour.\"", "Lalu dia menatapmu. \"Jadi kamu yang menyebut namaku,\" katanya. \"Di depan semua orang. Di pelabuhan masih diceritakan.\"")
      : p(null, "Then he looks at you. \"I was number seven,\" he says. He doesn't sound angry. He only wants to know whether you knew.", "Lalu dia menatapmu. \"Aku nomor tujuh,\" katanya. Suaranya tidak marah. Dia cuma ingin tahu apakah kamu tahu."),
    p("aoi", "First the barn. Then I'll read. All forty-four, and you'll sit still.", "Lumbungnya dulu. Setelah itu kubacakan. Keempat puluh empatnya, dan kamu duduk diam."),
  ],
  gather: ({ ash }) => [
    p(null, "They are all there. You hadn't known that you knew so many people.", "Mereka semua ada di sana. Kamu tidak menyangka kenal orang sebanyak ini."),
    one(ash.picks.udin, {
      cart: p("udin", "They pulled next year up that road, and me on top of it. Now they expect a medal. I said, first the barn.", "Mereka menarik tahun depan melewati jalan itu, plus aku di atasnya. Sekarang mereka minta medali. Kubilang, lumbung dulu."),
      carry: p("udin", "Guess who was standing in the race field this morning! Both of them. Thinner, and very offended. They won't look at you.", "Tebak siapa yang tadi pagi berdiri di sawah lomba! Dua-duanya. Lebih kurus, dan tersinggung berat. Mereka tidak mau melihatmu."),
      loose: p("udin", "They found the way in the dark, twice. I've told everyone that I trained them. They've told nobody.", "Mereka menemukan jalan dalam gelap, dua kali. Aku bilang ke semua orang bahwa aku yang melatih. Mereka tidak bilang apa-apa."),
    }),
    p("kenji", "You're late.", "Kamu terlambat."),
    p("salim", "It was one sunrise.", "Cuma satu matahari terbit."),
    p("kenji", "It was forty years!", "Empat puluh tahun!"),
    p("salim", "It was a good one.", "Tapi bagus sekali."),
    p(null, "Kenji looks at the wet shirt. Then he hands him the other end of the beam.", "Kenji memandang kemeja basah itu. Lalu dia menyodorkan ujung balok yang satunya."),
    p("sayo", "One to forty. I've always hated that kitchen. It smokes, and the door sticks. Mind the edges.", "Nomor satu sampai empat puluh. Dari dulu aku benci dapur itu. Asapnya tidak keluar, pintunya macet. Hati-hati pinggirnya."),
    p(null, "She has kissed every one of them. You saw it. She knows that you did.", "Setiap balok sudah diciumnya. Kamu melihatnya. Dia tahu kamu melihat."),
    p("siti", "All together, on the beat. We don't lift together because we're strong. We do it so that nobody can tell who isn't.", "Sama-sama, ikuti ketukan. Kita mengangkat bersama bukan karena kita kuat. Tapi supaya tidak ketahuan siapa yang tidak kuat."),
  ],
  raised: ({ ash }) => [
    p(null, "The last peg goes in. Somebody says \"forty\", because that is the number on the beam, and for a while nobody is any use for anything.", "Pasak terakhir masuk. Ada yang berkata \"empat puluh\", karena itulah nomor di baloknya, dan sesaat tidak ada seorang pun yang bisa berbuat apa-apa."),
    p("haru", "Look. Down there, between the stones. Where it was thickest.", "Lihat. Di bawah situ, di sela-sela batu. Di tempat abunya paling tebal."),
    p(null, "It is green. Not much, a finger's width. But once you have seen it, you see it everywhere.", "Hijau. Tidak banyak, cuma selebar jari. Tapi begitu kamu melihatnya, kamu melihatnya di mana-mana."),
    p("jiro", "Seven fields on that side, seven on this. A barn at each end. And you can't play one round without sowing in the other one's fields.", "Tujuh lubang di sana, tujuh di sini. Satu lumbung di tiap ujung. Dan kamu tak bisa main satu putaran pun tanpa menanam di sawah orang lain."),
    p("jiro", "My wife's mother wasn't teaching us a game, was she?", "Ibu mertuaku ternyata bukan sedang mengajari kami main, ya?"),
    p(null, "Pak Rahman has brought the book. Under the line that his grandfather drew eighty-two years ago there is still room. He writes for a long time.", "Pak Rahman membawa bukunya. Di bawah garis yang ditarik kakeknya delapan puluh dua tahun lalu, masih ada tempat. Lama sekali dia menulis."),
    p("rahman", "\"From Arunika: rope, enough to go round the world. From Harbor Isle: four ships, and soup. From Quiet Isle: bamboo, and one who could find the way.\"", "\"Dari Arunika: tali, cukup untuk keliling dunia. Dari Pulau Bandar: empat kapal, dan sup. Dari Pulau Sunyi: bambu, dan seorang yang bisa menemukan jalan.\""),
    one(ash.picks.noon, {
      half: p("rahman", "\"From the island of the fourteen families: a kitchen. Nine sacks of our own rice. And half of all they had.\"", "\"Dari pulau empat belas keluarga: sebuah dapur. Sembilan karung padi kami sendiri. Dan separuh dari semua yang mereka punya.\""),
      all: p("rahman", "\"From the island of the fourteen families: a kitchen. Nine sacks of our own rice. And all they had, with the spoon.\"", "\"Dari pulau empat belas keluarga: sebuah dapur. Sembilan karung padi kami sendiri. Dan semua yang mereka punya, beserta sendoknya.\""),
      spare: p("rahman", "\"From the island of the fourteen families: a kitchen. Nine sacks of our own rice. And one winter, with everyone around one pot.\"", "\"Dari pulau empat belas keluarga: sebuah dapur. Sembilan karung padi kami sendiri. Dan satu musim dingin, semua orang mengelilingi satu panci.\""),
    }),
    ask("rahman", "And at the bottom there's the word \"owed\". My grandfather couldn't fill it in. What shall I write?", "Dan di paling bawah ada kata \"utang\". Kakekku tak bisa mengisinya. Apa yang harus kutulis?",
      ["nothing", "\"Nothing.\"", "\"Tidak ada.\""],
      ["tomorrow", "\"Tomorrow, someone else's.\"", "\"Besok, punya orang lain.\""],
      ["room", "\"Leave some room.\"", "\"Sisakan tempat.\""]),
  ],
  night: ({ ash }) => [
    one(ash.picks.raised, {
      nothing: p(null, "\"Nothing,\" he writes. He looks at it for a while. Then he adds, in smaller letters, \"so far\".", "\"Tidak ada,\" tulisnya. Dia memandanginya sebentar. Lalu dia menambahkan dengan huruf lebih kecil, \"sejauh ini\"."),
      tomorrow: p("siti", "So you do know the second half.", "Jadi kamu tahu separuh yang kedua."),
      room: p(null, "He blots the line, leaves half a page white, and closes the book. \"We're careful people,\" he says. \"We'll dust it.\"", "Dia mengeringkan tintanya, membiarkan setengah halaman putih, lalu menutup buku. \"Kami orang yang teliti,\" katanya. \"Akan kami bersihkan debunya.\""),
    }),
    p(null, "At eight Isamu feels for the hook by the door, high up, and lights the lantern. Far to the west another one answers. And behind it, very small, a third. That is Yuki.", "Pukul delapan Isamu meraba kait di dekat pintu, yang tinggi, lalu menyalakan lentera. Jauh di barat ada yang menjawab. Dan di belakangnya, kecil sekali, satu lagi. Itu Yuki."),
    p("sayo", "Three. That used to mean: come and look, I can't tell what this is.", "Tiga. Dulu itu artinya: kemari dan lihat, aku tidak tahu ini apa."),
    p("isamu", "And? What is it?", "Lalu? Ini apa?"),
    p("sayo", "Good night, turnip.", "Selamat malam, lobak."),
  ],
  after: ({ tale, rule, crew }) => [
    p("pen", "Little one, if this letter finds you, you have landed at home, and I am not in your boat. I gave it to Kenji before you cast off. This time I haven't taken any boat at all. Don't worry about me. Be a little envious.", "Cucuku, kalau surat ini sampai kepadamu, berarti kamu sudah merapat di rumah, dan aku tidak ada di perahumu. Kutitipkan ini kepada Kenji sebelum kamu berangkat. Kali ini aku tidak naik perahu mana pun. Jangan khawatirkan aku. Iri sedikit boleh."),
    p("pen", "Siti says that in its first year a barn needs someone in it who knows the numbers on the beams. So I'm staying until the harvest. We quarrel about how one cooks that rice. It is wonderful.", "Kata Siti, di tahun pertamanya sebuah lumbung butuh orang yang hafal nomor baloknya. Jadi aku tinggal sampai panen. Kami bertengkar soal cara memasak beras itu. Menyenangkan sekali."),
    counted("pen", "I've left you the bench, the umbrella, and {n} people. And sixty-three more, who would come at night, in the rain, without their shoes, if you said it out loud.", "Kutinggalkan untukmu bangku itu, payungnya, dan {n} orang. Dan enam puluh tiga lagi, yang akan datang malam-malam, kehujanan, tanpa alas kaki, kalau kamu mengucapkannya.", souls({ rule, crew })),
    { from: "pen", text: t(L("I asked you once why you get up in the morning, and you told the lantern: \"{say}.\" I've thought it over here. Before any of us, somebody got up in the morning and took down a barn.", "Dulu aku bertanya kenapa kamu bangun di pagi hari, dan jawabanmu kepada lentera: \"{say}.\" Di sini aku memikirkannya lagi. Jauh sebelum kita semua, ada yang bangun di pagi hari dan membongkar sebuah lumbung."), { say: t(REASONS[tale.reason ?? "care"].say) }) },
    p("pen", "This morning the sun came up over the sea. Once, and in the right place. Come and see it some time. Bring nothing. No, bring the umbrella.", "Tadi pagi matahari terbit di atas laut. Satu kali, dan di tempat yang benar. Kapan-kapan datanglah melihatnya. Tidak usah bawa apa-apa. Eh, bawa payungnya."),
  ],
  stay: ({ ash }) => [STAY[Math.min(ash.told, STAY.length - 1)]],
  home: () => [
    p("sayo", "The harvest's in. All forty beams are still where I put them. Now I'd like to sleep in a house where the kitchen doesn't talk to me.", "Panen sudah selesai. Keempat puluh baloknya masih di tempat aku menaruhnya. Sekarang aku mau tidur di rumah yang dapurnya tidak mengajakku bicara."),
    p("siti", "I'm coming along for a month. Somebody has to show Mika how it's cooked.", "Aku ikut sebulan. Harus ada yang menunjukkan ke Mika cara memasaknya."),
    p("sayo", "See? I told you. We're a family that quarrels about rice. I've waited eighty-two years for that.", "Lihat? Sudah kubilang. Kita ini keluarga yang bertengkar soal nasi. Delapan puluh dua tahun aku menunggu itu."),
  ],
};
const STAY: Page[] = [
  p("sayo", "Beam seventeen creaks. It did that in my kitchen, too. I used to think it was the weather.", "Balok nomor tujuh belas berderit. Di dapurku dulu juga begitu. Kukira karena cuaca."),
  p("sayo", "I was the first child born over there. Under this very roof. And now I'm the oldest thing in it.", "Aku anak pertama yang lahir di seberang sana. Persis di bawah atap ini. Sekarang akulah yang paling tua di dalamnya."),
  p("sayo", "At eight I look west. It's strange to stand at the other end of a good night.", "Pukul delapan aku memandang ke barat. Aneh rasanya berdiri di ujung lain dari sebuah selamat malam."),
];
const HELLO: Record<(typeof HELLOS)[number], Page[]> = {
  salim: [
    p("salim", "I know that boat. Cedar, dry as a biscuit, turns on a coin. Kenji built her for the two of us. We were twenty, and we were going to sail round the world.", "Aku kenal perahu itu. Kayu cedar, kering seperti biskuit, bisa berputar di atas koin. Kenji membuatnya untuk kami berdua. Umur kami dua puluh, dan kami mau keliling dunia."),
    p("salim", "I stopped here for one night, to see a sunrise. That was forty years ago. Don't tell me if he's still angry. Tell me if he still talks to the wood.", "Aku singgah di sini semalam saja, mau melihat matahari terbit. Itu empat puluh tahun lalu. Jangan bilang apa dia masih marah. Bilang saja apa dia masih suka bicara dengan kayunya."),
  ],
  rahman: [
    p("rahman", "One palace, ninety-nine posts, and one book. My family writes down everyone who comes to this island, and everyone who leaves it.", "Satu istana, sembilan puluh sembilan tiang, dan satu buku. Keluargaku mencatat setiap orang yang datang ke pulau ini, dan setiap orang yang pergi."),
    p(null, "He turns the pages back, further than you'd expected, until he comes to a list of names. Under it somebody has drawn a line, and left half a page empty.", "Dia membalik halaman ke belakang, lebih jauh dari dugaanmu, sampai ke sebuah daftar nama. Di bawahnya ada yang menarik garis, dan membiarkan setengah halaman kosong."),
    p("rahman", "From your side of the sea nobody has come in eighty-two years. You're the first. What the empty part is for, my grandfather never said. We're careful people. We dust it.", "Dari sisi lautmu, delapan puluh dua tahun tidak ada yang datang. Kamu yang pertama. Untuk apa bagian yang kosong itu, kakekku tak pernah bilang. Kami orang yang teliti. Kami bersihkan debunya."),
  ],
  siti: [
    p(null, "Among the rice barns stands a woman with her feet apart, as if the ground were about to ask her something. You've heard that sentence before. It was about you.", "Di antara lumbung-lumbung padi berdiri seorang perempuan dengan kaki terbuka, seolah tanah hendak menanyakan sesuatu. Kamu pernah mendengar kalimat itu. Waktu itu tentang dirimu."),
    p("siti", "Five barns, child. But count the places. Six. No, don't sit on those stones. They're taken.", "Lima lumbung, Nak. Tapi coba hitung tempatnya. Enam. Jangan, jangan duduk di batu itu. Sudah ada yang punya."),
  ],
  udin: [
    p("udin", "My grandmother says a buffalo knows it three days before you do. I asked her, knows what? She said, that's what the buffalo is for.", "Kata nenekku, kerbau sudah tahu tiga hari sebelum kita. Kutanya, tahu apa? Katanya, justru itu gunanya kerbau."),
  ],
};
export const ashPages = (id: AshScene, s: Now): Page[] => (id.startsWith("hello:") ? HELLO[id.slice(6) as keyof typeof HELLO] : BEATS[id.slice(4) as Beat](s));

/** What someone has to say first, if the story has reached them. */
export function ashScene(s: Story, id: PersonId): AshScene | null {
  const { ash } = s;
  if (ash.at === "salim" && id === "salim") return "ash:salim";
  if (ash.at === "rahman" && id === "rahman") return "ash:book";
  if (ash.at === "siti" && id === "siti") return "ash:stones";
  if (ash.at === "isamu" && id === "isamu") return "ash:isamu";
  if (ash.at === "palace" && id === "rahman") return "ash:count";
  if (ash.at === "udin" && id === "udin") return "ash:udin";
  if (ash.at === "barn" && id === "siti") return "ash:kin";
  if (ash.at === "feed" && id === "nami" && ash.picks.pot) return "ash:song";
  if (ash.at === "ask" && id === "goro" && !ash.picks.wax && !ash.asked.includes(id)) return "ash:wax";
  if (ash.at === "ask" && !ash.asked.includes(id) && (HELPERS as readonly string[]).includes(id)) return ({ mika: "ash:seed", goro: "ash:goro", salim: "ash:rope", isamu: "ash:bamboo" } as const)[id as (typeof HELPERS)[number]];
  if (ash.at === "raise" && id === "siti" && !ash.picks.gather) return "ash:gather";
  if (ash.at === "done" && id === "sayo" && !ash.back) return ash.told < STAY.length ? "ash:stay" : "ash:home";
  if ((HELLOS as readonly string[]).includes(id) && !ash.met.includes(id) && !s.people[id].stage && !s.people[id].taken && !ashOn(s)) return `hello:${id as (typeof HELLOS)[number]}`;
  return null;
}
/** The ships are in, and somebody on them is waited for. */
export const landing = (s: Pick<Story, "ash" | "rule">): boolean => s.ash.at === "raise" && !s.ash.picks.riku && !s.ash.picks.gather && (s.rule.picks.boats === "limit" || s.rule.picks.boats === "refuse");
/** The state after a scene. The answer, if there was a question, is remembered under the scene's name. */
export function turn(ash: Ash, id: AshScene, choice?: string): Ash {
  if (id.startsWith("hello:")) return { ...ash, met: [...ash.met, id.slice(6) as PersonId] };
  const beat = id.slice(4) as Beat, now = choice ? { ...ash, picks: { ...ash.picks, [beat]: choice } } : ash;
  const to = (at: AshStep, more: Partial<Ash> = {}): Ash => ({ ...now, at, ...more });
  switch (beat) {
    case "signal": return to("salim");
    case "salim": return to("hill");
    case "smoke": return to("rahman");
    case "book": return choice ? to("siti") : ash;
    case "stones": return to("return");
    case "noon": return choice ? to("load") : ash;
    case "board": return to("isamu");
    case "isamu": return to("cross");
    case "shore": return to("palace");
    case "count": return to("udin");
    case "udin": return choice ? to("barn") : ash;
    case "kin": return choice ? to("feed") : ash;
    case "song": return to("spring");
    case "said": return to("ask");
    case "seed": case "goro": case "rope": case "bamboo": {
      const who = ({ seed: "mika", goro: "goro", rope: "salim", bamboo: "isamu" } as const)[beat], asked = [...ash.asked, who];
      return to(asked.length === HELPERS.length ? "raise" : "ask", { asked });
    }
    case "wax": case "riku": return { ...now, picks: { ...now.picks, [beat]: "yes" } };
    case "gather": return { ...now, picks: { ...now.picks, gather: "yes" } };
    case "night": return to("letter");
    case "after": return to("done");
    case "stay": return { ...now, told: ash.told + 1 };
    case "home": return { ...now, back: true };
    default: return now; // exodus, winter, thaw, raised: another scene follows at once
  }
}

const AIMS: Record<AshStep, string> = {
  calm: "", salim: L("Sail to Arunika and talk to Pak Salim", "Berlayar ke Arunika dan bicara dengan Pak Salim"), hill: L("Climb the hill on Arunika before sunrise", "Naik ke bukit Arunika sebelum fajar"),
  rahman: L("Sail to Baramaya and talk to Pak Rahman at the palace", "Berlayar ke Baramaya dan bicara dengan Pak Rahman di istana"), siti: L("Talk to Ina Siti at the rice barns, in the east of Baramaya", "Bicara dengan Ina Siti di lumbung padi, di timur Baramaya"), return: L("Sail home and tell the others", "Berlayar pulang dan beri tahu yang lain"),
  load: L("Load the boat at the south beach: {n}/{all} food", "Muat perahu di pantai selatan: {n}/{all} pangan"), isamu: L("Fetch Isamu from Quiet Isle", "Jemput Isamu di Pulau Sunyi"), cross: L("Follow the sound of the trough to Baramaya", "Ikuti bunyi lesung ke Baramaya"),
  palace: L("Talk to Pak Rahman at the palace on Baramaya", "Bicara dengan Pak Rahman di istana Baramaya"), udin: L("Look for Udin on the road to the mountain on Baramaya", "Cari Udin di jalan menuju gunung Baramaya"), barn: L("Go to Ina Siti at the rice barns, in the east of Baramaya", "Temui Ina Siti di lumbung padi, di timur Baramaya"),
  feed: L("Bring Nami 4 fish and 6 rice for the big pot", "Bawakan Nami 4 ikan dan 6 padi untuk panci besar"), spring: L("Wait for the light to come back", "Tunggu cahaya kembali"), ask: L("Ask the islands for help: {n}/{all}", "Minta bantuan ke pulau-pulau: {n}/{all}"),
  raise: L("Raise the sixth barn on Baramaya", "Dirikan lumbung keenam di Baramaya"), letter: L("Sail home", "Berlayar pulang"), done: "",
};
export const ashAim = (a: Ash): { text: string; vars: Record<string, number> } => ({ text: a.at === "raise" && !a.picks.gather ? L("Go to the barns on Baramaya. Everyone is there", "Pergi ke lumbung di Baramaya. Semua orang sudah di sana") : AIMS[a.at], vars: a.at === "load" ? { n: a.load, all: LOADS[a.picks.noon ?? "half"] } : { n: a.asked.length, all: HELPERS.length } });
/** The answers so far, for the journal. */
export const answers = (s: Now): string[] => (["book", "noon", "udin", "kin", "winter", "thaw", "raised"] as const).flatMap((b) => BEATS[b](s).at(-1)!.choices!.filter((c) => c.id === s.ash.picks[b]).map((c) => c.text));

/** What Isamu says while he listens. `way` is where the sound comes from on the screen, in eighths from the right, clockwise. */
export const HEARS = [L("To the right. Keep listening", "Ke kanan. Terus dengarkan"), L("Right, and down a little", "Kanan, agak ke bawah"), L("Below us. Turn down", "Di bawah kita. Belok ke bawah"), L("Left, and down a little", "Kiri, agak ke bawah"), L("To the left. Hush now", "Ke kiri. Sst, tenang"), L("Left, and up a little", "Kiri, agak ke atas"), L("Above us. Go up", "Di atas kita. Naik"), L("Right, and up a little", "Kanan, agak ke atas")];
export const STRAIGHT = L("Yes. Just like that. Straight on", "Ya. Begitu saja. Lurus terus"), NEAR = L("Close now. I can smell wet thatch", "Sudah dekat. Aku mencium atap yang basah");
export const LIFTS = [L("Four posts on four stones. Numbers one to four", "Empat tiang di atas empat batu. Nomor satu sampai empat"), L("The floor goes on. Kenji and Salim argue about a peg", "Lantainya terpasang. Kenji dan Salim berdebat soal satu pasak"), L("The frame is up. Sayo calls out the numbers with her eyes shut", "Rangkanya berdiri. Sayo menyebut nomornya sambil memejamkan mata"), L("Bamboo and thatch. Isamu ties every knot by touch", "Bambu dan ilalang. Isamu mengikat setiap simpul dengan meraba"), L("Number forty", "Nomor empat puluh")];
export const goodAsh = (a: Ash): boolean => STEPS.includes(a.at) && typeof a.picks === "object" && [a.load, a.up, a.told].every((n) => Number.isInteger(n) && n >= 0 && n < 100) && Array.isArray(a.asked) && Array.isArray(a.met) && typeof a.back === "boolean";
