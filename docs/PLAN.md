# Plan

## Status
- [x] References, STYLE.md, PLAN.md, `/dev/sprites`, vertical slice
- [x] Large island: 128x128 tiles, 3 terrace levels, river, pond, paddies, villages, about 1150 objects. The brief asks for ~192x192; `SIZE` in `world.ts` is the only hard limit, the layout needs more places first
- [x] Editing: place, scatter, move, rotate, change design, erase, paint ground and water, raise/lower/flatten, undo/redo, autosave, start over
- [x] Time (24 h), four seasons
- [x] Sound effects and a surf/wind bed
- [x] Villager: 8 directions, walks with the keys or to a tapped spot, stairs, bridges, collisions; ring the shrine bell, feed the koi
- [x] Living world: koi, birds that perch and scatter, butterflies, fireflies, smoke, turning watermill
- [x] Weather: auto, clear, rain, snow, windy
- [x] Small goals: fishing (8 kinds by place, hour and rain), rice harvest, four people with requests, coins, four reward items
- [x] Mountain with a peak, lake, waterfalls and stairs to the top; the river starts there
- [x] Boat, Harbor Isle, Quiet Isle, six more people, second part of the story, thunder, waves, stream, birds, automatic seasons
- [x] Pulau Kenawa from an aerial photo: savanna, walkable smooth hill, bent red pier, huts, mangroves, outrigger boats, Pak Salim
- [x] Minimap, and a big map that shows an island or sails to it
- [x] Hired hands (six jobs), a shared store, a forest that tires, six public works in three stages, basiru, days that count while away
- [x] Sumbawa with its real coastline, Tambora and its crater, a road from Poto Tano to Sape: palace on 99 posts, Uma Lengge barns, buffalo race, storing rice, Pak Rahman, Udin and Ina Siti
- [x] Leading the island for a year, council panel, Indonesian and English
- [x] The place grows from hamlet to village to harbour town: room for 12 and 16 hands, Laila and Pak Daeng, berugak and town gate. Jobs have three levels of skill
- [x] Congklak with Old Jiro, who gets better as he loses
- [ ] A festival each season, with congklak, tops, kites and the buffalo race
- [x] Accounts: 30 minutes as a guest, Google login through Supabase, one save per account across devices
- [ ] More items: torch, garden light, lantern string, gravel, stepping stones
- [ ] Stairs as something players can place (only seeded flights exist)
- [ ] Resize handles for buildings (generators already take sizes)
- [ ] Sort-order debug overlay, screenshot button, export/import
- [x] Season, hour, weather, position and settings survive a reload; generated music; speed test and light mode; main story up to the first answer
- [ ] Measure 60 fps on a real laptop and phone (Menu, Speed test), and 10 minutes of memory

## Frame
0. `shore → shoreMap`: distance-to-land pieces for what is on screen, read by the water shader.
1. `scene → target`: water shader, baked ground, tufts, shadow sprites, footprint marks, sorted props, petals. Low-res. Red holds a **palette index**, green a shade flag, blue an editing tint.
2. `target → output`: grade shader. Index → color through a small lookup texture with eight rows: graded, one step darker, two steps darker, lamp-lit, half-lit, fits, blocked, selected. Bayer chooses the row at soft borders.
3. `output → canvas`: one sprite at integer scale, shifted by the camera's sub-pixel remainder.

Why indices: grading the palette itself gives the graded, palette-true result exactly, with no per-pixel color search. Seasons are a palette swap, so they never re-bake the ground. Shadow sprites add to the green channel; objects drawn later overwrite it.

## Terrain
Tiles are samples. A material's outline is the 0.5 contour of its B-spline interpolation (marching squares with smoother corners) plus a world-space wobble. Every pixel is ray-cast against the resulting heightfield, so cliffs, corners and stairs need no separate tiles and cannot have seams.

Ground is baked in 256x256 px pieces of the screen plane (`Terrain.bake`), by up to four workers, nearest first. Heightfield and shore distances are sampled lazily in pages. An edit drops only the pages around it and marks the touched pieces; the old picture stays until the new one is ready.

## Mountain and river
- `raiseMountain` in `world.ts` runs after the first island is built, so old object numbers stay. Levels 4 to 9 exist only there; players can shape land up to 3. Its tiles, the river on it and the peak cannot be edited.
- Water tiles may have a level. Where a higher water tile meets a drop, the wall is a waterfall: the bake writes 255 into the shore map's blue channel (128 for boiling water below) and the water shader draws it.
- The river runs from a spring near the top through a lake on the ledge, over three falls, to the old stream. `npm run check` follows it downhill to the sea.
- Stairs of any length: every step is 4 px high and 4 units deep.
- Saves from before the mountain: ground edits inside its outline are dropped, and things that stood there move to the nearest open grass.

## Village and congklak
- `village.ts`: what a rank asks for (public works, favours, welfare). `crew.rank` only goes up. The engine looks twice a second and tells it as a scene when nothing else is going on.
- Skill counts days worked per job, not per person, so letting someone go loses nothing. `rateOf` in `crew.ts` is the only place that knows what a hand gets done; the panel shows the same number.
- An item with `rank` is locked in Build until the place has become that.
- `dakon.ts` is pure rules: cells in sowing order, relay sowing, taking across, and three strengths of opponent. `Dakon.tsx` plays the steps back. `npm run check` plays 360 games.

## Accounts
- `src/cloud.ts` runs before the store loads, because the store reads the save as it loads. `Gate.tsx` shows what stands in the way; it must not import the store either.
- One row per player with a counter `rev`. A save is only accepted on top of the `rev` it was made from, so a second device cannot be overwritten unseen; the player chooses between the two.
- Every change still goes to localStorage first and to the account every 20 seconds and when the page is hidden. Offline play goes on and is sent later.
- The storage keys keep their old name `pixel-island*`, so older saves still load.
- `dist/index.html` is built without accounts.

## Sorting
Small objects sort by the ground depth of their center. Anything with a footprint over 9 units is cut into 8 px strips, and each strip sorts by the wall it shows, so a lantern beside a house is right on every side.

## Editing
An `Edit` is one before/after pair for a tile or an object. A command is a list of them: one click, stroke or drag. Undo writes the `before` side, redo the `after` side. Saves store only the difference from the seeded island; a damaged save is refused whole.

## Villager and life
- `walker.ts` knows only a `Ground` interface. Steps of one unit slide along walls; a rise over 5.5 px stops them, so stairs work and cliffs do not. Tapping plans with A* over half-tile cells. Whatever changes the ground calls `checkFooting`, which moves them to the nearest free spot.
- The camera locks to the villager's whole pixels while following. Dragging the view lets go.
- Objects in front of the villager are drawn with every other pixel missing.
- The bridge is two layers, floor and near railing, so someone can be between them.
- `life.ts` runs on the 12 Hz beat from fixed pools. `weather.ts` eases rain, snow and wind; the grade, wind field, clouds and sound read it.
- Object ids under 1,000,000 come from `firstWorld` and are named in saves. `npm run check` fails if they shift. New seeded things go in `enrich`.

## Small goals
- `story.ts` is pure state plus rules: requests, progress, hand-in, sale, what bites. `npm run check` tests it. It saves under its own key, so an old island save still loads and Start over keeps coins.
- Written requests come first (3 or 4 each), then small deliveries drawn from a hash, without end.
- "Near home" counts only things the player added, read from the island each time, so nothing is tracked twice.
- Harvested rice is the `fresh` flag on a paddy tile. Only ripe (autumn) fields are cut; all grow back when autumn ends and at midnight.
- `price` in the registry is what locks an item. Requests never ask for a priced item.

## Main story
Premise: grandmother Sayo took the morning boat to see the other side of the sea. Her lantern burns an answer, not oil: why do you get up in the morning?
- `tale.ts` holds all words and rules. Steps: 0 letter, 1 find Yuki, 2 earn four lights (two favours each), 3 light the lantern in the evening, 4 live with the answer.
- Four sides of one question: Haru what you love, Jiro what you do well, Yuki what others need, Mika what keeps you.
- The answer (`REASONS`) sets a long-term aim with three goals. Each brings a postcard and coins. The answer can be changed at the lantern at any time.
- The lantern is a placed object with the fixed id -2, outside the saved island: it cannot be moved, removed or sold, and it takes the nearest free ground if something was built there.
- Second part (`tale.chapter`): 1 mountain top and the notebook, 2 the boat, 3 and 4 Harbor Isle, 5 and 6 Quiet Isle and Isamu, 7 reunion, 8 Sayo is home. Sayo and her brother each lit a lantern every night. He lost his sight and thought she had stopped; she thought he was still angry. Three ways to tell him change what is said later.
- `talkScene` decides who has something to say; `isHere` keeps Sayo away until the second lantern burns. Postcards wait during chapters 5 to 7.
- Hooks for later: Ren's song, Goro's blank corner of the chart, what the brother and sister do with the evenings.

## Music
`music.ts` is pure: bar number + mood (hour, season, rain) in, notes out. Bright five-note scale by day in spring and summer, darker one at night, in autumn and winter. `Sound.score` keeps one bar ahead of the clock.

## Leading the island
- `rule.ts` holds the year as leader: scenes with answers, four measures (food, treasury, joy, nature), consequences that arrive with a later scene, crises, and the vote. It is pure; `npm run check` plays more than a hundred thousand combinations and expects all four endings.
- Yuki offers the seal after the first light. A scene comes from a person (they get a mark, and the corner says whom to see) or by itself (storm, morning after, night at the granary), and then only on the home island. `chain` scenes follow at once.
- The world keeps step: season, hour, storm, new buildings (`raise` in the engine), and Aoi, who lives on the island only if she was let in.
- After the vote play goes on. Losing is not the end: another year can be led from the council panel.

## Two languages
- English in the code is the key; `id.ts` has the Indonesian, or `L(en, id)` sets both side by side. `t()` gives the text in the chosen language. The check fails on any text without Indonesian.
- The first language follows the browser; the menu switches it.

## Sea and boat
- The first island is made on a 128x128 map (object numbers depend on it) and then laid into a 192x192 sea by `archipelago`. Saves name their map size, so old ones are read and moved over.
- Sailing swaps the villager's ground for `makeSea`, which knows salt water with room for the hull. Everything else (keys, planning, camera, fishing) stays the same.
- At sea the last pier is saved as the position, because that is where the boat will be.

## Sky and sound
- Seasons follow each other every 8 minutes of play unless one is picked by hand. Lightning comes while it pours; the flash brightens the palette, the bolt is a self-lit sprite, thunder is later and duller the farther it is. No flash with reduced motion.
- `listenAround` measures the way to salt and running water twice a second; `Sound.ambient` turns that into waves and stream, and lets birds call by hour, season and rain.

## Files
- `src/art/`: pure generators, no DOM. `palette`, `bitmap`, `noise`, `iso` (solids, turning, roofs, shadows), `terrain`, `shrine`, `house`, `tree`, `decor`, `works` (bridge, mill, lilies), `critters`, `fish`, `rewards`, `grass`, and `registry` (every object)
- `src/engine/`: `world` (seeded island), `edits` (commands, save), `chunks` + `bake.worker` + `makeWorker` (streaming), `atlas`, `shaders` (GLSL + WGSL), `grade` (24 h light), `sound`, `walker`, `story`, `tale`, `music`, `life`, `weather`, `engine`
- `src/ui/`: React shell, HUD, icons, thumbnails, sprite lab, dev panel. `src/store.ts`: zustand
- `scripts/`: `check.ts`, `shots.mts` (Playwright), `preview.ts`, `standalone.mjs` (single HTML file)

## Known limits
- Objects cannot stand where rising ground just in front would hide their feet; the ghost turns red there.
- Tufts are one flat layer under all objects.
- Drop shadows are flat, so one that crosses a cliff edge does not bend down the wall.
- 24 lamps at once, the nearest ones.
- Sprites cannot be replaced by PNG files yet; the registry is the hook for it.

## Arunika (shape after Pulau Kenawa)

- Traced from a photo of the real island: `spot(px, py)` in `world.ts` turns photo pixels into tiles (1.7 art px per photo px). Shore, huts, trees, trails and pier are lists of such points.
- The hill: see "Mountains in the south". The ground there cannot be edited.
- Both southern islands share the meadow of the first one: `Mat.Savanna` is painted with `grass()`, tufts and flowers, with drifts of gold (`dry`) that stay gold in winter. They have the same seasons, snow and plants (objects from 7,000,000), so all islands read as one world. `isWarm` only makes their shore a little shallower.
- Plants added later make room on load for what a player had built there.
- The red pier is one object (`jetty`); its walkable deck is the distance to the `JETTY` line. New seeded objects count from 4,000,000, because players' own things in older saves start right after the 3,000,000 block.

## Baramaya (shape after Sumbawa)

- In the game the two islands carry invented names; the real ones appear only here, as the source of the shapes.

- `COAST` in `world.ts` is the real shore of Sumbawa, Moyo and Sangeang from Natural Earth 10m (public domain), simplified to 0.008 degrees; `geo(lon, lat)` places things: 45 map pixels per degree, about 2.5 km per tile, north up on the screen. The sea grew from 192 to 272 tiles for it.
- Changed on purpose: Bima Bay is wider so that a boat fits, Moyo sits two tiles west, Sangeang is half as big again, the arm south of Waworada Bay is widened to hold together. Kenawa keeps its own, much larger scale. Buildings are symbols, not to scale.
- Things stand near their real places: palace in Sumbawa Besar, race field near Taliwang, barns at Wawo by Bima, pier at Poto Tano, Tambora on its peninsula.
- Saves of 192 tiles load into the bigger sea; edits on the short-lived oval island are dropped, and a villager left in the sea wakes at the boat.
- Sources for the buildings: Istana Dalam Loka (1885, twin halls, 99 posts), Uma Lengge of Wawo (thatched barns on four posts), Barapan Kebo (a rider between two yoked buffalo in a flooded field, aiming for the saka). Everyday life only: no rites or spells are shown.
- `lokaSolids` really draws 99 posts. `Mat.Mud` is the race field; nobody can build on or repaint it.
- The race is `Engine.team`: the pair runs along +a by itself, the player nudges it up or down (buttons, arrow keys, or tapping above and below). Simulated 4,000 times: never hits without steering, about 9 in 10 with quick reactions, 7 in 10 with slow ones. 30 coins for the middle, 15 for a touch.
- Storing five bundles in a barn pays 15 coins, half as much again as selling them.
- Seeded objects count from 6,000,000.

## Hired hands and public works

- Rules live in `src/engine/crew.ts`, pure and simulated in `npm run check`. A day is 60 s while the page is open and no scene is shown; up to 5 days count while it is closed.
- Nobody is ever harmed: whoever has no food, no pay or nothing to do rests for free. Fishers and farmers eat what they bring, so the store can always recover.
- `workday()` is also the forecast in the panel, so what it says is what happens.
- Public works are ordinary props with `work: true`; their design is the building stage from `story.crew.works`, never the saved variant. One of each. Removing one keeps the progress; the effect counts only while it stands.
- The forest is a number, and the drawn trees follow it: each woodcutter fells one real tree a day near the village, two days of stone break one rock, and planters replant stumps. `Crew.cut` holds the day by object id; `guiseOf` says what is drawn (stump, sapling, rubble) until day 8. The object itself stays, so nothing enters undo. Two in three trees always stand.
- The day also passes without any hands, so that things grow back.
- Tools: a hand works only with a tool of its job (`TOOLS`). After 25 days one is mended from the store; it breaks after as long again without wood and stone. Hands from older saves bring theirs.
- The player's own axe and pickaxe (`kit`): none (twigs and pebbles by hand, once a day from each), stone (six blows), iron (three). A felled tree or broken rock gives 3 and takes 1 from the forest.
- Costs (`COSTS`): everything built takes wood and stone from the shared store; plants, paths and shaping are free. `pay()` charges the difference of an edit, so undo, redo, moving and taking away always balance. Seeded objects are worth nothing, and what was cut is used up.
- Shaping: lowering the lowest ground makes water, raising water fills it. Bushes, flowers and stumps are dug up in the same stroke. Everything that is refused says why.
- Basiru is the custom of mutual help in Sumbawa (University of Mataram papers). Calling the neighbours costs food, not coins.
- With four hands, 5 extra coins a day and a daily basiru all six works stand after about 98 days.

## The ash year (third part of the story)

- The whole script, both languages, is in `src/engine/ash.ts`, next to its rules: `STEPS` is the order, `turn()` the only way forward, `whereIs()` who stands where. `npm run check` walks every path to the end and prints how many there are.
- It begins at home after grandmother is back (chapter 8) and the first year of leading is over, whatever its ending. Saves from before it load at `calm`.
- What ties the islands: Baramaya sent fourteen families away in an older ash year, with the sixth rice barn taken apart in the hold. Home is built from it. Salim and Isamu kept the light, Rahman the book, Siti the rice trough.
- Scenes that nobody brings come from `Engine.stepAsh`, read from the saved story twice a second, so a reload resumes them. The council, the elections, new ranks and the turning of the seasons wait while `ashOn`.
- Seven answers are remembered and spoken of later (`Ash.picks`). None can fail the story.
- The crossing is steered by ear: `pound()` sounds the trough by distance and side, Isamu says the direction in words, so it also works without sound. `lead()` follows open water, so that nobody is steered onto an island. The keel lands by itself 13 tiles out.
- Rice is cut only in autumn; for Nami's pot fish can stand in for it, or a player without rice would be stuck in winter.
- People are counted, not written down: `souls()` is forty-one, plus the refugees that were let in, plus Laila and Daeng; `both()` adds the sixty-three of Baramaya. `words()` spells the number out.
- `ash:wax` (why Goro sends no loan letters this time) comes before `ash:goro` and remembers what was answered to his loan. `ash:riku` plays once at the pier of Baramaya before everyone gathers, only if not all boats were taken in: Riku with Aoi's unread letters, or Aoi herself if they were sent away.
- Naya speaks about the seal the way the leading story ended: kept, given back, or sawn into seven.
- The sixth barn is a prop of the story (id -4, `sixthBarn`, six stages); it is not an edit of the player's and cannot be built.
- The distant model is the eruption of Tambora in 1815, which the game does not name. Loss is spoken of, never shown.

## Daily life and animals

- `src/engine/daily.ts` holds the hours (`duty()`) and where they are spent (`PLACE`, best place first). A day of the clock is 480 s; the hours of sleep pass twice as fast. The clock runs by default.
- The shared store only fills in working hours, faster by `BUSY`, so that a whole day brings in what it did before. With the clock standing still at night nobody works, and the panel says so.
- Hands go home and are not drawn at night. People with names stay where they can be found; whoever has something to tell does not leave for lunch.
- Out of sight nobody walks: they are simply at the next place. In view they do walk.
- `src/engine/herd.ts`: a buffalo is still an object the player owns and moves in build mode; otherwise a walking animal is drawn in its place. Wild animals think only in view. Hunting is the number `crew.game`, like the forest; the chase is only the picture of it. No blood, no arrow.
- One hunter can go on forever, two or more empty the woods.
- Seeded objects of this part count from 8,000,000.
- Making room for later additions once deleted the player's own things on reload when two stood within three tiles of each other. Only seeded objects may ever be removed there (`edits.ts`, with a check).

## A Muslim-friendly island

- The fox statue is a jar of water for washing; its item id stays `fox`, or old saves would not load. The shrine lost its bell; the drum (bedug) belongs to the musala.
- Nothing is wagered: Jiro gives a present to whoever wins at congklak and takes nothing from whoever loses.
- No luck charms, no alcohol, no pork, no call to prayer played as a sound effect. Game is slaughtered the halal way.

## Shrine and musala, and four seasons (fourth part)

- Keepers go with their building when the player moves or turns it (`postBy`): Pak Hamid and Naya with the musala, Yuki with the shrine. Favours "near" it count from the new place. Without the building they return to where it stood at first, so Yuki keeps the old lantern company.
- Both stand on the first island: the old shrine with Yuki, and the musala with Pak Hamid (`MUSALA_AT`), a building of its own (`musalaSolids`). The drum hangs there. The shrine has no bell.
- `src/engine/four.ts` holds the script in both languages and its rules: `FOUR` the order, `cue()` what moves each step on, `fourTurn()` the only way forward, `fourWhere()` where people gather. Checked end to end for every answer.
- It begins 40 s after the ash year is over, at home, in the morning. Each story starts in its season: the first teacher (spring), the last deer (summer), a wedding between two islands (autumn), the month of fasting and the feast (winter into spring).
- The threads: Samsu, who fears the dark, sees the new moon because he waits until it is dark enough. The rice of the ash year is what the deer eats, and the bride's gift. Baramaya's book gets a new line.
- `fasting()` changes the hours (`duty(..., fast)`): grown-ups rest at noon, everybody eats together at dusk outside the musala, children may eat by day. Nobody has to fast; Kenji does not.
- What is decided about the woods is a real rule: `crew.hold`, the number of animals below which nobody hunts.
- Faith is shown by what people do for each other. Verses and sayings are paraphrased and kept short, no prayer is acted out, and no call to prayer is played.
- Every release that seeds objects starts a new block of a million: player ids count on from the end of the last one.

## The years after (fifth part)
- `years.ts` holds 27 scenes, one per step: a year of guests (whose beach is it?), a year without rain, a year to hand the island on, then one small scene each spring. Same shape as `four.ts`: `yearCue` says what moves a step on, `yearTurn` what it leaves. No scene comes twice, and `yearOf` only goes forward; once all is told it still counts each spring.
- Leading for another term is gone: it repeated the same year. Saves that were in a second term have it behind them.
- `drought` swaps the palette (`DROUGHT_MAP`) from the first dry morning until the cloud.
- `Shot.dry`, and the props `rope`, `tent` and `wash`, exist only for these scenes.

## Goro's inn
- `inn` is a gift item: it comes with the story (`innOf`), can be moved but not built or taken down. Staked out after the choice, half up after the flood, open from the scene `opening`. Red and tiled if he got his way, timber and thatch on the island's terms. The plot is cleared for good, and the trees around it are felled and grow back.
- Saves from before had a farmhouse there; `tendInn(true)` puts the inn in its place on load.

## Houses, roads and the store
- `ROOMS`: beach hut 2, farmhouse 4, workers' lodge 8. One old house (id 33) is theirs from the start; the villagers' own do not count. `MOST` caps the hands by rank: 8, 16, 24. Hands sleep at their own house (`homeOfHand`). Nobody is sent away if a save has more hands than beds.
- `isHouse` and `OPEN`: no house on a path or in a paddy. `clearRoads` moves those from older saves to the nearest free ground on load. The seeded road goes round farmhouse 31.
- `stock.ts`: a box for each good, with how much came from the hands, the player and the market. `tell(story, origin)` settles it, so no other code has to know. `BUY` is always above the best selling price; `npm run check` holds that.

## Accounts without limits
- `basiru_saves.free`, set by hand in SQL, never in the code: `update basiru_saves set free = true where user_id = ...`. `cloud.free()` reads it at login and keeps it for play without a connection. The save itself is not touched, so it survives starting the story over.
- The purse then always holds `RICH`, and `mayHire` has no limit but `CROWD` (999 for each job, the most a save may hold). A hired hand brings a tool. Food is still eaten and tools still wear. `SEEN` (24 for each job) are drawn; the rest count, but are not seen.
- A save the game does not understand is put aside under `pixel-island-story-refused` before a new story begins.

## Ways and homes
- `Walker.goTo(..., keep)`: everybody but the player keeps to paths, squares, bridges and stairs (`Ground.road`) if one comes within `LEADS` of where they are going; a step beside it counts `OFF` times. If none does, or the way is too long to look for, they go as they like. Paths the player paints count at once.
- Hands sleep only in the houses for hands, never at the villagers'. With more hands than beds (accounts without limits) the houses fill a second time, so all take their share: the label says 28/8.
- `Ground.plan` is remembered for two seconds, because dozens set out together when a day ends.

## Being on time
- Noon lasts twenty seconds of play, so `send(..., within)` sets the pace by the length of the way, up to `HURRY`. Work, home and strolling keep their own pace.
- Whoever is stopped halfway tries again three times (`Folk.lost`), from the second time on from a free spot nearby. Before, they stood there until the next thing to do.
- Residents on their way somewhere greet the player for 2.5 seconds and go on (`Person.met`). Before, a player on the stairs held up everybody.
- The musala blocks the only old stairs up the western hill, so `seededWorld` adds a second flight at 38.5, 73.9. The eating house stands a step further down, so that the stairs behind it are free; `anchors` still knows its first place, because the scenes were set there.

## Goods for the other islands
- `trade.ts` holds the rules. Goods are wood, stone and food out of the shared store, 10, 20 or 30 in a boat. One sailor with one boat takes one island at a time (`ashore`); two islands at once need two sailors.
- A trip is loading, out, unloading, back. It is written down once, with its times, and everything else follows from the clock (`whereIs`, `advance`), so boats also sail while the page is closed. `stepTrade` looks once a second.
- Times come from the length of the real way over the sea (`WAY`), the load, the weather at departure, the sailors' skill (one point a trip) and the lighthouse: about 45 seconds to Harbor Isle and two minutes to Baramaya, that is two and six hours of the island's day.
- Freight is paid at departure. The island pays what our market asks (`BUY`), and the sailor brings it home. So bought goods only lose the freight, and a full boat of our own always earns more than selling at home without a market hall; `npm run check` holds both.
- Every island uses up its stock (`USES`), each in its own way, and has room for `HOLDS`. Quiet Isle needs the chart, Baramaya is closed under ash.
- The harbour stands at the end of the road through the fields (`PORT_AT`, `PORT_PIER`, `BERTHS`), cannot be moved, and is not one of `piers`: the player's boat does not land there. What a player had put on that spot moves aside on load (`clearRoads`).
- `sailor` is a job like the others, except that no wage or food is taken by the day, and nobody can be let go while at sea.

## Levels
- `level.ts`: points are counted from what is already in the save (`points`), never handed out, so islands from before have theirs at once and nothing can be counted twice. `story.level` is the highest level told; it never falls, also not with a new story. `stepLevel` announces one level at a time, when nothing else is going on.
- `JOBS_AT`, `WORKS_AT` and `ITEMS_AT` say what opens where; what is not listed is open from the start. Nothing a neighbour asks for may be listed (`npm run check`). What is owned, begun or already hired stays (`needs`). Accounts without limits skip levels.
- The rank (hamlet, village, harbour town) stays what it was: it says how many hands find work. The level says which.

## Night, rain and rest
- Residents go into the nearest of `ROOFS` at night (`Person.inside`) on every island. Only a piece of the story keeps somebody outside; greetings, offers and favours wait until morning.
- `wet`: whoever is not at work stands under the nearest `EAVES` until the rain is over. Work goes on, or a rainy sky set by the player would stop the island.
- `idle(job)` is the one rule for who has nothing to do. `workday` pays by it, and `resting` shows it: those hands stand in front of their house with a sleep sign.
- Without a place for a duty (taken down, or none on that island) people do it at home. `PLACE_AWAY` and `placeOf` find places on the other islands.

## The stage: every scene is seen as well as read

- Pictures are written for the island as it is at first. `Engine.onSite` then moves them: a place within 5 tiles of a building belongs to it (`anchors`), and goes along when the player moves or turns it (`relocate`), on the level of the building. A building that was taken away is replaced by the nearest one of its kind the player put up; without one the scene stays. The old lantern goes with the shrine, and so do the homes of everybody who lives beside a building.
- If the player has built or dug where a scene is played, it steps aside to the nearest ground where the fewest people would stand in a wall or in the water. Scenes with boats, the dam or a wide view stay at the shore and the river; a flood scene follows its house only inside the flood plain.
- `src/engine/stage.ts` holds one picture for every page of every scene: where the camera looks, who stands or walks there, boats, things, small lights, hour, sky, ash, and how far the river has come. It is data only. `npm run check` walks all scenes with many different answers and fails if a page has no picture or somebody stands in the sea.
- `src/engine/theatre.ts` plays a picture: its people are extras, the real ones step aside meanwhile. Nothing on the stage is saved. Things on it have ids below -99.
- `src/engine/flood.ts` is the flood: the way water has to run from the river to every tile of the low fields, with the dam and without it, and one picture of brown water drawn from that. The same picture draws the mud afterwards.
- `traces()` is what a story leaves behind between scenes: mud, the broken dam and driftwood until the matter of the missing rice is settled; ribbons on the trees while the council thinks about the inn.
- What happened long ago or elsewhere is paler (`memory`). Loss is still only spoken of: nobody is hurt or carried off in any picture.
- Trees in front of people disappear for as long as the picture lasts; houses only become see-through.
- `src/engine/reel.ts` lists the moments that can be watched again from the journal. A button there opens all of them, to look them over. Watching again changes nothing.
- Some lines are only there for some players (Laila from rank 1, Daeng from rank 2, one line each for Hamid and Ren). They have a picture of their own in `EXTRA`, by scene and speaker, so the pictures of the other pages do not shift.
- A new scene needs: its pages, a picture for each page in `stage.ts`, and a line in `reel.ts` if it is worth seeing twice.

## After the audit

- `src/engine/script.ts` holds what every part of the story is written with: `p`, `ask` and `one`. `one` notes every answer a scene has no line for, and `npm run check` fails on them.
- The council's food and treasury are its own, apart from the store and the player's coins. When they run out and the player has enough, the scene asks for it: ten food from the store or fifty coins. Nobody has to give.
- Leading the island, the ash year, the four seasons and the years after each count for six steps in the level, a little at a time (`level.ts`).
- Looking for ways (`Walker.goTo`) keeps its notes in arrays that are used again, and what was learnt about the ground stays until something is built or dug (`Engine.touched`). One frame spends about 5 ms on it (`THINK`); whoever is left over sets out in the next.
- No cargo boat leaves while it is dark under the ash.
- Panels that cover their own button on small screens have a close button (`TALL` in `Hud.tsx`).

## After the play test of 26 December

- The boat may be bought before the notebook asks for one: that step is then skipped, also in saves that were stuck at it (`loadStory`).
- `Engine.awaited()` is the season the next scene plays in (`ruleSeason`, `fourSeason`, `yearSeason`). Seasons do not change by themselves beyond it, so a story never has to go back.
- Rice grows again with a new day, or when autumn ends by itself. Choosing a season by hand does not make it ripe. What was put up for a favour cannot be taken back with Undo.
- The first tap on a building walks there, the second picks it up. E talks before anything else, except for what the person nearby is waiting for.
- Red dots on the map are people with something of the story to tell (`Whereabouts.wanted`); the line "A matter waits" moves the view to them.
- Quiet Isle lies in haze until the player has Goro's chart (`Climate.mist`).
- Ground pictures are used again and not destroyed (`Chunks.spare`): PixiJS warns about each one that a shader still knows.
- `supabase/migrations/20261226120000_basiru_free_locked.sql` keeps players from writing the `free` column. It has to be run once on the project.
- Texts that are put together while the game runs are listed in `scripts/check.ts`; a search for unused translations does not find them.

## Ash in any season

- What lies on the ground is `Engine.cover`: ash on every island while it falls (`gloom` 1), on Baramaya until the barn stands, and in a picture of the stage when it has `ash` of 0.7 or more or says `grey`. It does not depend on the season.
- A picture with ash in it brings its own weather at once (`Climate.snap`); no rain or snow is left over from outside.
- A scene that is watched again plays in the season it belongs to (`seasonOf` in `reel.ts`), and the island goes back afterwards.
- The wall of ash over the sea is `wall` on a shot, drawn from `wallSprite`.
- Boats that carry the rice show it (`load` on a boat of the stage, `ash.load` on the player's own).
- Buffalo keep off the race course (`onCourse` in `herd.ts`).

## The ash year, looked at once more

- Baramaya stays grey until the player is home again (`grey`), so that the first green between the stones means something. `sprouts` on a shot draws it in its own color, whatever lies on the ground.
- People are drawn in colors ash leaves alone (`IN_ASH`, `Engine.figure`); in their own ones some could not be told from the ground.
- `busy` is what somebody says in hard times instead of asking for a favour, `hard` picks the `ash` line of the council's voices, `lame` keeps Udin sitting until spring, and `smokes` is how long the column stands over the mountain (`drawPlume`).
- Escape skips a scene only when it is pressed twice within three seconds (`leaving`).
- A red sign is a piece of the story, also while somebody waits for something to be brought (`awaits`).
- After a cast the key stays with the fish until the player walks away, and does nothing for a second (`angler`, `dry`).
- `npm run check` fails if a boat of the stage begins or ends on land.

## Four seasons, looked at once more

- While the story only waits, the goal says for what: `later` in `script.ts`, used by `fourAim` and `yearAim`. It is never empty before the last page.
- `WOODS` is the clearing where the last deer lives and is seen; `EATEN` are the 19 rows she took, which stay gone until the woods have a law (`Terrain.eaten`, also told to the bake workers).
- Seven deer: the doe, her fawn, and five from behind the mountain. Only the first two are about until the evening at the field.
- Whoever has a piece of the story stands still (`tells`). A tap on somebody makes them wait and speaks to them on arrival (`called`). There is no race while Udin has something to say.
- The map marks places too (`fourSpot`), and at sea the whole picture of an island leads there. On a long course the boat is twice as fast.
- A full store says of what, and food that no longer fits goes to the families.

## An app on the home screen

- `public/manifest.webmanifest`, `src/install.ts` (the browser's offer, which device, service worker) and `src/ui/Install.tsx` (steps in the menu). Orientation is `any`: iOS ignores it, and Android then follows the phone.
- `out/sw.js` is written after the build, with every hashed file. The page itself comes from the network first, so a deploy shows at once; the kept copy is only for when there is no connection. Nothing from Supabase is kept.
- It answers with a copy of the kept file (`new Response`), or the bake workers lose the settings in their address.
- A phone on its side gets low, wide words (`@media (max-height: 480px)`).

## Screen, menu and versions

- Below: Build, Bag, Island, Time, Menu (`Hud.tsx`), in reach of the thumb and with their names. What can be done here stands right above it, or bottom right on a phone on its side. Top left how the island is doing and the goal, top right the small map; nothing lies over it.
- One sheet for all panels (`.sheet`): name or tabs, a way out, a body that scrolls. `STORY` and `ISLE` say which panels share one. A new panel needs an id in `Panel`, a tab or a title, and its content.
- `building` in the store is the whole time between Build and Done. The bar changes, the story waits.
- Nothing to tap is smaller than 44 pixels.
- A new version: `package.json`, `CHANGELOG.md`, two to five lines in `src/news.ts`. `npm run check` compares them. The dot on Menu shows until the news were opened (`basiru-news`); an open page asks `version.txt` now and then (`watchVersion`).

## The dry year can be seen

- `LOW` in `years.ts` is how far rivers, the lake and the pond draw back; `Engine.low` moves there and back slowly, and the water shaders (`uLow`, `uBed`, `uCrack`, the same in GLSL and WGSL) draw the bed. The ground itself does not change, so nobody walks there.
- `WATERED` is the one field with river water (`Terrain.watered`, also told to the bake workers), unless the wells were given it. The mill stands still and no koi are seen while the water is low.

## Mountains in the south

- `terrace` in `world.ts` runs last. The islands are still sown by the old smooth cones (`hillAt`), so every seeded object keeps its number; then the cones become levels, one flight of stairs each where there is room, and only plants that would hang over an edge go. New plants count from 11 million.
- A stack of terraces alone looked like a tower. So the ground has two low steps at most and the mountain is one sprite on top (`src/art/peaks.ts`, items `volcano`, `crag`): a raised surface with ridges, drawn once. `isPeak` keeps old saves from removing it.
- The hill of Arunika is ground, not a sprite, so that people walk up: `HILL` and `hillAt` in `world.ts`, measured in the traced photo (summit over photo pixel 219,116, foot 165 to 296, a second top at 252,124). `Terrain.rise` tells the ray caster which tiles it touches; `hillside` paints it. Its front foot reaches about ten photo pixels further than in the photo, or it would be too steep to climb. The moon and sunrise scenes stand on `TOP` in `stage.ts`.
- `level` is the whole height of the ground; the rock is solid and cannot be climbed.
- `steps` in a save says that it was made after this change. In older ones ground edits on the hills are dropped and things there move to level ground (`edits.ts`).

## Where buildings may stand

- `Engine.fits` also asks `onStairs`: a strip from 1.6 tiles above a flight to 2.2 below it stays free. What stands there from the start may stay.
- `Engine.plot` finds a place for what the story builds: the nearest free spot that no tree covers (`hiddenBy`) and that does not cover stairs.
- `tidy` in a save says that it was made after the clinic got its own item. Older ones go through `Engine.tidy` once.
- `CLINIC_AT` in `rule.ts` is where the clinic is planned; its scene moves along with it, as with `INN_AT`.
- The cedars at the beach count from 12 million.
- `Engine.drawRing` marks where a `near` favour counts (`AROUND` tiles from `postOf`). It is a `Graphics` in `marks`; colors there are palette places in the red channel, so nothing in the world may be half transparent.
- `Engine.drawShine` draws the villager once more on top while `thinOut` has something see-through in front.

## Winters (`src/engine/living.ts`)

- `day` is one day for the hands and for everybody: `workday`, then what goes bad, what is eaten and burnt, who falls ill or leaves. `outlook` plays the coming winter with the same function, so the numbers on the screen are what will happen.
- Rules run while the player leads (`rule.on`) and no ash falls; the ash year has a winter of its own. A winter that a story holds on to stays eight days long (`bitter`).
- `spared`: an island from before 0.1.9. Its first winter has no consequences.
- Nothing is eaten while the page is closed.
- Scenes are called `life:…`. `lifeCue` says which comes by itself, `lifeScene` who has a page of the cookbook. They wait behind every other story.
- `npm run check` plays four years with seven kinds of village: with jars or a storehouse eight hands get through, with neither they go hungry.

## The weir (`src/engine/water.ts`)

- Item `weir`: a public work that is placed like a bridge (`on: "span"`). `tide` is one day of water and runs inside `day`; `flow` is what the fields bear and goes into `Site.flow`.
- A year without rain is `drought` in `years.ts`: nothing flows in, and the weir can still feed the fields for a while.

## Years after the story (`src/engine/fate.ts`)

- `signs(year)` draws danger and luck from the number of the year (`years.more`), so a year is the same however often it is loaded, and no danger comes twice in a row.
- A danger is a row in `DANGERS`: season, what being ready costs, what it takes from whoever is not, and three pages of text. Luck is a row in `BOONS`. Nothing else has to change for a new one, except its picture in `stage.ts` (`strike`).
- The effects reach the hands through `Site.luck`, the weir through `Sky.parched`, the winter through `spell` and `bite`.

## The other islands (`src/engine/bonds.ts`)

- `trustOf` is what boats earned plus up to 20 for favours. `FRIEND`: help in winter (`life:aid`, on the second bad day). `SWORN`: a perk for good (`PERK`), and one scene.
- `dawn` runs once a day after `day`: it lets a request run out or makes a new one, only for islands that can be reached and only with a sailor. `delivered` is called from `stepTrade`.
- Perks reach the hands through `Site.luck`, and the boats through `freight` and `sailing`.
