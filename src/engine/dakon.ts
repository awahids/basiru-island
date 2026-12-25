/** Congklak, also called dakon: two rows of seven "fields", and a "barn" at each end.
 *  Cells run in the order of sowing, clockwise: 0..6 the player's fields from right to left, 7 the player's barn on the left, 8..14 the other side's fields, 15 their barn. */
export type Board = readonly number[];
export type Side = 0 | 1;
export const FIELDS = 7, SHELLS = 7, CELLS = 16;
export const freshBoard = (): Board => Array.from({ length: CELLS }, (_, c) => (c % 8 === 7 ? 0 : SHELLS));
export const barnOf = (s: Side): number => (s ? 15 : 7);
export const sideOf = (cell: number): Side => (cell < 8 ? 0 : 1);
const isBarn = (c: number) => c % 8 === 7;
const across = (c: number) => 14 - c;
export const moves = (b: Board, s: Side): number[] => Array.from({ length: FIELDS }, (_, i) => s * 8 + i).filter((c) => b[c]);

/** One picture of a turn: what the hand did, where, and how the board looks after it. */
export type Step = { what: "take" | "drop" | "shoot"; at: number; hand: number; board: Board };
/** Sow from one field to the end of the run. `again`: the last shell fell into the own barn. */
export function sow(from: Board, s: Side, start: number): { board: Board; steps: Step[]; again: boolean } {
  const b = [...from], steps: Step[] = [], skip = barnOf(s ? 0 : 1), home = barnOf(s);
  const say = (what: Step["what"], at: number, hand: number) => steps.push({ what, at, hand, board: [...b] });
  let at = start, hand = b[at];
  b[at] = 0; say("take", at, hand);
  // Every lap leaves a shell in the barn, so this ends.
  for (;;) {
    at = (at + 1) % CELLS;
    if (at === skip) continue;
    b[at]++; hand--; say("drop", at, hand);
    if (hand) continue;
    if (at === home) return { board: b, steps, again: true };
    if (b[at] > 1) { hand = b[at]; b[at] = 0; say("take", at, hand); continue; }
    // An empty field ends the run. On the own side the last shell takes what lies across.
    if (sideOf(at) === s && b[across(at)]) { b[home] += b[across(at)] + 1; b[across(at)] = b[at] = 0; say("shoot", at, 0); }
    return { board: b, steps, again: false };
  }
}
/** Whoever has to move and cannot ends the game; the rest goes home to the side it lies on. Null while it goes on. */
export function settled(b: Board, turn: Side): Board | null {
  if (moves(b, turn).length) return null;
  const out = [...b];
  for (let c = 0; c < CELLS; c++) if (!isBarn(c)) { out[barnOf(sideOf(c))] += out[c]; out[c] = 0; }
  return out;
}

/** The best that a side can add to its barn from here, moving on as long as it ends at home. */
function haul(b: Board, s: Side, depth: number): number {
  let best = 0;
  for (const m of moves(b, s)) { const r = sow(b, s, m), won = r.board[barnOf(s)] - b[barnOf(s)]; best = Math.max(best, won + (r.again && depth ? haul(r.board, s, depth - 1) : 0)); }
  return best;
}
/** 0 plays whatever comes to hand, 1 takes the fattest move, 2 mostly also thinks of what it leaves behind. */
export function choose(b: Board, s: Side, skill: number, random: () => number = Math.random): number {
  const can = moves(b, s), other: Side = s ? 0 : 1;
  if (skill > 1 && random() < 0.3) skill = 1;
  if (!skill) return can[Math.floor(random() * can.length)];
  const worth = (m: number) => { const r = sow(b, s, m), won = r.board[barnOf(s)] - b[barnOf(s)]; return won + (r.again ? (skill > 1 ? haul(r.board, s, 1) : 2) : skill > 1 ? -haul(r.board, other, 0) * 0.8 : 0); };
  return can.map((m) => [worth(m), m]).sort((p, q) => q[0] - p[0])[0][1];
}
/** Old Jiro is polite at first. */
export const skillAfter = (wins: number): number => (wins < 1 ? 0 : wins < 3 ? 1 : 2);
export const PRESENT = 3;
