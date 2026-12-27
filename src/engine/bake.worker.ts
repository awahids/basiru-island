import { Terrain } from "../art/terrain";
import { setTile } from "./edits";
import type { World } from "./world";

/** Draws ground pieces off the main thread, from its own copy of the tiles. */
export type Ask =
  | { type: "world"; world: Omit<World, "props"> }
  | { type: "rice"; eaten: Terrain["eaten"]; watered: Terrain["watered"] }
  | { type: "tile"; k: number; mat: number; level: number; fresh: number; shore: boolean }
  | { type: "bake"; key: string; cx: number; cy: number };

let terrain: Terrain | null = null;
self.onmessage = ({ data }: MessageEvent<Ask>) => {
  if (data.type === "world") terrain = new Terrain({ ...data.world, props: new Map() });
  else if (data.type === "rice") Object.assign(terrain!, { eaten: data.eaten, watered: data.watered });
  else if (data.type === "tile") {
    const n = terrain!.world.size;
    setTile(terrain!.world, data.k, data);
    terrain!.touch(data.k % n, Math.floor(data.k / n), data.shore);
  } else {
    const steps = terrain!.bake(data.cx, data.cy);
    for (;;) {
      const r = steps.next();
      if (!r.done) continue;
      const { ground, shore } = r.value;
      self.postMessage({ key: data.key, bake: r.value }, { transfer: [ground.buffer, shore.buffer] as Transferable[] });
      return;
    }
  }
};
