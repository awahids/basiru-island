import { box, decal, render, SUN, type Solid, type Sprite } from "./iso";
import { cell } from "./noise";
import { R } from "./palette";

export type ShrineSize = { frontage: number; depth: number; height: number };
export const SHRINE: ShrineSize = { frontage: 52, depth: 44, height: 28 };

const mod = (v: number, m: number) => ((v % m) + m) % m;

/** Front faces +b (lower-left, sunlit); the gable end faces +a (lower-right, shaded). Origin = footprint center. */
export function shrineSolids({ frontage, depth, height }: ShrineSize, lit: boolean): Solid[] {
  const F = frontage / 2, D = depth / 2;
  const floor = 8, wallTop = floor + height;
  const bodyA = F - 7, bodyF = D - 11, bodyB = -(D - 4);
  const { stone, wood, lacquer, plaster, roof, paper, bark, maple } = R;

  const planks = (len: "a" | "b"): Solid["paint"] => (a, b, _z, face) => {
    const across = len === "a" ? b : a;
    if (face === "top") return mod(Math.floor(across), 5) === 0 ? wood[2] : wood[3];
    return face === "left" ? wood[2] : wood[1];
  };
  const red: Solid["paint"] = (_a, _b, _z, f) => (f === "top" ? lacquer[3] : f === "left" ? lacquer[2] : lacquer[1]);
  const masonry: Solid["paint"] = (a, b, z, face) => {
    if (face === "top") return mod(Math.floor(a), 13) === 0 || mod(Math.floor(b), 13) === 0 ? stone[2] : stone[3];
    const u = Math.floor(face === "left" ? a : b), row = z > 2.5 ? 0 : 1;
    if (mod(u + row * 5, 10) === 0) return face === "left" ? stone[1] : stone[0];
    return face === "left" ? (row ? stone[2] : stone[3]) : row ? stone[0] : stone[1];
  };

  // --- walls -------------------------------------------------------------
  const wall: Solid["paint"] = (a, b, z, face) => {
    const h = z - floor;
    if (face === "left") {
      if (h > height - 8) return plaster[1]; // eave shadow
      if (Math.abs(a) < 13) {
        // Lattice doors: paper behind a wooden grid.
        const u = Math.floor(a + 13), v = Math.floor(h);
        if (Math.abs(a) < 0.6 || u === 0 || u >= 25) return wood[0];
        if (v < 5) return wood[1];
        if (u % 4 === 0 || v % 4 === 1) return lit ? maple[2] : wood[1];
        return lit ? paper[2] : plaster[3];
      }
      if (h < 3) return wood[1];
      return h > height - 11 ? plaster[2] : plaster[3];
    }
    if (h > height - 8) return R.roof[1];
    if (h < 3) return wood[0];
    const mid = (bodyF + bodyB) / 2;
    if (Math.abs(b - mid) < 6 && h > 5) {
      const u = Math.floor(b - mid + 6);
      if (u === 0 || u === 11 || h < 6.2) return wood[0];
      return u % 3 === 0 ? wood[0] : lit ? paper[1] : plaster[0];
    }
    return Math.abs(h - 14) < 1 ? lacquer[1] : plaster[2];
  };

  // --- roof --------------------------------------------------------------
  const rc = (bodyF + bodyB) / 2 + 2; // ridge line
  const halfA = F + 6, halfB = D + 1, rise = 27, eave = wallTop + 1;
  const roofZ = (a: number, b: number) => {
    const t = Math.min(1, Math.abs(b - rc) / halfB);
    const flare = 5 * Math.max(0, Math.abs(a) / halfA - 0.45) ** 2 * (0.4 + t) * 3;
    return eave + rise * (1 - t ** 0.84) + flare;
  };
  const roofSolid: Solid = {
    hit(A, B) {
      const top = Math.min(eave + rise + 8, halfA - A, rc + halfB - B);
      for (let z = top; z > eave - 4; z -= 0.5) {
        const a = A + z, b = B + z;
        if (a < -halfA || b < rc - halfB) return null;
        const rz = roofZ(a, b);
        if (z <= rz && z > rz - 4) {
          const edge = z === top;
          return { z, face: !edge ? "top" : halfA - A < rc + halfB - B ? "right" : "left" };
        }
      }
      return null;
    },
    paint(a, b, z, face) {
      const under = roofZ(a, b) - z;
      if (face === "left") return under < 1.6 ? roof[3] : mod(Math.floor(a), 4) < 2 ? lacquer[3] : bark[0]; // rafter ends
      if (face === "right") return under < 1.2 ? roof[3] : under < 3.2 ? lacquer[2] : lacquer[1]; // bargeboard
      const run = Math.abs(b - rc);
      if (b < rc) return roof[0]; // underside of the far slope
      const row = Math.floor(run / 4.5), course = mod(run, 4.5), rib = mod(Math.floor(a + 100) + (row % 2) * 3, 6);
      if (course > 3.6 || rib < 1) return roof[1];
      if (course < 1 && rib < 5) return roof[3];
      return run < 5 ? roof[3] : cell(a, run, 13, 9, 77).id > 0.8 ? roof[1] : roof[2];
    },
    shades(a, b) {
      for (let z = eave - 2; z < eave + rise; z += 1) {
        const pa = a - SUN.a * z, pb = b - SUN.b * z;
        if (Math.abs(pa) <= halfA && Math.abs(pb - rc) <= halfB && Math.abs(roofZ(pa, pb) - z) < 3) return true;
      }
      return false;
    },
  };
  const gable: Solid = {
    hit(A, B) {
      const z = bodyA - A, b = B + z;
      return z >= wallTop - 2 && z < roofZ(bodyA, b) - 1 && b > bodyB - 1 && b < bodyF + 1 ? { z, face: "right" } : null;
    },
    paint: (_a, b, z) =>
      Math.abs(b - rc) < 1.5 || (z > wallTop + 5 && z < wallTop + 8) ? wood[0] : z > roofZ(bodyA, b) - 5 ? R.roof[1] : plaster[1],
  };
  const ridgeZ = eave + rise;
  const ridge = box(-halfA + 1, halfA - 1, rc - 3, rc + 3, ridgeZ - 1, ridgeZ + 4, (a, _b, z, f) =>
    f === "top" ? roof[4] : f === "right" ? (z > ridgeZ + 2 ? maple[4] : maple[3]) : z > ridgeZ + 2.5 ? roof[3] : mod(Math.floor(a), 6) === 0 ? roof[0] : roof[1]);
  const logs = [-2, -1, 0, 1, 2].map((i) =>
    box(i * 10 - 1.5, i * 10 + 1.5, rc - 6, rc + 6, ridgeZ + 4, ridgeZ + 7, (_a, _b, _z, f) =>
      f === "top" ? lacquer[3] : f === "left" ? maple[3] : lacquer[1]));
  // Crossed finials (chigi) at both ends.
  const chigi = [-halfA + 5, halfA - 4].map((at): Solid => decal("a", at, (b, z) => {
    const h = z - ridgeZ - 1;
    if (h < 0 || h > 12) return 0;
    const d1 = Math.abs(b - rc - (h - 4)), d2 = Math.abs(b - rc + (h - 4));
    if (Math.min(d1, d2) > 2.3) return 0;
    return h > 10 ? maple[3] : d1 < d2 ? lacquer[3] : lacquer[1];
  }));

  // --- posts, beam, railing, rope ----------------------------------------
  const porch = D - 5;
  const post = (a: number, b: number) => box(a - 1.5, a + 1.5, b - 1.5, b + 1.5, floor, wallTop + 2, red);
  const posts = [-F + 5, -11, 11, F - 5].map((a) => post(a, porch));
  posts.push(post(F - 5, bodyB + 1));
  const beams = [
    box(-F + 1, F - 1, porch - 1.5, porch + 1.5, wallTop - 3, wallTop, (a, _b, _z, f) =>
      f === "right" ? maple[3] : f === "top" ? lacquer[3] : a > F - 3 || a < -F + 3 ? maple[4] : lacquer[2]),
    box(F - 6.5, F - 3.5, bodyB, porch, wallTop - 3, wallTop, red),
  ];
  const rail = (u: number, z: number, u0: number, u1: number, left: boolean) => {
    const h = Math.floor(z - floor);
    if (u < u0 || u > u1 || h < 0 || h > 5) return 0;
    if (h === 5) return left ? lacquer[3] : lacquer[2];
    if (h === 2 || mod(Math.floor(u - u0), 6) < 1) return left ? lacquer[2] : lacquer[1];
    return 0;
  };
  const rails = [
    decal("b", D - 3, (a, z) => rail(a, z, -F + 3, -11, true) || rail(a, z, 11, F - 3, true)),
    decal("a", F - 3, (b, z) => rail(b, z, bodyB, D - 3, false)),
  ];
  const rope = decal("b", porch + 2, (a, z) => {
    if (Math.abs(a) > 11) return 0;
    const sag = wallTop - 10 + (a / 11) ** 2 * 2.5, d = z - sag;
    if (Math.abs(d) < 1.6) return mod(Math.floor(a + z), 4) < 1 ? wood[2] : d > 0 ? R.sand[3] : wood[4];
    for (const c of [-5, 5]) {
      const h = sag - 1.5 - z;
      if (h > 0 && h < 7 && Math.abs(a - c - (Math.floor(h / 2) % 2 ? 1 : 0)) < 1.4) return plaster[4]; // paper shide
    }
    return 0;
  });
  const lanterns = [-F + 12, F - 12].map((c) => decal("b", porch + 1.5, (a, z) => {
    const u = a - c, v = z - (wallTop - 13);
    if (Math.abs(u) < 0.8 && v > 4 && v < 10) return bark[0];
    if (Math.abs(u) > 3.2 || Math.abs(v) > 4.6) return 0;
    if (Math.abs(v) > 3.6) return Math.abs(u) < 2.2 ? bark[0] : 0;
    if (Math.abs(u) > 2.6 && Math.abs(v) > 2.6) return 0;
    if (lit) return Math.abs(u) < 1.6 && Math.abs(v) < 2.4 ? paper[3] : paper[2];
    return u > 1.4 ? lacquer[1] : Math.abs(v) < 0.6 ? plaster[4] : u < -1 ? lacquer[3] : lacquer[2];
  }));

  const steps = [0, 1, 2].map((i) => box(-9, 9, D - 3, D + 9 - i * 3, 0, 2.5 + i * 2.5, (a, b, z, f) =>
    f === "top" ? (mod(Math.floor(a), 9) === 0 ? stone[3] : stone[4]) : masonry(a, b, z, f)));
  return [
    box(-F, F, -D, D, 0, 4, masonry),
    ...steps,
    { ...box(-F + 2, F - 2, -D + 2, D - 2, 4, floor, planks("a")), dry: true },
    // Offering box in front of the doors.
    box(-5, 5, bodyF + 2, bodyF + 6, floor, floor + 5, (a, _b, _z, f) =>
      f === "top" ? (mod(Math.floor(a), 2) ? wood[1] : wood[3]) : f === "left" ? wood[2] : wood[1]),
    box(-bodyA, bodyA, bodyB, bodyF, floor, wallTop, wall),
    gable, roofSolid, ridge, ...logs, ...chigi, ...posts, ...beams, ...rails, rope, ...lanterns,
  ];
}

export function shrineSprite(size: ShrineSize = SHRINE, lit = false, winter = false): Sprite {
  const half = Math.ceil((size.frontage + size.depth) / 2) + 14;
  const up = Math.ceil(size.height + 62 + (size.frontage + size.depth) / 8), down = Math.ceil((size.frontage + size.depth) / 4) + 8;
  return render(shrineSolids(size, lit), half * 2, up + down, half, up, winter);
}
