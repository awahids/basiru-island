"use client";
import { useEffect, useRef } from "react";
import { Engine } from "../engine/engine";
import { t } from "../lang";
import { useStore } from "../store";
import { useAccount } from "./Account";
import { Gate } from "./Gate";
import { Hud } from "./Hud";

export default function IslandGame() {
  const host = useRef<HTMLDivElement>(null);
  const error = useStore((s) => s.error), light = useStore((s) => s.light), locked = useStore((s) => s.locked);
  useAccount();

  useEffect(() => {
    let gone = false, engine: Engine | null = null, stopPanel: (() => void) | undefined;
    Engine.create(host.current!, useStore, () => gone).then(async (e) => {
      engine = e;
      if (gone) return e?.destroy();
      if (process.env.NODE_ENV === "development" && e) {
        Object.assign(window, { island: e, islandStore: useStore }); // for play tests and the console
        const { openPanel } = await import("./devPanel");
        if (!gone) stopPanel = openPanel();
      }
    }).catch((err: unknown) => {
      if (!gone) useStore.setState({ error: err instanceof Error ? err.message : String(err) });
    });
    return () => { gone = true; stopPanel?.(); engine?.destroy(); engine = null; };
  }, []);

  return (
    <main className={light ? "island light" : "island"}>
      <div ref={host} className="stage" role="img" aria-label="A small pixel-art island with a musala and a cherry tree" />
      {error ? <p className="glass notice" role="alert">{t("The island needs WebGPU or WebGL 2, and this browser could not start either.")} ({error})</p> : locked ? <Gate why={locked} /> : <Hud />}
    </main>
  );
}
