import { L, t } from "../lang";
import type { PersonId, Story } from "./story";
import { ask, p } from "./script";
import type { Page } from "./tale";

/** The second thread of the story: the player leads the island for four seasons, and then the people vote. */
export const METERS = ["food", "purse", "joy", "nature"] as const;
export type Meter = (typeof METERS)[number];
type Change = Partial<Record<Meter, number>>;
type Ending = "again" | "lost" | "rich" | "council";
export type Rule = Record<Meter, number> & {
  /** Has the seal. */
  on: boolean;
  /** The scene that comes next, and the seconds until it does. */
  node: NodeId | null; wait: number;
  picks: Partial<Record<NodeId, string>>;
  /** What was said openly counts when people vote. */
  honest: number;
  /** Consequences that arrive with a later scene. */
  later: { at: NodeId; d: Change; echo: string }[];
  /** Crises going on. */
  low: Meter[];
  end: Ending | null; votes: number;
  /** 1. Old saves can hold more, from when leading could be done again. */
  term: number;
};
export const PEOPLE_COUNT = 41;
export const freshRule = (): Rule => ({ food: 50, purse: 40, joy: 50, nature: 70, on: false, node: "seal", wait: 0, picks: {}, honest: 0, later: [], low: [], end: null, votes: 0, term: 1 });

type Choice = { id: string; text: string; d: Change; honest?: number; later?: { at: NodeId; d: Change; echo: string } };
type Node = {
  /** Who brings it. Null: it happens by itself. */
  who: PersonId | null;
  season?: "spring" | "summer" | "autumn" | "winter"; hour?: number; storm?: boolean;
  /** Follows at once on the scene before. */
  chain?: boolean;
  wait: number;
  when?: (r: Rule) => boolean;
  pages: (r: Rule) => Page[];
  choices?: (r: Rule) => Choice[];
};
export const NODE_IDS = ["seal", "budget", "tax", "share", "inn", "storm", "dawn", "shelter", "loan", "boats", "list", "beach", "opening", "theft", "night", "hall", "rival", "whom", "count"] as const;
export type NodeId = (typeof NODE_IDS)[number];

/** The newcomer is blamed if there is one; otherwise the singer. */
const suspect = (r: Rule): "aoi" | "ren" => (r.picks.boats === "refuse" ? "ren" : "aoi");

export const NODES: Record<NodeId, Node> = {
  seal: {
    who: "yuki", wait: 0,
    pages: () => [
      p("yuki", "Wait. There is something I should have told you on the first day. I was afraid you'd take the next boat home.", "Tunggu. Ada yang seharusnya kukatakan sejak hari pertama. Aku takut kamu langsung naik perahu pulang."),
      p("yuki", "Sayo didn't only keep the lantern. For forty years she led this island. Forty-one people. Every roof, every quarrel, every empty bowl.", "Sayo bukan cuma menjaga lentera. Empat puluh tahun dia memimpin pulau ini. Empat puluh satu orang. Setiap atap, setiap pertengkaran, setiap mangkuk kosong."),
      p("pen", "Little one, this is the island's seal. Borrow it for one year. After four seasons the people will decide if it stays in your hand. You will make mistakes. Make them in the open.", "Cucuku, ini stempel pulau. Pinjamlah setahun. Setelah empat musim, warga yang memutuskan apakah stempel ini tetap di tanganmu. Kamu pasti berbuat salah. Lakukanlah secara terbuka."),
      p(null, "The seal is heavier than it looks. Four things are carved on its handle: a bowl, a coin, a smile and a tree.", "Stempel itu lebih berat dari kelihatannya. Ada empat ukiran di gagangnya: mangkuk, koin, senyum, dan pohon."),
    ],
  },
  budget: {
    who: "yuki", season: "spring", wait: 25,
    pages: () => [
      p("yuki", "Your first council. We hold it in front of the eating house. We call it the hall, only nobody ever got round to the walls. I've counted the treasury twice. It's enough for one thing. Only one.", "Rapat dewan pertamamu. Tempatnya di teras warung makan. Kami menyebutnya balai, cuma dindingnya tidak pernah jadi dibangun. Sudah dua kali kuhitung kasnya. Cukup untuk satu hal. Hanya satu."),
      p("yuki", "Mika wants a granary before the storms come. Kenji wants a longer harbour, for trade. And Haru's grandmother has been coughing since winter. We have no clinic.", "Mika minta lumbung sebelum musim badai. Kenji minta dermaga lebih panjang untuk berdagang. Dan nenek Haru batuk sejak musim dingin. Kita tidak punya klinik."),
      p("yuki", "There they stand, all three, pretending to look at the soup. Who comes first?", "Itu mereka bertiga, pura-pura melihat sup. Siapa yang didahulukan?"),
    ],
    choices: () => [
      { id: "granary", text: L("Mika's granary", "Lumbung untuk Mika"), d: { food: 16, purse: -12, joy: 2 }, later: { at: "loan", d: { food: 9 }, echo: L("The granary stands on its stone feet, dry inside. Tonight half the island will eat from it.", "Lumbung itu tegak di atas kaki batunya, kering di dalam. Malam ini separuh pulau makan dari sana.") } },
      { id: "harbour", text: L("Kenji's harbour", "Dermaga untuk Kenji"), d: { purse: -10, joy: 2 }, later: { at: "boats", d: { purse: 18 }, echo: L("Trading boats call every week now. The longer harbour has paid for itself.", "Perahu dagang kini singgah tiap minggu. Dermaga panjang itu sudah balik modal.") } },
      { id: "clinic", text: L("A clinic", "Klinik"), d: { joy: 11, purse: -12 }, later: { at: "theft", d: { joy: 7 }, echo: L("Nine people went through the clinic after the flood. All nine walked out again.", "Sembilan orang dirawat di klinik setelah banjir. Sembilan-sembilannya pulang berjalan kaki.") } },
    ],
  },
  tax: {
    who: "jiro", season: "spring", wait: 45,
    pages: () => [
      p("jiro", "So it's you now. Listen. The treasury is dry, and they say you'll tax the catch. I've paid the sea all my life. It took my brother. I won't pay twice.", "Jadi sekarang kamu. Dengar. Kas kosong, dan katanya kamu mau memajaki tangkapan. Seumur hidup aku sudah membayar laut. Laut mengambil adikku. Aku tidak mau bayar dua kali."),
      p(null, "Behind him stand six more fishermen. Nobody is shouting. That is worse.", "Di belakangnya berdiri enam nelayan lagi. Tidak ada yang berteriak. Itu justru lebih menakutkan."),
      p("jiro", "Well, leader? Where will the money come from?", "Jadi bagaimana, pemimpin? Uangnya dari mana?"),
    ],
    choices: () => [
      { id: "equal", text: L("Everyone pays the same", "Semua membayar sama rata"), d: { purse: 15, joy: -11 } },
      { id: "scaled", text: L("Those who earn more pay more", "Yang berpenghasilan besar membayar lebih"), d: { purse: 11, joy: 1 }, later: { at: "storm", d: { purse: -5 }, echo: L("Two of the richer families have moved their boats to Harbor Isle.", "Dua keluarga yang lebih kaya memindahkan perahu mereka ke Pulau Bandar.") } },
      { id: "nature", text: L("No tax. The island's own wealth will provide for us all", "Tanpa pajak. Kekayaan alam pulau ini untuk kesejahteraan semua"), d: { joy: 7 } },
    ],
  },
  share: {
    who: "jiro", chain: true, wait: 0, when: (r) => r.picks.tax === "nature",
    pages: () => [
      p("jiro", "The island's wealth? Cedar, salt, mountain water, the big shoals offshore. Aye, there's money in that. My grandfather said the same, the year before the hill went bald.", "Kekayaan alam? Kayu cedar, garam, air gunung, ikan di laut lepas. Ya, ada uangnya. Kakekku juga bilang begitu, setahun sebelum bukitnya gundul."),
      p("jiro", "So tell me one more thing. How much do we take?", "Jadi jawab satu lagi. Seberapa banyak yang kita ambil?"),
    ],
    choices: () => [
      { id: "all", text: L("As much as sells. People need it now", "Sebanyak yang laku. Warga butuh sekarang"), d: { purse: 24, nature: -20, joy: 3 }, later: { at: "loan", d: { food: -9, nature: -5 }, echo: L("The bare slope came down first. Where the cedars stood, there is only mud, all the way to the fields.", "Lereng gundul itu longsor lebih dulu. Di bekas pohon cedar kini hanya lumpur, sampai ke sawah.") } },
      { id: "limit", text: L("Never more than grows back, and every household gets a share", "Tidak lebih dari yang bisa tumbuh lagi, dan tiap rumah dapat bagian"), d: { purse: 9, nature: -3, food: 3, joy: 2 }, later: { at: "boats", d: { purse: 7, joy: 3 }, echo: L("The island fund paid out again: a small envelope for each house. Jiro has framed his.", "Dana pulau dibagikan lagi: satu amplop kecil untuk tiap rumah. Jiro membingkai amplopnya.") } },
    ],
  },
  inn: {
    who: "kenji", season: "summer", wait: 60,
    pages: () => [
      p("kenji", "A letter from Goro on Harbor Isle, with three wax seals. He only uses three when he wants something.", "Ada surat dari Goro di Pulau Bandar, dengan tiga segel lilin. Dia cuma pakai tiga kalau ada maunya."),
      p("kenji", "He'll build a great inn where the cedars meet the beach. Thirty jobs. My nephew had packed his bag to look for work across the sea. When he heard, he unpacked it.", "Dia mau membangun penginapan besar di tepi hutan cedar. Tiga puluh lapangan kerja. Keponakanku sudah berkemas mau merantau. Begitu dengar kabar ini, tasnya dibongkar lagi."),
      p(null, "Haru has tied a ribbon around every tree that would be felled. You count ninety-four.", "Haru mengikat pita di setiap pohon yang akan ditebang. Kamu menghitungnya: sembilan puluh empat."),
      p("kenji", "He wants an answer by the evening boat. What do I write?", "Dia minta jawaban sebelum perahu sore berangkat. Kutulis apa?"),
    ],
    choices: () => [
      { id: "yes", text: L("Yes. Build it", "Setuju. Bangun saja"), d: { purse: 20, nature: -17, joy: -1 }, later: { at: "theft", d: { purse: 7, joy: -6 }, echo: L("The inn is full. The guests complain about the noise the villagers make.", "Penginapannya penuh. Para tamu mengeluh warga desa terlalu berisik.") } },
      { id: "no", text: L("No. The forest stays", "Tolak. Hutan tetap berdiri"), d: { nature: 5, joy: -5, purse: -3 }, later: { at: "boats", d: { joy: -3 }, echo: L("Kenji's nephew left on the morning boat. He waved until he couldn't be seen.", "Keponakan Kenji berangkat dengan perahu pagi. Dia melambai sampai tak terlihat lagi.") } },
      { id: "terms", text: L("Yes, on terms: our own workers, two trees for each one felled, and open books", "Setuju dengan syarat: pekerja dari pulau, dua pohon untuk tiap yang ditebang, dan pembukuan terbuka"), d: { purse: 8, nature: -4, joy: 4 }, later: { at: "loan", d: { purse: 6, nature: 3 }, echo: L("Goro swore at your terms for a month. But the young trees along the beach held the sand last night.", "Sebulan penuh Goro mengumpat syaratmu. Tapi tadi malam pohon-pohon muda di pantai itulah yang menahan pasir.") } },
    ],
  },
  storm: {
    who: null, season: "summer", hour: 21.3, storm: true, wait: 60,
    pages: () => [
      p(null, "It is past nine when the drum at the musala starts to beat. Nobody is there. The wind is throwing branches at it.", "Lewat pukul sembilan malam, bedug musala mulai berbunyi. Tidak ada orang di sana. Angin melempar dahan-dahan ke kulitnya."),
      p("yuki", "The river has left its bed! It's in the lower fields, it's on the road, it's at Haru's door. Her grandmother is still inside!", "Sungainya meluap! Sudah masuk sawah bawah, sudah di jalan, sudah di depan pintu Haru. Neneknya masih di dalam!"),
      p("mika", "The dam is giving way! Give me everyone on the ropes and I can hold it. If it goes, the eastern fields go with it, and everything we planted there this year. All of it. Do you hear me?", "Bendungannya jebol! Beri aku semua orang untuk menarik tali, aku bisa menahannya. Kalau sampai jebol, sawah timur habis, dengan semua yang kita tanam di sana tahun ini. Semuanya. Kamu dengar?"),
      p(null, "And out past the pier, between two flashes, a single lamp. Old Jiro went to save the boats. The lamp goes under. It comes up. It goes under.", "Dan di luar dermaga, di antara dua kilat, ada satu lampu. Pak Jiro pergi menyelamatkan perahu. Lampunya tenggelam. Muncul lagi. Tenggelam lagi."),
      p(null, "Ten people look at you. There is one rope. Where do you run?", "Sepuluh orang menatapmu. Talinya cuma satu. Kamu lari ke mana?"),
    ],
    choices: () => [
      { id: "house", text: L("To Haru's house", "Ke rumah Haru"), d: { food: -19, joy: 7, purse: -4 } },
      { id: "dam", text: L("To the dam", "Ke bendungan"), d: { food: -4, joy: -7, purse: -4 } },
      { id: "sea", text: L("Into the sea, to Jiro", "Ke laut, menyusul Jiro"), d: { food: -11, joy: 3, purse: -4 } },
    ],
  },
  dawn: {
    who: null, chain: true, wait: 0,
    pages: (r) => r.picks.storm === "house" ? [
      p(null, "You carry her out on your back. She weighs nothing at all. Behind you the dam breaks, with the sound of a door being shut.", "Kamu menggendongnya keluar. Tubuhnya nyaris tanpa berat. Di belakangmu bendungan jebol, dengan suara seperti pintu yang ditutup."),
      p("mika", "That was a whole year's work, all of the east. ...No. Don't say sorry. I'd have run to her too. I only needed somebody to know what it cost.", "Itu tadi kerja setahun penuh, seluruh sawah timur. ...Jangan. Jangan minta maaf. Aku pun akan lari ke dia. Aku cuma ingin ada yang tahu berapa harganya."),
      p(null, "At dawn they find Jiro, tied to a bridge post with his own belt. Alive. Two fingers gone. \"I've eight more,\" he says.", "Saat fajar mereka menemukan Jiro, terikat di tiang jembatan dengan ikat pinggangnya sendiri. Hidup. Dua jarinya hilang. \"Masih ada delapan,\" katanya."),
    ] : r.picks.storm === "dam" ? [
      p(null, "You hold the rope until your hands won't close any more. The dam stands. When the light comes the rice is still there, green and ridiculous.", "Kamu menahan tali sampai tanganmu tidak bisa menggenggam lagi. Bendungan bertahan. Saat terang, padinya masih di sana, hijau seolah tak terjadi apa-apa."),
      p("haru", "I got her out by myself. Through the window. I could see your lamp at the dam. I called you. I called for a long time.", "Aku mengeluarkan Nenek sendirian. Lewat jendela. Aku melihat lampumu di bendungan. Aku memanggilmu. Lama sekali aku memanggil."),
      p(null, "At dawn they find Jiro, tied to a bridge post with his own belt. Alive. Two fingers gone. \"I've eight more,\" he says.", "Saat fajar mereka menemukan Jiro, terikat di tiang jembatan dengan ikat pinggangnya sendiri. Hidup. Dua jarinya hilang. \"Masih ada delapan,\" katanya."),
    ] : [
      p(null, "Nine people on a rope, and you at the end of it, up to your neck in black water. A hand closes around your wrist. It is very old and very strong.", "Sembilan orang memegang tali, dan kamu di ujungnya, air hitam sampai ke leher. Sebuah tangan mencengkeram pergelanganmu. Sangat tua dan sangat kuat."),
      p("jiro", "Idiot. A leader doesn't swim out. ...And don't you ever tell them that I cried.", "Bodoh. Pemimpin tidak berenang ke tengah badai. ...Dan jangan pernah bilang ke mereka kalau aku menangis."),
      p(null, "Half the fields are gone. Haru got her grandmother out alone, through a window, into the cold.", "Separuh sawah lenyap. Haru mengeluarkan neneknya sendirian, lewat jendela, ke tengah udara dingin."),
    ],
  },
  /** Who beat the drum all night, and why somebody out in the dark could hear where home was. */
  shelter: {
    who: null, chain: true, wait: 0,
    pages: (r) => [
      p(null, "The musala is full to the last mat. In the porch stand forty wet sandals, and no two of them belong together.", "Musala penuh sampai tikar terakhir. Di serambi ada empat puluh sandal basah, dan tidak ada yang sepasang."),
      p("hamid", "Come in, come in. There's tea. It's mostly river, but it's hot.", "Masuk, masuk. Ada teh. Kebanyakan air sungai, tapi panas."),
      p(null, "His right arm still hangs in a sling. In his left hand he holds the drumstick. The wind only made the first beats. From then until daybreak it was him.", "Lengan kanannya masih digendong kain. Tangan kirinya memegang pemukul bedug. Angin cuma memukul yang pertama. Sesudah itu, sampai fajar, dialah yang memukul."),
      r.picks.storm === "sea"
        ? p("jiro", "Nine people and a rope, yes. But I'd been swimming toward that drum for an hour. Without it the rope would have been too short.", "Sembilan orang dan seutas tali, ya. Tapi sudah satu jam aku berenang ke arah bedug itu. Tanpa bunyinya, talinya tidak akan sampai.")
        : p("jiro", "I couldn't see the land. I couldn't see my own hand. But I could hear where home was. So I swam that way, until there was a bridge.", "Daratan tidak kelihatan. Tanganku sendiri tidak kelihatan. Tapi aku bisa mendengar di mana rumah. Jadi aku berenang ke sana, sampai ada jembatan."),
      p("hamid", "People think a drum says: come. It does. But before that it says: here. Here we are. As long as somebody beats it, nobody is lost for good.", "Orang mengira bedug itu bilang: datanglah. Memang. Tapi sebelum itu dia bilang: di sini. Kami di sini. Selama masih ada yang memukul, tidak ada yang benar-benar hilang."),
    ],
  },
  loan: {
    who: null, season: "summer", hour: 8, wait: 12,
    pages: () => [
      p(null, "Morning. Mud up to the windows, and a sky so blue that it seems rude.", "Pagi. Lumpur setinggi jendela, dan langit begitu biru sampai terasa tidak sopan."),
      p("goro", "I came as soon as the sea let me. Timber, rice, forty workers. Take it. I only ask for your harbour as security. A formality, if you repay me by winter.", "Aku datang begitu laut mengizinkan. Kayu, beras, empat puluh pekerja. Ambillah. Aku cuma minta dermagamu sebagai jaminan. Formalitas saja, asal lunas sebelum musim dingin."),
      p("yuki", "Sayo turned his father down once, after the great storm. We were hungry until spring. But the harbour was ours. I've never known whether she was right.", "Dulu Sayo menolak ayahnya, setelah badai besar. Kami lapar sampai musim semi. Tapi dermaga tetap milik kita. Sampai sekarang aku tidak tahu apakah dia benar."),
      p(null, "Goro holds out a pen. Everyone is watching your hand.", "Goro menyodorkan pena. Semua orang memandangi tanganmu."),
    ],
    choices: () => [
      { id: "borrow", text: L("Sign. People need roofs today", "Tanda tangan. Warga butuh atap hari ini"), d: { purse: 16, food: 7, joy: 3 }, later: { at: "rival", d: { purse: -20, joy: -3 }, echo: L("Goro's man came for the repayment. He was polite. He measured the harbour while he waited.", "Orang suruhan Goro datang menagih. Dia sopan. Sambil menunggu, dia mengukur dermaga.") } },
      { id: "refuse", text: L("No. We rebuild with our own hands", "Tidak. Kita bangun lagi dengan tangan sendiri"), d: { purse: -8, food: -4, joy: 3 }, later: { at: "theft", d: { joy: 5 }, echo: L("The last roof is on. It's crooked. Nobody would trade it for a straight one.", "Atap terakhir sudah terpasang. Miring. Tak ada yang mau menukarnya dengan yang lurus.") } },
      { id: "doors", text: L("Open every door: each house gives what it can", "Buka semua pintu: tiap rumah memberi semampunya"), d: { purse: 3, food: 4, joy: -4 }, honest: 1, later: { at: "boats", d: { joy: 8 }, echo: L("All summer strangers slept in each other's kitchens. Now it feels odd to knock.", "Sepanjang musim panas warga tidur di dapur satu sama lain. Sekarang rasanya aneh kalau harus mengetuk pintu.") } },
    ],
  },
  boats: {
    who: "kenji", season: "autumn", hour: 10, wait: 60,
    pages: () => [
      p("kenji", "Come to the water. Quickly. No, don't run. They'll think you've come to chase them off.", "Ikut ke tepi laut. Cepat. Jangan, jangan lari. Nanti mereka kira kamu datang untuk mengusir."),
      p(null, "Two boats, lashed together. Eleven people from the far reef. The sea has taken their island. Not the harvest. The island.", "Dua perahu, diikat jadi satu. Sebelas orang dari karang yang jauh. Laut telah mengambil pulau mereka. Bukan panennya. Pulaunya."),
      p("mika", "I've counted the stores. We can feed ourselves until spring. Or ourselves and them until midwinter. I'm not telling you what to do. I'm telling you the number.", "Sudah kuhitung persediaannya. Cukup untuk kita sampai musim semi. Atau untuk kita dan mereka sampai tengah musim dingin. Aku tidak menyuruhmu apa-apa. Aku cuma menyebut angkanya."),
      p(null, "A woman with a carpenter's belt steps into the surf and waits. What do you tell her?", "Seorang perempuan dengan sabuk tukang kayu turun ke air dan menunggu. Apa yang kamu katakan?"),
    ],
    choices: () => [
      { id: "all", text: L("All of you. We'll share what there is", "Semuanya boleh tinggal. Kita berbagi yang ada"), d: { food: -15, joy: 5 }, later: { at: "rival", d: { purse: 8, food: 4 }, echo: L("Eleven more pairs of hands. The winter wood was stacked before the first snow.", "Ada sebelas pasang tangan lagi. Kayu bakar sudah tertumpuk sebelum salju pertama.") } },
      { id: "limit", text: L("We can take six. The others get food, and a mended boat to Harbor Isle", "Kami bisa menerima enam. Sisanya kami beri bekal dan perahu yang sudah diperbaiki ke Pulau Bandar"), d: { food: -7, joy: -1 }, later: { at: "rival", d: { purse: 4 }, echo: L("Aoi has mended every door on the island. She writes a letter each week. None has been answered.", "Aoi sudah memperbaiki semua pintu di pulau. Tiap minggu dia menulis surat. Belum ada yang dibalas.") } },
      { id: "refuse", text: L("We can't. You may rest here for one night", "Kami tidak sanggup. Kalian boleh beristirahat satu malam"), d: { joy: -9, food: 2 } },
    ],
  },
  list: {
    who: null, chain: true, wait: 0, when: (r) => r.picks.boats === "limit",
    pages: () => [
      p(null, "Six. There are eleven of them. The woman is called Aoi. She doesn't plead.", "Enam. Mereka sebelas orang. Perempuan itu bernama Aoi. Dia tidak memohon."),
      p("aoi", "Then I have only one question. Who writes the list?", "Kalau begitu, aku cuma punya satu pertanyaan. Siapa yang menulis daftarnya?"),
    ],
    choices: () => [
      { id: "young", text: L("The children first, and whoever carries them", "Anak-anak dulu, beserta yang menggendong mereka"), d: { joy: 3 } },
      { id: "lots", text: L("We draw lots, in front of everyone", "Kita undi, di depan semua orang"), d: { joy: -1 }, honest: 1 },
      { id: "self", text: L("I do. And I'll read the names out myself", "Aku. Dan aku sendiri yang membacakan namanya"), d: {}, honest: 2 },
    ],
  },
  beach: {
    who: null, chain: true, wait: 0,
    pages: (r) => r.picks.boats === "all" ? [
      p("aoi", "All of us? ...I had a speech ready. I practised it for nine days. Now I don't know what to do with it.", "Semuanya? ...Aku sudah menyiapkan pidato. Sembilan hari kulatih. Sekarang aku tidak tahu harus kuapakan."),
      p(null, "That evening Mika halves her own portion, and says she isn't hungry.", "Malam itu Mika membagi dua jatahnya sendiri, lalu bilang dia tidak lapar."),
    ] : r.picks.boats === "refuse" ? [
      p(null, "They sleep on the sand. In the morning the beach is empty and swept clean. They have even raked out their footprints.", "Mereka tidur di pasir. Paginya pantai kosong dan bersih tersapu. Bahkan jejak kaki pun mereka ratakan."),
      p(null, "Where the fire was lies a child's drawing, held down by a stone. It shows your island. There are eleven new people on it.", "Di bekas api unggun ada gambar anak kecil, ditindih batu. Gambar pulaumu. Ada sebelas orang baru di atasnya."),
    ] : [
      r.picks.list === "young" ? p(null, "Three children, and two who carry them. That leaves one place. It goes to Aoi, because someone has to build the houses.", "Tiga anak, dan dua orang yang menggendong mereka. Tersisa satu tempat. Tempat itu untuk Aoi, karena harus ada yang membangun rumah.")
        : r.picks.list === "lots" ? p(null, "Eleven straws in Kenji's fist. Nobody says a word until the last one is drawn. Aoi's is long.", "Sebelas batang jerami di genggaman Kenji. Tak ada yang bersuara sampai yang terakhir ditarik. Jerami Aoi panjang.")
          : p(null, "You read six names. Your voice holds until the fifth. Then you look up, and read the sixth to her face: Aoi.", "Kamu membacakan enam nama. Suaramu bertahan sampai nama kelima. Lalu kamu mengangkat wajah, dan menyebut yang keenam langsung kepadanya: Aoi."),
      p("aoi", "The seventh was my brother, Riku. He said, don't look so serious, it's only the next island. Then he gave me his hammer.", "Yang ketujuh adikku, Riku. Dia bilang, jangan serius begitu, cuma pulau sebelah. Lalu dia memberiku palunya."),
    ],
  },
  opening: {
    who: null, season: "autumn", hour: 17.6, wait: 40, when: (r) => r.picks.inn === "yes" || r.picks.inn === "terms",
    pages: (r) => [
      r.picks.inn === "yes"
        ? p(null, "Nobody fells ninety-four trees quietly. But now it stands where the cedars meet the beach: two floors, six lamps, and red posts that you can see from the pier.", "Tidak ada yang bisa menebang sembilan puluh empat pohon diam-diam. Tapi sekarang bangunannya berdiri di tepi hutan cedar: dua lantai, enam lampu, dan tiang merah yang kelihatan dari dermaga.")
        : p(null, "It's smaller than on Goro's drawing. No red, no gold, only timber from the trees that were felled, and a roof of our own straw. By the door hangs a book on a string.", "Lebih kecil dari gambar Goro. Tanpa merah, tanpa emas, hanya kayu dari pohon yang ditebang, dan atap jerami kita sendiri. Di dekat pintu ada buku yang digantung dengan tali."),
      r.picks.inn === "yes"
        ? p("goro", "Twenty rooms, hot water, and a view I'd charge for if I knew how. ...I do know how.", "Dua puluh kamar, air panas, dan pemandangan yang akan kutagih kalau aku tahu caranya. ...Aku tahu caranya.")
        : p("goro", "That's the ledger. Open. On a string. Anyone may read it, and they do, aloud, at breakfast. I've never been so honest in my life. It's exhausting.", "Itu pembukuannya. Terbuka. Digantung. Siapa saja boleh baca, dan memang dibaca, keras-keras, waktu sarapan. Seumur hidup belum pernah aku sejujur ini. Capek sekali."),
      p("kenji", "My nephew carries the guests' suitcases. He's dropped two. He says good evening to everybody, and also to the posts.", "Keponakanku membawakan koper tamu. Sudah dua yang jatuh. Dia mengucapkan selamat malam kepada semua orang, juga kepada tiang."),
      r.picks.inn === "yes"
        ? p("haru", "I've counted again. Ninety-four stumps. Then I counted the lamps. Six. I don't know why I did that.", "Kuhitung lagi. Sembilan puluh empat tunggul. Lalu kuhitung lampunya. Enam. Aku tidak tahu kenapa kulakukan itu.")
        : p("haru", "Two for every one, that's a hundred and eighty-eight. I've given them all names. One is called Goro. It's the crooked one.", "Dua untuk tiap satu, jadi seratus delapan puluh delapan. Semuanya sudah kuberi nama. Ada yang namanya Goro. Yang bengkok."),
      p(null, "It gets dark, and somebody lights the lamps. From the pier you can no longer tell where the village ends.", "Hari mulai gelap, dan seseorang menyalakan lampu. Dari dermaga tidak kelihatan lagi di mana kampung berakhir."),
    ],
  },
  theft: {
    who: "mika", season: "autumn", wait: 60,
    pages: (r) => [
      p("mika", "Twelve sacks. Gone. The lock isn't broken. Somebody had a key, or somebody was let in.", "Dua belas karung. Hilang. Gemboknya utuh. Berarti ada yang punya kunci, atau ada yang dibukakan pintu."),
      suspect(r) === "aoi"
        ? p(null, "By noon the whole island knows who did it. \"It was never like this before they came.\" Somebody has thrown a stone through Aoi's window.", "Menjelang siang seluruh pulau sudah tahu pelakunya. \"Dulu sebelum mereka datang tidak pernah begini.\" Ada yang melempar batu ke jendela Aoi.")
        : p(null, "By noon the whole island knows who did it. \"That singer from Harbor Isle. Who walks about at night with an empty bag?\" Somebody has cut the strings of Ren's lute.", "Menjelang siang seluruh pulau sudah tahu pelakunya. \"Penyanyi dari Pulau Bandar itu. Siapa lagi yang malam-malam jalan bawa tas kosong?\" Ada yang memutus senar kecapi Ren."),
      p("mika", "They want something from you before dark. A name, I think. Any name.", "Mereka menuntut sesuatu darimu sebelum gelap. Sebuah nama, kurasa. Nama siapa saja."),
    ],
    choices: (r) => [
      { id: "search", text: suspect(r) === "aoi" ? L("Search Aoi's room", "Geledah kamar Aoi") : L("Search Ren's bags", "Geledah tas Ren"), d: { joy: -8 }, honest: -1 },
      { id: "watch", text: L("Name nobody. I'll guard the granary myself tonight", "Tidak menuduh siapa pun. Malam ini aku sendiri yang berjaga di lumbung"), d: { joy: 1 } },
      { id: "open", text: L("Tell everyone what is missing, and ask the thief to come to me", "Umumkan apa yang hilang, dan minta pelakunya datang kepadaku"), d: { joy: -2 }, honest: 1 },
    ],
  },
  night: {
    who: null, season: "autumn", hour: 23.2, wait: 14,
    pages: (r) => [
      r.picks.theft === "search"
        ? suspect(r) === "aoi" ? p("aoi", "You looked under my bed. There's a hammer there. It's all I own.", "Kamu memeriksa kolong tempat tidurku. Di sana ada palu. Cuma itu yang kupunya.") : p("ren", "You've been through my bag. Eleven songs and a spoon. Take the spoon, if it helps.", "Tasku sudah kamu bongkar. Sebelas lagu dan satu sendok. Ambil saja sendoknya kalau itu membantu.")
        : r.picks.theft === "open" ? p(null, "You leave the granary door open and a lamp burning inside. Then you sit down and wait.", "Kamu membiarkan pintu lumbung terbuka dan lampu menyala di dalam. Lalu kamu duduk dan menunggu.")
          : p(null, "You sit behind the rice sacks without a lamp. The cold comes up through the floor.", "Kamu duduk di balik karung beras tanpa lampu. Dingin merayap naik dari lantai."),
      p(null, "Near midnight the door moves. A small figure lifts a sack, the way you'd lift a sleeping child. She turns round. It is Haru.", "Menjelang tengah malam, pintunya bergerak. Sosok kecil mengangkat sekarung beras, seperti mengangkat anak yang tertidur. Dia berbalik. Ternyata Haru."),
      p("haru", "Please. Let me put it down first. If it falls she'll hear it, and then she'll know.", "Tolong. Biar kuletakkan dulu. Kalau jatuh, Nenek akan dengar, lalu dia akan tahu."),
      p("haru", "Grandma has stopped eating. She says others need it more. So I tell her the council sends it. I tell her it's from you. She says you're a good leader.", "Nenek berhenti makan. Katanya orang lain lebih butuh. Jadi kubilang ini kiriman dewan. Kubilang ini darimu. Kata Nenek, kamu pemimpin yang baik."),
      p(null, "She holds out her wrists, as if you had brought a rope. What do you do?", "Dia mengulurkan kedua pergelangan tangannya, seolah kamu membawa tali. Apa yang kamu lakukan?"),
    ],
    choices: () => [
      { id: "law", text: L("Take her before the council. The law is for everyone", "Bawa dia ke dewan. Hukum berlaku untuk semua"), d: { joy: -7, food: 4 }, honest: 1 },
      { id: "quiet", text: L("\"Go home, Haru. Nobody was here tonight.\"", "\"Pulanglah, Haru. Malam ini tidak ada siapa-siapa di sini.\""), d: { joy: 3 }, honest: -2 },
      { id: "change", text: L("Carry the sack with her. Tomorrow we tell everyone, and change the rule", "Bantu dia memanggul karungnya. Besok kita ceritakan semuanya, dan ubah aturannya"), d: { joy: 6, food: -4 }, honest: 2 },
    ],
  },
  hall: {
    who: null, chain: true, wait: 0,
    pages: (r) => r.picks.night === "law" ? [
      p(null, "Nobody speaks. Haru is to work one season in the fields, without pay. She nods before you have finished speaking.", "Semua diam. Haru dihukum bekerja semusim di sawah, tanpa upah. Dia mengangguk sebelum kamu selesai bicara."),
      p(null, "From the back row comes an old, clear voice. \"Then who was it who brought the soup?\" Nobody answers. You will hear that question for years.", "Dari baris belakang terdengar suara tua yang jernih. \"Lalu siapa yang selama ini mengantar sup?\" Tak ada yang menjawab. Pertanyaan itu akan kamu dengar bertahun-tahun."),
    ] : r.picks.night === "quiet" ? [
      p(null, "In the book you write: twelve sacks, lost to mice. Mika reads the line. She looks at it for a long time, then at you. Then she closes the book.", "Di buku kamu menulis: dua belas karung, dimakan tikus. Mika membacanya. Lama dia menatap baris itu, lalu menatapmu. Lalu dia menutup bukunya."),
    ] : [
      p(null, "You stand before them all, with Haru beside you. You tell them everything. Also that the rule was yours: one ration for each house, and never a question who in it was ill.", "Kamu berdiri di depan semua orang, Haru di sampingmu. Kamu ceritakan semuanya. Juga bahwa aturan itu buatanmu: jatah yang sama untuk tiap rumah, tanpa pernah bertanya siapa yang sakit."),
      p(null, "Silence. Then Jiro walks away without a word. He comes back with a sack and sets it down in front of Haru. Then Kenji goes. Then all of them go.", "Hening. Lalu Jiro pergi tanpa bicara. Dia kembali membawa sekarung beras dan meletakkannya di depan Haru. Lalu Kenji pergi. Lalu semuanya."),
    ],
  },
  rival: {
    who: "yuki", season: "winter", hour: 17.8, wait: 60,
    pages: (r) => [
      p("yuki", "It's snowing. That makes a year. They vote tonight. And yours isn't the only name on the paper.", "Salju turun. Genap setahun. Malam ini warga memilih. Dan bukan cuma namamu yang ada di kertas."),
      p("ren", "It's nothing personal. I've written a song about your year. It has all the verses, the good ones and the others. You may speak after me.", "Ini bukan urusan pribadi. Aku menulis lagu tentang tahunmu. Semua baitnya ada, yang baik maupun yang tidak. Kamu boleh bicara setelah aku."),
      ...(r.picks.night === "quiet" ? [p("ren", "There's a verse about mice. Twelve sacks of mice. First they'll laugh. Then they'll stop laughing.", "Ada bait tentang tikus. Dua belas karung tikus. Mula-mula mereka tertawa. Lalu mereka berhenti tertawa.")] : []),
      ...(r.picks.boats === "limit" ? [p("aoi", "I'll ask you for one thing, in front of everyone. My brother was number seven. Say his name.", "Aku akan minta satu hal, di depan semua orang. Adikku nomor tujuh. Sebut namanya.")] : []),
      p(null, "Ren's last note hangs in the cold air. Every face turns to you. What do you say was your mistake?", "Nada terakhir Ren menggantung di udara dingin. Semua wajah menoleh kepadamu. Apa yang kamu akui sebagai kesalahan?"),
    ],
    choices: (r) => [
      { id: "flood", text: L("The night of the flood. I could only run to one of you", "Malam banjir itu. Aku hanya bisa lari ke satu orang"), d: { joy: 4 }, honest: 2 },
      { id: "beach", text: r.picks.boats === "limit" ? L("Riku. He was number seven, and I stopped at six", "Riku. Dia nomor tujuh, dan aku berhenti di enam") : r.picks.boats === "refuse" ? L("The beach. I let them sweep away their own footprints", "Pantai itu. Aku membiarkan mereka menghapus jejak kakinya sendiri") : L("The rations. I promised more than we had", "Jatah makanan. Aku menjanjikan lebih dari yang kita punya"), d: { joy: 5 }, honest: 2 },
      { id: "sacks", text: r.picks.night === "quiet" ? L("There were no mice. I lied to you", "Tidak ada tikus. Aku berbohong kepada kalian") : L("The granary. You wanted a name, and I was slow to ask for a reason", "Lumbung itu. Kalian menuntut nama, dan aku terlambat menanyakan alasan"), d: { joy: 4 }, honest: r.picks.night === "quiet" ? 4 : 2 },
      { id: "none", text: L("Nothing. I did what had to be done", "Tidak ada. Aku melakukan yang harus dilakukan"), d: { joy: -5 }, honest: -2 },
    ],
  },
  whom: {
    who: null, chain: true, wait: 0,
    pages: () => [
      p(null, "Then the old voice again, from the back row. Haru's grandmother has come, wrapped in three blankets.", "Lalu suara tua itu lagi, dari baris belakang. Nenek Haru datang, terbungkus tiga selimut."),
      p(null, "\"One more question, child. For whom do you lead?\"", "\"Satu pertanyaan lagi, Nak. Untuk siapa kamu memimpin?\""),
    ],
    choices: () => [
      { id: "here", text: L("For everyone who is here tonight", "Untuk semua yang ada di sini malam ini"), d: { joy: 4 } },
      { id: "unborn", text: L("For those who aren't born yet", "Untuk mereka yang belum lahir"), d: { nature: 5 } },
      { id: "back", text: L("For whoever is sitting in the back row", "Untuk siapa pun yang duduk di baris belakang"), d: { joy: 3 }, honest: 1 },
      { id: "council", text: L("The seal shouldn't be mine. It should belong to all of you", "Stempel ini seharusnya bukan milikku. Ini milik kalian semua"), d: {}, honest: 1 },
    ],
  },
  count: {
    who: null, chain: true, wait: 0,
    pages: (r) => {
      const e = verdict(r), yes = ballots(r);
      const tally: Page[] = e === "council" ? [] : [
        r.picks.boats === "all" || r.picks.boats === "limit"
          ? p(null, "Forty-one slips of paper in a rice bowl. Whoever came this year has no vote yet, and stands at the edge of the light. Yuki unfolds the slips one by one. Nobody breathes.", "Empat puluh satu lembar kertas di dalam mangkuk nasi. Yang baru datang tahun ini belum punya suara, dan berdiri di tepi cahaya. Yuki membuka kertasnya satu per satu. Tak ada yang bernapas.")
          : p(null, "Forty-one slips of paper in a rice bowl. Yuki unfolds them one by one. Nobody breathes.", "Empat puluh satu lembar kertas di dalam mangkuk nasi. Yuki membukanya satu per satu. Tak ada yang bernapas."),
        { from: null, text: t(L("{yes} for you. {no} for Ren.", "{yes} untukmu. {no} untuk Ren."), { yes, no: PEOPLE_COUNT - yes }) }];
      return [...tally, ...(e === "again" ? [
        p("yuki", "The seal stays with you. ...You can breathe now.", "Stempelnya tetap di tanganmu. ...Sekarang kamu boleh bernapas."),
        p("pen", "Little one, I heard. I won often. But I never once said out loud what I had done wrong. You're a better leader than I was. Don't let it go to your head.", "Cucuku, aku sudah dengar. Aku sering menang. Tapi tak pernah sekali pun kuakui kesalahanku keras-keras. Kamu pemimpin yang lebih baik dariku. Jangan besar kepala."),
      ] : e === "lost" ? [
        p("ren", "I thought winning would feel louder. Stay, will you? I know all the verses, but I've no idea how one mends a dam.", "Kukira menang akan terasa lebih riuh. Jangan pergi, ya? Aku hafal semua baitnya, tapi tak tahu cara memperbaiki bendungan."),
        p(null, "You lay the seal in his hand. As you leave, people stand up. One after another. Nobody told them to.", "Kamu meletakkan stempel di tangannya. Saat kamu keluar, orang-orang berdiri. Satu per satu. Tak ada yang menyuruh."),
      ] : e === "rich" ? [
        p(null, "The seal stays with you. The treasury is full. On the way home you count the lit windows. There are fewer than last year.", "Stempelnya tetap di tanganmu. Kas penuh. Di jalan pulang kamu menghitung jendela yang menyala. Lebih sedikit dari tahun lalu."),
        p("yuki", "We have enough of everything now. I only keep wondering who it's for.", "Sekarang kita punya cukup segalanya. Aku cuma terus bertanya, semua ini untuk siapa."),
      ] : [
        p(null, "Nobody counts the votes. Kenji saws the seal into seven pieces, very carefully, and each goes to a different house. From now on it only prints when all seven are there.", "Tak ada yang menghitung suara. Kenji menggergaji stempel itu jadi tujuh bagian, hati-hati sekali, satu untuk tiap rumah. Mulai sekarang stempel hanya bisa dipakai kalau ketujuhnya hadir."),
        p("mika", "So now we argue about everything. Together. Every week. ...Good heavens. When do we start?", "Jadi sekarang kita berdebat soal apa saja. Bersama-sama. Tiap minggu. ...Ya ampun. Kapan mulai?"),
      ])];
    },
  },
};

/** Where Goro builds, on the island as it is at first, and how far he is: 0 staked out, 1 half up, 2 open, 3 open on the island's terms. Null if there is no inn. */
/** Where the clinic is planned. */
export const CLINIC_AT = { a: 43.5, b: 78.5, facing: 0 };
export const INN_AT = { a: 56, b: 101, facing: 0 };
export function innOf(r: Rule): 0 | 1 | 2 | 3 | null {
  const { inn } = r.picks, at = r.node ? NODE_IDS.indexOf(r.node) : NODE_IDS.length;
  if (inn !== "yes" && inn !== "terms") return null;
  return at >= NODE_IDS.indexOf("opening") ? (inn === "terms" ? 3 : 2) : at >= NODE_IDS.indexOf("loan") ? 1 : 0;
}

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const moved = (r: Rule, d: Change): Rule => { const out = { ...r }; for (const m of METERS) out[m] = clamp(r[m] + (d[m] ?? 0)); return out; };
export const change = moved;
/** Percent of the island that would vote for the player today. */
export const support = (r: Rule): number => Math.max(3, Math.min(97, Math.round(r.joy * 0.38 + r.food * 0.22 + r.purse * 0.14 + r.nature * 0.16 + r.honest * 2)));
const ballots = (r: Rule) => Math.round((support(r) / 100) * PEOPLE_COUNT);
/** More than half of 41 is 21. */
export const verdict = (r: Rule): Ending => (r.picks.whom === "council" ? "council" : ballots(r) < 21 ? "lost" : r.purse >= 65 && (r.joy < 45 || r.nature < 38) ? "rich" : "again");

export type RuleScene = `rule:${NodeId}` | `low:${Meter}`;
const LOW: Record<Meter, () => Page[]> = {
  food: () => [p("mika", "The bowls are half full, and I've begun to water the soup. A trader will lend us grain. Everyone will know that we asked.", "Mangkuk tinggal terisi separuh, dan supnya mulai kuencerkan. Ada pedagang yang mau meminjami gabah. Semua orang akan tahu kita sampai meminta.")],
  purse: () => [p("yuki", "The treasury is empty. I've sold the bronze gong. Please don't ask what else is on the list.", "Kas kosong. Gong perunggunya sudah kujual. Tolong jangan tanya apa lagi yang ada di daftar.")],
  joy: () => [p("haru", "Nobody sings at work any more. Two families have asked Kenji what a passage costs.", "Tak ada lagi yang bernyanyi sambil bekerja. Dua keluarga sudah bertanya pada Kenji berapa ongkos menyeberang.")],
  nature: () => [p("jiro", "The nets come up empty and the spring runs brown. The island is tired, leader. Let it rest a while.", "Jala naik kosong, dan mata air mengalir cokelat. Pulau ini lelah, pemimpin. Beri dia waktu beristirahat.")],
};
/** What the store or the player's purse can put in when the council runs out. */
const GIFT = 10, COINS = 50;
const mayHelp = (m: Meter, s: Pick<Story, "crew" | "coins">): boolean => (m === "food" ? s.crew.food >= GIFT : m === "purse" && s.coins >= COINS);
const ASKED: Partial<Record<Meter, () => Page[]>> = {
  food: () => [ask("mika", "The council's bowls are half full, and I've begun to water the soup. The store over there isn't empty, though. Nobody wanted to touch it without asking you.", "Mangkuk jatah dewan tinggal terisi separuh, dan supnya mulai kuencerkan. Padahal di Gudang masih ada pangan. Tidak ada yang mau menyentuhnya tanpa bertanya kepadamu.",
    ["give", "Take ten food from the store", "Ambil sepuluh pangan dari Gudang"], ["lend", "Leave the store alone. Borrow from a trader", "Jangan sentuh Gudang. Pinjam dari pedagang"])],
  purse: () => [ask("yuki", "The council's treasury is empty. I've sold the bronze gong. You have coins of your own, I know, but those are yours. I'm only saying it out loud because the next thing on the list is the bell.", "Kas dewan kosong. Gong perunggunya sudah kujual. Kamu punya koin sendiri, aku tahu, tapi itu milikmu. Kusebut saja, soalnya berikutnya di daftar itu loncengnya.",
    ["give", "Put in fifty coins of mine", "Kusetor lima puluh koin milikku"], ["lend", "My coins stay mine. Make do", "Koinku tetap milikku. Cukupkan yang ada"])],
};
const HELP: Record<Meter, Change> = { food: { food: 14, purse: -4, joy: -4 }, purse: { purse: 12, joy: -4 }, joy: { joy: 8, purse: -4 }, nature: { nature: 12, purse: -6 } };

export function rulePages(id: RuleScene, s: Pick<Story, "rule" | "crew" | "coins">): Page[] {
  const r = s.rule;
  if (id.startsWith("low:")) { const m = id.slice(4) as Meter; return (mayHelp(m, s) && ASKED[m] || LOW[m])(); }
  const node = id.slice(5) as NodeId, n = NODES[node], pages = [...r.later.filter((l) => l.at === node).map((l): Page => ({ from: null, text: l.echo })), ...n.pages(r)];
  if (n.choices) { const last = pages.pop()!; pages.push({ ...last, choices: n.choices(r).map(({ id: c, text }) => ({ id: c, text })) }); }
  return pages;
}
/** What the chosen answer to a scene was, in words. */
export const chosen = (r: Rule, node: NodeId): string | null => NODES[node].choices?.(r).find((c) => c.id === r.picks[node])?.text ?? null;

const follows = (r: Rule, node: NodeId): NodeId | null => { for (let i = NODE_IDS.indexOf(node) + 1; i < NODE_IDS.length; i++) if (NODES[NODE_IDS[i]].when?.(r) ?? true) return NODE_IDS[i]; return null; };
/** Finish a scene. Consequences due with it arrive, the answer takes effect, and the next scene is lined up. */
export function decide(r: Rule, node: NodeId, choice?: string): Rule {
  const due = r.later.filter((l) => l.at === node), c = NODES[node].choices?.(r).find((q) => q.id === choice);
  let out = due.reduce((s, l) => moved(s, l.d), { ...r, on: true, later: r.later.filter((l) => l.at !== node) });
  if (c) { out = { ...moved(out, c.d), honest: out.honest + (c.honest ?? 0), picks: { ...out.picks, [node]: c.id } }; if (c.later) out.later = [...out.later, c.later]; }
  if (node === "count") return { ...out, end: verdict(r), votes: ballots(r), node: null, wait: 0 };
  const next = follows(out, node)!;
  return { ...out, node: next, wait: NODES[next].wait };
}
/** A meter that has just run low, if any. */
export const crisis = (r: Rule): Meter | null => (r.on && !r.end ? METERS.find((m) => r[m] <= 12 && !r.low.includes(m)) ?? null : null);
export function relieve<S extends Pick<Story, "rule" | "crew" | "coins">>(s: S, m: Meter, choice?: string): S {
  const own = choice === "give" && mayHelp(m, s), rule = { ...moved(s.rule, own ? { [m]: 16, joy: 3 } : HELP[m]), low: [...s.rule.low, m] };
  return !own ? { ...s, rule } : m === "food" ? { ...s, rule, crew: { ...s.crew, food: s.crew.food - GIFT } } : { ...s, rule, coins: s.coins - COINS };
}
/** Crises end once things look better, and can then come back. */
export const calm = (r: Rule): Rule => (r.low.some((m) => r[m] > 30) ? { ...r, low: r.low.filter((m) => r[m] <= 30) } : r);

export const METER_NAMES: Record<Meter, string> = { food: L("Rations", "Jatah warga"), purse: L("Treasury", "Kas"), joy: L("Joy", "Kebahagiaan"), nature: L("Nature", "Alam") };
/** The season the year of leading is in, up to the next scene that has one. */
export const ruleSeason = (r: Rule): Node["season"] | null => (r.on && r.node ? NODE_IDS.slice(NODE_IDS.indexOf(r.node)).map((n) => NODES[n].season).find(Boolean) ?? null : null);

/** Residents judge the island by what they care about most. `full`: what they say instead of the low line while the store has plenty. `ash`: what they say in the ash year, whatever the numbers are. */
export const VOICES: { id: PersonId; by: Meter; low: string; full?: string; ash: string; mid: string; high: string }[] = [
  { id: "mika", by: "food", ash: L("I count the sacks every evening. The number doesn't get better from counting.", "Tiap malam karungnya kuhitung. Jumlahnya tidak membaik karena dihitung."), low: L("We're eating the seed rice.", "Kita sudah memakan beras benih."), full: L("The council's jars are empty, and the store is full. You could have some of it carried over, here in the council.", "Gentong dewan kosong, padahal Gudang penuh. Kamu bisa menyuruh orang memindahkannya, di sini, di panel dewan."), mid: L("We'll manage, if nothing happens.", "Cukup, asal tidak ada apa-apa."), high: L("The jars are full. I check at night, just to look.", "Gentong penuh. Tiap malam kutengok, cuma untuk senang-senang.") },
  { id: "kenji", by: "purse", ash: L("Nobody orders a boat. They only ask if the old ones still float.", "Tidak ada yang pesan perahu. Mereka cuma tanya apa yang lama masih mengapung."), low: L("I'm paid in promises.", "Aku dibayar pakai janji."), mid: L("Work comes, work goes.", "Kerjaan datang, kerjaan pergi."), high: L("Three orders for boats. Three!", "Tiga pesanan perahu. Tiga!") },
  { id: "haru", by: "joy", ash: L("We play who can be quiet the longest. Everybody's winning.", "Kami main siapa paling lama diam. Semuanya menang."), low: L("People close their shutters early.", "Orang-orang menutup jendela lebih awal."), mid: L("Some days are lovely.", "Ada hari-hari yang menyenangkan."), high: L("Somebody was dancing on the road!", "Tadi ada yang menari di jalan!") },
  { id: "jiro", by: "nature", ash: L("The fish have gone down deep. They know something.", "Ikannya turun ke dasar. Mereka tahu sesuatu."), low: L("The river smells wrong.", "Bau sungainya sudah lain."), mid: L("The fish are smaller than they were.", "Ikannya lebih kecil dari dulu."), high: L("I saw a heron. Haven't seen one in years.", "Aku melihat bangau. Sudah bertahun-tahun tidak."), },
  { id: "yuki", by: "joy", ash: L("I sweep the steps in the morning. By noon you can't tell.", "Pagi kusapu tangganya. Siangnya sudah tidak kelihatan bekasnya."), low: L("Many sit on the shrine steps for a long time now. They come with heavy things.", "Banyak yang duduk lama di tangga kuil sekarang. Mereka datang membawa beban."), mid: L("I sweep, and I listen.", "Aku menyapu, dan aku mendengarkan."), high: L("They come to say thank you now, and not only to ask.", "Sekarang mereka datang untuk bersyukur juga, bukan cuma untuk meminta.") },
  { id: "aoi", by: "food", ash: L("I know this kind of quiet. It's lighter with the door open.", "Aku kenal sepi yang begini. Lebih ringan kalau pintunya dibuka."), low: L("They look at our bowls again.", "Mereka mulai melirik mangkuk kami lagi."), mid: L("I've stopped sleeping in my shoes.", "Aku sudah tidak tidur pakai sepatu."), high: L("Today I called it home by accident.", "Tadi tanpa sengaja kusebut tempat ini rumah.") },
  { id: "laila", by: "joy", ash: L("I weave with a cloth over my mouth. It all comes out grey anyway.", "Aku menenun sambil menutup mulut dengan kain. Hasilnya tetap saja kelabu."), low: L("I weave in grey these days.", "Akhir-akhir ini aku menenun warna abu-abu."), mid: L("People stop at my loom. Some even smile.", "Orang-orang singgah di alat tenunku. Ada yang tersenyum juga."), high: L("I ran out of red. Everyone wants something for a feast.", "Benang merahku habis. Semua orang minta kain untuk pesta.") },
  { id: "daeng", by: "purse", ash: L("No ships. I've written down the date, and under it: ash.", "Tidak ada kapal. Kutulis tanggalnya, dan di bawahnya: abu."), low: L("The ledger is mostly the word \"later\".", "Isi buku besarku kebanyakan kata \"nanti\"."), mid: L("Income, outgoings. They nod at each other.", "Pemasukan, pengeluaran. Mereka saling mengangguk."), high: L("I had to buy a second ledger. I'm not proud of how happy that made me.", "Aku sampai harus beli buku besar kedua. Agak malu juga, sesenang itu rasanya.") },
];
