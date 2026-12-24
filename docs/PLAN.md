# Plan

## Status
- [x] Study references, STYLE.md, PLAN.md
- [x] `/dev/sprites` review route
- [x] Vertical slice, 24×24, revised against the references. **Stopped here for approval.**
- [ ] Terrain 192×192, chunk baking, camera
- [ ] Depth sorting and debug overlay
- [ ] Living world (koi, stream, watermill, birds, butterflies, fireflies, smoke)
- [ ] Items: the rest of the minimum set
- [ ] Inventory and editing
- [ ] Weather. Time and seasons already work
- [ ] Audio
- [ ] Polish and performance

Open question for the owner: build inventory and editing on the small island first, before the big terrain?

## Frame
1. `scene → target`: water shader, baked ground, tufts, shadow sprites, sorted props, petals. Low-res. Red holds a **palette index**, green a shade flag.
2. `target → output`: grade shader. Index → color through a small lookup texture with five rows: graded, one step darker, two steps darker, lamp-lit, half-lit. Bayer chooses the row at soft borders.
3. `output → canvas`: one sprite at integer scale, shifted by the camera's sub-pixel remainder.

Why indices: grading the palette itself gives the graded, palette-true result exactly, with no per-pixel color search. Seasons are a palette swap, so they never re-bake the ground. Shadow sprites add to the green channel; objects drawn later overwrite it.

## Terrain
Tiles are samples. A material's outline is the 0.5 contour of its B-spline interpolation (marching squares with smoother corners) plus a world-space wobble. Every pixel is ray-cast against the resulting heightfield, so cliffs, corners and stairs need no separate tiles and cannot have seams.

## Files
- `src/art/`: pure generators, no DOM. `palette`, `bitmap`, `noise`, `iso` (solid renderer, shadows), `terrain`, `shrine`, `tree`, `decor`, `grass`, and `registry` (every object: name, footprint, designs, frames, lamps, drawing)
- `src/engine/`: `world` (plain JSON data), `atlas` (bakes a sprite the first time its key is used), `shaders` (GLSL + WGSL), `grade` (24 h light), `engine`
- `src/ui/`: React shell, HUD, icons, sprite lab, dev panel. `src/store.ts`: zustand
- `scripts/`: `check.ts` (self-check), `shots.mts` (Playwright), `preview.ts` (art to PPM), `standalone.mjs` (single HTML file)

## Known limits to solve on scale-up
- The ground bakes in one piece on the main thread. Terrain phase: per chunk, in a worker if needed.
- Tufts are one flat layer; planting keeps them clear of props. Sorting phase: per chunk.
- Drop shadows are flat, so one that crosses a cliff edge does not bend down the wall.
- 16 lamps in uniforms. Items phase: a light target.
- Sprites cannot be replaced by PNG files yet; the registry is the hook for it.
- R (rotate) and re-shaded mirrored facings come with editing.
