# Changelog

What changes in Basiru Island, newest first, after [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The game is still 0.1: every release raises the last number. The middle number goes up for a new era of the game, and 1.0.0 is for the day it is called finished. Players read a shorter version in the menu (`src/news.ts`); `npm run check` fails when the two and `package.json` disagree.

Versions before 0.1.5 were numbered afterwards, from the history of the repository.

## [0.1.12] - 2026-12-30

### Added
- The other islands have an opinion of this one, from strangers to family. Boats with goods make friends, most of all when something had run out there or was asked for.
- Requests: from time to time an island asks for goods, with ten days to bring them. They are under Island, Harbour.
- Friends come by themselves in a hard winter, each with what they have: food and wood, broth, dried fish, rice.
- An island that has become family gives something for good: half the freight, faster boats, more fish, more rice.
- Four new kinds of scene, and a last one for whoever has made friends with all four.

## [0.1.11] - 2026-12-30

### Added
- Once the story is told, no year is like the last. Every spring brings signs of one danger (leafhoppers, a great storm, a dry year, a long winter, fever, jellyfish) and one piece of luck (a shoal, heavy ears, driftwood, traders, a mild winter, Ren's songs).
- The council prepares for it out of the store, or takes the risk. When the season comes, a scene shows how it went.
- The council panel shows this year's signs and how many years went by without harm.

## [0.1.10] - 2026-12-30

### Added
- The weir, a public work that goes across a river. It holds water back, and the council says where it goes: to the rice, to the wells, nowhere, or into the sea.
- Who has the crank is a choice with consequences: Mika wastes less on the fields, Jiro opens before it runs over, by turns everybody is content.
- Three scenes: the river in summer, the crank, and the night when it runs over.

### Changed
- Summers are dry once the player leads: farmers bring home a third less, unless the weir feeds the fields. In the year without rain it saves the harvest.
- A weir that runs over costs a tenth of the food and wood in the store.

## [0.1.9] - 2026-12-30

### Added
- Winters that matter. Once the player leads, everybody eats from the store every day, and in winter the stoves want wood. Eight cold days, fishers bring home less than half, hunters half. Whoever goes hungry or cold falls ill; ill hands stay in bed; after days of it people move away until spring. Nobody dies.
- The first winter is half as hard, and each one is a little harder until the fourth. On an island from before this version the first winter only warns.
- From autumn on the screen says for how many days of winter food and wood will do, if everybody goes on as now.
- Fresh food goes bad. Dried fish, pounded rice and ketupat keep, in jars of their own, and fetch more on the market. Drying needs a rack, a new thing under Build.
- Grandmother's cookbook: four pages, one on each island, each with a scene and a better recipe. Broth gets the ill back on their feet.
- The story of the long winter: jars, the first snow, Jiro and the ice, the thaw, and two scenes for people who leave and come back.
- Fish from the bag can go into the food box.

### Changed
- Food in the store is called the same everywhere in Indonesian.

## [0.1.8] - 2026-12-30

### Added
- The clinic is a building of its own, with a white cloth and a green leaf by the door.
- A wood of about forty cedars where the forest meets the beach, the one that Goro wants to build in.
- White dots on the map for people who wait for something the player promised.
- A dotted ring around the home of whoever asked for something nearby, while that thing is being placed, and a count after every one.
- The council can take food over from the store.
- Kenji can be asked for work while his boat is still too expensive.

### Changed
- Nothing solid can be placed on stairs or where people step on and off them. What stood there moves to the nearest free ground.
- Houses that the story builds keep out from behind trees and from in front of stairs. In older saves the clinic and the houses of Aoi's people are put right once.
- Haru lives in the house by the eastern fields, where the flood reaches her door, and Mika by the lower fields.
- Whoever waits for something the player promised stays near home by day.
- The council meets in front of the eating house also in the picture; the clinic's patients stand in front of the clinic; Haru's ribbons hang on cedars and pines.
- The council's food is called Rations, so that it is not taken for the food in the store.
- The letter after the lantern comes in the morning, with the boat that brings it, and a note says what to do next.
- The notebook lies under the upper gate, also in the picture. The boat is for sale at the pier, not at the south beach.
- The election is told outdoors, where it is held.
- If the dam breaks, Mika speaks of the eastern fields, not of all the rice.

### Fixed
- A building of the island that the player had moved vanished on reload when something else of theirs stood within three tiles of it.
- The view stays where it is in Build while the villager is still walking.
- No story begins while somebody is fishing, nor in the first seconds after it.
- The villager can be seen behind a building that has turned see-through.
- People stay where they are while a scene is read.
- A lone sailor sits at the helm, not in front of the sail.
- Market tables are no longer called houses when they do not fit on a road.

## [0.1.7] - 2026-12-27

### Changed
- The smooth cones of Arunika and Baramaya are mountains now: rock with ridges and gullies over low, uneven terraces with stairs, as on the first island. Baramaya has an open crater, Arunika the hill of the real island it is traced from, on the far shore across from the pier: one steep, dry, grassy cone with gullies and a lower one behind it, which can be climbed to the top, and five lower hills a crag. The rock of Baramaya cannot be climbed.
- The snow peak of the first island is drawn about eighteen times faster, with the same pixels, so the picture halts less when it first comes into view.
- The low hills there can be shaped like any other ground.
- On the night of the new moon the lantern is really out when Samsu blows it out.
- Old saves keep everything. What stood on a slope moves to the nearest level ground.

## [0.1.6] - 2026-12-27

### Fixed
- In the dry year river, lake and waterfall are low, as the story says: cracked mud along the banks, no fish to be seen, a quieter stream, one field by the river still green unless the wells get the water. They fill again with the rain.
- The small map is hidden again while a scene is told.

### Changed
- Mika says why the lake is not emptied for the rice.

## [0.1.5] - 2026-12-27

### Added
- The game can be installed on phones and computers, opens without a connection, and explains how under Menu.
- Version numbers, this file, "what is new" in the menu with a dot until it is read, and a notice when a newer version is online.
- A switch for the small map, and zoom in the menu.

### Changed
- Five named buttons below: Build, Bag, Island, Time, Menu. Crew, store, harbour, council and level are tabs of Island; journal and bag are tabs of Bag.
- Building has its own bar with eraser, undo, redo and Done. The story waits until Done.
- The small map sits top right, and nothing lies over it. The zoom buttons are only shown with a mouse.
- Every panel opens in the same sheet with a name, a way out and a darker ground. On a phone on its side it stands beside the island, and Android's back button closes it.
- The menu is sorted: account, sound and picture, install, news, and what cannot be undone last.

### Fixed
- Gaps between the buttons top left no longer swallow taps.
- An open page can still load its parts after a new version went online.

## [0.1.4] - 2026-12-27

### Changed
- Four seasons: the last deer lives in a clearing, the eaten rice is gone, lamps go out and stars come out for the lesson in the dark, bride and groom can be told apart, buffalo wear ribbons.
- The goal says which season the story waits for. The map marks places too, and an island is reached by tapping its picture.
- Boats are twice as fast on long courses. Whoever has something to tell stands still.

### Fixed
- The number of deer, a store that was full while food was short, and Naya's portrait.

## [0.1.3] - 2026-12-27

### Changed
- The ash year: Baramaya stays grey until the first green, smoke stands over the mountain, ash can be seen in every season.
- Escape skips a scene only when pressed twice.

### Fixed
- What the audit and two play tests found: stuck at the boat, seasons going back, favours undone, buffalo on the race course.

## [0.1.2] - 2026-12-26

### Added
- Five islands with one story in five parts, every scene played on the island, in Indonesian and English.
- Hired hands with homes and tools, a shared store, a goods harbour, levels.
- Guests play for 30 minutes; a login with Google keeps one save per account.

## [0.1.1] - 2026-12-25

### Added
- Leading the island for a year, Arunika and Baramaya, the ash year, four seasons, the musala, animals, congklak, the map.

## [0.1.0] - 2026-12-24

### Added
- The first island: shrine, river, mountain, villagers, fishing and rice, building, weather and seasons, the main story, generated music.
