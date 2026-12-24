// Writes PPM previews of the generated art so it can be judged without a browser: tsx scripts/preview.ts <outdir>
import { mkdirSync, writeFileSync } from "node:fs";
import { Bitmap } from "../src/art/bitmap";
import { def, ITEMS } from "../src/art/registry";

const out = process.argv[2] ?? "preview";
mkdirSync(out, { recursive: true });
const sheet = new Bitmap(1100, 560);
let x = 2, y = 2, shelf = 0;
for (const id of ITEMS.filter((i) => !process.argv[3] || def(i).category !== "Nature"))
  for (let variant = 0; variant < def(id).variants; variant++) for (let facing = 0; facing < def(id).facings; facing++) for (const lit of [false, true]) {
    if (lit && !process.argv[3]) continue;
    const { bmp } = def(id).draw({ variant, frame: 0, facing, lit, winter: lit && variant === 1 });
    if (x + bmp.w > sheet.w) { x = 2; y += shelf + 4; shelf = 0; }
    for (let j = 0; j < bmp.h; j++) for (let i = 0; i < bmp.w; i++) if (bmp.get(i, j)) sheet.set(x + i, y + j, bmp.get(i, j));
    x += bmp.w - 10;
    shelf = Math.max(shelf, bmp.h);
  }
const rgba = sheet.toRGBA(), rgb = Buffer.alloc(sheet.w * sheet.h * 3);
for (let i = 0; i < sheet.w * sheet.h; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = rgba[i * 4 + 3] ? rgba[i * 4 + k] : [98, 148, 64][k];
writeFileSync(`${out}/sheet.ppm`, Buffer.concat([Buffer.from(`P6 ${sheet.w} ${sheet.h} 255\n`), rgb]));
