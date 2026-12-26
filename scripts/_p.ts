import { writeFileSync } from "node:fs"; import { Bitmap } from "../src/art/bitmap"; import { def } from "../src/art/registry";
const sheet = new Bitmap(860, 480); let x = 2, y = 2, sh = 0;
for (const [v, f, lit, w] of [[0,0,false,false],[1,0,false,false],[2,0,false,false],[2,1,false,false],[2,0,true,false],[3,0,false,false],[3,1,true,false],[2,0,false,true]] as const) { const { bmp } = def("inn").draw({ variant: v, frame: 0, facing: f, lit, winter: w }); if (x + bmp.w > sheet.w) { x = 2; y += sh; sh = 0; } for (let j = 0; j < bmp.h; j++) for (let i = 0; i < bmp.w; i++) if (bmp.get(i, j)) sheet.set(x + i, y + j, bmp.get(i, j)); x += bmp.w; sh = Math.max(sh, bmp.h); }
const c = sheet.toRGBA(), o = Buffer.alloc(sheet.w * sheet.h * 3); for (let i = 0; i < sheet.w * sheet.h; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = c[i * 4 + 3] ? c[i * 4 + k] : [98, 148, 64][k];
writeFileSync("/tmp/film/inn.ppm", Buffer.concat([Buffer.from(`P6 ${sheet.w} ${sheet.h} 255\n`), o]));
