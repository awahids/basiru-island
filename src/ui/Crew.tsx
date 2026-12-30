import { useEffect, useState } from "react";
import { def } from "../art/registry";
import { BUY, origins, SHARED, type Good } from "../engine/stock";
import { FISH, FISH_IDS, fishSprite } from "../art/fish";
import { beds, brimText, FEAST, FEAST_STEPS, FEE, headcount, IRON, isDone, JOB_IDS, JOBS, KIT, LASTS, mayHire, MOST, priceOf, rateOf, room, SHY, SKILL_DAYS, skillOf, TOOLS, WAGE, WORK_IDS, WORKS, type KitId, type Note } from "../engine/crew";
import { duty } from "../engine/daily";
import { abed, COOKS, day, FEEDS, JARS, jarPrice, jarRoom, living, PAGES, recipe, needs as uses, type Cook, type Jar } from "../engine/living";
import { PEOPLE } from "../engine/story";
import { booming, spell } from "../engine/fate";
import { JOBS_AT, needs } from "../engine/level";
import { goals, RANKS, type Goal } from "../engine/village";
import { t } from "../lang";
import { useStore } from "../store";
import { Icon, type IconName } from "./icons";
import { Coin, Pixels } from "./Village";

export const STORE = { food: ["bowl", "Food"], wood: ["log", "Wood"], stone: ["stone", "Stone"] } as const satisfies Record<string, readonly [IconName, string]>;
const GOODS = Object.keys(STORE) as (keyof typeof STORE)[];
const WARN: Record<Note, string | null> = { tools: "Some hands have no tool and rest. Make one for them", unpaid: "Not enough coins for wages. Some hands rest", hungry: "The food has run out. Some hands rest", bare: "The forest is bare. Plant trees before you cut more", scarce: "Few animals are left. The hunters rest until there are more", full: "Full", done: null };
const GOAL: Record<Goal["what"], string> = { works: "Public works finished", favours: "Favours done", welfare: "How everyone is doing" };
const signed = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 10) / 10}`;

/** What a thing takes from the shared store. Red where there is too little. */
export function Cost({ wood, stone }: { wood: number; stone: number }) {
  const crew = useStore((s) => s.story.crew);
  const part = (what: "wood" | "stone", n: number) => n > 0 && <span data-short={crew[what] < n} aria-label={`${n} ${t(STORE[what][1]).toLowerCase()}`}><Icon name={STORE[what][0]} />{n}</span>;
  return <span className="cost">{part("wood", wood)}{part("stone", stone)}</span>;
}

/** Three marks for how well the island knows a job. */
function Skill({ days }: { days: number }) {
  const n = skillOf(days), text = n < 3 ? t("Skill {n} of 3, {d} more days of work for the next", { n, d: SKILL_DAYS[n - 1] - days }) : t("Skill 3 of 3");
  return <span className="skill" role="img" aria-label={text} title={text}>{[1, 2, 3].map((k) => <i key={k} data-on={k <= n}>{k === n + 1 && <b style={{ width: `${((days - (SKILL_DAYS[n - 2] ?? 0)) / (SKILL_DAYS[n - 1] - (SKILL_DAYS[n - 2] ?? 0))) * 100}%` }} />}</i>)}</span>;
}

/** Where the things in a box came from. */
function From({ good }: { good: Good }) {
  const story = useStore((s) => s.story), [hands, self, bought] = origins(story, good), parts = [hands && t("{n} from the hands", { n: hands }), self && t("{n} from you", { n: self }), bought && t("{n} bought", { n: bought })].filter(Boolean);
  return <small>{parts.length ? parts.join(", ") : t("Empty")}</small>;
}
const JAR: Record<Jar, string> = { fish: "Dried fish", rice: "Pounded rice", ketupat: "Ketupat" };
const COOK: Record<Cook, string> = { dry: "Dry fish", pound: "Pound rice", plait: "Plait ketupat", broth: "Cook broth for the ill" };
const whole = (n: number) => Math.round(n * 10) / 10;
/** For how long food and wood will do. In sight from autumn until the cold is over. */
export function WinterPill({ onClick }: { onClick: () => void }) {
  const act = useStore((s) => s.act), ill = useStore((s) => s.story.life.ill);
  useStore((s) => s.story); useStore((s) => s.season);
  const o = act?.outlook();
  if (!o) return null;
  const short = o.food < o.of || o.wood < o.of;
  return <button className={`glass aim winter ${short ? "matter" : ""}`} onClick={onClick}>{t("Winter")}: <Icon name="bowl" /> {o.food}/{o.of} <Icon name="log" /> {o.wood}/{o.of} {t("days")}{ill > 0 && <> · {t("{n} ill", { n: ill })}</>}</button>;
}
/** What keeps through the winter, and what the kitchen makes of the rest. */
function Larder() {
  const story = useStore((s) => s.story), { life, crew } = story, act = useStore((s) => s.act)!, season = useStore((s) => s.season);
  if (!living(story) || life.at === "count") return null;
  const site = act.site(), cap = jarRoom(site), o = act.outlook(), now = uses(story, season), then = uses({ ...story, life: { ...life, cold: 1 } }, "winter");
  return <>
    <h2>{t("Through the winter")} <small>{t("{n} days", { n: spell(story) })}</small></h2>
    {o && <ul className="meters goals">{([["bowl", "Food will do for", o.food], ["log", "Wood will do for", o.wood]] as const).map(([icon, text, n]) => <li key={icon} data-level={n < o.of / 2 ? "low" : n < o.of ? "mid" : "high"}><span><Icon name={icon} />{t(text)}</span><i><b style={{ width: `${(n / o.of) * 100}%` }} /></i><output>{t("{n}/{of} days", { n, of: o.of })}</output></li>)}</ul>}
    <p>{t("Everybody eats from the store: {n} food a day now, and in winter {m} food and {w} wood. In winter fishers bring home less than half.", { n: whole(now.food), m: whole(then.food), w: whole(then.wood) })} {t("Fresh food slowly goes bad. What is in the jars keeps.")}</p>
    {life.spared && !life.winters && <p className="matter">{t("This first winter only warns: nobody falls ill or leaves.")}</p>}
    {life.ill > 0 && <p className="warn">{t("{n} people are ill, {m} of your hands among them.", { n: life.ill, m: abed(story) })}</p>}
    {life.gone > 0 && <p className="warn">{t("{n} people have moved away until spring.", { n: life.gone })}</p>}
    <h2>{t("Jars")} <small>{t("{n} of each fit in", { n: cap })}</small></h2>
    <ul className="boxes">{JARS.map((j) => <li key={j}><div><Icon name={j === "fish" ? "rod" : j === "rice" ? "sickle" : "bowl"} /><b>{t(JAR[j])}</b><output>{Math.floor(life.jars[j])}/{cap}</output></div>
      {FEEDS[j] > 1 && <small>{t("Each one feeds two")}</small>}
      <div className="chips"><button disabled={life.jars[j] < 10} onClick={() => act.vend(j)}>{t("Sell 10")} <Coin /> {jarPrice(j, site, booming(story))}</button></div></li>)}</ul>
    <ul className="works">{COOKS.map((c) => { const r = recipe(c, life), why = act.hitch(c), from = [r.food && `${r.food} ${t("Food").toLowerCase()}`, r.grain && `${r.grain} ${t("Rice").toLowerCase()}`, r.rice && `${r.rice} ${t(JAR.rice).toLowerCase()}`, r.wood && `${r.wood} ${t("Wood").toLowerCase()}`].filter(Boolean).join(" + ");
      return <li key={c}><div><b>{t(COOK[c])}</b><small>{from} → {r.jar ? `${r.n} ${t(JAR[r.jar]).toLowerCase()}` : t("{n} people well again", { n: r.n })}</small>{why && <small className="why">{r.page ? t("{name} has this page of the cookbook", { name: t(PEOPLE[r.page].name) }) : t(why)}</small>}</div><button disabled={!!why} onClick={() => act.cook(c)}>{t("Make")}</button></li>; })}</ul>
    <p>{life.book ? t("The cookbook is whole again: one more from every pot.") : t("Grandmother's cookbook: {n} of {all} pages. {who} may have one.", { n: life.pages.length, all: PAGES.length, who: PAGES.filter((q) => !life.pages.includes(q)).map((q) => t(PEOPLE[q].name)).join(", ") || t("Your grandmother") })}</p>
  </>;
}
/** A box for everything the island keeps. */
export function StorePanel({ port }: { port: () => void }) {
  const story = useStore((s) => s.story), { crew, coins, rice, fish } = story, act = useStore((s) => s.act);
  if (!act) return null;
  const site = act.site(), cap = room(site);
  return (
    <section className="panel bag crew" id="store" aria-label={t("Store")}>
      <h2>{t("Store")} <small>{t("{n} of each fit in", { n: cap })}</small></h2>
      <div className="chips"><button onClick={port}><Icon name="boat" /> {t("Send goods to the other islands")}</button></div>
      <Larder />
      {living(story) && story.life.at !== "count" && <h2>{t("Shared store")}</h2>}
      <ul className="boxes">
        {SHARED.map((g) => <li key={g}>
          <div><Icon name={STORE[g][0]} /><b>{t(STORE[g][1])}</b><output>{Math.floor(crew[g])}/{cap}</output></div>
          <i><b style={{ width: `${Math.min(100, (crew[g] / cap) * 100)}%` }} /></i><From good={g} />
          <div className="chips"><button disabled={coins < BUY[g] || crew[g] + 10 > cap} onClick={() => act.fetch(g)}>{t("Buy 10")} <Coin /> {BUY[g]}</button><button disabled={crew[g] < 10} onClick={() => act.trade(g)}>{t("Sell 10")} <Coin /> {priceOf(g, site)}</button></div>
        </li>)}
        <li>
          <div><Icon name="sickle" /><b>{t("Rice")}</b><output>{rice}</output></div><From good="rice" />
          <div className="chips"><button disabled={rice < 1 || crew.food >= cap - 1} onClick={act.stock}>{t("5 into the food box")}</button></div>
        </li>
        {FISH_IDS.filter((id) => fish[id] > 0).map((id) => <li key={id} className="small"><div><Pixels bmp={() => fishSprite(id).bmp} scale={2} /><b>{t(FISH[id].name)}</b><output>{fish[id]}</output></div><From good={id} /><div className="chips"><button onClick={() => act.larder(id)}>{t("1 into the food box: 2 food")}</button></div></li>)}
      </ul>
      <p>{t("Wood, stone and food are shared: hands work, build and eat from these boxes. Rice and fish are yours, to give away or to sell from your bag.")}</p>
      {cap < 150 && <p>{t("The shared storehouse, a public work, makes room for 150 of each.")}</p>}
    </section>
  );
}
/** Hired hands, the shared store, and what they build. */
export function CrewPanel({ close, store }: { close: () => void; store: () => void }) {
  const story = useStore((s) => s.story), { crew, coins } = story, act = useStore((s) => s.act), set = useStore((s) => s.set), passing = useStore((s) => s.passing);
  // Works can be placed or finished while the panel is open.
  const [, again] = useState(0);
  useEffect(() => { const i = setInterval(() => again((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  if (!act) return null;
  const site = act.site(), cap = room(site), n = headcount(crew), after = day(story, site, act.sky()), next = { crew: after.s.crew, coins: after.s.coins, notes: after.notes }, stands = (w: (typeof WORK_IDS)[number]) => site.up.includes(w) || site.open === w;
  const left = goals(story, site);
  return (
    <section className="panel bag crew" id="crew" aria-label={t("Crew")}>
      <h2>{t(RANKS[crew.rank].name)} <small>{left ? t("Next: {name}", { name: t(RANKS[crew.rank + 1].name) }) : t("Ships come here on purpose")}</small></h2>
      {left && <ul className="meters goals">{left.map((g) => <li key={g.what} data-level={g.have >= g.need ? "high" : "mid"}><span>{t(GOAL[g.what])}</span><i><b style={{ width: `${Math.min(100, (g.have / g.need) * 100)}%` }} /></i><output>{Math.min(g.have, g.need)}/{g.need}</output></li>)}</ul>}
      {left && <p>{t(crew.rank ? "A harbour town has work for 24 hands, a harbour master, and a town gate to build." : "A village has work for 16 hands, a weaver, and a berugak to build.")}</p>}

      <h2>{t("Shared store")}</h2>
      <ul className="meters">
        {GOODS.map((g) => <li key={g}><Icon name={STORE[g][0]} /><span>{t(STORE[g][1])}</span><i><b style={{ width: `${(crew[g] / cap) * 100}%` }} /></i><output>{Math.floor(crew[g])}/{cap}</output></li>)}
        <li data-level={crew.forest < 35 ? "low" : crew.forest < 60 ? "mid" : "high"}><Icon name="tree" /><span>{t("Forest")}</span><i><b style={{ width: `${crew.forest}%` }} /></i><output>{Math.round(crew.forest)}</output></li>
        <li data-level={crew.game < crew.hold ? "low" : crew.game < SHY ? "mid" : "high"}><Icon name="paw" /><span>{t("Wildlife")}</span><i><b style={{ width: `${crew.game}%` }} /></i><output>{Math.round(crew.game)}</output></li>
      </ul>
      <div className="chips"><button onClick={store}><Icon name="crate" /> {t("Open the store: buy and sell")}</button></div>

      <h2>{t("Your own tools")}</h2>
      <ul className="works">{(Object.keys(KIT) as KitId[]).map((k) => {
        const has = crew.kit[k];
        return <li key={k}><div><b>{t(KIT[k].name)}</b><small>{t(has === 2 ? "Iron head, three blows" : has ? "Stone head, six blows" : k === "axe" ? "To fell cedars and pines. Until then you can gather twigs" : "To break rocks. Until then you can gather pebbles")}</small></div>
          {has < 2 && <button onClick={() => act.forge(k)}>{t(has ? "Iron head" : "Make")} {has ? <><Coin /> {IRON} <Cost wood={KIT[k].wood} stone={0} /></> : <Cost wood={KIT[k].wood} stone={KIT[k].stone} />}</button>}</li>;
      })}</ul>

      <h2>{t("Hands")} <small>{t(n > beds(site, crew) ? "{n} hands, {all} beds" : "{n} of {all} beds", { n, all: site.free ? "∞" : beds(site, crew) })}</small></h2>
      {n >= beds(site, crew) && <p className="matter">{t(site.rooms < MOST[crew.rank] ? "Every bed is taken. Build a beach hut (2 hands), a farmhouse (4) or the workers' lodge (8)" : "There is no more work for now. A bigger place needs more hands")}</p>}
      <ul className="hands">{JOB_IDS.map((j) => JOBS_AT[j] > story.level && !site.free && !crew.hands[j] ? <li key={j} className="shut"><div><b>{t(JOBS[j].name)}</b><small>{t(JOBS[j].does, { n: Math.round(rateOf(j, crew, site) * 100) / 100 })}</small></div><em><Icon name="lock" /> {t("Level {n}", { n: JOBS_AT[j] })}</em></li> : <li key={j}>
        <div><b>{t(JOBS[j].name)}</b> <Skill days={crew.skill[j]} /><small>{t(JOBS[j].does, { n: Math.round(rateOf(j, crew, site) * 100) / 100 })}</small>
          <small className="tool" data-short={crew.tools[j] < crew.hands[j]}>{t("{tool}: {n}, in use {used}", { tool: t(TOOLS[j].name), n: crew.tools[j], used: Math.min(crew.hands[j], crew.tools[j]) })}
            {(crew.tools[j] < crew.hands[j] || (crew.tools[j] === crew.hands[j] && (site.free || JOBS_AT[j] <= story.level))) && <button onClick={() => act.make(j)}>{t("Make")} <Cost wood={TOOLS[j].wood} stone={TOOLS[j].stone} /></button>}</small></div>
        <button aria-label={t("Let one {job} go", { job: t(JOBS[j].name) })} disabled={!crew.hands[j] || (j === "sailor" && crew.hands.sailor <= story.trade.trips.length)} onClick={() => act.hire(j, -1)}><Icon name="minus" /></button>
        <output>{crew.hands[j]}</output>
        <button aria-label={t("Hire one {job}", { job: t(JOBS[j].name) })} disabled={!mayHire(j, crew, coins, site)} onClick={() => act.hire(j, 1)}><Icon name="plus" /></button>
      </li>)}</ul>
      <p>{t("Hiring costs {fee} coins. A day lasts a minute: each hand who works eats 1 food and earns {wage} coins. Whoever has nothing to do rests for free. The marks show skill: it grows with every day of work and stays on the island.", { fee: FEE, wage: WAGE })}</p>
      <p>{t("Every hand needs a tool first. It is mended from the store after {days} days of work. If there is no wood and stone for long, it breaks.", { days: LASTS })}</p>
      <p>{t("Everyone works from six to half past four, with a long noon break to pray, eat and shop. After that they go to the park, to the musala at dusk, and to bed. What is hunted is slaughtered the halal way, and never more than grows back if you hire few hunters.")}</p>
      {n > 0 && duty("hand", useStore.getState().hour, 0) !== "work" && <p className="matter">{t(passing ? "They are resting now." : "They are resting now, and the clock stands still. Let time pass under the sun button, or nobody gets up.")}</p>}
      {n > 0 && <p className="matter">{t("Next day: food {f}, wood {w}, stone {s}, coins {c}", { f: signed(next.crew.food - crew.food), w: signed(next.crew.wood - crew.wood), s: signed(next.crew.stone - crew.stone), c: signed(next.coins - coins) })}</p>}
      {story.life.ill > 0 && <p className="warn">{t("{n} hands are ill in bed.", { n: abed(story) })}</p>}
      {next.notes.map((q) => WARN[q] && <p key={q} className="warn">{q === "full" ? brimText(next.crew, site) : t(WARN[q]!)}</p>)}

      <h2>{t("Public works")}</h2>
      <ul className="works">{WORK_IDS.map((w) => {
        const done = crew.works[w] ?? 0, k = WORKS[w];
        return <li key={w} data-open={site.open === w}>
          <div><b>{t(def(w).name)}</b><small>{t(k.gain)}</small>
            {site.up.includes(w) ? <em>{t("Finished")}</em> : <small>{t("Wood {w}, stone {s}, {n}/{all} steps", { w: k.wood, s: k.stone, n: done, all: k.steps })}</small>}</div>
          {!stands(w) && !site.free && needs(story, w) > 0 && <em className="shut"><Icon name="lock" /> {t("Level {n}", { n: needs(story, w) })}</em>}
          {!stands(w) && (site.free || !needs(story, w)) && <button onClick={() => { set({ tool: { kind: "item", item: w, variant: 0, facing: 0 }, selected: null }); close(); }}>{t(isDone(crew, w) ? "Put it back" : "Choose a place")}</button>}
        </li>;
      })}</ul>
      <div className="chips"><button className="go" disabled={!site.open || crew.helped || crew.food < FEAST} onClick={act.feast}>{t("Call the neighbours: {food} food, {n} steps", { food: FEAST, n: FEAST_STEPS })}</button></div>
      <p>{t(crew.helped ? "The neighbours have already come today." : "This is basiru: today we build yours, tomorrow someone else's. You can also stand by the site and help with your own hands.")}</p>
    </section>
  );
}
