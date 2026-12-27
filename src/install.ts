/** The browser's own offer to install, kept for the button in the menu. It can come before the game is loaded. */
type Offer = Event & { prompt(): Promise<unknown> };
let offer: Offer | null = null;
const hear = new Set<() => void>(), say = (o: Offer | null) => { offer = o; for (const f of hear) f(); };
if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); say(e as Offer); });
  addEventListener("appinstalled", () => say(null));
}
export const offered = (): Offer | null => offer;
export const onOffer = (f: () => void): (() => void) => { hear.add(f); return () => { hear.delete(f); }; };
/** An offer can be used once. */
export const install = (): void => { void offer?.prompt(); say(null); };
/** Opened from the home screen, or in a page that cannot be installed, such as the one-file build. */
export const settled = (): boolean => !document.querySelector('link[rel="manifest"]') || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || !!(navigator as { standalone?: boolean }).standalone;
/** iPads call themselves Macs. */
export const device = (): "ios" | "android" | "desk" => (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "desk");
/** The game also opens without a connection from now on; see scripts/offline.mjs. */
export function keepOffline(): void {
  if (typeof window === "undefined" || process.env.NODE_ENV !== "production" || !navigator.serviceWorker) return;
  const go = () => { navigator.serviceWorker.register("/sw.js").catch((e: unknown) => console.warn("no offline copy:", e)); };
  // The game itself loads first.
  if (document.readyState === "complete") go(); else addEventListener("load", go);
}
