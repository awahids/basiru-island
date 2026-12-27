import { useSyncExternalStore } from "react";
import { online } from "../cloud";
import { device, install, offered, onOffer, settled } from "../install";
import { t } from "../lang";

const STEPS = {
  ios: ["Open this page in Safari", "Tap Share, the square with an arrow up. On newer iPhones it is behind the three dots", "Choose \"Add to Home Screen\", and leave \"Open as Web App\" on", "Tap Add, then open Basiru from the home screen"],
  android: ["Open this page in Chrome", "Tap the three dots at the top right", "Choose \"Add to Home screen\", then \"Install\"", "Open Basiru from the home screen"],
  desk: ["Open this page in Chrome or Edge", "Click the install icon at the right end of the address bar", "Choose \"Install\""],
} as const;
/** How the game gets its own icon. Not shown once it has one. */
export function InstallMenu() {
  const offer = useSyncExternalStore(onOffer, offered, () => null), on = device();
  if (settled()) return null;
  return <details className="fold install">
    <summary>{t("Install as an app")}</summary>
    <p>{t("It gets its own icon, fills the screen, and also opens without a connection.")}</p>
    {offer ? <div className="chips"><button className="go" onClick={install}>{t("Install now")}</button></div> : <ol>{STEPS[on].map((s) => <li key={s}>{t(s)}</li>)}</ol>}
    {on === "ios" && online && <p className="tip">{t("Log in first. The app on the home screen does not see the island you played as a guest in Safari.")}</p>}
    {on !== "desk" && <p>{t("It turns with your phone. If it stays upright, turn off the rotation lock of the phone.")}</p>}
  </details>;
}
