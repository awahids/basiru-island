"use client";
import { useEffect, useRef, useState } from "react";
import type { Season } from "../art/palette";
import { PRESET_HOURS, type TimeOfDay } from "../engine/grade";
import { MAX_ZOOM, MIN_ZOOM, useStore } from "../store";
import { Icon } from "./icons";

const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];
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
      <label htmlFor="hour">Time</label>
      <input id="hour" ref={input} type="range" min={0} max={23.99} step={0.01} onChange={(e) => set({ hour: Number(e.target.value), passing: false })} />
      <output ref={out} htmlFor="hour" />
    </div>
  );
}

function SkyPanel() {
  const season = useStore((s) => s.season), passing = useStore((s) => s.passing), set = useStore((s) => s.set);
  return (
    <section className="glass panel" id="sky" aria-label="Time and season">
      <TimeSlider />
      <div className="row">
        <span />
        <div className="chips">
          {(Object.keys(PRESET_HOURS) as TimeOfDay[]).map((t) => <button key={t} onClick={() => set({ hour: PRESET_HOURS[t], passing: false })}>{t}</button>)}
          <button className="pass" aria-pressed={passing} onClick={() => set({ passing: !passing })}>Let time pass</button>
        </div>
      </div>
      <div className="row">
        <span id="season">Season</span>
        <div className="chips" role="group" aria-labelledby="season">
          {SEASONS.map((s) => <button key={s} aria-pressed={s === season} onClick={() => set({ season: s })}>{s}</button>)}
        </div>
      </div>
    </section>
  );
}

export function Hud() {
  const zoom = useStore((s) => s.zoom), ready = useStore((s) => s.ready), setZoom = useStore((s) => s.setZoom);
  const [sky, setSky] = useState(true);
  if (!ready) return <Loading />;
  return (
    <div className="hud">
      {sky && <SkyPanel />}
      <div className="glass bar" role="toolbar" aria-label="Island tools">
        <button aria-label="Time and season" aria-expanded={sky} aria-controls="sky" aria-pressed={sky} onClick={() => setSky(!sky)}><Icon name="sun" /></button>
        <i />
        <button aria-label="Zoom out" disabled={zoom <= MIN_ZOOM} onClick={() => setZoom(zoom - 1)}><Icon name="minus" /></button>
        <output aria-label="Zoom">{zoom}x</output>
        <button aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => setZoom(zoom + 1)}><Icon name="plus" /></button>
      </div>
    </div>
  );
}

export const Loading = () => <p className="glass notice" role="status">Planting the island<b>...</b></p>;
