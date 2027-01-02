# RetroPlayForge — code tour and editing guide

The repository is a vanilla JavaScript web app. There is no front-end build framework.
Start with the game you want to change, then inspect the matching renderer and shared input.
Search for the all-caps section comments in the files (VS Code: Ctrl+F in a file,
Ctrl+Shift+F across the repository).

## The file map

| File | What to edit here |
|---|---|
| `dist/games.js` | Original 2D game classes, pixel art, shared base class, game registry |
| `dist/after-bell.js` | After the Bell door collision, pickups, stamina, AI, escape conditions, HUD |
| `dist/after-bell-data/campaign.json` | School layout, fixtures, patrols, objectives and pickups |
| `dist/after-bell-data/enemies.json` | Hall monitor model, speed, senses and behavior settings |
| `dist/level-schema.js`, `dist/level-data.js` | Shared JSON validation and loading for both 3D games |
| `dist/after-bell-renderer.js` | Three.js model, textures, fixtures, flashlight, animation and resolution |
| `dist/after-bell-audio.js` | Adaptive tempo, player breathing, stereo footsteps, reverb and effects |
| `dist/bell-suspense.mp3` | Original looping suspense soundtrack |
| `dist/dungeon-depths.js` | Dungeon Depths exploration, raycasting, initiative and combat |
| `dist/dungeon-data/campaign.json` | RPG maps, campaign floors, enemy/item positions and goals |
| `dist/dungeon-data/enemies.json` | Enemy stats and model IDs |
| `dist/dungeon-characters.js` | RPG character classes, base ability scores and derived stats |
| `dist/dungeon-inventory.js` | RPG equipment, items, consumables and stat bonuses |
| `dist/dungeon-lighting.js` | Dungeon carried light, falloff and flicker |
| `dist/dungeon-stealth.js` | Dungeon vision, cover, suspicion and sound |
| `dist/raycast.js` | Dungeon geometry, visibility, movement, pathfinding and camera projection |
| `dist/editor/` | Visual level editor for both 3D games (served at /editor/) |
| `dist/game-input.js` | Keyboard/touch held-state, joystick mapping and orientation decisions |
| `dist/main.js` | Site controller: navigation, lifecycle, HUD, audio, input, account forms and cloud submission |
| `dist/style.css` | Site and cabinet appearance, mobile/fullscreen rules |
| `src/arcade.html` | Master HTML for the site; never hand-edit generated game HTML |
| `dist/game-pages.js` | Game URL slugs, descriptions, controls, tips and SEO metadata |
| `scripts/build-seo.mjs` | Recreates the HTML pages and sitemap from the template/metadata |
| `dist/cloud.js` | Supabase account and score RPC adapter (avoid modifying for ordinary game changes) |
| `dist/age-screen.js`, `dist/turnstile.js` | Account age and CAPTCHA guardrails |
| `supabase/migrations/` | Server schema, score validation and security migrations |

## How a frame works

1. The player clicks a game card. `main.js` calls `launch(id)` and shows its starter overlay.
2. Clicking Start calls `start()`. It creates a game model using the `Game` class registered in `games.js`.
3. Keyboard/touch events write to the same held-key set in `game-input.js`. Games read that set through `api.keys`.
4. Browser `requestAnimationFrame` calls `frame(now)`. `dt` is the time since the previous frame in **seconds**, capped at .05.
5. `model.update(dt)` changes gameplay state and `model.draw(ctx)` draws that state. After the Bell also calls its separate WebGL renderer.
6. The game's `api.hud(...)` and `api.finish(score, result)` callbacks update the UI and save an eligible score. No game model needs to access the DOM directly.

Common names: `p` = player, `e` = enemy, `ctx` / `g` = canvas drawing context,
`dt` = seconds elapsed, `hp` = health, `rng` = random number function, `t` = game time.
A JavaScript `class` holds a model's state in `this` and exposes methods like `update()`.

## Marsh Hunter

See [Marsh Hunter game guide](MARSH_HUNTER.md) for settings, simulation, renderer, audio and testing.

## First changes to try

### After the Bell

Search in `dist/after-bell.js` for:
- **WORLD SCALE**, **LEVEL LAYOUT** and **FURNITURE AND INTERACTABLES**:
  the school is a tile grid, 0 is open and 1 is wall. A tile is 2.65 world meters.
  Keep door cells, furnishings, item positions, breaker, exit and patrol waypoints on reachable floor.
- **PER-FRAME PLAYER UPDATE**: the movement speeds in `update(dt)` are 2.20 run,
  .70 crouch and 1.28 walk in cells/second. Try increasing walk speed slightly.
  Nearby stamina adjustment is -20/s running, +12/s recovering.
  Battery drain is .40/s while lit. `exertion` is a 0–1 breathing intensity.
- **HALL MONITOR AI**: `enemyStep()` controls patrol, investigate, chase and search.
  The `spotted` line sets detection ranges (6.2 lit, 2.1 crouched and unlit, 3.5 standing unlit).
  The movement speed line sets chase to 1.68, investigate/search to .95 and patrol to .68.
  Don't make the monitor faster than the player without considering stamina and escape routes.
- **DOOR INTERACTION**: `updateDoors()` animates each door's open fraction;
  `doorLeaf()` computes the geometry shared with its rendered mesh.
- In `dist/after-bell-renderer.js`, search **PER-FRAME RENDER** to adjust camera bob,
  flashlight intensity, lighting, and enemy animation. `resize()` controls GPU resolution.
- In `dist/after-bell-audio.js`, search **ADAPTIVE TEMPO**.
  `targetRate=.88+threat*.83` makes music range from .88× to 1.71×.
  The breathing and footstep noise volumes are separate settings.
  The sound toggle and pause status are controlled by main.js.

### Dungeon Depths

- Edit class stats and weapons in `dungeon-characters.js`, rooms/floors in `dungeon-data/campaign.json`. See [map editing](DUNGEON_MAPS.md).
- Change light radius in `dungeon-lighting.js`.
- Search **INITIATIVE AND TURN-BASED COMBAT** and **COMBAT STATE MACHINE** in
  `dungeon-depths.js` to understand turn order, attack dice and movement allowances.
- Use the dedicated raycasting and stealth modules for doors, collision, sight and noise.

### Five original 2D games

Search for **GAME: STAR ASSAULT**, **GAME: LAST SURVIVOR**, **GAME: DUNGEON LEGENDS**,
**GAME: SKY COURIER**, or **GAME: FOX IN THE CHICKEN PEN** in `games.js`.
Each class has a constructor (initial settings), `update(dt)` (game mechanics), and
`draw(g,dt)` (visuals). Modify small values first and test after each change.

## Test an edit

Use the separate `demo` branch and its local launcher for experiments. The demo
uses guest/device scores and never needs production credentials. The launcher is
not on the production branch. Save changes, reload the browser and start a new run.
When changing HTML or game metadata, run `npm run build:seo` before reloading.
Useful dependency-free checks (run from repository root with Node.js):

```sh
node tests/after-bell.mjs
node tests/after-bell-audio.mjs
node tests/mobile-input.mjs
node tests/smoke.mjs
npm run test:seo
```

The simulation tests do not validate real browser graphics or audio; test those manually
on Chrome and on your phone. Don't change production Supabase keys, database RPCs,
CAPTCHA, age screening or score-validation rules for a visual/gameplay experiment.

## Shared 3D assets

See [ASSET_LIBRARY.md](ASSET_LIBRARY.md) for the shared material textures, reusable school props, and how to use them in new games.

See [Shared 3D level editing](LEVEL_EDITING.md) for both games’ JSON files and tools.
