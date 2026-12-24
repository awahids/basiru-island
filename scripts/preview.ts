// Writes PPM previews of the generated art so it can be judged without a browser: tsx scripts/preview.ts <outdir>
import { writeFileSync, mkdirSync } from "node:fs";
import { Bitmap } from "../src/art/bitmap";
import { def, REGISTRY, type ItemId } from "../src/art/registry";

const out = process.argv[2] ?? "preview";
mkdirSync(out, { recursive: true });
const sheet = new Bitmap(900, 520);
let x = 2, y = 2, shelf = 0;
for (const winter of [false, true])
  for (const id of Object.keys(REGISTRY) as ItemId[])
    for (let variant = 0; variant < def(id).variants; variant++) {
      const { bmp } = def(id).draw({ variant, frame: 0, lit: winter, winter });
      if (x + bmp.w > sheet.w) { x = 2; y += shelf + 4; shelf = 0; }
      for (let j = 0; j < bmp.h; j++) for (let i = 0; i < bmp.w; i++) if (bmp.get(i, j)) sheet.set(x + i, y + j, bmp.get(i, j));
      x += bmp.w + 4;
      shelf = Math.max(shelf, bmp.h);
    }
const rgba = sheet.toRGBA(), rgb = Buffer.alloc(sheet.w * sheet.h * 3);
for (let i = 0; i < sheet.w * sheet.h; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = rgba[i * 4 + 3] ? rgba[i * 4 + k] : [69, 122, 66][k];
writeFileSync(`${out}/sheet.ppm`, Buffer.concat([Buffer.from(`P6 ${sheet.w} ${sheet.h} 255\n`), rgb]));
