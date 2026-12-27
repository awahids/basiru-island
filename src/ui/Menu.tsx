import { useEffect, useRef, useState } from "react";
import { t } from "../lang";
import { markRead, NEWS, VERSION } from "../news";
import { MAX_ZOOM, MIN_ZOOM, useStore } from "../store";
import { AccountMenu } from "./Account";
import { Icon } from "./icons";
import { InstallMenu } from "./Install";

/** What is new in each version. */
function News({ fresh, read }: { fresh: boolean; read: () => void }) {
  const lang = useStore((s) => s.lang), [all, setAll] = useState(false), day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });
  return <details className="fold news" onToggle={(e) => { if (e.currentTarget.open) { markRead(); read(); } }}>
    <summary>{t("Version {v}: what is new", { v: VERSION })}{fresh && <i className="dot" />}</summary>
    {(all ? NEWS : NEWS.slice(0, 1)).map((n) => <section key={n.v}><h3>{n.v} <small>{day(n.date)}</small></h3><ul>{n.lines.map((l) => <li key={l}>{t(l)}</li>)}</ul></section>)}
    {!all && NEWS.length > 1 && <div className="chips"><button onClick={() => setAll(true)}>{t("Earlier versions")}</button></div>}
  </details>;
}

export function Menu({ close, fresh, read }: { close: () => void; fresh: boolean; read: () => void }) {
  const act = useStore((s) => s.act), sound = useStore((s) => s.sound), music = useStore((s) => s.music), mini = useStore((s) => s.mini), light = useStore((s) => s.light), lang = useStore((s) => s.lang), zoom = useStore((s) => s.zoom), setZoom = useStore((s) => s.setZoom), set = useStore((s) => s.set);
  const [sure, setSure] = useState<"island" | "story" | null>(null), [speed, setSpeed] = useState<string | null>(null), [busy, setBusy] = useState(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const test = () => {
    setBusy(true); setSpeed(t("Measuring for five seconds..."));
    void act?.measure().then((m) => { if (alive.current) { setBusy(false); setSpeed(t("{fps} frames per second, slowest {slow} ms, {via}, {size}", m)); } });
  };
  const Switch = ({ on, name, flip }: { on: boolean; name: string; flip: () => void }) => <button role="switch" aria-checked={on} onClick={flip}><i aria-hidden="true" />{t(name)}</button>;
  return (
    <section className="panel menu" id="menu" aria-label={t("Menu")}>
      <h2>{t("Your game")}</h2>
      <AccountMenu />
      <h2>{t("Sound and picture")}</h2>
      <div className="switches">
        <Switch on={sound} name="Sound" flip={() => set({ sound: !sound })} />
        <Switch on={music} name="Music" flip={() => set({ music: !music })} />
        <Switch on={mini} name="Small map" flip={() => set({ mini: !mini })} />
        <Switch on={!!light} name="Light mode" flip={() => set({ light: !light })} />
      </div>
      <div className="row"><span>{t("Zoom")}</span><div className="chips"><button aria-label={t("Zoom out")} disabled={zoom <= MIN_ZOOM} onClick={() => setZoom(zoom - 1)}><Icon name="minus" /></button><output>{zoom}×</output><button aria-label={t("Zoom in")} disabled={zoom >= MAX_ZOOM} onClick={() => setZoom(zoom + 1)}><Icon name="plus" /></button></div></div>
      <div className="row"><span>{t("Language")}</span><div className="chips" role="group" aria-label={t("Language")}>
        <button lang="id" aria-pressed={lang === "id"} onClick={() => set({ lang: "id" })}>Indonesia</button>
        <button lang="en" aria-pressed={lang === "en"} onClick={() => set({ lang: "en" })}>English</button>
      </div></div>
      <InstallMenu />
      <News fresh={fresh} read={read} />
      <details className="fold">
        <summary>{t("Start again, speed test")}</summary>
        <div className="chips"><button disabled={busy} onClick={test}>{t("Speed test")}</button></div>
        {speed && <p role="status" className="speed">{speed}</p>}
        {sure
          ? <div className="chips"><button onClick={() => { if (sure === "island") act?.reset(); else act?.newStory(); close(); }} aria-pressed="true">{t(sure === "island" ? "Yes, clear the island" : "Yes, new story")}</button><button onClick={() => setSure(null)}>{t("Never mind")}</button></div>
          : <div className="chips"><button onClick={() => setSure("island")}>{t("Clear my island")}</button><button onClick={() => setSure("story")}>{t("Begin the story again")}</button></div>}
        {sure === "story" && <p>{t("The letter comes again and everyone meets you anew. Your island, coins and bag stay.")}</p>}
        {sure === "island" && <p>{t("Everything you changed goes back. Your story, coins and bag stay. Undo can still bring the island back until you leave.")}</p>}
      </details>
    </section>
  );
}
