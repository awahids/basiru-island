"use client";
import { useEffect, useRef } from "react";
import type { Bitmap } from "../art/bitmap";
import { trim } from "../art/bitmap";
import { villagerSprite } from "../art/critters";
import { FISH, FISH_IDS, fishSprite, type FishId } from "../art/fish";
import { BOAT_PRICE, hint, KEEPERS, needText, PEOPLE, PERSON_IDS, requestOf, sale, type PersonId } from "../engine/story";
import { aim, objective, REASONS, scene, SIDES } from "../engine/tale";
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
  bell: ["hand", "Ring the shrine bell"], feed: ["hand", "Feed the koi"], fish: ["rod", "Fish"], harvest: ["sickle", "Harvest rice"], lantern: ["hand", "The old lantern"], view: ["hand", "Look around"], board: ["boat", "Take the boat"], land: ["boat", "Go ashore"], pull: ["rod", "Reel in"], bite: ["rod", "Pull now!"],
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
        <h2>{PEOPLE[d.person].name}<small>, {PEOPLE[d.person].role}</small></h2>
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

/** Letters and the turning points of the main story. */
export function SceneCard({ touch }: { touch: boolean }) {
  const now = useStore((s) => s.scene), act = useStore((s) => s.act), tale = useStore((s) => s.story.tale), box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [now]);
  if (!now || !act) return null;
  const pages = scene(now.id, tale), page = pages[now.page], last = now.page === pages.length - 1, letter = page.from === "pen";
  const who = page.from === "pen" ? (now.id === "postcard" ? (tale.chapter === 8 ? "A postcard that took the slow boat" : "A postcard from Grandmother") : "A letter from Grandmother Sayo") : page.from ? PEOPLE[page.from].name : null, role = page.from && page.from !== "pen" ? PEOPLE[page.from].role : null;
  return (
    <div className={letter ? "veil" : "veil low"}>
      <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={who ?? "The old lantern"} className={letter ? "scene letter" : "glass scene"}>
        {page.from && page.from !== "pen" && <Face id={page.from} />}
        <div>
          {who && <h2>{who}{role && <small>, {role}</small>}</h2>}
          <p aria-live="polite">{page.text}</p>
          {letter && last && <p className="signed">Sayo</p>}
          <div className={page.choices ? "answers" : "chips"}>
            {page.choices ? page.choices.map((c) => <button key={c.id} onClick={() => act.next(c.id)}>{c.text}</button>)
              : <><button className="go" onClick={() => act.next()}>{!touch && <kbd>E</kbd>} {last ? (letter ? "Fold it up" : "Go on") : "Next"}</button>
                {!last && !pages.at(-1)!.choices && <button onClick={act.skip}>Skip</button>}{pages.length > 1 && <small>{now.page + 1}/{pages.length}</small>}</>}
          </div>
        </div>
      </section>
    </div>
  );
}
/** What the main story asks for now. */
export function Aim({ onClick }: { onClick: () => void }) {
  const story = useStore((s) => s.story), act = useStore((s) => s.act);
  // Placed things change without the story changing.
  useStore((s) => s.canUndo); useStore((s) => s.canRedo); useStore((s) => s.selected);
  if (!act || !story.tale.step) return null;
  const a = story.tale.chapter && story.tale.chapter < 8 ? null : aim(story, act.placed());
  return <button className="glass aim" onClick={onClick} aria-label={`Journal: ${objective(story.tale)}`}>{objective(story.tale)}{a && <b> {a.have}/{a.need}</b>}</button>;
}
function Journal() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), { tale } = story, a = act && aim(story, act.placed());
  return (
    <>
      <h2>Journal</h2>
      <p>{tale.reason ? <>I get up in the morning <b>{REASONS[tale.reason].say.replace(/^To/, "to")}</b>.{a ? ` ${a.have}/${a.need} ${REASONS[tale.reason].unit} since then.` : " Sayo would be proud. The days are yours now."}</> : <>{objective(tale)}.{tale.step === 2 && " Do each person two favours."}{tale.step === 3 && " It stands by the shrine, and waits for evening."}</>}</p>
      {tale.reason && tale.chapter < 8 && <p>{objective(tale)}.{tale.chapter === 2 && !story.boat && ` It costs ${BOAT_PRICE} coins.`}</p>}
      <ul className="lights">{KEEPERS.map((id) => <li key={id} data-on={tale.lights.includes(id)}><i aria-hidden="true" />{tale.lights.includes(id) ? SIDES[id] : PEOPLE[id].name}</li>)}</ul>
      <div className="chips"><button onClick={() => act?.read("letter")}>Read the first letter</button>{tale.reason && <button onClick={() => act?.read("lit")}>The second</button>}{tale.chapter > 1 && <button onClick={() => act?.read("view")}>The notebook</button>}</div>
    </>
  );
}

/** Coins, open requests, and what is in the bag. */
export function Bag() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), rate = act?.rate() ?? 1, spare = sale(story, rate);
  const open = PERSON_IDS.filter((id) => story.people[id].taken);
  return (
    <section className="glass panel bag" id="bag" aria-label="Bag">
      <Journal />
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
        <button onClick={act?.sell} disabled={!spare.count}>{spare.count ? <>{rate > 1 ? "Sell at the market" : "Sell spare catch"} <Coin /> {spare.earned}</> : "Nothing spare to sell"}</button>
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
