import { useEffect, useState } from "react";
import { SHARED, type Shared } from "../engine/stock";
import { ashore, CARGO, freight, HOLDS, HOUR, ISLES, LOADING, LOW, payFor, refusal, stockNow, whereIs, type Isle, type Leg } from "../engine/trade";
import { FRIEND, PERK, standing, sworn, SWORN, trustOf } from "../engine/bonds";
import { PLACES } from "../engine/world";
import { t } from "../lang";
import { useStore } from "../store";
import { STORE } from "./Crew";
import { Icon } from "./icons";
import { Coin } from "./Village";

const LEG: Record<Leg, string> = { load: "Loading in the harbour", out: "On the way there", unload: "Unloading", back: "On the way home" };
const clock = (s: number) => { const n = Math.ceil(s); return n < 60 ? t("{s} s", { s: n }) : t("{m} min {s} s", { m: Math.floor(n / 60), s: n % 60 }); };
/** Hours of the island's day, to the half. */
const hours = (s: number) => t("{n} hours", { n: Math.max(0.5, Math.round((s / HOUR) * 2) / 2) });

/** What leaves for the other islands, what that costs and brings, and who is at sea. */
export function HarborPanel({ crew }: { crew: () => void }) {
  const story = useStore((s) => s.story), act = useStore((s) => s.act), [to, setTo] = useState<Isle>(1), [good, setGood] = useState<Shared>("food"), [n, setN] = useState<number>(30);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(i); }, []);
  if (!act) return null;
  const { want } = story.bonds, { trips } = story.trade, stock = stockNow(story.trade, now), hands = story.crew.hands.sailor, free = Math.max(0, ashore(story)), why = refusal(story, to, good, n, now), way = act.voyage(to, n), first = Math.min(...trips.map((x) => whereIs(x, now).home));
  return (
    <section className="panel bag crew port" id="port" aria-label={t("Goods harbour")}>
      <h2>{t("Goods harbour")} <small>{hands ? t("{n} of {all} sailors here", { n: free, all: hands }) : t("no sailor yet")}</small></h2>
      {trips.length > 0 && <ul className="trips">{trips.map((x) => { const at = whereIs(x, now); return <li key={x.berth}>
        <div><Icon name="boat" /><b>{t(PLACES[x.to].name)}</b><small>{x.n} {t(STORE[x.good][1]).toLowerCase()}</small><output><Coin /> {x.pay}</output></div>
        <i><b style={{ width: `${at.part * 100}%` }} /></i>
        <small>{t(LEG[at.leg])}. {t("Home in {time}", { time: clock(at.home) })}</small></li>; })}</ul>}

      {want && <div className="want"><p><b>{t("{isle} asks for {n} {what}", { isle: t(PLACES[want.to].name), n: want.n, what: t(STORE[want.good][1]).toLowerCase() })}</b> {want.got > 0 && `${want.got}/${want.n}. `}{t("{n} days left", { n: Math.max(0, want.until - story.crew.day) })}</p>
        <div className="chips"><button onClick={() => { setTo(want.to); setGood(want.good); setN(want.n === 30 ? 30 : 20); }}>{t("Fill it in")}</button></div></div>}
      <h2>{t("Where to")}</h2>
      <ul className="boxes isles">{ISLES.map((i) => <li key={i} data-on={i === to}>
        <button aria-pressed={i === to} onClick={() => setTo(i)}><b>{t(PLACES[i].name)}</b><small>{t("{time} by sea", { time: hours(act.voyage(i, 30).out) })}</small></button>
        <div className="stock">{SHARED.map((g) => <span key={g} data-low={stock[i][g] < LOW} title={t(STORE[g][1])} aria-label={`${t(STORE[g][1])}: ${Math.floor(stock[i][g])}/${HOLDS}`}><Icon name={STORE[g][0]} /><i><b style={{ width: `${(stock[i][g] / HOLDS) * 100}%` }} /></i></span>)}</div>
        <small className="bond" title={t(PERK[i])}><i><b style={{ width: `${trustOf(story, i)}%` }} /></i>{t(standing(trustOf(story, i)))}{sworn(story, i) && ` · ${t(PERK[i]).toLowerCase()}`}</small>
      </li>)}</ul>
      <p>{t("Boats make friends, most of all when something was missing. From {n} on they help you in winter, and from {m} on each island has a gift of its own.", { n: FRIEND, m: SWORN })}</p>

      <h2>{t("What")}</h2>
      <div className="chips pick">{SHARED.map((g) => <button key={g} aria-pressed={g === good} onClick={() => setGood(g)}><Icon name={STORE[g][0]} /> {t(STORE[g][1])} <small>{Math.floor(story.crew[g])}</small></button>)}</div>
      <div className="chips pick">{CARGO.map((k) => <button key={k} aria-pressed={k === n} onClick={() => setN(k)}>{k}</button>)}</div>

      <dl>
        <dt>{t("Freight, paid now")}</dt><dd><Coin /> {freight(to, n, sworn(story, 1))}</dd>
        <dt>{t("They pay, when the sailor is back")}</dt><dd><Coin /> {payFor(good, n)}</dd>
        <dt>{t("There and back")}</dt><dd>{hours(way.out + way.back + 2 * LOADING)} <small>({clock(way.out + way.back + 2 * LOADING)})</small></dd>
      </dl>
      {why && <p className="warn">{t(why)}{hands > 0 && free < 1 && trips.length > 0 && `. ${t("The first is home in {time}", { time: clock(first) })}`}</p>}
      <div className="chips send">{!hands || !story.crew.tools.sailor ? <button className="go" onClick={crew}><Icon name="hammer" /> {t("Go to Crew")}</button> : <button className="go" disabled={!!why} onClick={() => act.ship(to, good, n)}><Icon name="boat" /> {t("Send {n} {what} to {isle}", { n, what: t(STORE[good][1]).toLowerCase(), isle: t(PLACES[to].name) })}</button>}</div>
      <p>{t("One sailor takes one boat to one island. For two islands at the same time you need two sailors with a boat each. A full boat is slower, and rain slows it down; wind helps. Boats sail on while you are away.")}</p>
    </section>
  );
}
