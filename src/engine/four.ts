import type { Season } from "../art/palette";
import { HILLTOP } from "./world";
import { L } from "../lang";
import { ashOn, seedLost } from "./ash";
import { ask, later, one, p } from "./script";
import type { Page } from "./tale";
import type { PersonId, Story } from "./story";

/** Part four, four seasons: what comes after the ash. A child who is afraid of the sky, the last deer, a wedding between two islands, and a month of fasting.
 *  Each story leans on the ones before: the child of the first sees the moon in the last. Nothing here can be lost. */
export const FOUR = ["quiet", "naya", "ask", "night", "after", "rows", "deer", "law", "edge", "rice", "groom", "aunt", "yes", "dish", "wed", "moon", "hilal", "fast", "table", "iftar", "takbir", "eid", "done"] as const;
export type FourStep = (typeof FOUR)[number];
export type FourPick = "teacher" | "dark" | "law" | "way" | "home" | "zakat" | "sorry";
export type Four = { at: FourStep; picks: Partial<Record<FourPick, string>> };
export const freshFour = (): Four => ({ at: "quiet", picks: {} });
export const goodFour = (f: Four): boolean => FOUR.includes(f.at) && typeof f.picks === "object" && !!f.picks;
/** The scenes. Most are called like the step they belong to; "cloud" opens the first story. */
export type FourBeat = "cloud" | Exclude<FourStep, "quiet" | "done" | "table">;
export type FourScene = `four:${FourBeat}`;
type Now = Pick<Story, "four" | "ash" | "rule" | "people" | "crew">;

const nth = (f: Four): number => FOUR.indexOf(f.at);
export const past = (f: Four, step: FourStep): boolean => nth(f) >= FOUR.indexOf(step);
/** Between the first evening of the new moon and the feast nobody eats by day. */
export const fasting = (f: Four): boolean => past(f, "fast") && !past(f, "eid");

/** What moves a step on. `talk`: to this person. `wait`: comes by itself at home after so many seconds, between two hours. `go`: stand there, between two hours. `bring`: food, handed to someone. */
export type Cue = { talk: PersonId } | { wait: number; from: number; to: number } | { go: "musala" | "hill"; from: number; to: number } | { deer: true } | { bring: "dish" | "table"; to: PersonId };
export function cue(s: Pick<Story, "four">): { by: Cue; scene: FourBeat } | null {
  const { at, picks } = s.four, day = { from: 7, to: 17 };
  switch (at) {
    case "quiet": return { by: { wait: 40, from: 7, to: 11 }, scene: "cloud" };
    case "naya": return { by: { talk: "naya" }, scene: "naya" };
    case "ask": return { by: { talk: picks.teacher as PersonId }, scene: "ask" };
    case "night": return { by: { go: "musala", from: 19, to: 28 }, scene: "night" };
    case "after": return { by: { wait: 6, from: 7, to: 17 }, scene: "after" };
    case "rows": return { by: { wait: 60, ...day }, scene: "rows" };
    case "deer": return { by: { deer: true }, scene: "deer" };
    case "law": return { by: { talk: "mika" }, scene: "law" };
    case "edge": return { by: { wait: 30, from: 15, to: 20 }, scene: "edge" };
    case "rice": return { by: { wait: 60, ...day }, scene: "rice" };
    case "groom": return { by: { talk: "udin" }, scene: "groom" };
    case "aunt": return { by: { talk: "siti" }, scene: "aunt" };
    case "yes": return { by: { talk: "naya" }, scene: "yes" };
    case "dish": return { by: { bring: "dish", to: "nami" }, scene: "dish" };
    case "wed": return { by: { go: "musala", from: 0, to: 24 }, scene: "wed" };
    case "moon": return { by: { wait: 60, ...day }, scene: "moon" };
    case "hilal": return { by: { go: "hill", from: 0, to: 24 }, scene: "hilal" };
    case "fast": return { by: { wait: 4, from: 0, to: 24 }, scene: "fast" };
    case "table": return { by: { bring: "table", to: "hamid" }, scene: "iftar" };
    case "iftar": return null;
    case "takbir": return { by: { wait: 25, from: 0, to: 24 }, scene: "takbir" };
    case "eid": return { by: { go: "musala", from: 0, to: 24 }, scene: "eid" };
    default: return null;
  }
}
export const DISH = { fish: 4, rice: 8 }, TABLE = 12;
/** It begins once the ash year is over and nothing else is going on. */
export const fourMay = (s: Pick<Story, "ash">): boolean => s.ash.at === "done";
export const fourScene = (s: Story, id: PersonId): FourScene | null => {
  const c = fourMay(s) ? cue(s) : null;
  return c && "talk" in c.by && c.by.talk === id ? `four:${c.scene}` : null;
};

/** Everybody round the musala for the wedding and the feast, in tiles from its middle; it opens toward +a. */
const ROUND: Partial<Record<PersonId, readonly [number, number]>> = { hamid: [3.4, -0.2], naya: [4.2, 0.8], udin: [4.2, -1], siti: [4.6, -2.4], sayo: [5.3, -1.6], haru: [5.4, 1.4], mika: [4.8, 2.4], rahman: [3.4, -2.6], isamu: [5.9, -2.8], yuki: [3.3, 2.6], jiro: [6.2, 0.4], kenji: [6.6, 2.2], salim: [6.7, 1.1], nami: [3.6, 3.9], goro: [4.8, 4], ren: [2.9, -3.8], aoi: [6, 3.6], laila: [4.4, -3.8], daeng: [7.2, -1.8] };
export function fourWhere(s: Pick<Story, "four">, id: PersonId, musala: { a: number; b: number }): { a: number; b: number } | null {
  const { at, picks } = s.four, all = at === "wed" || at === "eid", guest = at === "night" && id === picks.teacher;
  if (all || guest || (at === "night" && id === "naya")) { const r = ROUND[id]; return r ? { a: musala.a + r[0], b: musala.b + r[1] } : null; }
  // Nami cooks for the wedding on the first island.
  if ((at === "dish" || at === "yes") && id === "nami") return { a: 58.6, b: 70.2 };
  return null;
}


const BEATS: Record<FourBeat, (s: Now) => Page[]> = {
  // --- spring: the first teacher
  cloud: () => [
    p(null, "Ten in the morning. A cloud moves across the sun, an ordinary one, the size of a field. Four children on the steps go on reading aloud. The fifth has stopped.", "Pukul sepuluh pagi. Awan lewat di depan matahari, awan biasa, selebar satu petak sawah. Empat anak di tangga terus membaca keras-keras. Anak kelima berhenti."),
    p("haru", "Under the bench again. That's Samsu. His family stayed when the others sailed back. Every cloud, every time.", "Di bawah bangku lagi. Itu Samsu. Keluarganya tetap di sini waktu yang lain berlayar pulang. Setiap ada awan, selalu begitu."),
    p(null, "He is eight. He was on the mountain road on the day that noon went dark. He isn't crying. He is counting, very quietly, until it's over.", "Umurnya delapan. Dia ada di jalan gunung pada hari tengah hari menjadi gelap. Dia tidak menangis. Dia menghitung, pelan sekali, sampai semuanya lewat."),
    p("hamid", "I've tried stories, and I've tried dates. He takes the dates.", "Sudah kucoba dengan cerita, sudah kucoba dengan kurma. Kurmanya dia ambil."),
    p("hamid", "I can teach them to read the Quran, and to fold a prayer mat so that it stays folded. But sums, and maps, and why the sky does what it does? This island has never had a teacher.", "Aku bisa mengajari mereka mengaji, dan melipat sajadah supaya tetap terlipat. Tapi berhitung, membaca peta, dan kenapa langit berbuat begitu? Pulau ini belum pernah punya guru."),
    p("haru", "My sister is one! Naya. She came back from the city last night with one dress and eleven boxes of books. She says she's only visiting. Nobody visits with eleven boxes.", "Kakakku guru! Kak Naya. Tadi malam dia pulang dari kota, bawa satu baju dan sebelas kardus buku. Katanya cuma mampir. Mana ada orang mampir bawa sebelas kardus."),
  ],
  naya: ({ rule }) => [
    rule.end === "lost" ? p("naya", "You're the one who gave the seal back and still came to mend the dam. Haru wrote me nine letters about you. Four of them had drawings of buffalo.", "Jadi kamu yang mengembalikan stempel, tapi tetap datang memperbaiki bendungan. Haru menulis sembilan surat tentang kamu. Empat di antaranya bergambar kerbau.")
      : rule.end === "council" ? p("naya", "You're the one who had the seal sawn into seven pieces. Haru wrote me nine letters about you. Four of them had drawings of buffalo.", "Jadi kamu yang membuat stempel digergaji jadi tujuh. Haru menulis sembilan surat tentang kamu. Empat di antaranya bergambar kerbau.")
      : p("naya", "You're the one with the seal. Haru wrote me nine letters about you. Four of them had drawings of buffalo.", "Jadi kamu yang memegang stempel. Haru menulis sembilan surat tentang kamu. Empat di antaranya bergambar kerbau."),
    p("naya", "I taught in the city for six years. Forty children in a room, and I knew the names of thirty. I wanted a place where I'd know all of them. I didn't think that place would have one under the bench.", "Enam tahun aku mengajar di kota. Empat puluh anak satu ruangan, dan aku hafal nama tiga puluh. Aku ingin tempat yang semua namanya kuhafal. Tidak kusangka di tempat itu ada satu yang di bawah bangku."),
    p("naya", "I know what to do with a child who can't read. I don't know what to do with one who's right. The sky did fall on him. I can't tell him that it doesn't happen.", "Aku tahu cara menghadapi anak yang belum bisa membaca. Aku tidak tahu cara menghadapi anak yang benar. Langit memang pernah runtuh menimpanya. Aku tidak bisa bilang itu tidak akan terjadi."),
    ask("naya", "So before I teach him, somebody has to teach me. You know everybody on this water. Who should I learn from?", "Jadi sebelum aku mengajarinya, harus ada yang mengajari aku. Kamu kenal semua orang di laut ini. Aku harus belajar dari siapa?",
      ["isamu", "Isamu. He has lived in the dark for ten years", "Isamu. Sudah sepuluh tahun dia hidup dalam gelap"],
      ["udin", "Udin. He was on the same road, on the same day", "Udin. Dia ada di jalan yang sama, pada hari yang sama"],
      ["ren", "Ren. He knows how to play along with anything", "Ren. Dia bisa mengiringi irama apa saja"]),
  ],
  ask: ({ four }) => [
    ...(four.picks.teacher === "udin" ? [
      p("udin", "Samsu? The small one with the big ears? He walked behind my second buffalo and held on to its tail the whole way. Didn't make a sound. I thought, that one is made of iron.", "Samsu? Yang kecil, kupingnya lebar? Dia berjalan di belakang kerbauku yang kedua dan memegang ekornya sepanjang jalan. Tidak bersuara sedikit pun. Kupikir, anak itu terbuat dari besi."),
      p("udin", "Then in spring a cloud came, a little white one, and I got under the cart. Me. A jockey. You think it only happens to the small ones?", "Lalu di musim semi ada awan datang, kecil dan putih, dan aku masuk ke kolong gerobak. Aku. Seorang joki. Kamu kira cuma anak kecil yang begitu?"),
      p("udin", "Don't tell him it won't come back. He'll know that you're lying, and then he has nobody. Tell him what we do when it does. That's all I ever wanted to hear.", "Jangan bilang itu tidak akan datang lagi. Dia akan tahu kamu bohong, lalu dia tidak punya siapa-siapa. Katakan apa yang kita lakukan kalau itu datang. Cuma itu yang dari dulu ingin kudengar."),
    ] : four.picks.teacher === "ren" ? [
      p("ren", "Fear keeps time, did you know? Quick, quick, quick. I've had it before every feast I ever played at.", "Rasa takut itu punya ketukan, tahu tidak? Cepat, cepat, cepat. Selalu datang sebelum aku main di pesta mana pun."),
      p("ren", "You can't stop a drum by shouting at it. You sit down beside it and play a little slower. And after a while it listens, because nobody likes to play alone.", "Kamu tidak bisa menghentikan gendang dengan membentaknya. Kamu duduk di sebelahnya dan main sedikit lebih pelan. Lama-lama dia mendengarkan, karena tidak ada yang suka main sendirian."),
      p("ren", "Your boy counts under the bench? Then he's already playing. Somebody only has to join in.", "Anakmu itu menghitung di bawah bangku? Berarti dia sudah main. Tinggal ada yang ikut."),
    ] : [
      p("isamu", "Afraid of the dark? Tell him I've been in it for ten years, and nobody has fallen out of it yet.", "Takut gelap? Bilang padanya aku sudah sepuluh tahun di dalamnya, dan belum ada yang jatuh keluar."),
      p("isamu", "...No. Don't tell him that. When it began, everybody told me things. That I'd get used to it. That others had it worse. Not one of them asked me what I could hear.", "...Jangan. Jangan bilang begitu. Waktu gelapku mulai, semua orang memberi tahu aku macam-macam. Bahwa aku akan terbiasa. Bahwa orang lain lebih parah. Tidak satu pun bertanya apa yang bisa kudengar."),
      p("isamu", "So ask him. The dark isn't empty. It's only full of other things.", "Jadi tanyalah dia. Gelap itu tidak kosong. Isinya cuma lain."),
    ]),
    p(four.picks.teacher as PersonId, "And don't do it at noon, with everybody watching. Do it at night, when it's supposed to be dark. I'll come along. Tell your teacher to bring a lantern, and to know how to put it out.", "Dan jangan siang-siang, waktu semua orang menonton. Lakukan malam hari, waktu memang seharusnya gelap. Aku ikut. Bilang ke gurumu, bawa lentera, dan harus bisa memadamkannya."),
  ],
  night: ({ four }) => [
    p(null, "Five children on the steps of the musala, wrapped in four blankets. Naya counts them, sets the lantern down in the middle, and blows it out.", "Lima anak di tangga musala, berselimut empat kain. Naya menghitung mereka, meletakkan lentera di tengah, lalu meniupnya sampai padam."),
    p("naya", "First lesson. Nobody writes anything down, because nobody can see. Tell me three things that are still here.", "Pelajaran pertama. Tidak ada yang mencatat, soalnya tidak ada yang bisa melihat. Sebutkan tiga hal yang masih ada di sini."),
    one(four.picks.teacher, {
      isamu: p(null, "Nobody speaks. Then Isamu, somewhere to the left: \"Frogs. Forty, and one that is out of tune.\" A small voice says that there are two that are out of tune. It's the first thing Samsu has said all day.", "Tidak ada yang bicara. Lalu Isamu, dari sebelah kiri: \"Kodok. Empat puluh, dan satu yang sumbang.\" Suara kecil bilang, yang sumbang ada dua. Itu kalimat pertama Samsu hari ini."),
      udin: p(null, "Nobody speaks. Then Udin says: \"My knees. They're still here. They're shaking.\" There is a silence. \"Mine too,\" says a small voice. It's the first thing Samsu has said all day.", "Tidak ada yang bicara. Lalu Udin berkata: \"Lututku. Masih ada. Gemetar.\" Hening. \"Lututku juga,\" kata suara kecil. Itu kalimat pertama Samsu hari ini."),
      ren: p(null, "Somebody is counting, very fast and very quietly. Ren begins to tap on the step beside him, just as fast. Then a little slower. Then slower still. By fifty they are breathing together, and Samsu says: \"You.\"", "Ada yang menghitung, cepat sekali dan pelan sekali. Ren mulai mengetuk anak tangga di sebelahnya, sama cepatnya. Lalu sedikit lebih lambat. Lalu lebih lambat lagi. Pada hitungan kelima puluh napas mereka sudah seirama, dan Samsu berkata: \"Kamu.\""),
    }),
    p(null, "After that it goes quickly. The sea. The drum, if you put your ear to it. The bread that Haru is eating and thinks nobody can hear. Then somebody looks up, and it is quiet again, but in another way.", "Setelah itu lancar. Laut. Bedug, kalau telinga ditempelkan. Roti yang sedang dimakan Haru dan dikiranya tidak ada yang dengar. Lalu ada yang mendongak, dan semuanya hening lagi, tapi hening yang lain."),
    p("naya", "Yes. Those. You only get them when it's dark. I've got a whole box of books about them. Tomorrow.", "Ya. Itu. Itu cuma muncul kalau gelap. Aku punya sekardus buku tentang itu. Besok."),
    ask(null, "On the way back a small hand holds on to your sleeve. \"Will it go dark again?\" asks Samsu. \"At noon, I mean.\"", "Di jalan pulang, tangan kecil memegang lengan bajumu. \"Nanti gelap lagi, tidak?\" tanya Samsu. \"Siang-siang, maksudku.\"",
      ["truth", "\"Maybe. And then we know the way, and we go together.\"", "\"Mungkin. Kalau begitu kita sudah tahu jalannya, dan kita pergi bersama.\""],
      ["me", "\"I don't know. I'm afraid of it too.\"", "\"Aku tidak tahu. Aku juga takut.\""],
      ["lamp", "Give him the lantern. \"Then you light this one.\"", "Berikan lentera itu. \"Kalau begitu, kamu yang menyalakan ini.\""]),
  ],
  after: ({ four }) => [
    p(null, "The next morning there's a cloud. A big one. Four children look at the bench.", "Paginya ada awan. Besar. Empat anak menoleh ke bangku itu."),
    one(four.picks.dark, {
      truth: p(null, "Samsu stands up. He goes to the door, looks at the road down to the pier, all the way to the end, and nods as if he had checked something. Then he sits down again.", "Samsu berdiri. Dia ke pintu, memandangi jalan ke dermaga sampai ke ujung, lalu mengangguk seperti habis memeriksa sesuatu. Lalu dia duduk lagi."),
      me: p(null, "Samsu puts down his pencil and takes your hand. It takes you a moment to understand that he isn't holding on. He's making sure that you're all right.", "Samsu meletakkan pensilnya dan memegang tanganmu. Kamu butuh waktu sejenak untuk paham bahwa dia bukan berpegangan. Dia sedang memastikan kamu tidak apa-apa."),
      lamp: p(null, "Samsu takes the lantern from under his seat and lights it, in the middle of the morning. He puts it on the table, where everybody can have some of it. Nobody laughs.", "Samsu mengambil lentera dari bawah tempat duduknya dan menyalakannya, di tengah pagi. Dia taruh di atas meja, supaya semua kebagian. Tidak ada yang tertawa."),
    }),
    p(null, "\"Cloud,\" he says. And goes on writing.", "\"Awan,\" katanya. Lalu menulis lagi."),
    p("naya", "I've unpacked the boxes. All eleven. So I suppose I'm not visiting.", "Kardusnya sudah kubongkar. Sebelas-sebelasnya. Jadi sepertinya aku tidak cuma mampir."),
    p("hamid", "Letters from her in the morning, the Quran from me at dusk. And whoever is still awake after that may learn to fold a prayer mat.", "Pagi belajar huruf dengannya, magrib mengaji denganku. Dan siapa yang setelah itu masih bangun, boleh belajar melipat sajadah."),
  ],
  // --- summer: the last deer
  rows: () => [
    p("mika", "Nineteen rows. The red rice, the short kind. We looked after it for eighty-two years without knowing whose it was, and a deer ate nineteen rows of it in one night.", "Sembilan belas baris. Padi merah, yang batangnya pendek. Delapan puluh dua tahun kita jaga tanpa tahu milik siapa, dan seekor rusa memakannya sembilan belas baris dalam semalam."),
    p("haru", "It isn't a deer. It's the deer! I've been out every evening for a week. There used to be so many that they coughed at me. Now there's one.", "Bukan seekor rusa. Rusa yang itu! Seminggu ini tiap sore aku keluar. Dulu banyak sekali sampai aku dibatuki. Sekarang tinggal satu."),
    p("mika", "Good. Then it's only one arrow.", "Bagus. Berarti cukup satu anak panah."),
    p(null, "It goes quiet. The hunters look at their shoes. They have fed half the island from those woods. Nobody ever asked them to count.", "Semuanya diam. Para pemburu menunduk melihat sepatu. Setengah pulau makan dari hutan itu berkat mereka. Tidak pernah ada yang menyuruh mereka menghitung."),
    p("hamid", "\"Eat and drink, and do not be wasteful.\" We all know that one by heart. We know a great many things by heart.", "\"Makan dan minumlah, dan jangan berlebihan.\" Kita semua hafal yang itu. Banyak sekali yang kita hafal."),
    p("haru", "Go and look at her first. Please! In the woods to the west. You mustn't run, and you mustn't come close. You stand still, and then you stand still some more.", "Lihat dia dulu. Tolong! Di hutan sebelah barat. Jangan lari, jangan dekat-dekat. Berdiri diam, lalu berdiri diam lagi."),
  ],
  deer: () => [
    p(null, "She lifts her head. You don't breathe. She's thinner than you had thought, and one of her ears has a notch in it, as if somebody had wanted to mark a page.", "Dia mengangkat kepala. Kamu menahan napas. Dia lebih kurus dari yang kamu kira, dan satu telinganya sobek sedikit, seperti ada yang mau menandai halaman."),
    p(null, "She looks at you for a long time. You have seen that look before. It stood on a pier, in the rain, in front of a boat.", "Lama dia memandangmu. Kamu pernah melihat pandangan itu. Waktu itu di dermaga, di bawah hujan, di depan sebuah perahu."),
    p(null, "Then something moves between her legs. It has too much leg itself, and spots like light under leaves. It falls over, gets up, and is surprised both times.", "Lalu ada yang bergerak di antara kakinya. Kakinya sendiri kepanjangan, dan bintiknya seperti cahaya di bawah daun. Dia jatuh, bangun lagi, dan dua-duanya membuatnya kaget."),
    p(null, "So that's where nineteen rows went. Haru counted wrong, by one.", "Jadi ke situlah perginya sembilan belas baris itu. Hitungan Haru salah, kurang satu."),
  ],
  law: ({ people }) => [
    p("mika", "Two? ...With spots?", "Dua? ...Ada bintiknya?"),
    people.mika.stage > 1 ? p(null, "She sits down on the fence that you once built for her, and says nothing for a while. It's a good fence. Deer jump over it.", "Dia duduk di pagar yang dulu kamu buatkan, dan lama tidak berkata apa-apa. Pagarnya bagus. Rusa tinggal melompatinya.")
      : p(null, "She sits down on the edge of the field and says nothing for a while.", "Dia duduk di pinggir sawah, dan lama tidak berkata apa-apa."),
    p("mika", "We nearly did it again, you know. \"We waited for the harvest.\" That's what they wrote in that book. We would have written: there was one left, and it was eating.", "Kita hampir mengulanginya, tahu. \"Kami menunggu panen.\" Begitu yang mereka tulis di buku itu. Kita bakal menulis: tinggal satu, dan dia sedang makan."),
    p("mika", "But I've got forty-seven rows to feed a hundred with, and the hunters have children too. Being sorry isn't a rule. I need a rule.", "Tapi aku punya empat puluh tujuh baris untuk memberi makan seratus orang, dan para pemburu juga punya anak. Menyesal itu bukan aturan. Aku butuh aturan."),
    ask("mika", "So what do I tell the hunters? And what do I tell the rice?", "Jadi apa yang kukatakan ke para pemburu? Dan apa yang kukatakan ke padi?",
      ["ban", "Nobody hunts until the woods are full again", "Tidak ada yang berburu sampai hutan penuh lagi"],
      ["born", "Only as many as are born. Haru counts, every month", "Hanya sebanyak yang lahir. Haru yang menghitung, tiap bulan"],
      ["share", "The outer row belongs to the deer. We plant one more", "Baris paling luar milik rusa. Kita tanam satu baris lagi"]),
  ],
  edge: ({ four }) => [
    p(null, "It is one of those evenings when the light comes in sideways. Mika stands at the edge of the field and holds up one finger, which means: not a word.", "Sore ini cahaya datang dari samping. Mika berdiri di pinggir sawah dan mengangkat satu jari, artinya: jangan bersuara."),
    one(four.picks.law, {
      ban: p(null, "First come the doe and her fawn. Then five more, from behind the mountain, where no arrow ever followed them. The hunters stand behind you without bows. The oldest one counts under his breath, and at seven he has to stop and wipe his nose.", "Mula-mula induk itu dan anaknya. Lalu lima lagi, dari balik gunung, tempat yang tidak pernah dikejar panah. Di belakangmu berdiri para pemburu, tanpa busur. Yang tertua menghitung pelan, dan pada hitungan ketujuh dia harus berhenti dan mengusap hidung."),
      born: p("haru", "Seven! Our two, and five who had only been hiding behind the mountain. I've written it all down. One was born, so one may be hunted, and I'm supposed to say which. ...I haven't said it yet. I'm allowed to think about it.", "Tujuh! Dua yang kita kenal, dan lima yang ternyata cuma sembunyi di balik gunung. Sudah kucatat semua. Yang lahir satu, jadi yang boleh diburu satu, dan aku yang harus bilang yang mana. ...Belum kubilang. Aku boleh mikir dulu."),
      share: p(null, "Seven: the doe, her fawn, and five who dared to come back from behind the mountain. They eat the outer row, from left to right, as if somebody had read them the contract. Not one of them touches the second.", "Tujuh ekor: induk itu, anaknya, dan lima yang berani pulang dari balik gunung. Mereka makan baris paling luar, dari kiri ke kanan, seperti ada yang sudah membacakan perjanjiannya. Tidak satu pun menyentuh baris kedua."),
    }),
    p("mika", "I sowed the outer row twice as thick. By mistake.", "Baris luar kutanam dua kali lebih rapat. Tidak sengaja."),
    p(null, "It doesn't look like a mistake. It looks very straight.", "Tidak kelihatan seperti tidak sengaja. Lurus sekali."),
  ],
  // --- autumn: a wedding between two islands
  rice: () => [
    p("haru", "Udin was here again. That's the fourth time this month. He says he came to see how the rice is doing.", "Udin ke sini lagi. Sudah empat kali bulan ini. Katanya mau lihat padinya sudah bagaimana."),
    p("haru", "The rice is over there. He was looking at the school.", "Padinya di sebelah sana. Dia lihatnya ke arah sekolah."),
    p("jiro", "The first time I came to see my wife I said that I wanted to buy a net. I went home with nine nets.", "Pertama kali aku datang menemui istriku, kubilang mau beli jala. Aku pulang membawa sembilan jala."),
    p("haru", "And my sister has started humming. While she's marking sums! Somebody has to go and ask him, and I'm not allowed to sail.", "Dan kakakku mulai bersenandung. Sambil memeriksa hitungan! Harus ada yang tanya dia, dan aku tidak boleh berlayar."),
  ],
  groom: ({ ash }) => [
    p("udin", "Rice? What rice? ...Oh. That rice.", "Padi? Padi apa? ...Oh. Padi itu."),
    p("udin", "I've stood on a board between two running buffalo, and I wasn't afraid. Then your teacher asks me, \"And what do you do on the days when there isn't a race?\" Nobody has ever asked me that. I couldn't sleep for a week.", "Aku pernah berdiri di atas papan di antara dua kerbau yang berlari, dan aku tidak takut. Lalu gurumu itu bertanya, \"Kalau tidak ada lomba, kamu ngapain?\" Belum pernah ada yang tanya begitu. Seminggu aku tidak bisa tidur."),
    p("udin", seedLost(ash) ? "I told her about the seed that I lost on the road. All of it. She didn't say that it wasn't my fault. She asked what kind it was, and then she wrote it down." : "I told her why I went back for the seed. She didn't say that it was brave. She asked how many sacks, and then she wrote it down.", seedLost(ash) ? "Kuceritakan soal benih yang hilang di jalan. Semuanya. Dia tidak bilang itu bukan salahku. Dia tanya jenisnya apa, lalu dia mencatatnya." : "Kuceritakan kenapa aku balik demi benih itu. Dia tidak bilang aku berani. Dia tanya berapa karung, lalu dia mencatatnya."),
    p("udin", "With us a man doesn't just ask. His family goes and asks. My family is two buffalo. ...Would you talk to Ina Siti? She isn't my aunt. She only behaves like it.", "Di tempat kami laki-laki tidak asal melamar. Keluarganya yang datang. Keluargaku dua ekor kerbau. ...Kamu mau bicara dengan Ina Siti? Dia bukan bibiku. Dia cuma berkelakuan seperti bibiku."),
  ],
  aunt: () => [
    p("siti", "At last. I've had the cloth ready since spring. He thinks nobody noticed. He washed the buffalo. Twice.", "Akhirnya. Kainnya sudah kusiapkan sejak musim semi. Dia kira tidak ada yang tahu. Kerbaunya dimandikan. Dua kali."),
    p("siti", "Now listen. With us there is the nyorong. The man's side walks to the woman's house, the whole village, with everything on their heads. Rice, cloth, coconuts, a stove. With drums, so that nobody can say later they hadn't heard.", "Sekarang dengar. Di tempat kami ada nyorong. Pihak laki-laki berjalan ke rumah perempuan, sekampung, semuanya dijunjung di kepala. Beras, kain, kelapa, tungku. Pakai rebana, supaya nanti tidak ada yang bilang tidak dengar."),
    p("siti", "And over there, says Haru, they pour tea, and then for an hour nobody says a word. An hour! If nobody spoke here for an hour, we'd send for a healer.", "Dan di sana, kata Haru, mereka menuang teh, lalu satu jam tidak ada yang bicara. Satu jam! Kalau di sini satu jam tidak ada yang bicara, sudah kami panggilkan tabib."),
    ask("siti", "The vows are the same for both, that is Pak Hamid's business. But the rest? Which way do we do it?", "Akadnya sama saja, itu urusan Pak Hamid. Tapi sisanya? Pakai cara siapa?",
      ["drums", "The drums first, and then the tea. After that noise everybody will want it", "Rebana dulu, baru teh. Setelah seribut itu semua orang pasti butuh"],
      ["tea", "The tea first. Then the quiet makes the drums louder", "Teh dulu. Rebananya jadi lebih nyaring sesudah hening"],
      ["both", "Carry the tea on your heads", "Tehnya dijunjung di kepala"]),
  ],
  yes: ({ four, ash, rule }) => [
    p("naya", "He sent an aunt who isn't his aunt, and she brought a stove. I said yes before she could put it down. It looked heavy.", "Dia mengirim bibi yang bukan bibinya, dan bibinya membawa tungku. Aku bilang ya sebelum tungkunya sempat ditaruh. Kelihatannya berat."),
    p("naya", seedLost(ash) ? "They asked what I would like as my mahar. The women at the pier said gold. I said, let him teach me to ride. He went quite white." : "They asked what I would like as my mahar. The women at the pier said gold. I said, a handful of the seed that he went back for. He cried. That's a secret. He has told everybody.", seedLost(ash) ? "Mereka tanya aku mau mahar apa. Ibu-ibu di dermaga bilang emas. Kubilang, ajari aku menunggang. Mukanya langsung pucat." : "Mereka tanya aku mau mahar apa. Ibu-ibu di dermaga bilang emas. Kubilang, segenggam benih yang dia balik demi mengambilnya. Dia menangis. Itu rahasia. Dia sendiri yang cerita ke semua orang."),
    one(four.picks.way, {
      drums: p("naya", "Drums first, then tea. Grandma is already practising how to look surprised.", "Rebana dulu, baru teh. Nenek sudah latihan pura-pura kaget."),
      tea: p("naya", "Tea first, and then the drums. Ina Siti wants to know how one breathes during the quiet part.", "Teh dulu, baru rebana. Ina Siti mau tahu cara bernapas waktu bagian heningnya."),
      both: p("naya", "Tea on their heads! They've been practising on the beach since yesterday. We are out of cups.", "Teh dijunjung di kepala! Dari kemarin mereka latihan di pantai. Kita kehabisan cangkir."),
    }),
    ask("naya", ...((rule.end === "lost" ? ["Only one thing is left. My school is here. His buffalo are over there. Say something wise. You've had a year's practice.", "Tinggal satu hal. Sekolahku di sini. Kerbaunya di sana. Katakan sesuatu yang bijak. Kamu kan sudah latihan setahun."]
      : rule.end === "council" ? ["Only one thing is left. My school is here. His buffalo are over there. Say something wise. A seventh of the seal must be good for something.", "Tinggal satu hal. Sekolahku di sini. Kerbaunya di sana. Katakan sesuatu yang bijak. Sepertujuh stempel pasti ada gunanya."]
      : ["Only one thing is left. My school is here. His buffalo are over there. Say something wise. You have the seal.", "Tinggal satu hal. Sekolahku di sini. Kerbaunya di sana. Katakan sesuatu yang bijak. Kamu kan pegang stempel."]) as [string, string]),
      ["half", "\"Half the year here, half the year there. The light says good night to both.\"", "\"Setengah tahun di sini, setengah di sana. Lenteranya toh menyapa dua-duanya.\""],
      ["bring", "\"Take the school along. The children should see the mountain when it's green.\"", "\"Bawa sekolahnya. Anak-anak perlu melihat gunung itu waktu hijau.\""],
      ["them", "\"I don't know. Ask each other, not me.\"", "\"Aku tidak tahu. Tanya satu sama lain, jangan aku.\""]),
  ],
  dish: () => [
    p("nami", "Four fish, and rice for two islands. Out of my way, everybody.", "Empat ikan, dan beras untuk dua pulau. Minggir semuanya."),
    p("nami", "I've cooked for ships, I've cooked for a flood, and I've cooked one pot for more than a hundred. Do you know what I've never cooked for? People who came because they were happy.", "Aku pernah masak untuk kapal, pernah masak waktu banjir, pernah masak satu panci untuk seratus orang lebih. Tahu apa yang belum pernah? Masak untuk orang yang datang karena bahagia."),
    p("nami", "Go to the musala. Wash your face. You've got rice in your eyebrow.", "Pergi ke musala sana. Cuci muka. Ada nasi di alismu."),
  ],
  wed: ({ four, crew }) => [
    p(null, "Nobody has ever seen so many people walk up from the south beach. Rice, cloth, coconuts, one stove. And two buffalo with ribbons on their horns, one of which is eating the flowers of the other.", "Belum pernah ada yang melihat orang sebanyak ini berjalan naik dari pantai selatan. Beras, kain, kelapa, satu tungku. Dan dua kerbau berpita di tanduknya, yang satu sedang memakan bunga milik yang lain."),
    one(four.picks.way, {
      drums: p(null, "First there are the drums, so that even Quiet Isle hears them. Then there is tea, and for one whole hour nobody says a word. Ina Siti bears it. You can see what it costs her.", "Mula-mula rebana, sampai Pulau Sunyi pun dengar. Lalu teh, dan satu jam penuh tidak ada yang bicara. Ina Siti sanggup. Kelihatan sekali perjuangannya."),
      tea: p(null, "First there is tea, and nobody speaks. You hear the sea, and a buffalo chewing. Then somebody strikes the first drum, and it goes through all of them like a door that flies open.", "Mula-mula teh, dan tidak ada yang bicara. Terdengar laut, dan kerbau mengunyah. Lalu rebana pertama dipukul, dan semuanya tersentak seperti pintu yang terbuka lebar."),
      both: p(null, "Eleven people come up the beach with full teacups on their heads. Nine cups arrive. Salim and Kenji blame each other for the other two, and seem to enjoy it.", "Sebelas orang naik dari pantai dengan cangkir teh penuh di atas kepala. Yang sampai sembilan. Salim dan Kenji saling menyalahkan soal dua sisanya, dan kelihatannya mereka senang."),
    }),
    ...(crew.rank > 0 ? [p("laila", "See the red in her shawl? That's from the four blankets of the ash winter. I unpicked them in spring. Some threads are allowed to come to the feast after all.", "Lihat benang merah di selendangnya? Itu dari empat selimut musim abu. Kubongkar lagi waktu musim semi. Ada benang yang akhirnya boleh ikut pesta.")] : []),
    p(null, "In front of the musala it grows quiet. Naya's uncle has come from the city to give her away. He has practised his one sentence since Tuesday, and he says it without a mistake.", "Di halaman musala suasana jadi hening. Paman Naya datang dari kota untuk menjadi wali. Sejak Selasa dia melatih satu kalimat itu, dan dia mengucapkannya tanpa salah."),
    p(null, "Udin answers in a single breath, as he should. Pak Hamid turns to the witnesses. \"Valid,\" say Pak Rahman and Pak Salim. Only then does Udin remember to breathe in.", "Udin menjawab dalam satu tarikan napas, sebagaimana mestinya. Pak Hamid menoleh kepada para saksi. \"Sah,\" kata Pak Rahman dan Pak Salim. Baru setelah itu Udin ingat menarik napas."),
    p("rahman", "In the book, under the old ash year, it says: fourteen families left. My grandfather left the line after that empty. I think I may fill it in now.", "Di buku, pada tahun abu yang lama, tertulis: empat belas keluarga pergi. Kakekku membiarkan baris setelahnya kosong. Kurasa sekarang boleh kuisi."),
    p(null, "\"One came back,\" he writes. Then he looks at Naya, and at Udin, and at the buffalo. He crosses it out, and writes: \"They have met.\"", "\"Satu kembali,\" tulisnya. Lalu dia memandang Naya, dan Udin, dan kerbau itu. Dia mencoretnya, dan menulis: \"Mereka sudah bertemu.\""),
    p("ren", "They asked me for the song that never ends. I had to tell them that it does now. It ends at a door. I'll play it the long way round.", "Mereka minta lagu yang tak pernah selesai. Terpaksa kubilang, sekarang sudah ada akhirnya. Berhentinya di depan pintu. Nanti kumainkan lewat jalan memutar."),
    p("sayo", "Eighty-three years old, and I finally know what the umbrella is for. Rice. They throw rice!", "Umurku delapan puluh tiga, dan akhirnya aku tahu gunanya payung ini. Beras. Mereka melempar beras!"),
  ],
  // --- winter: a month of fasting, and the feast
  moon: () => [
    p("hamid", "It could be tonight. Or tomorrow. It depends on a line in the sky as thin as the edge of a fingernail, and my eyes are only good for large print now.", "Bisa malam ini. Bisa besok. Tergantung segaris cahaya di langit setipis ujung kuku, dan mataku sekarang cuma sanggup huruf besar."),
    p("hamid", "The month of fasting begins with the new moon. Somebody has to see it. Not work it out. See it.", "Bulan puasa mulai bersama bulan baru. Harus ada yang melihatnya. Bukan menghitungnya. Melihat."),
    p("naya", "I could work it out for him to the minute. He knows. He says that isn't what it's for.", "Aku bisa menghitungnya sampai ke menitnya. Dia tahu itu. Katanya bukan itu tujuannya."),
    p("hamid", "The best view to the west is from the hill on Arunika. And there's an old man there who has watched the sky every day for forty years. Take the children along. They've got new eyes.", "Pandangan ke barat paling bagus dari bukit di Arunika. Dan di sana ada orang tua yang empat puluh tahun memandangi langit setiap hari. Ajak anak-anak. Mata mereka masih baru."),
  ],
  hilal: ({ four }) => [
    p("salim", "Forty years. Fourteen thousand sunrises. And today, for the first time, somebody asks me to look the other way.", "Empat puluh tahun. Empat belas ribu matahari terbit. Dan hari ini, untuk pertama kali, ada yang memintaku melihat ke arah sebaliknya."),
    p(null, "The sun goes down. The sky turns orange, then green, then a blue that has no name. Everybody looks. Everybody sees something. It's a gull. It's another gull.", "Matahari terbenam. Langit jadi jingga, lalu hijau, lalu biru yang tidak ada namanya. Semua memandang. Semua melihat sesuatu. Itu camar. Itu juga camar."),
    p("salim", "It's no use. It's getting too dark.", "Percuma. Sudah terlalu gelap."),
    p(null, "\"No,\" says a small voice. \"You have to wait until it's dark enough.\"", "\"Tidak,\" kata suara kecil. \"Harus ditunggu sampai cukup gelap.\""),
    one(four.picks.dark, {
      truth: p(null, "Samsu stands right at the front, where the hill ends. He holds nobody's hand. He points to the darkest place of all, and there, thin as a scratch on a cup, hangs the moon.", "Samsu berdiri paling depan, di ujung bukit. Tidak memegang tangan siapa pun. Dia menunjuk ke tempat yang paling gelap, dan di sana, setipis goresan di cangkir, menggantung bulan."),
      me: p(null, "Samsu has taken your hand again, so that you needn't be afraid. With the other he points to the darkest place of all. And there, thin as a scratch on a cup, hangs the moon.", "Samsu memegang tanganmu lagi, supaya kamu tidak takut. Tangan satunya menunjuk ke tempat yang paling gelap. Dan di sana, setipis goresan di cangkir, menggantung bulan."),
      lamp: p(null, "Samsu has brought his lantern. He puts it down, and blows it out. Then he points to the darkest place of all, and there, thin as a scratch on a cup, hangs the moon.", "Samsu membawa lenteranya. Dia letakkan, lalu dia tiup sampai padam. Lalu dia menunjuk ke tempat yang paling gelap, dan di sana, setipis goresan di cangkir, menggantung bulan."),
    }),
    p("salim", "Fourteen thousand. ...I never knew that the other side was open, too.", "Empat belas ribu. ...Aku tidak pernah tahu sisi yang satunya buka juga."),
  ],
  fast: () => [
    p(null, "Half past three. Somebody walks through the village with a lantern and knocks on every door, gently, twice. It isn't Pak Hamid. It's Yuki, from the shrine.", "Setengah empat pagi. Ada yang berjalan keliling desa membawa lentera dan mengetuk setiap pintu, pelan, dua kali. Bukan Pak Hamid. Itu Yuki, dari kuil."),
    p("yuki", "I'm up at this hour anyway, to sweep the steps. And Pak Hamid oversleeps. Don't tell him that I know. Get up. There's soup.", "Jam segini aku memang sudah bangun, menyapu tangga. Dan Pak Hamid suka kesiangan. Jangan bilang aku tahu. Bangunlah. Ada sup."),
    p(null, "When the first line of light appears, everybody puts down their spoons. After that there is nothing until sunset. No bread and no water. The noon break grows long and quiet.", "Begitu segaris cahaya pertama muncul, semua meletakkan sendok. Setelah itu tidak ada apa-apa sampai matahari terbenam. Tidak ada roti, tidak ada air. Istirahat siang jadi panjang dan sepi."),
    p("haru", "I'm fasting half the day. Until noon, and then again from after lunch. That's two halves!", "Aku puasa setengah hari. Sampai zuhur, lalu lanjut lagi habis makan siang. Berarti kan dua setengah!"),
    p("kenji", "I don't fast, that's no secret. But I eat my bread behind the boat now. Nobody asked me to. It just tastes better when I'm not being watched by people who aren't watching.", "Aku tidak puasa, itu bukan rahasia. Tapi sekarang aku makan roti di belakang perahu. Tidak ada yang menyuruh. Cuma rasanya lebih enak kalau tidak dilihat orang yang tidak sedang melihat."),
    p("hamid", "At sunset we'll put one table outside, from the door down to the road. For everybody, whether they fasted or not. Would you see to it that something stands on it?", "Nanti magrib kita pasang satu meja di luar, dari pintu sampai ke jalan. Untuk semua orang, puasa atau tidak. Kamu bisa urus supaya ada isinya?"),
  ],
  iftar: ({ rule }) => [
    p(null, "The table begins at the door of the musala and ends somewhere on the road, because Kenji went on adding boards. Dates from Arunika. Soup from the harbour. Water that Yuki has carried up from the well.", "Mejanya mulai di pintu musala dan berakhir entah di mana di jalan, karena Kenji terus menyambung papan. Kurma dari Arunika. Sup dari pelabuhan. Air yang dipikul Yuki dari sumur."),
    p(null, "A hundred people look at a hundred dates. Nobody moves. The sun has all the time in the world.", "Seratus orang memandangi seratus butir kurma. Tidak ada yang bergerak. Mataharinya santai sekali."),
    p(null, "Then the drum. And it's so quiet that you can hear the whole island drink.", "Lalu bedug. Dan saking heningnya, terdengar satu pulau sedang minum."),
    p("kenji", "I haven't fasted. Do I get anything at all?", "Aku tidak puasa. Aku dapat tidak?"),
    p("hamid", "They say that whoever fasts has two joys, and this is the first of them. I say it's a joy and a half with a guest. Sit down, boat builder.", "Katanya orang yang berpuasa punya dua kegembiraan, dan ini yang pertama. Kataku, kalau ada tamu jadi satu setengah. Duduklah, tukang perahu."),
    ...(rule.picks.night ? [p("haru", "Last winter I took a sack from the store at night, for Grandma. Tonight there's so much here that I don't even want to hide any. ...One date.", "Musim dingin yang lalu aku mengambil sekarung dari gudang malam-malam, buat Nenek. Malam ini banyak sekali sampai aku tidak ingin menyembunyikan apa-apa. ...Satu kurma saja.")] : []),
    ask("hamid", "Before the feast, every house gives a measure of rice for each head in it. That's the zakat, so that on that day nobody has to ask. You've got the list. Who should get it first?", "Sebelum Lebaran, tiap rumah memberi setakar beras untuk setiap kepala. Itu zakat fitrah, supaya pada hari itu tidak ada yang perlu meminta. Daftarnya di kamu. Siapa yang didahulukan?",
      ["mountain", "The families below the mountain. Their fields are still grey", "Keluarga di bawah gunung. Sawah mereka masih kelabu"],
      ["pier", "Whoever came by boat, and has no field at all", "Yang datang dengan perahu, dan tidak punya sawah sama sekali"],
      ["proud", "The ones who would never tell us that they need it", "Mereka yang tidak akan pernah bilang bahwa mereka butuh"]),
  ],
  takbir: ({ four }) => [
    p(null, "The last evening. The moon has been seen again, and this time everybody saw it. There's a lantern on every pole, on every boat, and on both buffalo.", "Malam terakhir. Bulannya sudah kelihatan lagi, dan kali ini semua orang melihatnya. Ada lentera di setiap tiang, di setiap perahu, dan di kedua kerbau."),
    one(four.picks.zakat, {
      mountain: p(null, "At noon a boat full of rice went to the houses below the mountain. In the evening it came back full. With coconuts. There was a note: \"So do we.\"", "Siang tadi satu perahu penuh beras berangkat ke rumah-rumah di bawah gunung. Sorenya perahu itu kembali, penuh juga. Isinya kelapa. Ada secarik kertas: \"Kami juga.\""),
      pier: p(null, "At noon there was a sack in front of every door by the pier. In one house somebody sat beside it for a long time and didn't open it. It was the first thing here that had their name on it.", "Siang tadi di depan setiap pintu dekat dermaga ada sekarung beras. Di satu rumah, ada yang lama duduk di sebelahnya tanpa membukanya. Itu benda pertama di sini yang bertuliskan nama mereka."),
      proud: p(null, "The sacks were put down at night, without a word, in front of five doors. In the morning one of them stood in front of yours. You haven't found out who. You have a suspicion, and she looks away very innocently.", "Karung-karung itu ditaruh malam-malam, tanpa kata-kata, di depan lima pintu. Paginya satu karung ada di depan pintumu. Belum ketahuan siapa. Kamu punya dugaan, dan orangnya memandang ke arah lain dengan sangat polos."),
    }),
    p(null, "Then it begins, softly, from the musala: Allahu akbar. And from across the water Baramaya answers. And from the other side, Arunika. The islands call to each other in the dark, and nobody is lost.", "Lalu mulailah, pelan, dari musala: Allahu akbar. Dan dari seberang laut Baramaya menjawab. Dan dari sisi lain, Arunika. Pulau-pulau itu saling memanggil dalam gelap, dan tidak ada yang tersesat."),
    p("naya", "Tomorrow everybody goes to everybody and asks to be forgiven. For what they know about, and for what they don't. It sounds easier than it is.", "Besok semua orang mendatangi semua orang dan minta maaf. Untuk yang disadari, dan yang tidak. Kedengarannya lebih mudah daripada kenyataannya."),
    ask("naya", "Who do you go to first?", "Kamu mendatangi siapa dulu?",
      ["sayo", "My grandmother. For all the letters I never answered", "Nenekku. Untuk semua surat yang tidak pernah kubalas"],
      ["no", "Those I once had to tell no", "Mereka yang dulu terpaksa kutolak"],
      ["yuki", "Yuki. She woke everybody for a month, and nobody thanked her", "Yuki. Sebulan dia membangunkan semua orang, dan tidak ada yang berterima kasih"]),
  ],
  eid: ({ four, crew }) => [
    p(null, "They come from everywhere. Four ships from the harbour, nineteen boats from Baramaya, Salim with a mountain of coconuts, Isamu in the bow, listening. The harbour is so full that you could walk to the other side.", "Mereka datang dari mana-mana. Empat kapal dari pelabuhan, sembilan belas perahu dari Baramaya, Salim dengan segunung kelapa, Isamu di haluan, mendengarkan. Dermaga penuh sekali, sampai bisa menyeberang jalan kaki."),
    ...(crew.rank > 1 ? [p("daeng", "I counted up to thirty-one, and then I closed the ledger. There's a line in it from the ash year that I'd left open. I know now what goes there. I wrote: \"See harbour.\"", "Kuhitung sampai tiga puluh satu, lalu buku besarnya kututup. Ada satu baris dari Tahun Abu yang dulu kubiarkan terbuka. Sekarang aku tahu isinya. Kutulis: \"Lihat dermaga.\"")] : []),
    p(null, "After the prayer nobody knows where to begin. Then Mika goes up to Haru and says, \"One arrow. I'm sorry that I said that.\" And after that it's like the thaw. You hear it everywhere.", "Setelah salat tidak ada yang tahu harus mulai dari mana. Lalu Mika mendatangi Haru dan berkata, \"Satu anak panah. Maaf aku pernah bilang begitu.\" Setelah itu seperti es mencair. Terdengar di mana-mana."),
    one(four.picks.sorry, {
      sayo: p("sayo", "The letters? Little one, I never waited for an answer. I waited for you to come and complain that I write too much. ...Mohon maaf lahir dan batin. And now help me up, my knee is still fasting.", "Surat-surat itu? Cucuku, aku tidak pernah menunggu balasan. Aku menunggu kamu datang dan mengeluh suratku kebanyakan. ...Mohon maaf lahir dan batin. Sekarang bantu aku berdiri, lututku masih puasa."),
      no: p(null, "You have to knock at quite a few doors. At the last one a woman looks at you for a long time. \"You told us to our faces,\" she says. \"I've never forgotten that. Come in. It's getting cold.\"", "Kamu harus mengetuk cukup banyak pintu. Di pintu terakhir, seorang perempuan lama memandangmu. \"Waktu itu kamu sendiri yang bicara kepada kami,\" katanya. \"Itu tidak pernah kulupakan. Masuklah. Keburu dingin.\""),
      yuki: p(null, "\"Thank you? For soup?\" says Yuki. \"You're all quite mad. I'd have been up anyway.\" She turns round quickly and begins to sweep. There's a great deal of dust on those steps today.", "\"Terima kasih? Untuk sup?\" kata Yuki. \"Kalian semua sudah tidak waras. Aku kan memang sudah bangun.\" Dia cepat-cepat berbalik dan mulai menyapu. Hari ini tangga itu berdebu sekali."),
    }),
    one(four.picks.home, {
      half: p("udin", "Half the year each, she says. So I've got two homes, two neighbours who snore, and two sets of buffalo opinions. I've never been so rich.", "Setengah tahun di sini, setengah di sana, katanya. Jadi rumahku dua, tetangga yang mendengkur dua, dan pendapat kerbaunya juga dua. Belum pernah aku sekaya ini."),
      bring: p("udin", "Next month all the children are coming over to us, with the blackboard. The buffalo have been told. They want to sit in the front row.", "Bulan depan semua anak datang ke tempat kami, lengkap dengan papan tulisnya. Kerbaunya sudah diberi tahu. Mereka mau duduk paling depan."),
      them: p("udin", "We did ask each other. It took nine days and one plate. Now we know where the plate goes. The rest is easy.", "Kami jadi bertanya satu sama lain. Butuh sembilan hari dan satu piring. Sekarang kami tahu piringnya ditaruh di mana. Sisanya gampang."),
    }),
    p(null, "Samsu sits on the steps with a rice cake in each hand. A cloud moves across the sun. He looks up. \"Cloud,\" he says to the little girl beside him. \"It's all right. I know that one.\"", "Samsu duduk di tangga dengan ketupat di kedua tangan. Awan lewat di depan matahari. Dia mendongak. \"Awan,\" katanya kepada anak kecil di sebelahnya. \"Tidak apa-apa. Yang itu aku kenal.\""),
    p("isamu", "I hear two hundred people. Nobody is trying not to cough.", "Aku mendengar dua ratus orang. Tidak ada yang berusaha menahan batuk."),
    p("sayo", "Do you remember how this began, little one? You came here because an alarm rang.", "Cucuku, ingat tidak bagaimana semua ini bermula? Kamu ke sini karena alarm berbunyi."),
    p(null, "Nobody calls you to order any more. Somebody calls you to the table. Today at yours, tomorrow at someone else's.", "Sekarang tidak ada lagi alarm yang memanggilmu. Yang memanggilmu orang-orang, untuk makan. Hari ini di rumahmu, besok di rumah orang lain."),
  ],
};
export const fourPages = (id: FourScene, s: Now): Page[] => BEATS[id.slice(5) as FourBeat](s);

const PICKED: Partial<Record<FourBeat, FourPick>> = { naya: "teacher", night: "dark", law: "law", aunt: "way", yes: "home", iftar: "zakat", takbir: "sorry" };
/** What a finished scene changes. The same story comes back if it still waits for an answer. */
export function fourTurn(f: Four, id: FourScene, choice?: string): Four {
  const beat = id.slice(5) as FourBeat, key = PICKED[beat];
  if (key && !choice) return f;
  const at: FourStep = beat === "cloud" ? "naya" : beat === "fast" ? "table" : beat === "iftar" ? "takbir" : FOUR[FOUR.indexOf(beat) + 1];
  return { at, picks: key ? { ...f.picks, [key]: choice } : f.picks };
}

const AIMS: Partial<Record<FourStep, string>> = {
  naya: L("Talk to Naya by the musala", "Bicara dengan Naya di dekat musala"), night: L("Come to the musala after dark", "Datang ke musala setelah gelap"),
  deer: L("Find the last deer in the woods to the west, and stand still", "Cari rusa terakhir di hutan sebelah barat, lalu berdiri diam"), law: L("Talk to Mika at the fields", "Bicara dengan Mika di sawah"),
  groom: L("Sail to Baramaya and talk to Udin", "Berlayar ke Baramaya dan bicara dengan Udin"), aunt: L("Talk to Ina Siti at the rice barns", "Bicara dengan Ina Siti di lumbung padi"), yes: L("Talk to Naya by the musala", "Bicara dengan Naya di dekat musala"),
  dish: L("Bring Nami 4 fish and 8 rice. She is cooking on the home island, in front of the eating house", "Bawakan Nami 4 ikan dan 8 padi. Dia memasak di pulau asal, di depan warung"), wed: L("Go to the musala. Everyone is there", "Pergi ke musala. Semua orang sudah di sana"),
  hilal: L("Climb the hill on Arunika and look for the new moon", "Naik ke bukit Arunika dan cari bulan baru"), table: L("Talk to Pak Hamid: the table needs {all} food", "Temui Pak Hamid: mejanya butuh {all} pangan"), eid: L("Go to the musala. It is Eid", "Pergi ke musala. Hari ini Lebaran"),
};
const ASKED: Record<string, string> = { isamu: L("Sail to Quiet Isle and ask Isamu", "Berlayar ke Pulau Sunyi dan tanya Isamu"), udin: L("Sail to Baramaya and ask Udin", "Berlayar ke Baramaya dan tanya Udin"), ren: L("Sail to Harbor Isle and ask Ren", "Berlayar ke Pulau Bandar dan tanya Ren") };
/** What the story asks for now, or what it waits for. */
export function fourAim(s: Pick<Story, "four" | "ash">): { text: string; vars: Record<string, number> } | null {
  if (!fourMay(s) || ashOn(s)) return null;
  const { at, picks } = s.four, c = cue(s), text = c && "wait" in c.by ? later(FOUR_SEASON[c.scene], c.by.from) : at === "ask" ? ASKED[picks.teacher!] : AIMS[at];
  return text ? { text, vars: { all: TABLE } } : null;
}
/** Where the story waits for the player if no person has it, in tiles. The map marks it. */
export function fourSpot(s: Pick<Story, "four" | "ash">, musala: { a: number; b: number }): { a: number; b: number } | null {
  const by = fourMay(s) ? cue(s)?.by : null;
  return !by ? null : "deer" in by ? WOODS : "go" in by ? (by.go === "hill" ? HILLTOP : musala) : null;
}
/** The clearing in the west where the last deer lives. No house stands before it. */
export const WOODS = { a: 33.4, b: 90.6 };
/** The rice the deer ate, 19 rows of 5 pixels, in tiles. It stays gone until the woods have a law. */
export const EATEN = { a0: 58, a1: 66, b0: 84.05, b1: 90 };
export const eaten = (s: Pick<Story, "four" | "ash">): boolean => fourMay(s) && ["deer", "law"].includes(s.four.at);
/** The answers so far, for the journal. */
export const fourAnswers = (s: Now): string[] => (Object.entries(PICKED) as [FourBeat, FourPick][]).flatMap(([b, k]) => (s.four.picks[k] ? BEATS[b](s).at(-1)!.choices!.filter((c) => c.id === s.four.picks[k]).map((c) => c.text) : []));
/** The season each story opens in. */
export const FOUR_SEASON: Partial<Record<FourBeat, Season>> = { cloud: "spring", rows: "summer", rice: "autumn", moon: "winter", eid: "spring" };
export const fourSeason = (f: Four): Season | null => { for (const at of FOUR.slice(FOUR.indexOf(f.at))) { const s = FOUR_SEASON[(at === "quiet" ? "cloud" : at) as FourBeat]; if (s) return s; } return null; };
