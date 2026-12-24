/** Kept apart so the single-file build can swap in an inlined worker. */
export const makeWorker = (): Worker => new Worker(new URL("./bake.worker.ts", import.meta.url), { type: "module" });
