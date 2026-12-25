import { useEffect, useState } from "react";
import { account, guestLeft, guestTick, loggedIn, logout, onEnded, online, refused, send, type Sent } from "../cloud";
import { t } from "../lang";
import { useStore } from "../store";
import { GoogleButton } from "./Gate";

const SEND_EVERY = 20;
/** Counts a guest's time, or keeps the account's save up to date. */
export function useAccount(): void {
  useEffect(() => {
    if (!online) return;
    const { getState: now, setState } = useStore, tell = (s: Sent) => { if (s === "clash") setState({ locked: "clash" }); else setState({ synced: s === "saved" }); };
    if (refused()) setState({ notice: "The login was not finished. Your island is still here." });
    if (!loggedIn()) {
      setState({ guest: Math.ceil(guestLeft() / 60) });
      const i = setInterval(() => {
        // Only time spent on the island counts.
        if (!now().ready || document.hidden || now().locked) return;
        const left = guestTick(1), guest = Math.ceil(left / 60);
        if (guest !== now().guest) setState({ guest, ...(guest === 5 && { notice: "Five minutes left as a guest. Log in from the menu and everything comes along." }) });
        if (!left) setState({ locked: "time" });
      }, 1000);
      return () => clearInterval(i);
    }
    setState({ synced: true });
    const i = setInterval(() => { if (!now().locked) void send().then(tell); }, SEND_EVERY * 1000);
    const hide = () => { if (document.hidden && !now().locked) void send(true).then(tell); };
    document.addEventListener("visibilitychange", hide);
    const off = onEnded(() => setState({ locked: "back" }));
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", hide); off(); };
  }, []);
}

export function GuestPill({ onClick }: { onClick: () => void }) {
  const guest = useStore((s) => s.guest);
  return guest === null ? null : <button className={guest > 5 ? "glass aim" : "glass aim matter"} onClick={onClick}>{t("Guest, {n} min left", { n: guest })}</button>;
}

/** The part of the menu about the save. */
export function AccountMenu() {
  const guest = useStore((s) => s.guest), synced = useStore((s) => s.synced), [state, setState] = useState<"" | "busy" | "failed">("");
  if (synced === null && guest === null) return <p>{t("Your island, story and settings save themselves in this browser.")}</p>;
  if (guest !== null) return <><p>{t("You play as a guest, with {n} minutes left. Log in and your island, coins and story move to your account.", { n: guest })}</p><div className="chips"><GoogleButton /></div></>;
  return <>
    <p>{account()?.email}. {t(synced ? "Your island is saved to your account." : "Not saved to your account yet. It is kept here and sent again soon.")}</p>
    <div className="chips"><button disabled={state === "busy"} onClick={() => { setState("busy"); void logout().then((ok) => { if (!ok) setState("failed"); }); }}>{t("Log out")}</button></div>
    {state === "failed" && <p role="alert" className="warn">{t("Your last changes are not in your account yet, so you are still logged in. Try again when you are connected.")}</p>}
  </>;
}
