# Changelog

What changes in Basiru Island, newest first, after [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The game is still 0.1: every release raises the last number. The middle number goes up for a new era of the game, and 1.0.0 is for the day it is called finished. Players read a shorter version in the menu (`src/news.ts`); `npm run check` fails when the two and `package.json` disagree.

Versions before 0.1.5 were numbered afterwards, from the history of the repository.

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
