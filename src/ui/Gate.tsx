"use client";
import { useEffect, useState, type ReactNode } from "react";
import { account, bothSaves, choose, login, open, refused, type Brief, type Opening } from "../cloud";
import { homeLang, setLang, t, type Lang } from "../lang";

/** Shown before the game loads, so nothing here may import the store: it would read the save too early. */
export const Loading = () => <><div className="title"><h1>Basiru Island</h1><p>{t("Today we build yours, tomorrow someone else's")}</p></div><p className="glass notice" role="status">{t("Planting the island")}<b>...</b></p></>;

export function GoogleButton() {
  const [state, setState] = useState<"" | "busy" | "failed">("");
  return <>
    <button className="go" disabled={state === "busy"} onClick={() => { setState("busy"); void login().then((ok) => { if (!ok) setState("failed"); }); }}>{t(state === "busy" ? "One moment..." : "Continue with Google")}</button>
    {state === "failed" && <p role="alert" className="warn">{t("Google could not be reached. Try again in a moment.")}</p>}
  </>;
}
const Card = ({ title, children }: { title: string; children: ReactNode }) =>
  <div className="veil"><section className="scene letter gate" role="dialog" aria-modal="true" aria-label={title}><div><h2>{title}</h2>{children}</div></section></div>;

/** The game waits behind this. */
export function Gate({ why }: { why: "time" | "back" | "clash" | "failed" }) {
  const no = refused() && <p role="alert" className="warn">{t("The login was not finished. Your island is still here.")}</p>;
  if (why === "time") return <Card title={t("Your 30 minutes as a guest are over")}><p>{t("Log in to stay. Your island, your coins and the story come along, exactly as they are now.")}</p>{no}<GoogleButton /></Card>;
  if (why === "back") return <Card title={t("Welcome back")}><p>{t("Your login has ended. Log in as {email} to go on where you were.", { email: account()?.email ?? "" })}</p>{no}<GoogleButton /></Card>;
  return <Card title={t(why === "clash" ? "You also played on another device" : "Your account cannot be reached")}>
    <p>{t(why === "clash" ? "That island is newer than the last one this device knew. Have a look at both and choose which one goes on." : "Nothing is lost: what you did is still in this browser. Check your connection and try again.")}</p>
    <button className="go" onClick={() => location.reload()}>{t(why === "clash" ? "Look at both" : "Try again")}</button></Card>;
}

function Choose({ lang, done }: { lang: Lang; done: (o: Opening) => void }) {
  const [both] = useState(bothSaves), [busy, setBusy] = useState(false);
  const One = ({ which, title, b }: { which: "device" | "account"; title: string; b: Brief }) => (
    <button disabled={busy} onClick={() => { setBusy(true); void choose(which).then((ok) => done(ok ? "play" : "failed")); }}>
      <b>{title}</b>{b.at && <small>{new Date(b.at).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" })}</small>}
      <small>{t("{c} coins, {l} of 4 lights, {n} changes to the island", { c: b.coins, l: b.lights, n: b.changes })}</small>
    </button>);
  return <Card title={t("Two islands, one account")}>
    <p>{t("Your account already has an island, and this browser has another. Which one goes on? The other one will be replaced.")}</p>
    <div className="answers"><One which="account" title={t("The one in my account")} b={both.account} /><One which="device" title={t("The one in this browser")} b={both.device} /></div>
  </Card>;
}

/** Finds out who plays and fetches their save before the game loads. */
export function Boot({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<Opening | null>(null), [lang, setTo] = useState<Lang>("en");
  useEffect(() => {
    let l = homeLang();
    try { l = (JSON.parse(localStorage.getItem("pixel-island-sky") ?? "{}") as { lang?: Lang }).lang ?? l; } catch { /* the browser's language will do */ }
    setLang(l); setTo(l); document.documentElement.lang = l;
    // React runs effects twice in development; the page must only open once.
    void (opening ??= open()).then(setNow);
  }, []);
  if (!now) return <Loading />;
  if (now === "play") return children;
  return now === "choose" ? <Choose lang={lang} done={setNow} /> : <Gate why={now} />;
}
let opening: Promise<Opening> | null = null;
