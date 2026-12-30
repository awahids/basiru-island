import { useEffect, useRef, useState } from "react";
import { PALETTE, R, SEASON_MAPS } from "../art/palette";
import { def } from "../art/registry";
import { hillAt, isWarm, Mat, PLACES, type World } from "../engine/world";
import { blind } from "../engine/ash";
import { t } from "../lang";
import { useStore, type Whereabouts } from "../store";
import { Icon } from "./icons";

/** The part of the sea with islands in it, in map pixels: x = a - b, y = (a + b) / 2, one pixel per tile. */
const X0 = -121, Y0 = 18, W = 340, H = 164;
const at = (p: { a: number; b: number }) => ({ left: `${((p.a - p.b - X0) / W) * 100}%`, top: `${(((p.a + p.b) / 2 - Y0) / H) * 100}%` });

function draw(canvas: HTMLCanvasElement, w: World, swap: Uint8Array): void {
  const img = new ImageData(W, H), mat = (a: number, b: number) => (a < 0 || b < 0 || a >= w.size || b >= w.size ? 0 : w.mat[Math.floor(b) * w.size + Math.floor(a)]);
  const put = (x: number, y: number, c: number) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; for (let k = 0; k < 3; k++) img.data[o + k] = PALETTE[swap[c] * 3 + k]; img.data[o + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x + X0 + 0.5, Y = y + Y0 + 0.5, a = Y + X / 2, b = Y - X / 2, m = mat(a, b), k = Math.floor(b) * w.size + Math.floor(a);
    if (m === Mat.Water) { const near = w.fresh[k] ? 1 : [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2]].some(([p, q]) => mat(a + p, b + q)) ? 3 : 2; put(x, y, R.water[near]); continue; }
    const up = w.level[k] + hillAt(a * 16, b * 16) / 20, tone = Math.min(4, 2 + Math.round(up / 2));
    put(x, y, m === Mat.Sand ? R.sand[2] : m === Mat.Path ? R.earth[4] : m === Mat.Plaza ? R.slab[3] : m === Mat.Paddy ? R.paddy[3] : m === Mat.Rock ? R.stone[2] : m === Mat.Snow ? R.snow[4] : m === Mat.Mud ? R.earth[2] : m === Mat.Savanna ? R.grass[tone] : R.grass[tone]);
  }
  for (const p of w.props.values()) {
    const { category } = def(p.item), x = Math.floor(p.a - p.b - X0), y = Math.floor((p.a + p.b) / 2 - Y0);
    if (category === "Houses") for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + i, y + j, j ? R.lacquer[1] : R.lacquer[3]);
    else if (category === "Nature" && !["flowers", "lily", "rocks"].includes(p.item)) put(x, y, p.item === "sakura" ? R.sakura[2] : isWarm(p.a, p.b) ? R.foliage[2] : R.conifer[2]);
  }
  canvas.getContext("2d")!.putImageData(img, 0, 0);
}

/** Picture of all islands with the villager, the boat and what the screen shows. */
function Picture() {
  const canvas = useRef<HTMLCanvasElement>(null), act = useStore((s) => s.act), season = useStore((s) => s.season), [now, setNow] = useState<Whereabouts | null>(null);
  useEffect(() => {
    let k = 0;
    // The land is drawn again now and then, because players build on it.
    const tick = () => { const m = act?.where(); if (!m) return; if (k++ % 20 === 0 && canvas.current) draw(canvas.current, m.world, SEASON_MAPS[season]); setNow(m); };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [act, season]);
  // Where nobody can see, the chart shows nothing either.
  const lost = useStore((s) => blind(s.story.ash)) && !!now?.sailing;
  if (lost) return <span className="lost">{t("Only ash")}</span>;
  return <>
    <canvas ref={canvas} width={W} height={H} />
    {now && <><i className="view" style={{ left: `${((now.view.x / 16 - X0) / W) * 100}%`, top: `${((now.view.y / 16 - Y0) / H) * 100}%`, width: `${(now.view.w / 16 / W) * 100}%`, height: `${(now.view.h / 16 / H) * 100}%` }} />
      {now.boat && <span className="ship" style={at(now.boat)}><Icon name="boat" /></span>}
      {now.ships.map((s, k) => <i key={k} className="cargo" style={at(s)} />)}
      {now.waiting.map((s, k) => <i key={`p${k}`} className="wanted waiting" style={at(s)} />)}
      {now.wanted.map((s, k) => <i key={`w${k}`} className="wanted" style={at(s)} />)}
      <i className="you" style={at(now.you)} /></>}
  </>;
}

export const MiniMap = ({ on, onClick }: { on: boolean; onClick: () => void }) =>
  <button className="glass mini" aria-label={t("Map")} title={t("Map")} aria-expanded={on} aria-controls="map" onClick={onClick}><span className="chart"><Picture /></span></button>;

export function BigMap({ close }: { close: () => void }) {
  const act = useStore((s) => s.act), owned = useStore((s) => s.story.boat), [sailing] = useState(() => !!act?.where().sailing);
  return (
    <section className="panel map" id="map" aria-label={t("Map")}>
      <div className="chart" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), x = X0 + ((e.clientX - r.left) / r.width) * W, y = Y0 + ((e.clientY - r.top) / r.height) * H, a = y + x / 2, b = y - x / 2;
        // At sea the whole picture of an island leads there, not only its name.
        const near = PLACES.map((p, i) => ({ i, d: Math.hypot(p.a - a, p.b - b) })).sort((p, q) => p.d - q.d)[0];
        if (sailing) { if (near.d < 60) { act?.sail(near.i); close(); } } else act?.look({ a, b }); }}>
        <Picture />
        {PLACES.map((p, i) => <button key={p.name} /* The names at the rim stay whole. */ style={{ ...at(p), left: `clamp(56px, ${at(p).left}, calc(100% - 68px))` }} onClick={(e) => { e.stopPropagation(); if (sailing) act?.sail(i); else act?.look("see" in p && act.where().view.w < 1500 ? p.see : p); close(); }}>{t(p.name)}</button>)}
      </div>
      <p>{t(sailing ? "Tap an island to sail there." : "Tap an island to look at it. The yellow dot is you, a red one has something to tell, a white one waits for what you promised.")} {!owned && t("To visit, you need a boat from Kenji at the south beach.")}{owned && !sailing && t("To visit, board your boat, then open this map again.")}</p>
    </section>
  );
}
