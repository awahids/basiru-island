import { useEffect, useMemo, useRef, useState } from "react";
import { cellAt, DAKON, dakonBoard } from "../art/dakon";
import { choose, freshBoard, moves, settled, skillAfter, sow, PRESENT, type Board, type Side, type Step } from "../engine/dakon";
import { t } from "../lang";
import { useStore } from "../store";
import { Face, Pixels } from "./Village";

const HELLO = [
  "Sit down. This board is older than your boat. Take a field on your side, and we'll see.",
  "Again? Good. Last time I was being polite.",
  "Now I play the way my father did. He never let me win. Not once.",
];
type End = "won" | "lost" | "even";
const BYE: Record<End, string> = {
  won: "Forty years at this board, and you beat me between two fish. Take three bundles of rice.",
  lost: "You think with your hands, and that is the trouble. Come back when they stop.",
  even: "Nobody owes anybody. My wife used to call that a good evening.",
};

/** Congklak with Old Jiro. The rules live in engine/dakon.ts; this shows them one shell at a time. */
export function Dakon() {
  const act = useStore((s) => s.act), wins = useStore((s) => s.story.did.dakon), set = useStore((s) => s.set);
  const [skill, setSkill] = useState(() => skillAfter(wins)), [board, setBoard] = useState<Board>(freshBoard), [turn, setTurn] = useState<Side>(0), [end, setEnd] = useState<End | null>(null);
  const [say, setSay] = useState(HELLO[skill]), [run, setRun] = useState<{ steps: Step[]; i: number; again: boolean } | null>(null), box = useRef<HTMLElement>(null);
  const shown = run ? run.steps[run.i] : null, cells = shown?.board ?? board, mine = !run && !end && turn === 0;
  const start = (field: number) => { const r = sow(board, turn, field); act?.knock("take"); setRun({ steps: r.steps, i: 0, again: r.again }); };

  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  // One shell after another; long runs get quicker.
  useEffect(() => {
    if (!run) return;
    const last = run.i >= run.steps.length - 1;
    const id = setTimeout(() => {
      if (!last) { const s = run.steps[run.i + 1]; act?.knock(s.what === "drop" && s.at % 8 === 7 ? "barn" : s.what); setRun({ ...run, i: run.i + 1 }); return; }
      const s = run.steps[run.i], next: Side = run.again ? turn : turn ? 0 : 1, over = settled(s.board, next);
      setRun(null); setBoard(over ?? s.board); setTurn(next);
      if (over) {
        const how: End = over[7] > over[15] ? "won" : over[7] < over[15] ? "lost" : "even";
        setEnd(how); setSay(BYE[how]); act?.played(how);
      } else setSay(run.again ? (turn ? "Home again. My turn, still." : "Into your own barn. Go again.") : s.what === "shoot" ? (turn ? "Straight across. Thank you for growing that." : "Straight across! Who taught you that?") : turn ? "Your turn." : "Hm. Let me see.");
    }, last ? 420 : Math.max(38, 165 - run.i * 3));
    return () => clearTimeout(id);
  }, [run, turn, act]);
  // Jiro thinks for a moment.
  useEffect(() => {
    if (run || end || turn !== 1) return;
    const id = setTimeout(() => start(choose(board, 1, skill)), 900);
    return () => clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, end, turn, board, skill]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") set({ dakon: false }); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [set]);

  const again = () => { const s = skillAfter(wins); setSkill(s); setBoard(freshBoard()); setTurn(0); setEnd(null); setSay(HELLO[s]); };
  const picture = useMemo(() => dakonBoard(cells, shown?.at ?? null), [cells, shown?.at]);
  const spot = (c: number) => { const { x } = cellAt(c); return { left: `${((x + 0.5) / DAKON.w) * 100}%` }; };
  return (
    <div className="veil">
      <section ref={box} tabIndex={-1} className="glass dakon" role="dialog" aria-modal="true" aria-label={t("Congklak with Old Jiro")}>
        <header><Face id="jiro" /><div><h2>{t("Old Jiro")}</h2><p role="status">{t(say)}</p></div></header>
        <div className="board">
          <div className="counts" aria-hidden="true">{cells.map((n, c) => c > 7 && c < 15 && <span key={c} style={spot(c)}>{n}</span>)}</div>
          <div className="wood">
            <Pixels key={cells.join() + shown?.at} bmp={() => picture} scale={1} />
            {[6, 5, 4, 3, 2, 1, 0].map((c, i) => <button key={c} style={{ ...spot(c), width: `${(DAKON.step / DAKON.w) * 100}%` }} disabled={!mine || !cells[c]} aria-label={t("Your field {i}: {n} shells", { i: i + 1, n: cells[c] })} onClick={() => start(c)} />)}
          </div>
          <div className="counts mine" aria-hidden="true">{cells.map((n, c) => c < 7 && <span key={c} style={spot(c)}>{n}</span>)}</div>
        </div>
        <div className="barns"><p>{t("Your barn")} <b>{cells[7]}</b></p><p><b>{cells[15]}</b> {t("Jiro's barn")}</p></div>
        <div className="chips">
          {end ? <button className="go" onClick={again}>{t("Play again")}</button> : <button disabled={!run || run.i >= run.steps.length - 1} onClick={() => run && setRun({ ...run, i: run.steps.length - 1 })}>{t("Skip ahead")}</button>}
          <button onClick={() => set({ dakon: false })}>{t(end ? "Get up" : "Leave the game")}</button>
        </div>
        <details><summary>{t("How to play")}</summary><p>{t("Tap a field in the lower row. The hand sows one shell into each field to the left, into your barn, and on past Jiro's fields. Last shell in your barn: go again. In a field with shells: they are picked up and sown on. In an empty field of yours: you take it and everything across. Whoever has more shells at the end wins. Nothing is at stake; if you win, Jiro gives you {n} bundles of rice as a present.", { n: PRESENT })}</p></details>
      </section>
    </div>
  );
}
