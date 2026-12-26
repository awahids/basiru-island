import { useEffect, useState } from "react";
import { def } from "../art/registry";
import { beds, FEAST, FEAST_STEPS, FEE, headcount, IRON, isDone, JOB_IDS, JOBS, KIT, LASTS, priceOf, rateOf, room, SHY, SKILL_DAYS, skillOf, TOOLS, WAGE, WORK_IDS, WORKS, workday, type KitId, type Note } from "../engine/crew";
import { duty } from "../engine/daily";
import { goals, RANKS, type Goal } from "../engine/village";
import { t } from "../lang";
import { useStore } from "../store";
import { Icon, type IconName } from "./icons";
import { Coin } from "./Village";

const STORE = { food: ["bowl", "Food"], wood: ["log", "Wood"], stone: ["stone", "Stone"] } as const satisfies Record<string, readonly [IconName, string]>;
const GOODS = Object.keys(STORE) as (keyof typeof STORE)[];
const WARN: Record<Note, string | null> = { tools: "Some hands have no tool and rest. Make one for them", unpaid: "Not enough coins for wages. Some hands rest", hungry: "The food has run out. Some hands rest", bare: "The forest is bare. Plant trees before you cut more", scarce: "Few animals are left. The hunters rest until there are more", full: "The store is full", done: null };
const GOAL: Record<Goal["what"], string> = { works: "Public works finished", favours: "Favours done", welfare: "How everyone is doing" };
const signed = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 10) / 10}`;

export function CrewPill({ on, onClick }: { on: boolean; onClick: () => void }) {
  const crew = useStore((s) => s.story.crew);
  return <button className="glass purse" aria-label={t("Crew, {n} hands", { n: headcount(crew) })} title={t("Crew")} aria-expanded={on} aria-controls="crew" aria-pressed={on} onClick={onClick}><Icon name="hammer" />{headcount(crew)}</button>;
}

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

/** Hired hands, the shared store, and what they build. */
export function CrewPanel({ close }: { close: () => void }) {
  const story = useStore((s) => s.story), { crew, coins, rice } = story, act = useStore((s) => s.act), set = useStore((s) => s.set), passing = useStore((s) => s.passing);
  // Works can be placed or finished while the panel is open.
  const [, again] = useState(0);
  useEffect(() => { const i = setInterval(() => again((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  if (!act) return null;
  const site = act.site(), cap = room(site), n = headcount(crew), next = workday(crew, coins, site), stands = (w: (typeof WORK_IDS)[number]) => site.up.includes(w) || site.open === w;
  const left = goals(story, site);
  return (
    <section className="glass panel bag crew" id="crew" aria-label={t("Crew")}>
      <h2>{t(RANKS[crew.rank].name)} <small>{left ? t("Next: {name}", { name: t(RANKS[crew.rank + 1].name) }) : t("Ships come here on purpose")}</small></h2>
      {left && <ul className="meters goals">{left.map((g) => <li key={g.what} data-level={g.have >= g.need ? "high" : "mid"}><span>{t(GOAL[g.what])}</span><i><b style={{ width: `${Math.min(100, (g.have / g.need) * 100)}%` }} /></i><output>{Math.min(g.have, g.need)}/{g.need}</output></li>)}</ul>}
      {left && <p>{t(crew.rank ? "A harbour town has beds for four more hands, a harbour master, and a town gate to build." : "A village has beds for four more hands, a weaver, and a berugak to build.")}</p>}

      <h2>{t("Shared store")}</h2>
      <ul className="meters">
        {GOODS.map((g) => <li key={g}><Icon name={STORE[g][0]} /><span>{t(STORE[g][1])}</span><i><b style={{ width: `${(crew[g] / cap) * 100}%` }} /></i><output>{Math.floor(crew[g])}/{cap}</output></li>)}
        <li data-level={crew.forest < 35 ? "low" : crew.forest < 60 ? "mid" : "high"}><Icon name="tree" /><span>{t("Forest")}</span><i><b style={{ width: `${crew.forest}%` }} /></i><output>{Math.round(crew.forest)}</output></li>
        <li data-level={crew.game < crew.hold ? "low" : crew.game < SHY ? "mid" : "high"}><Icon name="paw" /><span>{t("Wildlife")}</span><i><b style={{ width: `${crew.game}%` }} /></i><output>{Math.round(crew.game)}</output></li>
      </ul>
      <div className="chips">
        <button disabled={rice < 1 || crew.food >= cap - 1} onClick={act.stock}>{t("Put in 5 rice")}</button>
        {GOODS.map((g) => <button key={g} disabled={crew[g] < 10} onClick={() => act.trade(g)}>{t("Sell 10 {thing}", { thing: t(STORE[g][1]).toLowerCase() })} <Coin /> {priceOf(g, site)}</button>)}
      </div>

      <h2>{t("Your own tools")}</h2>
      <ul className="works">{(Object.keys(KIT) as KitId[]).map((k) => {
        const has = crew.kit[k];
        return <li key={k}><div><b>{t(KIT[k].name)}</b><small>{t(has === 2 ? "Iron head, three blows" : has ? "Stone head, six blows" : k === "axe" ? "To fell cedars and pines. Until then you can gather twigs" : "To break rocks. Until then you can gather pebbles")}</small></div>
          {has < 2 && <button onClick={() => act.forge(k)}>{t(has ? "Iron head" : "Make")} {has ? <><Coin /> {IRON} <Cost wood={KIT[k].wood} stone={0} /></> : <Cost wood={KIT[k].wood} stone={KIT[k].stone} />}</button>}</li>;
      })}</ul>

      <h2>{t("Hands")} <small>{t("{n} of {all} beds", { n, all: beds(site, crew) })}</small></h2>
      <ul className="hands">{JOB_IDS.map((j) => <li key={j}>
        <div><b>{t(JOBS[j].name)}</b> <Skill days={crew.skill[j]} /><small>{t(JOBS[j].does, { n: Math.round(rateOf(j, crew, site) * 100) / 100 })}</small>
          <small className="tool" data-short={crew.tools[j] < crew.hands[j]}>{t("{tool}: {n}, in use {used}", { tool: t(TOOLS[j].name), n: crew.tools[j], used: Math.min(crew.hands[j], crew.tools[j]) })}
            {crew.tools[j] <= crew.hands[j] && <button onClick={() => act.make(j)}>{t("Make")} <Cost wood={TOOLS[j].wood} stone={TOOLS[j].stone} /></button>}</small></div>
        <button aria-label={t("Let one {job} go", { job: t(JOBS[j].name) })} disabled={!crew.hands[j]} onClick={() => act.hire(j, -1)}><Icon name="minus" /></button>
        <output>{crew.hands[j]}</output>
        <button aria-label={t("Hire one {job}", { job: t(JOBS[j].name) })} disabled={n >= beds(site, crew) || coins < FEE || crew.tools[j] <= crew.hands[j]} onClick={() => act.hire(j, 1)}><Icon name="plus" /></button>
      </li>)}</ul>
      <p>{t("Hiring costs {fee} coins. A day lasts a minute: each hand who works eats 1 food and earns {wage} coins. Whoever has nothing to do rests for free. The marks show skill: it grows with every day of work and stays on the island.", { fee: FEE, wage: WAGE })}</p>
      <p>{t("Every hand needs a tool first. It is mended from the store after {days} days of work. If there is no wood and stone for long, it breaks.", { days: LASTS })}</p>
      <p>{t("Everyone works from six to half past four, with a long noon break to pray, eat and shop. After that they go to the park, to the musala at dusk, and to bed. What is hunted is slaughtered the halal way, and never more than grows back if you hire few hunters.")}</p>
      {n > 0 && duty("hand", useStore.getState().hour, 0) !== "work" && <p className="matter">{t(passing ? "They are resting now." : "They are resting now, and the clock stands still. Let time pass under the sun button, or nobody gets up.")}</p>}
      {n > 0 && <p className="matter">{t("Next day: food {f}, wood {w}, stone {s}, coins {c}", { f: signed(next.crew.food - crew.food), w: signed(next.crew.wood - crew.wood), s: signed(next.crew.stone - crew.stone), c: signed(next.coins - coins) })}</p>}
      {next.notes.map((q) => WARN[q] && <p key={q} className="warn">{t(WARN[q]!)}</p>)}

      <h2>{t("Public works")}</h2>
      <ul className="works">{WORK_IDS.map((w) => {
        const done = crew.works[w] ?? 0, k = WORKS[w];
        return <li key={w} data-open={site.open === w}>
          <div><b>{t(def(w).name)}</b><small>{t(k.gain)}</small>
            {site.up.includes(w) ? <em>{t("Finished")}</em> : <small>{t("Wood {w}, stone {s}, {n}/{all} steps", { w: k.wood, s: k.stone, n: done, all: k.steps })}</small>}</div>
          {!stands(w) && <button onClick={() => { set({ tool: { kind: "item", item: w, variant: 0, facing: 0 }, selected: null }); close(); }}>{t(isDone(crew, w) ? "Put it back" : "Choose a place")}</button>}
        </li>;
      })}</ul>
      <div className="chips"><button className="go" disabled={!site.open || crew.helped || crew.food < FEAST} onClick={act.feast}>{t("Call the neighbours: {food} food, {n} steps", { food: FEAST, n: FEAST_STEPS })}</button></div>
      <p>{t(crew.helped ? "The neighbours have already come today." : "This is basiru: today we build yours, tomorrow someone else's. You can also stand by the site and help with your own hands.")}</p>
    </section>
  );
}
