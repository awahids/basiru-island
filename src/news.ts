import { L } from "./lang";

/** What players are told about each version, newest first. Two to five short lines; the full list is in CHANGELOG.md.
 *  Every release raises the last number, a new era of the game the middle one; 1.0.0 is for the day it is called finished. `npm run check` compares this with package.json and CHANGELOG.md. */
export const NEWS: { v: string; date: string; lines: string[] }[] = [
  { v: "0.1.12", date: "2026-12-30", lines: [
    L("The other islands remember who helped them. Look under Island, Harbour for what they ask for.", "Pulau lain ingat siapa yang menolong mereka. Lihat permintaannya di Pulau, Pelabuhan."),
    L("Friends come in a hard winter, with food, fish or broth.", "Pulau sahabat datang di musim dingin yang berat, membawa pangan, ikan, atau kaldu."),
    L("Whoever becomes family gives something for good, such as half the freight.", "Yang sudah seperti keluarga memberi keuntungan tetap, misalnya ongkos kirim separuh."),
  ] },
  { v: "0.1.11", date: "2026-12-30", lines: [
    L("After the story every year is different: each spring brings signs of one danger and one piece of luck.", "Setelah cerita tamat, tiap tahun berbeda: musim semi membawa tanda satu bahaya dan satu rezeki."),
    L("Prepare for it out of the store, or take the risk.", "Bersiaplah dengan isi Gudang, atau ambil risikonya."),
  ] },
  { v: "0.1.10", date: "2026-12-30", lines: [
    L("Build a weir across the river, and decide in the council where the water goes: fields, wells, or the sea.", "Bangun bendungan melintang di sungai, lalu atur di Dewan ke mana airnya: sawah, sumur, atau laut."),
    L("Summers are dry now: without water farmers bring home a third less.", "Musim panas sekarang kering: tanpa air, hasil petani turun sepertiganya."),
    L("Do not let it fill to the brim. If it runs over, the store gets wet.", "Jangan sampai penuh. Kalau meluap, isi Gudang ikut basah."),
  ] },
  { v: "0.1.9", date: "2026-12-30", lines: [
    L("Winters count now: everybody eats from the store, and stoves want wood. The screen says how long both will do.", "Musim dingin sekarang berat: semua warga makan dari Gudang dan tungku butuh kayu. Layar menunjukkan cukup berapa hari."),
    L("Fresh food goes bad. Dry fish on a rack, pound rice and plait ketupat: that keeps.", "Pangan segar bisa busuk. Jemur ikan di para-para, tumbuk padi, dan buat ketupat supaya awet."),
    L("Look for the four pages of Grandmother's cookbook, one on each island.", "Cari empat halaman buku masak Nenek, satu di tiap pulau."),
    L("On your island the first winter only warns: nobody falls ill or leaves.", "Di pulau lama, musim dingin pertama cuma peringatan: tidak ada yang sakit atau pindah."),
  ] },
  { v: "0.1.8", date: "2026-12-30", lines: [
    L("Nothing can cover the stairs any more. The council's clinic has a shape of its own.", "Tangga tidak bisa tertutup bangunan lagi. Klinik dari dewan punya bentuk sendiri."),
    L("Whoever waits for something you promised stays at home, with a white dot on the map.", "Warga yang menunggu janjimu tetap di rumahnya, dengan titik putih di peta."),
    L("Haru now lives by the eastern fields and Mika by the lower ones. Cedars grow at the beach.", "Haru sekarang tinggal di dekat sawah timur dan Mika di dekat sawah bawah. Di tepi pantai tumbuh hutan cedar."),
    L("A building that you moved no longer vanishes when the game is opened again.", "Bangunan yang kamu pindahkan tidak hilang lagi saat game dibuka kembali."),
    L("Kenji has work for you before you can pay for his boat. The council can take food from the store.", "Kenji bisa dimintai tugas sebelum perahunya terbeli. Dewan bisa mengambil pangan dari Gudang."),
  ] },
  { v: "0.1.7", date: "2026-12-27", lines: [
    L("The hill of Arunika has the shape of the real one now, across from the pier. Walk up the path to the top.", "Bukit Arunika sekarang berbentuk seperti aslinya, di seberang dermaga. Ikuti jalan setapaknya sampai ke puncak."),
    L("The mountain of Baramaya has an open crater. Stairs lead up to the foot of the rock.", "Gunung Baramaya punya kawah terbuka. Ada tangga sampai ke kaki batunya."),
  ] },
  { v: "0.1.6", date: "2026-12-27", lines: [
    L("The dry year: river and lake are low, with cracked mud along the banks. One field by the river stays green.", "Musim kering: sungai dan danau ikut surut, tepinya lumpur retak. Satu petak di tepi sungai tetap hijau."),
    L("Mika says why the lake is not emptied for the rice.", "Mika menjelaskan kenapa danau tidak dikuras untuk sawah."),
  ] },
  { v: "0.1.5", date: "2026-12-27", lines: [
    L("The game can be installed, and also opens without a connection.", "Game bisa dipasang sebagai aplikasi, dan tetap terbuka tanpa internet."),
    L("Tidier screen: five named buttons below, the map top right, and one place for everything about the island.", "Layar lebih rapi: lima tombol bernama di bawah, peta di kanan atas, dan satu tempat untuk semua urusan pulau."),
    L("Building has its own bar with eraser, undo and redo. Tap Done to go back to the story.", "Membangun punya baris alat sendiri: hapus, urung, dan ulang. Ketuk Selesai untuk kembali ke cerita."),
    L("A phone on its side shows more of the island.", "HP yang dimiringkan menampilkan lebih banyak pulau."),
  ] },
  { v: "0.1.4", date: "2026-12-27", lines: [
    L("Four seasons: the fawn can be seen, the lamps go out for the lesson in the dark, and bride and groom wear red and gold.", "Empat musim: anak rusa terlihat, lampu padam saat pelajaran gelap, dan pengantin memakai merah emas."),
    L("While the story waits, the goal says for which season.", "Saat cerita menunggu, tujuannya menyebut musim apa."),
    L("Boats are twice as fast on long trips.", "Perahu dua kali lebih cepat di perjalanan jauh."),
  ] },
  { v: "0.1.3", date: "2026-12-27", lines: [
    L("The ash year: Baramaya stays grey until the first green, and smoke stands over the mountain.", "Tahun Abu: Baramaya tetap kelabu sampai tunas pertama, dan asap berdiri di atas gunung."),
    L("Escape skips a scene only when pressed twice.", "Esc baru melewati adegan setelah ditekan dua kali."),
  ] },
  { v: "0.1.2", date: "2026-12-26", lines: [
    L("Five islands with one story, from the first letter to the years after.", "Lima pulau dengan satu cerita, dari surat pertama sampai tahun-tahun sesudahnya."),
    L("Levels, hands, a shared store and a goods harbour.", "Level, pekerja, gudang bersama, dan pelabuhan barang."),
  ] },
];
export const VERSION = NEWS[0].v;

const SEEN = "basiru-news";
/** Has this player not seen the news yet? Somebody who has only just begun has nothing to compare it with. */
export function unread(begun: boolean): boolean {
  try {
    const seen = localStorage.getItem(SEEN);
    if (!seen && !begun) markRead();
    return begun && seen !== VERSION;
  } catch { return false; }
}
export const markRead = (): void => { try { localStorage.setItem(SEEN, VERSION); } catch { /* not kept */ } };

/** Calls back once when the server has another version than this page. Looks when the player comes back to it, at most every ten minutes. */
export function watchVersion(found: () => void): () => void {
  // The one-file build has no server of its own.
  if (process.env.NODE_ENV !== "production" || !document.querySelector('link[rel="manifest"]')) return () => {};
  let last = Date.now(), done = false;
  const look = async () => {
    if (done || document.hidden || Date.now() - last < 6e5) return;
    last = Date.now();
    try { const r = await fetch("/version.txt", { cache: "no-store" }), v = r.ok ? (await r.text()).trim() : ""; if (/^\d+\.\d+\.\d+$/.test(v) && v !== VERSION && !done) { done = true; found(); } } catch { /* no connection */ }
  };
  const i = setInterval(() => void look(), 6e4), now = () => void look();
  document.addEventListener("visibilitychange", now);
  return () => { done = true; clearInterval(i); document.removeEventListener("visibilitychange", now); };
}
