"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FISH_IDS, fishSprite, floatSprite, markSprite } from "../art/fish";
import { BIRD_FRAMES, birdSprite, butterflySprite, DIRECTIONS, dropSprite, fireflySprite, KOI_FRAMES, koiSprite, OUTFITS, RIPPLE_FRAMES, rippleSprite, smokeSprite, villagerSprite, WALK_FRAMES } from "../art/critters";
import { petalSprite, TUFT_FRAMES, TUFT_VARIANTS, tuftSprite } from "../art/grass";
import type { Sprite } from "../art/iso";
import { bayer } from "../art/noise";
import { PALETTE_SIZE, R, type Season } from "../art/palette";
import { def, drawShadow, ITEMS, type ItemId } from "../art/registry";
import { GRADES, PALETTE_ROWS, writePalette, type TimeOfDay } from "../engine/grade";

const TIMES: TimeOfDay[] = ["noon", "dusk", "night"];
const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];
const SCALE = 4;
/** Things that are not items: name, designs, frames, facings and how to draw them. */
type Extra = { name: string; variants: number; frames: number; facings: number; draw(variant: number, frame: number, facing: number): Sprite };
const EXTRAS = {
  tuft: { name: "Grass tuft", variants: TUFT_VARIANTS, frames: TUFT_FRAMES, facings: 1, draw: tuftSprite },
  petal: { name: "Petal", variants: 1, frames: 4, facings: 1, draw: (_v, f) => petalSprite(f) },
  villager: { name: "Villager", variants: OUTFITS.length, frames: WALK_FRAMES + 1, facings: DIRECTIONS, draw: (v, f, d) => villagerSprite(d, f, v) },
  fish: { name: "Fish", variants: FISH_IDS.length, frames: 1, facings: 1, draw: (v) => fishSprite(FISH_IDS[v]) },
  float: { name: "Float", variants: 1, frames: 3, facings: 1, draw: (_v, f) => floatSprite(f) },
  mark: { name: "Speech marks", variants: 3, frames: 1, facings: 1, draw: (v) => markSprite((["ask", "ready", "bite"] as const)[v]) },
  koi: { name: "Koi", variants: 3, frames: KOI_FRAMES, facings: DIRECTIONS, draw: (v, f, d) => koiSprite(d, f, v) },
  bird: { name: "Bird", variants: 2, frames: BIRD_FRAMES, facings: 2, draw: (v, f, d) => birdSprite(f, v, d === 1) },
  butterfly: { name: "Butterfly", variants: 4, frames: 3, facings: 1, draw: (v, f) => butterflySprite(f, v) },
  firefly: { name: "Firefly", variants: 1, frames: 3, facings: 1, draw: (_v, f) => fireflySprite(f) },
  smoke: { name: "Smoke", variants: 1, frames: 4, facings: 1, draw: (_v, f) => smokeSprite(f) },
  drop: { name: "Rain and snow", variants: 5, frames: 1, facings: 1, draw: (v) => dropSprite(v) },
  ripple: { name: "Splash and ripple", variants: 1, frames: RIPPLE_FRAMES, facings: 1, draw: (_v, f) => rippleSprite(f) },
} satisfies Record<string, Extra>;
type Id = ItemId | keyof typeof EXTRAS;
const extra = (id: Id): Extra | null => (id in EXTRAS ? EXTRAS[id as keyof typeof EXTRAS] : null);
const IDS: Id[] = [...ITEMS, ...(Object.keys(EXTRAS) as (keyof typeof EXTRAS)[])];
const info = (id: Id) => extra(id) ?? def(id as ItemId);

const cache = new Map<string, Sprite>();
function draw(id: Id, variant: number, frame: number, facing: number, time: TimeOfDay, season: Season): Sprite {
  const winter = season === "winter", lit = GRADES[time].glow > 0.3, key = [id, variant, frame, facing, lit, winter].join();
  let s = cache.get(key);
  if (!s) cache.set(key, s = extra(id)?.draw(variant, frame, facing) ?? def(id as ItemId).draw({ variant, frame, facing, lit, winter }));
  return s;
}

type Look = { id: Id; variant: number; frame: number; facing: number; time: TimeOfDay; season: Season; ground: "checker" | "grass" };
function Cell({ id, variant, frame, facing, time, season, ground }: Look) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, s = draw(id, variant, frame, facing, time, season);
    const shadow = ground === "grass" && !extra(id) ? drawShadow(id as ItemId, variant, facing) : null;
    const pad = 6, w = s.bmp.w + pad * 2 + (shadow ? 34 : 0), h = s.bmp.h + pad * 2 + (shadow ? 22 : 0);
    canvas.width = w; canvas.height = h;
    canvas.style.width = `${w * SCALE}px`;
    const lut = new Uint8Array(PALETTE_SIZE * PALETTE_ROWS * 4), img = new ImageData(w, h);
    writePalette(lut, GRADES[time], season);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = s.bmp.get(x - pad, y - pad), o = (y * w + x) * 4;
        if (!c && ground === "checker") { img.data.set((x >> 3) + (y >> 3) & 1 ? [58, 60, 68, 255] : [74, 77, 86, 255], o); continue; }
        const shaded = !c && shadow?.bmp.get(x - pad - s.ax + shadow.ax, y - pad - s.ay + shadow.ay);
        const at = ((shaded ? 2 : 0) * PALETTE_SIZE + (c || R.grass[y < h * 0.45 + bayer(x, y) * 5 ? 2 : 3])) * 4;
        img.data.set(lut.subarray(at, at + 4), o);
      }
    canvas.getContext("2d")!.putImageData(img, 0, 0);
  }, [id, variant, frame, facing, time, season, ground]);
  return <figure><canvas ref={ref} /><figcaption>{info(id).name} · design {variant + 1} · facing {facing + 1} · frame {frame + 1} · {time} · {season}</figcaption></figure>;
}

function Pick<T extends string>({ label, all, value, onPick }: { label: string; all: readonly T[]; value: T; onPick: (v: T) => void }) {
  return <label>{label} <select value={value} onChange={(e) => onPick(e.target.value as T)}>{all.map((o) => <option key={o}>{o}</option>)}</select></label>;
}

/** Dev review sheet: every sprite, design and frame, at 4x. */
export function SpriteLab() {
  const [id, setId] = useState<Id | "all">("all"), [time, setTime] = useState<TimeOfDay | "all">("noon"), [season, setSeason] = useState<Season | "all">("spring");
  const [ground, setGround] = useState<"grass" | "checker" | "both">("grass"), [frames, setFrames] = useState<"first" | "all">("first");
  // The filters can be set from the URL, so screenshots are repeatable.
  useEffect(() => {
    const q = new URLSearchParams(location.search), pick = <T extends string>(k: string, all: readonly T[], set: (v: T) => void) => {
      const v = all.find((o) => o === q.get(k));
      if (v) set(v);
    };
    pick("sprite", ["all", ...IDS] as const, setId); pick("time", ["all", ...TIMES] as const, setTime); pick("season", ["all", ...SEASONS] as const, setSeason);
    pick("ground", ["grass", "checker", "both"] as const, setGround); pick("frames", ["first", "all"] as const, setFrames);
  }, []);
  const cells = useMemo(() => {
    const out: Look[] = [];
    for (const i of id === "all" ? IDS : [id])
      for (const s of season === "all" ? SEASONS : [season]) for (const t of time === "all" ? TIMES : [time])
        for (const g of ground === "both" ? (["grass", "checker"] as const) : [ground])
          for (let variant = 0; variant < info(i).variants; variant++)
            for (let facing = 0; facing < info(i).facings; facing++) for (let frame = 0; frame < (frames === "all" ? info(i).frames : 1); frame++) out.push({ id: i, variant, frame, facing, time: t, season: s, ground: g });
    return out;
  }, [id, time, season, ground, frames]);
  return (
    <main className="lab">
      <header>
        <h1>Sprites</h1>
        <Pick label="Sprite" all={["all", ...IDS]} value={id} onPick={setId} />
        <Pick label="Time" all={["all", ...TIMES]} value={time} onPick={setTime} />
        <Pick label="Season" all={["all", ...SEASONS]} value={season} onPick={setSeason} />
        <Pick label="Ground" all={["grass", "checker", "both"]} value={ground} onPick={setGround} />
        <Pick label="Frames" all={["first", "all"]} value={frames} onPick={setFrames} />
        <span>{cells.length} shown</span>
      </header>
      <div>{cells.map((c) => <Cell key={Object.values(c).join()} {...c} />)}</div>
    </main>
  );
}
