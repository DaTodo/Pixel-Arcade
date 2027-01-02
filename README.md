# RetroPlayForge
An original retro browser arcade featuring eight original browser games (including a first-person RPG and a 3D horror adventure), guest play, optional accounts, cloud scores, levels and achievements.

## Run locally
For safe local experiments, use the demo branch (see above). To serve the committed production files without changing them:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 in Chrome.

## Learn and edit the code

Start with the [annotated code tour](docs/CODE_GUIDE.md). Use the separate [demo branch](https://github.com/DaTodo/Pixel-Arcade/tree/demo) and its local launcher for experiments; main is the live site.

## Architecture
- `src/arcade.html` — shared HTML template
- `dist/game-pages.js` — public game URLs, descriptions and SEO configuration
- `dist/style.css` — design system
- `dist/main.js` — game lifecycle, keyboard/touch input, scores and effects
- `dist/games.js` — game definitions, original artwork and gameplay
- `dist/cloud.js` — Supabase account and leaderboard integration

After editing the template or game metadata, run `npm run build:seo` and commit the generated files in dist. Run `npm run test:seo` to check their metadata and links. See [SEO setup](docs/SEO_SETUP.md).

## Online accounts and scores
New registrations require a unique username (3–20 letters, numbers or underscores). The age-screening hook validates the username and a database trigger creates the player profile when the Auth account is inserted. Existing accounts without profiles can still choose a name after signing in. Email confirmation remains required.
See SUPABASE_SETUP.md and the ordered migrations under supabase/migrations. Never rerun already applied migrations. Run `node tests/cloud.mjs` for the mocked cloud client checks.

## Dungeon Depths
See [chapter and engine documentation](docs/DUNGEON_DEPTHS.md). Chapter I is an unranked local adventure. Run `node tests/dungeon-depths.mjs` for campaign checks.

## Marsh Hunter
See the [Marsh Hunter code guide](docs/MARSH_HUNTER.md) for the endless flock-based arcade game, controls, tuning, and tests. Signed-in players can submit completed hunts to the global leaderboard. Guests retain local scores.

### Create independent games
See [Create a game from scratch](docs/CREATE_A_GAME.md) for the Studio wizard,
gameplay presets, custom objectives, multi-chapter playtests and release workflow.
The local demo includes a temporary, loopback-only release catalog.
