# Basiru Island

Mind an island, light the old lantern, and build together. *Basiru* is the Sumbawan word for it: today we build yours, tomorrow someone else's.

```sh
npm install
npm run dev        # http://localhost:3000
npm run check      # art and terrain self-check
npm run check:account # accounts and access rules, in an in-process Postgres
npm run typecheck
npm run shots      # review screenshots of the running dev server
npm run standalone # dist/index.html, one self-contained file
```

Sprite review sheet: http://localhost:3000/dev/sprites

Walk with WASD/arrows, or click/tap the ground. E does what the prompt says. Drag to look around, wheel or pinch to zoom. F does the second thing offered.

People with a "!" have a request; bring them fish or rice, or decorate near their home, and they pay in coins. Fish at any water: wait for the "!", then press E (or tap). Rice is ripe in autumn. The bag, top left, shows requests, fish and coins. Coins open the priced things in Build once and for all; everything else is free.

The main story starts with a letter: find Yuki, earn four lights, and answer the old lantern in the evening. The answer becomes a long-term aim, and opens the second part: the mountain top, a boat from Kenji for 500 coins, and two more islands. E at the end of a pier takes the boat; sail with the same keys or by clicking the sea, and E near a pier goes ashore. The bag holds the journal.

After the first light Yuki hands over the island's seal: you lead for four seasons, answer what people bring before you, and then they vote. The four small bars at the top open the council.

The hammer panel hires hands and shows what the place needs to grow: two public works and eight favours make a village, five and twenty-four a harbour town. Old Jiro by the pond plays congklak. People keep the hours of the day: work, a noon break to pray, eat and shop, the park, the musala at dusk, and bed. Buffalo graze by the fields, and deer and rabbits live in the woods.

When the first year of leading is over, the lantern in the west blinks three times: the ash year begins, and all five islands turn out to share one story. After that come four seasons: a first teacher, a last deer, a wedding, and a month of fasting that ends with a feast.

Every scene is played on the island while it is told. The journal in the bag plays the ones already seen once more, or all of them if asked.

The menu has the language (Indonesian or English), sound, music, the small map, zoom, Light mode (fewer pixels to draw; turns itself on when the game stays under 40 frames per second) and a Speed test.

Build changes the bar below into its own tools, until Done. R rotates, V changes the design, Esc stops, Ctrl/Cmd+Z undoes. With a tool in hand the keys move the view; space + drag or two fingers pan. The island saves itself in the browser, and in the account of whoever is logged in.

Read `docs/STYLE.md` and `docs/PLAN.md` first.

What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## Install it on a phone or computer

The game is a web app that can be installed. The menu shows the steps for the device it runs on, under "Install as an app", and a button where the browser offers one.

- iPhone and iPad: Safari > Share > Add to Home Screen, with "Open as Web App" on. Log in first: the installed app does not see what a guest did in Safari.
- Android: Chrome > three dots > Add to Home screen > Install.
- Computer: the install icon in the address bar of Chrome or Edge.

It turns with the phone, unless the phone's rotation lock is on. After the first visit it also opens without a connection; `scripts/offline.mjs` writes the list of files for that after every build. Saving to the account needs a connection.

## Deploy (Cloudflare Workers)

The build is plain files in `out/`; `wrangler.jsonc` lets Cloudflare serve them without a Worker script.

- From your machine: `npx wrangler login` once, then `npm run deploy`. `npm run preview` runs the same thing locally on Cloudflare's runtime.
- From GitHub: Workers & Pages > Create > this repository. Build command `npm run build`, deploy command `npx wrangler deploy`, production branch `master`.
- The two Supabase variables are read while building. On Cloudflare they go under Settings > Build > Build variables and secrets, not under the Worker's own variables. Locally `.env.local` is enough.

## Accounts

Without settings the game has no accounts and no limit. With Supabase, guests play for 30 minutes (only time on the island counts) and then log in with Google. What they did moves into the account.

1. Create a project on supabase.com, or use one you have. Everything the game adds there begins with `basiru_`, so it does not touch other tables. But accounts are shared by the whole project: whoever logs in to the game is a logged-in user for the other app as well, so check that its access rules do not show data to everyone who is logged in. If that project gives every new account a public profile, run `supabase/shared/basiru_forget_profile.sql` too. In the SQL editor, run `supabase/migrations/20261225000000_basiru_saves.sql`.
2. In Google Cloud, create an OAuth client of type *Web application*. Authorized redirect URI: `https://YOUR-PROJECT.supabase.co/auth/v1/callback`.
3. In Supabase, under Authentication, turn on the Google provider with that client's id and secret, and add the game's addresses (`http://localhost:3000`, and the real one, such as `https://basiru-island.YOU.workers.dev`) to the redirect URLs.
4. Copy `.env.example` to `.env.local` and fill in the project URL and the publishable key. Set the same two variables where you host it.

The publishable key may be public; the access rules in the SQL file protect the saves. The Google secret and Supabase's secret key never belong in this repository.

To try the login without a project: `npx tsx scripts/account.mts --serve`, and in another terminal `NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_KEY=test npm run dev`.

The guest limit is counted in the browser. Clearing the browser's data starts it again, and loses that guest's island.
