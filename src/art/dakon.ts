import { Bitmap } from "./bitmap";
import { hash, noise } from "./noise";
import { R } from "./palette";

/** The congklak board from above: 16 cells in the order of sowing (see engine/dakon.ts). Two art pixels fit one CSS pixel twice on the narrowest phone. */
export const DAKON = { w: 160, h: 60, step: 16 };
/** Middle of a cell. The player sits below and sows to the left. */
export const cellAt = (c: number): { x: number; y: number; rx: number; ry: number } =>
  c === 7 ? { x: 14, y: 29, rx: 8.6, ry: 15 } : c === 15 ? { x: 145, y: 29, rx: 8.6, ry: 15 } : { x: c < 7 ? 128 - c * DAKON.step : 32 + (c - 8) * DAKON.step, y: c < 7 ? 41 : 17, rx: 7, ry: 8 };

/** `lit`: the cell the hand is at. */
export function dakonBoard(cells: readonly number[], lit: number | null): Bitmap {
  const b = new Bitmap(DAKON.w, DAKON.h), { wood, bark, plaster, maple, paper, sakura } = R;
  const inside = (x: number, y: number) => ((x - 79.5) / 79.6) ** 8 + ((y - 28) / 27.5) ** 4 < 1;
  for (let y = 0; y < DAKON.h; y++) for (let x = 0; x < DAKON.w; x++) {
    if (!inside(x, y)) { if (inside(x, y - 4)) b.set(x, y, inside(x, y - 3) ? wood[1] : bark[0]); continue; }
    if (!inside(x, y - 1) || !inside(x - 1, y)) { b.set(x, y, wood[4]); continue; }
    if (!inside(x, y + 1) || !inside(x + 1, y)) { b.set(x, y, wood[2]); continue; }
    const grain = noise(x / 22, y / 2.4 + Math.sin(x / 17) * 0.5, 240);
    b.set(x, y, grain > 0.64 ? wood[4] : grain < 0.3 ? wood[2] : wood[3]);
    // A carved line between the two sides.
    if (Math.abs(y - 29) < 1 && x > 28 && x < 132) b.set(x, y, (x >> 2) % 3 ? maple[y < 29 ? 1 : 3] : wood[3]);
  }
  for (let c = 0; c < 16; c++) {
    const { x: X, y: Y, rx, ry } = cellAt(c), far = (x: number, y: number) => Math.hypot((x - X) / rx, (y - Y) / ry);
    for (let y = Math.floor(Y - ry - 2); y <= Y + ry + 2; y++) for (let x = Math.floor(X - rx - 2); x <= X + rx + 2; x++) {
      const d = far(x, y);
      if (d > 1.16) continue;
      if (d > 1) b.set(x, y, lit === c ? maple[4] : y > Y ? wood[4] : wood[1]);
      else b.set(x, y, far(x, y - 2.4) > 1 ? bark[0] : y - Y > ry * 0.45 ? bark[2] : bark[1]);
    }
    // Cowrie shells, each at its own place so that sowing one moves none of the others.
    const big = c % 8 === 7, room = big ? 58 : 17;
    for (let i = 0; i < Math.min(room, cells[c]); i++) {
      const t = i * 2.4 + c, r = Math.sqrt((i + 0.4) / room) * 0.74, x = Math.round(X + Math.cos(t) * r * rx + (hash(i, c, 241) - 0.5)), y = Math.round(Y + Math.sin(t) * r * ry * 0.94);
      const tone = hash(i, c, 242) > 0.72 ? sakura[3] : hash(i, c, 243) > 0.6 ? paper[2] : plaster[4];
      b.set(x, y, tone); b.set(x + 1, y, tone); b.set(x, y + 1, plaster[2]); b.set(x + 1, y + 1, plaster[1]);
      if (i % 3 === 0) b.set(x + 1, y, plaster[2]);
    }
  }
  return b;
}
