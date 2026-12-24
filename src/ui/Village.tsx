"use client";
import { useEffect, useRef } from "react";
import type { Bitmap } from "../art/bitmap";
import { trim } from "../art/bitmap";
import { villagerSprite } from "../art/critters";
import { FISH, FISH_IDS, fishSprite, type FishId } from "../art/fish";
import { hint, needText, PEOPLE, PERSON_IDS, requestOf, sale, type PersonId } from "../engine/story";
import { useStore, type Prompt } from "../store";
import { Icon, type IconName } from "./icons";

/** A sprite at a whole-number scale. `dark` shows only its shape. */
function Pixels({ bmp, scale, dark }: { bmp: () => Bitmap; scale: number; dark?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const { bmp: b } = trim(bmp()), c = ref.current!, px = b.toRGBA();
    if (dark) for (let i = 0; i < px.length; i += 4) { px[i] = 78; px[i + 1] = 98; px[i + 2] = 90; }
    c.width = b.w; c.height = b.h;
    c.style.width = `${b.w * scale}px`;
    c.getContext("2d")!.putImageData(new ImageData(px, b.w, b.h), 0, 0);
  // The drawing depends only on these; `bmp` is a fresh closure each render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale, dark]);
  return <canvas ref={ref} className="pixels" aria-hidden="true" />;
}
const Face = ({ id }: { id: PersonId }) => <span className="face"><Pixels key={id} bmp={() => villagerSprite(1, 0, PEOPLE[id].who).bmp} scale={3} /></span>;
const Coin = () => <svg viewBox="0 0 9 9" width="18" height="18" shapeRendering="crispEdges" aria-hidden="true"><path fill="#ea954a" d="M2 0h5v1h1v1h1v5h-1v1h-1v1h-5v-1h-1v-1h-1v-5h1v-1h1z" /><path fill="#f7c878" d="M2 1h5v1h1v5h-1v1h-5v-1h-1v-5h1z" /><path fill="#a3342e" d="M3 3h3v3h-3z" /></svg>;

const PROMPTS: Record<Exclude<Prompt["id"], "talk">, [IconName, string]> = {
  bell: ["hand", "Ring the shrine bell"], feed: ["hand", "Feed the koi"], fish: ["rod", "Fish"], harvest: ["sickle", "Harvest rice"], pull: ["rod", "Reel in"], bite: ["rod", "Pull now!"],
};
/** What the villager can do right here. */
export function Prompts({ touch }: { touch: boolean }) {
  const prompts = useStore((s) => s.prompts), act = useStore((s) => s.act);
  if (!prompts.length || !act) return null;
  return (
    <div className={`glass context ${prompts[0].id === "bite" ? "urgent" : ""}`}>
      {prompts.map((p, i) => {
        const [icon, text] = p.id === "talk" ? (["talk", `Talk to ${PEOPLE[p.person].name}`] as const) : PROMPTS[p.id];
        return <button key={p.id === "bite" ? "pull" : p.id} onClick={() => act.interact(i)}><Icon name={icon} />{!touch && <kbd>{i ? "F" : "E"}</kbd>}{text}</button>;
      })}
    </div>
  );
}

export function DialogBox({ touch }: { touch: boolean }) {
  const d = useStore((s) => s.dialog), act = useStore((s) => s.act), main = useRef<HTMLButtonElement>(null);
  const story = useStore((s) => s.story);
  if (!d || !act) return null;
  const { need } = requestOf(d.person, story.people[d.person].stage), yes = { ask: "I'll do it", wait: "I'm on it", done: need.kind === "rice" || need.kind === "fish" ? "Here you go" : "All done", thanks: "See you" }[d.phase];
  return (
    <section className="glass dialog" role="dialog" aria-label={PEOPLE[d.person].name}>
      <Face id={d.person} />
      <div>
        <h2>{PEOPLE[d.person].name}</h2>
        <p>{d.text}</p>
        {d.phase !== "thanks" && <p className="terms">{needText(need)} {d.have}/{d.need}<span><Coin /> {d.coins}</span></p>}
        {d.phase === "thanks" && <p className="terms"><span><Coin /> +{d.coins}</span></p>}
        <div className="chips">
          <button ref={main} className="go" onClick={act.agree}>{!touch && <kbd>E</kbd>} {yes}</button>
          {d.phase === "ask" && <button onClick={act.hangUp}>Not now</button>}
        </div>
      </div>
    </section>
  );
}

/** Coins, open requests, and what is in the bag. */
export function Bag() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), spare = sale(story);
  const open = PERSON_IDS.filter((id) => story.people[id].taken);
  return (
    <section className="glass panel bag" id="bag" aria-label="Bag">
      <h2>Requests</h2>
      {open.length ? <ul>{open.map((id) => { const r = requestOf(id, story.people[id].stage), p = act!.progress(id); return <li key={id}><b>{PEOPLE[id].name}</b> {needText(r.need)} {p.have}/{p.need}<span><Coin /> {r.coins}</span></li>; })}</ul>
        : <p>Nobody is waiting for you. Look for people with a speech mark.</p>}
      <h2>Fish <small>{story.seen.length}/{FISH_IDS.length} found</small></h2>
      <div className="fishes">
        {FISH_IDS.map((id: FishId) => {
          const known = story.seen.includes(id);
          return <figure key={id} title={known ? hint(id) : undefined}><span><Pixels bmp={() => fishSprite(id).bmp} scale={2} dark={!known} /></span><figcaption>{known ? FISH[id].name : "???"}{story.fish[id] > 0 && <b> x{story.fish[id]}</b>}</figcaption></figure>;
        })}
      </div>
      <div className="row2">
        <p>Rice <b>{story.rice}</b></p>
        <button onClick={act?.sell} disabled={!spare.count}>{spare.count ? <>Sell spare catch <Coin /> {spare.earned}</> : "Nothing spare to sell"}</button>
      </div>
    </section>
  );
}

export function Purse({ on, onClick }: { on: boolean; onClick: () => void }) {
  const coins = useStore((s) => s.story.coins);
  return <button className="glass purse" aria-label={`Bag, ${coins} coins`} aria-expanded={on} aria-controls="bag" aria-pressed={on} onClick={onClick}><Icon name="bag" /><Coin />{coins}</button>;
}
export function ToastLine() {
  const toast = useStore((s) => s.toast);
  return <p className={`glass toast ${toast ? "" : "gone"}`} role="status">{toast?.text}</p>;
}
export { Coin };
