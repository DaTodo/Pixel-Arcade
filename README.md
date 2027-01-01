# RetroPlayForge
An original retro browser arcade featuring six Canvas browser games (including an original first-person RPG), guest play, optional accounts, cloud scores, levels and achievements.

## Run locally
Serve the committed `dist` folder:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 in Chrome.

## Architecture
- `src/arcade.html` — shared HTML template
- `dist/game-pages.js` — public game URLs, descriptions and SEO configuration
- `dist/style.css` — design system
- `dist/main.js` — game lifecycle, keyboard/touch input, scores and effects
- `dist/games.js` — game definitions, original artwork and gameplay
- `dist/cloud.js` — Supabase account and leaderboard integration

After editing the template or game metadata, run `npm run build:seo` and commit the generated files in dist. Run `npm run test:seo` to check their metadata and links. See [SEO setup](docs/SEO_SETUP.md).

## Online accounts and scores
See SUPABASE_SETUP.md and the ordered migrations under supabase/migrations. Never rerun already applied migrations. Run `node tests/cloud.mjs` for the mocked cloud client checks.

## Dungeon Depths
See [chapter and engine documentation](docs/DUNGEON_DEPTHS.md). Chapter I is an unranked local adventure. Run `node tests/dungeon-depths.mjs` for campaign checks.
