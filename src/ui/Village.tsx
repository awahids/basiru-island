"use client";
import { BOONS, DANGERS } from "../engine/fate";
import { dammed, DRAW, GATE_DOES, GATE_NAMES, GATES, inflow, runs } from "../engine/water";
import { living } from "../engine/living";
import { useEffect, useRef, useState } from "react";
import { free } from "../cloud";
import type { Bitmap } from "../art/bitmap";
import { trim } from "../art/bitmap";
import { villagerSprite } from "../art/critters";
import { FISH, FISH_IDS, fishSprite, type FishId } from "../art/fish";
import { BOAT_PRICE, hint, KEEPERS, needText, PEOPLE, PERSON_IDS, requestOf, sale, type PersonId } from "../engine/story";
import { answers, ashOn, hard } from "../engine/ash";
import { leads, yearAim, yearAnswers, yearOf } from "../engine/years";
import { REEL, retold } from "../engine/reel";
import { fourAim, fourAnswers, past } from "../engine/four";
import { aim, goal, isHere, objective, REASONS, scene, SIDES } from "../engine/tale";
import { t } from "../lang";
import { chosen, METER_NAMES, METERS, NODE_IDS, PEOPLE_COUNT, support, VOICES, type Meter } from "../engine/rule";
import { useStore, type Prompt } from "../store";
import { Icon, type IconName } from "./icons";

/** A sprite at a whole-number scale. `dark` shows only its shape. */
export function Pixels({ bmp, scale, dark }: { bmp: () => Bitmap; scale: number; dark?: boolean }) {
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
export const Face = ({ id }: { id: PersonId }) => <span className="face"><Pixels key={id} bmp={() => villagerSprite(1, 0, PEOPLE[id].who).bmp} scale={3} /></span>;
const Coin = () => <svg viewBox="0 0 9 9" width="18" height="18" shapeRendering="crispEdges" aria-hidden="true"><path fill="#ea954a" d="M2 0h5v1h1v1h1v5h-1v1h-1v1h-5v-1h-1v-1h-1v-5h1v-1h1z" /><path fill="#f7c878" d="M2 1h5v1h1v5h-1v1h-5v-1h-1v-5h1z" /><path fill="#a3342e" d="M3 3h3v3h-3z" /></svg>;

const PROMPTS: Record<Exclude<Prompt["id"], "talk">, [IconName, string]> = {
  bell: ["hand", "Beat the drum"], feed: ["hand", "Feed the koi"], fish: ["rod", "Fish"], harvest: ["sickle", "Harvest rice"], lantern: ["hand", "The old lantern"], view: ["hand", "Look around"], board: ["boat", "Take the boat"], land: ["boat", "Go ashore"], ship: ["crate", "Send goods"], pull: ["rod", "Reel in"], bite: ["rod", "Pull now!"], race: ["flag", "Race the buffalo"], up: ["up", "Up"], down: ["down", "Down"], store: ["bag", "Store 5 rice"], help: ["hammer", "Help build"], dakon: ["shell", "Play congklak"], load: ["bag", "Load the boat"], heave: ["hammer", "Lift together"],
  chop: ["axe", "Fell the tree"], mine: ["pick", "Break the rock"], twigs: ["log", "Gather twigs"], pebbles: ["stone", "Gather pebbles"],
};
/** What the villager can do right here. */
export function Prompts({ touch }: { touch: boolean }) {
  const prompts = useStore((s) => s.prompts), act = useStore((s) => s.act);
  if (!prompts.length || !act) return null;
  return (
    <div className={`glass context ${prompts[0].id === "bite" ? "urgent" : ""}`}>
      {prompts.map((p, i) => {
        const [icon, text] = p.id === "talk" ? (["talk", t("Talk to {name}", { name: t(PEOPLE[p.person].name) })] as const) : ([PROMPTS[p.id][0], t(PROMPTS[p.id][1])] as const);
        return <button key={p.id === "bite" ? "pull" : p.id} onClick={() => act.interact(i)}><Icon name={icon} />{!touch && <kbd>{i ? "F" : "E"}</kbd>}{text}</button>;
      })}
    </div>
  );
}

export function DialogBox({ touch }: { touch: boolean }) {
  const d = useStore((s) => s.dialog), act = useStore((s) => s.act), main = useRef<HTMLButtonElement>(null);
  const story = useStore((s) => s.story);
  if (!d || !act) return null;
  const { need } = requestOf(d.person, story.people[d.person].stage), yes = { ask: "I'll do it", wait: "I'm on it", done: need.kind === "rice" || need.kind === "fish" ? "Here you go" : "All done", thanks: "See you", busy: "See you" }[d.phase];
  return (
    <section className="glass dialog" role="dialog" aria-label={t(PEOPLE[d.person].name)}>
      <Face id={d.person} />
      <div>
        <h2>{t(PEOPLE[d.person].name)}<small>, {t(PEOPLE[d.person].role)}</small></h2>
        <p>{d.text}</p>
        {d.phase !== "thanks" && d.phase !== "busy" && <p className="terms">{needText(need)} {d.have}/{d.need}<span><Coin /> {d.coins}</span></p>}
        {d.phase === "thanks" && <p className="terms"><span><Coin /> +{d.coins}</span></p>}
        <div className="chips">
          <button ref={main} className="go" onClick={act.agree}>{!touch && <kbd>E</kbd>} {t(yes)}</button>
          {d.phase === "ask" && <button onClick={act.hangUp}>{t("Not now")}</button>}
        </div>
      </div>
    </section>
  );
}

/** Letters and the turning points of the main story. */
export function SceneCard({ touch }: { touch: boolean }) {
  const leaving = useStore((s) => s.leaving);
  const now = useStore((s) => s.scene), act = useStore((s) => s.act), story = useStore((s) => s.story), { tale } = story, box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [now]);
  if (!now || !act) return null;
  const pages = scene(now.id, now.as ?? story), page = pages[now.page], last = now.page === pages.length - 1, letter = page.from === "pen";
  const who = page.from === "pen" ? t(now.id === "postcard" ? (tale.chapter === 8 ? "A postcard that took the slow boat" : "A postcard from Grandmother") : "A letter from Grandmother Sayo") : page.from ? t(PEOPLE[page.from].name) : null, role = page.from && page.from !== "pen" ? t(PEOPLE[page.from].role) : null;
  return (
    <div className="veil low">
      <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={who ?? t("Journal")} className={letter ? "scene letter" : "glass scene"}>
        {page.from && page.from !== "pen" && <Face id={page.from} />}
        <div>
          {who && <h2>{who}{role && <small>, {role}</small>}</h2>}
          <p aria-live="polite">{page.text}</p>
          {letter && last && <p className="signed">Sayo</p>}
          <div className={page.choices ? "answers" : "chips"}>
            {page.choices ? <>{page.choices.map((c) => <button key={c.id} onClick={() => act.next(c.id)}>{c.text}</button>)}{leaving && <small role="status">{t("Esc again to skip")}</small>}</>
              : <><button className="go" onClick={() => act.next()}>{!touch && <kbd>E</kbd>} {t(last ? (letter ? "Fold it up" : "Go on") : "Next")}</button>
                {!last && !pages.at(-1)!.choices && <button onClick={act.skip}>{t("Skip")}</button>}{leaving ? <small role="status">{t("Esc again to skip")}</small> : pages.length > 1 && <small>{now.page + 1}/{pages.length}</small>}</>}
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
  const [, again] = useState(0);
  useEffect(() => { const i = setInterval(() => again((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  if (!act || !story.tale.step) return null;
  const who = act.matter()?.who;
  const a = ashOn(story) || fourAim(story) || yearAim(story) || (story.tale.chapter && story.tale.chapter < 8) ? null : aim(story, act.placed());
  return <>{who && <button className="glass aim matter" title={t("Show {name} on the island", { name: t(PEOPLE[who].name) })} onClick={() => act.seek(who)}>{t("A matter waits: talk to {name}", { name: t(PEOPLE[who].name) })}</button>}<button className="glass aim" onClick={onClick} aria-label={`${t("Journal")}: ${goal(story)}`}>{goal(story)}{a && <b> {a.have}/{a.need}</b>}</button></>;
}
function Journal() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), { tale } = story, a = act && aim(story, act.placed());
  return (
    <>
      <h2>{t("Journal")} <small>{t("Year {n}", { n: yearOf(story) })}</small></h2>
      <p>{tale.reason ? <>{t("I get up in the morning")} <b>{t(REASONS[tale.reason].say).replace(/^./, (c) => c.toLowerCase())}</b>. {a ? t("{have}/{need} {unit} since then.", { ...a, unit: t(REASONS[tale.reason].unit) }) : t("Sayo would be proud. The days are yours now.")}</> : <>{objective(tale)}. {tale.step === 2 && t("Do each person two favours.")}{tale.step === 3 && t("It stands by the shrine, and waits for evening.")}</>}</p>
      {tale.reason && tale.chapter < 8 && <p>{objective(tale)}. {tale.chapter === 2 && !story.boat && t("It costs {n} coins.", { n: BOAT_PRICE })}</p>}
      {(ashOn(story) || fourAim(story) || yearAim(story)) && <p className="matter">{goal(story)}.</p>}
      {story.ash.at !== "calm" && !!answers(story).length && <><h2>{t("The ash year")}</h2><ul className="voices">{answers(story).map((a) => <li key={a}>{t(a)}</li>)}</ul></>}
      {!!fourAnswers(story).length && <><h2>{t("Four seasons")}</h2><ul className="voices">{fourAnswers(story).map((a) => <li key={a}>{t(a)}</li>)}</ul></>}
      {!!yearAnswers(story).length && <><h2>{t("The years after")}</h2><ul className="voices">{yearAnswers(story).map((a) => <li key={a}>{t(a)}</li>)}</ul></>}
      <ul className="lights">{KEEPERS.map((id) => <li key={id} data-on={tale.lights.includes(id)}><i aria-hidden="true" />{t(tale.lights.includes(id) ? SIDES[id]! : PEOPLE[id].name)}</li>)}</ul>
      <div className="chips"><button onClick={() => act?.read("letter")}>{t("Read the first letter")}</button>{tale.reason && <button onClick={() => act?.read("lit")}>{t("The second")}</button>}{tale.chapter > 1 && <button onClick={() => act?.read("view")}>{t("The notebook")}</button>}{story.ash.at === "done" && <button onClick={() => act?.read("ash:after")}>{t("Her last letter")}</button>}{past(story.four, "done") && <button onClick={() => act?.read("four:eid")}>{t("The day of the feast")}</button>}</div>
    </>
  );
}

/** Moments of the story, to watch once more. */
function Reel() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), [open, setOpen] = useState(false);
  return (
    <details className="reel">
      <summary>{t("Watch a scene again")}</summary>
      {REEL.map(({ part, moments }) => ({ part, moments: moments.filter((m) => open || m.seen(story)) })).filter((r) => r.moments.length).map((r) => (
        <div key={r.part}><h3>{t(r.part)}</h3><div className="chips">{r.moments.map((m) => <button key={m.id} onClick={() => act?.replay(m.id, retold(story))}>{t(m.name)}</button>)}</div></div>
      ))}
      {!open && <div className="chips"><button className="all" onClick={() => setOpen(true)}>{t("Show them all, also what is still to come")}</button></div>}
    </details>
  );
}
/** The story so far. */
export const JournalPanel = () => <section className="panel bag" id="journal" aria-label={t("Journal")}><Journal /><Reel /></section>;
/** Coins, open requests, and what is in the bag. */
export function Bag() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), rate = act?.rate() ?? 1, spare = sale(story, rate);
  const open = PERSON_IDS.filter((id) => story.people[id].taken);
  return (
    <section className="panel bag" id="bag" aria-label={t("Bag")}>
      <h2>{t("Requests")}</h2>
      {open.length ? <ul>{open.map((id) => { const r = requestOf(id, story.people[id].stage), p = act!.progress(id); return <li key={id}><b>{t(PEOPLE[id].name)}</b> {needText(r.need)} {p.have}/{p.need}<span><Coin /> {r.coins}</span></li>; })}</ul>
        : <p>{t("Nobody is waiting for you. Look for people with a speech mark.")}</p>}
      <h2>{t("Fish kinds")} <small>{t("{n}/{all} found", { n: story.seen.length, all: FISH_IDS.length })}</small></h2>
      <div className="fishes">
        {FISH_IDS.map((id: FishId) => {
          const known = story.seen.includes(id);
          return <figure key={id} title={known ? hint(id) : undefined}><span><Pixels bmp={() => fishSprite(id).bmp} scale={2} dark={!known} /></span><figcaption>{known ? t(FISH[id].name) : "???"}{story.fish[id] > 0 && <b> x{story.fish[id]}</b>}</figcaption></figure>;
        })}
      </div>
      <div className="row2">
        <p>{t("Rice")} <b>{story.rice}</b></p>
        <button onClick={act?.sell} disabled={!spare.count}>{spare.count ? <>{t(rate > 1 ? "Sell at the market" : "Sell spare catch")} <Coin /> {spare.earned}</> : t("Nothing spare to sell")}</button>
      </div>
    </section>
  );
}

export function Purse({ on, onClick }: { on: boolean; onClick: () => void }) {
  const coins = useStore((s) => s.story.coins);
  return <button className="glass purse" aria-label={t("Bag, {n} coins", { n: coins })} aria-expanded={on} aria-controls="bag" aria-pressed={on} onClick={onClick}><Coin />{free() ? "∞" : coins}</button>;
}
const METER_ICONS: Record<Meter, IconName> = { food: "bowl", purse: "coin", joy: "smile", nature: "tree" };
const level = (v: number) => (v < 30 ? "low" : v < 60 ? "mid" : "high");
/** How the island is doing, always in sight once the player leads it. */
export function Welfare({ on, onClick }: { on: boolean; onClick: () => void }) {
  const rule = useStore((s) => s.story.rule);
  if (!rule.on) return null;
  return (
    <button className="glass welfare" aria-label={`${t("The island council")}: ${METERS.map((m) => `${t(METER_NAMES[m])} ${rule[m]}`).join(", ")}`} aria-expanded={on} aria-controls="council" aria-pressed={on} onClick={onClick}>
      {METERS.map((m) => <span key={m} data-level={level(rule[m])}><Icon name={METER_ICONS[m]} /><i><b style={{ width: `${rule[m]}%` }} /></i></span>)}
    </button>
  );
}
/** What this year threatens and promises. */
function YearSigns() {
  const { fate, years } = useStore((s) => s.story);
  if (!fate.bad || !fate.good || fate.year !== years.more) return null;
  return <>
    <h2>{t("This year")} <small>{t("{n} years without harm", { n: fate.safe })}</small></h2>
    <ul className="voices"><li><b>{t(DANGERS[fate.bad].name)}</b> {t({ spring: "spring", summer: "summer", autumn: "autumn", winter: "winter" }[DANGERS[fate.bad].season])}. {t(fate.ready ? "We are prepared" : "We take the risk")}</li><li><b>{t(BOONS[fate.good].name)}</b> {t("Lucky us")}</li></ul>
  </>;
}
/** Where the water behind the weir goes. */
function WaterGate() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), season = useStore((s) => s.season), { water } = story;
  if (!act || !dammed(story)) return null;
  const { rain, parched } = act.sky(), more = inflow(season, rain, parched), high = water.level > 80;
  return <>
    <h2>{t("The weir")} <small>{t(parched ? "No rain comes" : "About {n} a day come in", { n: more })}</small></h2>
    <ul className="meters"><li data-level={high ? "mid" : level(water.level)}><Icon name="drop" /><span>{t("Water")}</span><i><b style={{ width: `${water.level}%` }} /></i><output>{Math.round(water.level)}</output></li></ul>
    <div className="chips pick">{GATES.map((g) => <button key={g} aria-pressed={g === water.to} onClick={() => act.gate(g)}>{t(GATE_NAMES[g])}{DRAW[g] > 0 && <small> {g === "rice" && water.key === "mika" ? 9 : DRAW[g]}</small>}</button>)}</div>
    <p>{t(GATE_DOES[water.to])}{!runs(story) && ` ${t("There is not enough water for it now.")}`}</p>
    {high && water.key !== "jiro" && water.to !== "open" && <p className="warn">{t("Nearly full. If it runs over, the store gets wet.")}</p>}
  </>;
}
/** The four measures, what people say, and what was decided. */
export function Council() {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), { rule } = story, matter = act?.matter();
  // The matter can become ready while the panel is open.
  const [, again] = useState(0);
  useEffect(() => { const i = setInterval(() => again((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  const made = NODE_IDS.filter((id) => rule.picks[id]);
  return (
    <section className="panel bag council" id="council" aria-label={t("The island council")}>
      <h2>{t("The island council")} <small>{t("Year {n}", { n: yearOf(story) })}</small></h2>
      <ul className="meters">{METERS.map((m) => <li key={m} data-level={level(rule[m])}><Icon name={METER_ICONS[m]} /><span>{t(METER_NAMES[m])}</span><i><b style={{ width: `${rule[m]}%` }} /></i><output>{rule[m]}</output></li>)}</ul>
      {rule.end
        ? <><p>{leads(story) ? t(leads(story)!) : <>{t({ again: "The seal is yours for another year.", lost: "Ren leads the island now. You mend what breaks.", rich: "You still lead. The island is rich, and quieter than it was.", council: "Seven houses share the seal. They argue every week, and it works." }[rule.end])}{rule.end !== "council" && <> {t("{yes} of {all} votes", { yes: rule.votes, all: PEOPLE_COUNT })}.</>}</>}</p>
          <p>{t("No year comes twice. What happens next comes with the story: see the journal.")}</p></>
        : <><p>{t("If they voted today: {n}%", { n: support(rule) })}</p>
          <p className="matter">{!matter ? t("The island is quiet for now.") : matter.who ? t("A matter waits: talk to {name}", { name: t(PEOPLE[matter.who].name) }) : t("Something is in the air. Stay on the home island.")}</p>
          </>}
      <div className="chips"><button disabled={story.crew.food < 10 || rule.food > 90} onClick={() => act?.give("store")}>{t("Take 10 food from the store")}</button><button disabled={story.rice < 10} onClick={() => act?.give("food")}>{t("Give 10 rice")}</button><button disabled={story.coins < 50} onClick={() => act?.give("purse")}>{t("Give 50 coins")}</button></div>
      <p>{t(living(story) && story.life.at !== "count" ? "Everybody eats from the store. Rations show how full the bowls are; with food from the store you fill them at once." : "The council hands out rations: that is Rations above. The food in the store is for your hands.")} {!rule.end && t("Favours raise Joy, trees raise Nature.")}</p>
      <YearSigns />
      <WaterGate />
      <h2>{t("What people say")}</h2>
      <ul className="voices">{VOICES.filter((v) => isHere(story, v.id)).map((v) => <li key={v.id}><b>{t(PEOPLE[v.id].name)}</b> {t((hard(story.ash) && v.ash) || (level(rule[v.by]) === "low" && story.crew.food >= 10 && v.full) || v[level(rule[v.by])])}</li>)}</ul>
      <h2>{t("Your decisions")}</h2>
      {made.length ? <ul className="voices">{made.map((id) => <li key={id}>{t(chosen(rule, id) ?? "")}</li>)}</ul> : <p>{t("Nothing decided yet.")}</p>}
    </section>
  );
}
export function ToastLine() {
  const toast = useStore((s) => s.toast);
  return <p className={`glass toast ${toast ? "" : "gone"}`} role="status">{toast?.text}</p>;
}
export { Coin };
