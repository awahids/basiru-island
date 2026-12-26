import { Bitmap, selOut } from "./bitmap";
import type { Sprite } from "./iso";
import { R } from "./palette";

type Shape = { name: string; where: "fresh" | "sea"; value: number; long: number; tall: number; back: number[]; belly: number; fin: number; rare: number; when?: "day" | "night"; rain?: boolean };
const { stone, roof, wood, lacquer, plaster, maple, conifer, sakura, bark, slab } = R;
/** `rare`: higher bites more often. `rain`: only bites in rain, or at night. */
export const FISH = {
  ayu: { name: "Ayu", where: "fresh", value: 8, long: 13, tall: 4, back: [conifer[2], conifer[4]], belly: plaster[4], fin: maple[4], rare: 5, when: "day" },
  funa: { name: "Crucian carp", where: "fresh", value: 5, long: 13, tall: 7, back: [stone[1], stone[2]], belly: plaster[2], fin: stone[1], rare: 7 },
  unagi: { name: "Eel", where: "fresh", value: 18, long: 18, tall: 3, back: [bark[0], bark[2]], belly: slab[4], fin: bark[1], rare: 3, when: "night" },
  namazu: { name: "Catfish", where: "fresh", value: 26, long: 17, tall: 7, back: [roof[0], roof[1]], belly: plaster[1], fin: roof[1], rare: 3, rain: true },
  aji: { name: "Horse mackerel", where: "sea", value: 5, long: 14, tall: 5, back: [roof[1], roof[3]], belly: plaster[4], fin: maple[4], rare: 7 },
  tai: { name: "Sea bream", where: "sea", value: 24, long: 16, tall: 9, back: [lacquer[1], lacquer[3]], belly: sakura[4], fin: lacquer[2], rare: 2, when: "day" },
  ika: { name: "Squid", where: "sea", value: 16, long: 17, tall: 6, back: [sakura[2], sakura[3]], belly: plaster[4], fin: sakura[2], rare: 4, when: "night" },
  fugu: { name: "Pufferfish", where: "sea", value: 20, long: 12, tall: 9, back: [wood[2], wood[3]], belly: plaster[4], fin: wood[4], rare: 2 },
} satisfies Record<string, Shape>;
export type FishId = keyof typeof FISH;
export const FISH_IDS = Object.keys(FISH) as FishId[];

export function fishSprite(id: FishId): Sprite {
  const f: Shape = FISH[id], bmp = new Bitmap(24, 14), cx = 13, cy = 6.5, a = f.long / 2 - 1.5, b = f.tall / 2;
  for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++) {
    const u = (x + 0.5 - cx) / a, v = y + 0.5 - cy, bend = id === "unagi" ? Math.sin(u * 2.6) * 1.8 : 0, w = v - bend;
    if (id === "ika") {
      // Mantle to the right, arms trailing left.
      const body = u > -0.35 && u < 1 && Math.abs(w) < b * (1 - Math.max(0, u) ** 2) * 0.85, wing = u > 0.4 && u < 1 && Math.abs(w) < b * 1.25 * (1 - Math.abs(u - 0.7) * 3), arm = u <= -0.35 && u > -1.35 && Math.abs(w) < b * 0.8 && (y + Math.floor(u * 3)) % 2 === 0;
      if (body || wing || arm) bmp.set(x, y, body ? (w < -0.4 ? f.back[1] : f.belly) : f.back[0]);
      continue;
    }
    const slim = b * Math.sqrt(Math.max(0, 1 - u * u)) * (id === "namazu" ? (u > 0 ? 1 : 1 + u * 0.55) : 1);
    const tail = u < -0.8 && u > -1.5 && Math.abs(w) < (-u - 0.7) * b * 1.5 + 0.4;
    const crest = id !== "unagi" && u > -0.5 && u < 0.35 && w < 0 && w > -slim - 1.6;
    if (Math.abs(w) < slim) bmp.set(x, y, w < -slim * 0.3 ? f.back[0] : w < slim * 0.28 ? f.back[1] : f.belly);
    else if (tail || crest) bmp.set(x, y, f.fin);
  }
  if (id === "fugu") for (const [x, y] of [[10, 1], [14, 1], [8, 3], [17, 3], [9, 11], [13, 12], [17, 10]]) bmp.set(x, y, wood[1]);
  if (id === "namazu") for (const [x, y] of [[21, 7], [22, 8], [21, 9], [22, 10]]) bmp.set(x, y, roof[2]);
  selOut(bmp, 0, -1);
  const ex = Math.round(cx + a * (id === "ika" ? -0.1 : 0.55)), ey = id === "ika" ? 6 : Math.round(cy - 1.2);
  bmp.set(ex, ey, plaster[4]); bmp.set(ex + 1, ey, bark[0]);
  return { bmp, ax: 12, ay: 7 };
}

/** Float: 0 rests, 1 bobs, 2 pulled under. */
export function floatSprite(frame: number): Sprite {
  const bmp = new Bitmap(5, 6), y = frame;
  if (frame < 2) { for (const [dx, dy, c] of [[2, 0, plaster[4]], [1, 1, lacquer[3]], [2, 1, lacquer[2]], [3, 1, lacquer[1]], [1, 2, lacquer[2]], [2, 2, lacquer[2]], [3, 2, lacquer[1]], [2, 3, plaster[3]]]) bmp.set(dx, dy + y, c); }
  else bmp.set(2, 4, lacquer[2]);
  return { bmp, ax: 2, ay: 4 };
}

/** What somebody is busy with, shown now and then. */
export type Doing = "eat" | "shop" | "sleep";
/** Speech marks over a villager: a request, an answer due, or a bite. */
export function markSprite(kind: "ask" | "tale" | "ready" | "bite" | Doing): Sprite {
  const rows = {
    ask: ["#######", "#..!..#", "#..!..#", "#..!..#", "#.....#", "#..!..#", "#######", "   #   "],
    // Somebody has a piece of the story to tell: red, so that they are found in a crowd.
    tale: ["RRRRRRRRR", "RRRR#RRRR", "RRRR#RRRR", "RRRR#RRRR", "RRRR#RRRR", "RRRRRRRRR", "RRRR#RRRR", "RRRRRRRRR", "   RRR   ", "    R    "],
    ready: ["#######", "#.....#", "#....v#", "#v..v.#", "#.vv..#", "#.....#", "#######", "   #   "],
    eat: ["#######", "#..w.w#", "#.w.w.#", "#.....#", "#lllll#", "#.lll.#", "#######", "   #   "],
    shop: ["#######", "#..o..#", "#.o.o.#", "#ooooo#", "#ooooo#", "#.ooo.#", "#######", "   #   "],
    sleep: ["#######", "#zzzz.#", "#...z.#", "#..z..#", "#.z...#", "#.zzzz#", "#######", "   #   "],
    bite: [" bbb ", " bbb ", " bbb ", "  b  ", "     ", " bb  ", " bb  "],
  }[kind], bmp = new Bitmap(rows[0].length, rows.length), key: Record<string, number> = { "#": plaster[4], R: lacquer[3], ".": plaster[4], "!": lacquer[2], v: conifer[3], b: maple[4], w: plaster[1], l: lacquer[2], o: wood[2], z: roof[2] };
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (key[c]) bmp.set(x, y, key[c]); }));
  return { bmp: selOut(bmp, 0, kind === "bite" ? -2 : -2), ax: rows[0].length >> 1, ay: rows.length };
}
/** One pixel of fishing line, and one of the rod. */
export function dotSprite(kind: number): Sprite {
  const bmp = new Bitmap(1, 1);
  bmp.set(0, 0, kind ? wood[2] : plaster[4]);
  return { bmp, ax: 0, ay: 0 };
}
