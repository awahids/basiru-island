# Style guide

Source of truth for the look. If code and this file disagree, fix one of them. Targets are seven reference images, kept out of the repository; layouts and sprites here are our own.

## What the references taught us
| Reference | What we took from it |
| --- | --- |
| `ref-1-closeup` | Grass is calm: broad areas of 4 tones with a narrow dithered border. Tufts are thin light blades on darker grass. Pine pads and tree crowns are shaded in flat horizontal dashes. |
| `ref-2-spring` | Hot-pink sakura against blue-green conifers. Reddish earth paths. Deep teal water with light streaks. |
| `ref-3-summer`, `ref-4-autumn`, `ref-5-winter` | The whole ground changes ramp, not just the trees. Conifers stay green. Bare mountain rock is grey-violet stone, never brown, and its snow stays all year. Winter is lavender-grey, with patchy snow on roofs, rocks and boughs. |
| `ref-6-placing`, `ref-7-village` | Navy-violet roofs, lacquer beams, cream walls, warm pale plaza. Cast shadows are large, blue-teal and about two steps darker. Dark green panels, pixel font, red for "on". |

## Pixels
- One world target texel = one art pixel. On screen it is an integer block of device pixels (`round(zoom × DPR)`). Zoom steps are 1 to 5, and 0.5 where the screen has at least 1.5 device pixels per CSS pixel, so no art pixel is ever dropped. With a mouse the game opens at 1, on touch screens at 2.
- Sprites, camera, particles and cloud drift sit on whole art pixels. Only the final blit is offset by the camera's fraction.
- No runtime rotation, fractional scale, transparency or blur in the world. Motion = swapping frames or whole-pixel offsets.

## Projection
- Tile 32×16 px = 16×16 ground units. `x = a − b`, `y = (a + b) / 2 − z`. One terrace level = 20 px.
- +a runs down-right, +b runs down-left. Isometric lines step exactly 2 px across per 1 px down.

## Palette (`src/art/palette.ts`)
- 80 colors in ramps of 4–6 steps. `npm run check` fails outside 64–80. Neighbouring materials share end steps.
- Shadows lean blue or purple, highlights lean yellow. Nothing is pure black.
- Generators write palette **indices**. Shading means moving along a ramp with `step(color, ±n)`, never multiplying RGB.
- Seasons swap ramps: sakura → foliage → maple → bare branches; grass → summer → dry → snow. The conifer ramp never swaps; in winter it carries snow.

## Light
- One sun, top-left. Tops lightest, left faces middle, right faces darkest.
- Shadows fall right and slightly down: `SUN = { a: 0.72, b: −0.2 }` units per unit of height.
- Cast shadows drop two ramp steps with a checkered rim. On pale surfaces they drop one, so the plaza never gets holes. Overlapping shadows do not add up. Cloud shadows drop one step.
- Where a part passes in front of another, the part behind gets a one-step contact line.

## Clusters
- Shade per cluster, not per pixel. `cell()` picks one tone per patch: 3×2 px for blossom, 7×2 for pine needles, 5×2 for cedar, 8×6 for rock facets.
- `cleanup()` removes pixels with no equal neighbour. Deliberate accents (stray petals, flowers) are added after it.

| Do | Don't |
| --- | --- |
| Crown = ~16 overlapping clumps, each lit by its own normal, front clumps shading the ones behind | One big circle, or a highlight ring following the outline (pillow shading) |
| Cedar = one cone with a light left edge, dark right side and loose horizontal dashes | Even light/dark bands up the tree: it reads as a ladder |
| Roof = tile courses with a dark lower edge and a light upper edge, rafter ends under the eave | Per-pixel roof noise |
| Grass = big calm areas, sparse blade marks, tufts gathered in meadows | Speckle inside an area |
| Cliff = grass lip, dark line, chunky rocks, purple base | A flat brown strip |
| Snow = one patchy sheet per surface, some of the material showing | Cobblestone cells or a full white coat |

## Dithering
Allowed: borders between grass tones, rims of cloud and drop shadows, borders between water depth bands, the edge of lamp light. The pattern is anchored to the world, so it does not crawl while panning.

## UI
Dark green glass (`rgb(24 42 36 / .78)`), Jersey 10 pixel font, 15×15 pixel icons in cream, lacquer red `#c43a30` for anything switched on. Targets are at least 44 px. Works from 360 px wide.

## Southern islands

Same meadow, tufts, flowers and seasons as the first island. What sets them apart is form, not light: on Arunika one dry, grassy hill that can be climbed, on Baramaya craggy peaks over two low terraces (`src/art/peaks.ts`): ridges run down from the top, light on the left, green up to where it gets steep, a crater instead of snow on Baramaya, drifts of golden grass (about half on Arunika, a fifth on Baramaya), palms and mangroves along the shore, stilt houses. Roofs are slate blue or bleached sheet metal with ribs from ridge to eave. The red pier keeps the lacquer of the bridge, with darker planks and light kerbs.

## Ash

- Ash is a palette swap, not an overlay: `ASH_MAP` moves leaves, grass and sand of Baramaya to the greys. Wood, thatch, cloth and lamps keep their colour, so that people and houses carry the scene.
- Under ash the light is noon light, dimmed; lamps burn all day. No birds, no music. Flakes fall slowly and a little sideways, one or two pixels.
- Colour comes back at once, at the last beam.

## Scenes

- Two people who talk stand side by side on the screen, half turned to the viewer. A crowd is a half circle that is open toward the viewer.
- The middle of the picture sits in the part of the screen that the words leave free. Whole art pixels only, also up close.
- Flood water is `paddy`, `water[0]` and streaks of `earth`, with a thin pale edge; mud is `earth` with puddles. It lies flat under everything that stands.
- Things that only scenes use are in `src/art/props.ts`.
- `out` on a shot puts out every lamp; `stars` puts the night sky behind the first person of the cast (`skySprite`, in its own colors).
- Bride and groom are 37 and 38 in `OUTFITS`: red and gold, with a crown. `look: 1` gives a buffalo ribbons.
