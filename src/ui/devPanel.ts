import { Pane } from "tweakpane";
import { useStore } from "../store";

/** Dev-only tuning. Returns a disposer. */
export function openPanel(): () => void {
  const { wind, clouds } = useStore.getState(), p = { wind, clouds };
  const pane = new Pane({ title: "Tuning", expanded: false });
  pane.addBinding(p, "wind", { min: 0, max: 2, step: 0.05 });
  pane.addBinding(p, "clouds", { min: 0, max: 0.9, step: 0.01 });
  pane.on("change", () => useStore.setState(p));
  return () => pane.dispose();
}
