# RetroPlayForge
A static, original retro browser arcade featuring five Canvas 2D games.

## Run locally
Serve the `dist` folder with any static web server. For example:
```sh
python3 -m http.server 8000 --directory dist
```
Open http://localhost:8000 in Chrome. No dependencies, API keys, or build step.

## Architecture
- `dist/index.html` — responsive arcade shell
- `dist/style.css` — design system
- `dist/main.js` — shared game lifecycle, keyboard/touch input, local scores, effects
- `dist/games.js` — game definitions, original pixel rendering, gameplay systems

High scores and sound preferences use localStorage. The prototype has no user accounts, backend, or online leaderboard.

## Optional online accounts and scores
See SUPABASE_SETUP.md and supabase/migrations/001_arcade_accounts.sql. Cloud integration is disabled until a project URL and publishable key are configured. Run `node tests/cloud.mjs` for the mocked cloud client checks.
