import { def, ITEMS } from "../art/registry";
import { JOB_IDS, JOBS } from "../engine/crew";
import { ITEMS_AT, JOBS_AT, points, STEPS, TOP, total } from "../engine/level";
import { t } from "../lang";
import { useStore } from "../store";
import { Icon } from "./icons";

export function LevelPill({ on, onClick }: { on: boolean; onClick: () => void }) {
  const story = useStore((s) => s.story), { level } = story, from = STEPS[level - 1], to = STEPS[level] ?? from, part = level < TOP ? Math.min(1, Math.max(0, (total(story) - from) / (to - from))) : 1;
  return <button className="glass purse level" aria-label={t("Level {n}", { n: level })} title={t("Level {n}", { n: level })} aria-expanded={on} aria-controls="level" aria-pressed={on} onClick={onClick}><Icon name="star" />{level}<i><b style={{ width: `${part * 100}%` }} /></i></button>;
}

/** How far the island has come, what the next level brings, and how to get there. */
export function LevelPanel() {
  const story = useStore((s) => s.story), { level } = story, have = total(story), next = STEPS[level];
  return (
    <section className="glass panel bag crew level" id="level" aria-label={t("Level of the island")}>
      <h2>{t("Level {n}", { n: level })} <small>{next === undefined ? t("Everything is open") : t("{n} of {all} points", { n: Math.min(have, next), all: next })}</small></h2>
      {next !== undefined && <i className="bar"><b style={{ width: `${Math.min(100, (Math.max(0, have - STEPS[level - 1]) / (next - STEPS[level - 1])) * 100)}%` }} /></i>}
      <ol className="levels">{STEPS.map((_, i) => i + 1).map((n) => {
        const jobs = JOB_IDS.filter((j) => JOBS_AT[j] === n), items = ITEMS.filter((x) => ITEMS_AT[x] === n);
        return <li key={n} data-open={n <= level} data-next={n === level + 1}><b><Icon name={n <= level ? "star" : "lock"} />{n}</b><div>
          {jobs.length > 0 && <p><Icon name="person" />{jobs.map((j) => t(JOBS[j].name)).join(", ")}</p>}
          <p><Icon name="house" />{n === 1 ? t("Trees, flowers, lanterns, benches and fences") : items.map((x) => t(def(x).name)).join(", ")}</p></div></li>;
      })}</ol>
      <h2>{t("Where points come from")}</h2>
      <dl>{points(story).map((p) => <div key={p.what}><dt>{t(p.what)} <small>{Math.floor(p.n)} × {p.each}</small></dt><dd>{Math.floor(p.n * p.each)}</dd></div>)}</dl>
      <p>{t("Points are counted from what you have done, and a level is never lost. What you already have stays yours, also if it opens later.")}</p>
    </section>
  );
}
