"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Season } from "../art/palette";
import { def, ITEMS, type Category, type ItemId } from "../art/registry";
import { PRESET_HOURS, type TimeOfDay } from "../engine/grade";
import type { Weather } from "../engine/weather";
import { t } from "../lang";
import { MAX_ZOOM, MIN_ZOOM, useStore, type Brush, type Tool } from "../store";
import { AccountMenu, GuestPill } from "./Account";
import { InstallMenu } from "./Install";
import { Loading } from "./Gate";
import { Icon, type IconName } from "./icons";
import { costOf, isWork, ROOMS, WORKS } from "../engine/crew";
import { Cost, CrewPanel, CrewPill, StorePanel, StorePill } from "./Crew";
import { HarborPanel } from "./Harbor";
import { LevelPanel, LevelPill } from "./Level";
import { needs } from "../engine/level";
import { Dakon } from "./Dakon";
import { RANKS } from "../engine/village";
import { BigMap, MiniMap } from "./Map";
import { drawThumb } from "./thumbs";
import { Aim, Bag, Coin, Council, DialogBox, Prompts, Purse, SceneCard, ToastLine, Welfare } from "./Village";

const WEATHERS: Weather[] = ["auto", "clear", "rain", "snow", "windy"];
const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];
const BRUSHES: Record<"Paths" | "Terrain", [Brush, string][]> = {
  Paths: [["path", "Dirt path"], ["plaza", "Stone slabs"]],
  Terrain: [["raise", "Raise"], ["lower", "Lower"], ["flatten", "Flatten"], ["water", "Water"], ["sand", "Sand"], ["grass", "Grass"], ["paddy", "Rice paddy"]],
};
const TABS = ["Paths", "Terrain", "Nature", "Houses", "Decor", "Lights", "Public"] as const;
type Tab = (typeof TABS)[number];
const brushName = (b: Brush) => [...BRUSHES.Paths, ...BRUSHES.Terrain].find(([id]) => id === b)![1];
const clock = (h: number) => {
  const m = Math.floor(h * 6) * 10;
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** The engine moves the hour every frame while time passes, so this writes the DOM directly instead of re-rendering. */
function TimeSlider() {
  const input = useRef<HTMLInputElement>(null), out = useRef<HTMLOutputElement>(null), set = useStore((s) => s.set);
  useEffect(() => {
    const show = (hour: number) => {
      const text = clock(hour), el = input.current;
      if (!el || !out.current) return;
      el.value = String(hour);
      el.style.setProperty("--at", `${(hour / 24) * 100}%`);
      if (out.current.textContent !== text) { out.current.textContent = text; el.setAttribute("aria-valuetext", text); }
    };
    show(useStore.getState().hour);
    return useStore.subscribe((s, prev) => { if (s.hour !== prev.hour) show(s.hour); });
  }, []);
  return (
    <div className="row time">
      <label htmlFor="hour">{t("Time")}</label>
      <input id="hour" ref={input} type="range" min={0} max={23.99} step={0.01} onChange={(e) => set({ hour: Number(e.target.value), passing: false })} />
      <output ref={out} htmlFor="hour" />
    </div>
  );
}

function SkyPanel() {
  const season = useStore((s) => s.season), auto = useStore((s) => s.autoSeason), passing = useStore((s) => s.passing), weather = useStore((s) => s.weather), set = useStore((s) => s.set);
  return (
    <section className="glass panel" id="sky" aria-label={t("Time, weather and season")}>
      <TimeSlider />
      <div className="row">
        <span />
        <div className="chips">
          {(Object.keys(PRESET_HOURS) as TimeOfDay[]).map((h) => <button key={h} onClick={() => set({ hour: PRESET_HOURS[h], passing: false })}>{t(h)}</button>)}
          <button className="pass" aria-pressed={passing} onClick={() => set({ passing: !passing })}>{t("Let time pass")}</button>
        </div>
      </div>
      <div className="row">
        <span id="weather">{t("Weather")}</span>
        <div className="chips" role="group" aria-labelledby="weather">
          {WEATHERS.map((w) => <button key={w} aria-pressed={w === weather} onClick={() => set({ weather: w })}>{t(w)}</button>)}
        </div>
      </div>
      <div className="row">
        <span id="season">{t("Season")}</span>
        <div className="chips" role="group" aria-labelledby="season">
          <button aria-pressed={auto} onClick={() => set({ autoSeason: !auto })}>{t("auto")}</button>
          {SEASONS.map((s) => <button key={s} aria-pressed={s === season} onClick={() => set({ season: s, autoSeason: false })}>{t(s)}</button>)}
        </div>
      </div>
    </section>
  );
}

function Card({ name, what, on, onPick, price, wait, cost, beds }: { /** Hands that can live there. */ beds?: number; wait?: string; /** Wood and stone each time one is placed. */ cost?: readonly [number, number]; name: string; what: { item: ItemId } | { brush: Brush }; on: boolean; onPick: () => void; price?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), season = useStore((s) => s.season), key = JSON.stringify(what);
  useEffect(() => { drawThumb(ref.current!, JSON.parse(key), season); }, [key, season]);
  return <button className="card" data-locked={!!(price || wait)} title={name} aria-pressed={on} onClick={onPick}><span><canvas ref={ref} /></span>{price && !wait ? <em aria-label={t("{name}, costs {n} coins", { name, n: price })}><Coin /> {price}</em> : wait ? <>{name}<em className="wait">{wait}</em></> : name}{cost && cost[0] + cost[1] > 0 && <Cost wood={cost[0]} stone={cost[1]} />}{beds && <span className="cost"><span><Icon name="person" />{beds}</span></span>}</button>;
}
function BuildPanel({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  const story = useStore((s) => s.story), { rank } = story.crew, { owned } = story, tool = useStore((s) => s.tool), set = useStore((s) => s.set), act = useStore((s) => s.act);
  const pick = (tool: Tool, on: boolean) => set({ tool: on ? { kind: "look" } : tool, selected: null });
  return (
    <section className="glass inventory" id="build" aria-label={t("Build")}>
      <div className="tabs" role="group" aria-label={t("Category")}>{TABS.map((c) => <button key={c} aria-pressed={c === tab} onClick={() => setTab(c)}>{t(c)}</button>)}</div>
      <div className="cards">
        {tab === "Paths" || tab === "Terrain"
          ? BRUSHES[tab].map(([brush, name]) => {
            const on = tool.kind === "ground" && tool.brush === brush;
            return <Card key={brush} name={t(name)} what={{ brush }} on={on} onPick={() => pick({ kind: "ground", brush, size: 2 }, on)} />;
          })
          : ITEMS.filter((i) => def(i).category === (tab as Category) && !def(i).gift).map((item) => {
            const on = tool.kind === "item" && tool.item === item;
            const price = owned.includes(item) ? undefined : def(item).price, need = def(item).rank ?? 0, at = act?.site().free ? 0 : needs(story, item), wait = at ? t("Level {n}", { n: at }) : rank < need ? t("Needs: {place}", { place: t(RANKS[need].name) }) : undefined;
            return <Card key={item} name={t(def(item).name)} what={{ item }} on={on} price={price} wait={wait} cost={isWork(item) ? [WORKS[item].wood, WORKS[item].stone] : costOf(item)} beds={ROOMS[item]} onPick={() => (!(price || wait) || (act?.buy(item) && !wait)) && pick({ kind: "item", item, variant: 0, facing: 0 }, on)} />;
          })}
      </div>
    </section>
  );
}

const Act = ({ icon, k, children, onClick, label }: { icon: IconName; k?: string; children?: ReactNode; onClick: () => void; label?: string }) =>
  <button onClick={onClick} aria-label={label}><Icon name={icon} />{k && <kbd>{k}</kbd>}{children}</button>;

/** What you can do right now, as tappable buttons. */
function ContextBar() {
  const { tool, selected, act, set } = useStore();
  const [touch] = useState(() => matchMedia("(pointer: coarse)").matches), press = touch ? "Tap" : "Click";
  if (!act) return null;
  const item = tool.kind === "item" ? tool.item : selected?.item;
  const turns = item && def(item).facings > 1, designs = item && def(item).variants > 1;
  const edit = <>{turns && <Act icon="rotate" k={touch ? undefined : "R"} onClick={act.rotate}>{t("rotate")}</Act>}{designs && <Act icon="design" k={touch ? undefined : "V"} onClick={act.design}>{t(touch ? "design" : "another design")}</Act>}</>;
  const close = <Act icon="close" label={t("Done")} onClick={act.deselect} />;
  if (tool.kind === "item") return <div className="glass context"><p>{t(`${press}${def(tool.item).scatter ? " or drag" : ""} to place`)}</p><Cost wood={costOf(tool.item)[0]} stone={costOf(tool.item)[1]} />{edit}{close}</div>;
  if (tool.kind === "erase") return <div className="glass context"><p>{t(`${press} or drag to take away`)}</p>{close}</div>;
  if (tool.kind === "ground") {
    const least = ["raise", "lower", "flatten", "water"].includes(tool.brush) ? 2 : 1, size = (d: number) => set({ tool: { ...tool, size: Math.max(least, Math.min(6, tool.size + d)) } });
    return <div className="glass context"><p>{t("{name}: drag to paint", { name: t(brushName(tool.brush)) })}</p><Act icon="minus" label={t("Smaller brush")} onClick={() => size(-1)} /><output aria-label={t("Brush size")}>{tool.size}</output><Act icon="plus" label={t("Larger brush")} onClick={() => size(1)} />{close}</div>;
  }
  const home = selected && act.lodgers(selected.id);
  if (selected) return <div className="glass context"><p>{t(def(selected.item).name)}{home ? <em> {t("{n}/{of} hands", home)}</em> : <small> {t("drag to move")}</small>}</p>{edit}<Act icon="bin" onClick={act.remove} label={t("Remove")}>{!touch && t("remove")}</Act>{close}</div>;
  return <Prompts touch={touch} />;
}

function Menu({ close }: { close: () => void }) {
  const act = useStore((s) => s.act), music = useStore((s) => s.music), light = useStore((s) => s.light), lang = useStore((s) => s.lang), set = useStore((s) => s.set);
  const [sure, setSure] = useState<"island" | "story" | null>(null), [speed, setSpeed] = useState<string | null>(null), [busy, setBusy] = useState(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const test = () => {
    setBusy(true); setSpeed(t("Measuring for five seconds..."));
    void act?.measure().then((m) => { if (alive.current) { setBusy(false); setSpeed(t("{fps} frames per second, slowest {slow} ms, {via}, {size}", m)); } });
  };
  return (
    <section className="glass panel menu" id="menu" aria-label={t("Menu")}>
      <div className="chips" role="group" aria-label={t("Language")}>
        <button lang="id" aria-pressed={lang === "id"} onClick={() => set({ lang: "id" })}>Bahasa Indonesia</button>
        <button lang="en" aria-pressed={lang === "en"} onClick={() => set({ lang: "en" })}>English</button>
      </div>
      <div className="chips">
        <button aria-pressed={music} onClick={() => set({ music: !music })}>{t("Music")}</button>
        <button aria-pressed={!!light} onClick={() => set({ light: !light })}>{t("Light mode")}</button>
        <button disabled={busy} onClick={test}>{t("Speed test")}</button>
      </div>
      {speed && <p role="status" className="speed">{speed}</p>}
      <AccountMenu />
      <InstallMenu />
      {sure
        ? <div className="chips"><button onClick={() => { if (sure === "island") act?.reset(); else act?.newStory(); close(); }} aria-pressed="true">{t(sure === "island" ? "Yes, clear the island" : "Yes, new story")}</button><button onClick={() => setSure(null)}>{t("Never mind")}</button></div>
        : <div className="chips"><button onClick={() => setSure("island")}>{t("Clear my island")}</button><button onClick={() => setSure("story")}>{t("Begin the story again")}</button></div>}
      {sure === "story" && <p>{t("The letter comes again and everyone meets you anew. Your island, coins and bag stay.")}</p>}
      {sure === "island" && <p>{t("Everything you changed goes back. Your story, coins and bag stay. Undo can still bring the island back until you leave.")}</p>}
    </section>
  );
}

type Panel = "build" | "sky" | "menu" | "bag" | "council" | "map" | "crew" | "store" | "port" | "level" | null;
/** On a small screen these cover the button that opened them, so they bring their own way out. */
const TALL = new Set<Panel>(["bag", "council", "crew", "store", "port", "level"]);
export function Hud() {
  const zoom = useStore((s) => s.zoom), ready = useStore((s) => s.ready), setZoom = useStore((s) => s.setZoom), set = useStore((s) => s.set);
  const tool = useStore((s) => s.tool), selected = useStore((s) => s.selected), act = useStore((s) => s.act), prompts = useStore((s) => s.prompts), dialog = useStore((s) => s.dialog), sound = useStore((s) => s.sound), lang = useStore((s) => s.lang), notice = useStore((s) => s.notice), scene = useStore((s) => s.scene), dakon = useStore((s) => s.dakon), harbour = useStore((s) => s.harbour);
  const canUndo = useStore((s) => s.canUndo), canRedo = useStore((s) => s.canRedo);
  const [panel, setPanel] = useState<Panel>(null), [tab, setTab] = useState<Tab>("Nature"), [hint, setHint] = useState(true);
  // On small screens the inventory steps aside once something is picked, so there is room to place it.
  const busy = tool.kind !== "look";
  useEffect(() => {
    if (busy && innerHeight < 860 && innerWidth < 700) setPanel((p) => (p === "build" ? null : p));
    if (busy || selected || prompts.length) setHint(false);
    if (dialog || scene || dakon) setPanel(null);
  }, [busy, tool, selected, prompts, dialog, scene, dakon]);
  useEffect(() => { if (harbour) { setPanel("port"); setHint(false); set({ harbour: false }); } }, [harbour, set]);
  // Nothing of the story opens while somebody is choosing what to build. Escape closes whatever is open.
  useEffect(() => { set({ building: panel === "build" }); if (!panel) return; const key = (e: KeyboardEvent) => { if (e.key === "Escape") setPanel(null); }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, [panel, set]);
  // Subscribing here redraws every text when the language changes.
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const [touch] = useState(() => matchMedia("(pointer: coarse)").matches);
  if (!ready) return <Loading />;
  const open = (p: Panel) => { setPanel(panel === p ? null : p); setHint(false); };
  const Tool = ({ icon, label, on, onClick, controls, disabled }: { icon: IconName; label: string; on?: boolean; onClick: () => void; controls?: string; disabled?: boolean }) =>
    <button aria-label={label} title={label} aria-pressed={on} aria-expanded={controls ? on : undefined} aria-controls={controls} disabled={disabled} onClick={onClick}><Icon name={icon} /></button>;
  return (
    <>
      <SceneCard touch={touch} />
      {dakon && <Dakon />}
      <div className="glass bar zoom" role="group" aria-label={t("Zoom")}>
        <Tool icon="plus" label={t("Zoom in")} disabled={zoom >= MAX_ZOOM} onClick={() => setZoom(zoom + 1)} />
        <Tool icon="minus" label={t("Zoom out")} disabled={zoom <= MIN_ZOOM} onClick={() => setZoom(zoom - 1)} />
        <Tool icon="person" label={t("Go to the villager")} onClick={() => act?.find()} />
      </div>
      {!scene && <MiniMap on={panel === "map"} onClick={() => open("map")} />}
      <div className="corner"><div className="pills"><LevelPill on={panel === "level"} onClick={() => open("level")} /><Purse on={panel === "bag"} onClick={() => open("bag")} /><Welfare on={panel === "council"} onClick={() => open("council")} /><CrewPill on={panel === "crew"} onClick={() => open("crew")} /><StorePill on={panel === "store"} onClick={() => open("store")} /></div>{notice && <p className="glass notice top" role="status">{t(notice)} <button onClick={() => set({ notice: null })}>OK</button></p>}{panel !== "bag" && panel !== "council" && panel !== "crew" && panel !== "store" && panel !== "port" && panel !== "level" && <Aim onClick={() => open("bag")} />}{!panel && <GuestPill onClick={() => open("menu")} />}<ToastLine /></div>
      <div className="hud">
        {dialog ? <DialogBox touch={touch} /> : panel !== "bag" && panel !== "council" && panel !== "map" && panel !== "crew" && panel !== "store" && panel !== "port" && panel !== "level" && <ContextBar />}
        {hint && !panel && <p className="glass hint">{t(touch ? "Tap the ground to walk. People with a speech mark need help." : "Walk with WASD or click the ground. People with a speech mark need help.")}</p>}
        {panel && TALL.has(panel) && <button className="shut" aria-label={t("Close")} title={t("Close")} onClick={() => setPanel(null)}><Icon name="close" /></button>}
        {panel === "bag" && <Bag />}
        {panel === "council" && <Council />}
        {panel === "crew" && <CrewPanel close={() => setPanel(null)} store={() => setPanel("store")} />}
        {panel === "store" && <StorePanel port={() => setPanel("port")} />}
        {panel === "level" && <LevelPanel />}
        {panel === "port" && <HarborPanel crew={() => setPanel("crew")} />}
        {panel === "build" && <BuildPanel tab={tab} setTab={setTab} />}
        {panel === "sky" && <SkyPanel />}
        {panel === "map" && <BigMap close={() => setPanel(null)} />}
        {panel === "menu" && <Menu close={() => setPanel(null)} />}
        <div className="glass bar" role="toolbar" aria-label={t("Island tools")}>
          <Tool icon="house" label={t("Build")} controls="build" on={panel === "build"} onClick={() => open("build")} />
          <Tool icon="eraser" label={t("Eraser")} on={tool.kind === "erase"} onClick={() => { set({ tool: tool.kind === "erase" ? { kind: "look" } : { kind: "erase" }, selected: null }); setPanel(null); }} />
          <Tool icon="undo" label={t("Undo")} disabled={!canUndo} onClick={() => act?.undo()} />
          <Tool icon="redo" label={t("Redo")} disabled={!canRedo} onClick={() => act?.redo()} />
          <i />
          <Tool icon="sun" label={t("Time, weather and season")} controls="sky" on={panel === "sky"} onClick={() => open("sky")} />
          <Tool icon={sound ? "sound" : "mute"} label={t(sound ? "Mute sound" : "Turn sound on")} onClick={() => set({ sound: !sound })} />
          <Tool icon="menu" label={t("Menu")} controls="menu" on={panel === "menu"} onClick={() => open("menu")} />
        </div>
      </div>
    </>
  );
}

