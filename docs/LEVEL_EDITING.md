# Shared 3D level editing

Dungeon Depths and After the Bell use the same JSON organization, shared
grid parser, coordinate conversion, validation and live loader.

| Game | Maps, placement and objectives | Enemy settings |
| --- | --- | --- |
| Dungeon Depths | [campaign.json](../dist/dungeon-data/campaign.json) | [enemies.json](../dist/dungeon-data/enemies.json) |
| After the Bell | [campaign.json](../dist/after-bell-data/campaign.json) | [enemies.json](../dist/after-bell-data/enemies.json) |

## Visual editor

Open `/editor/` on the site or the local demo and choose a game. Nothing you
draw leaves your browser until you save it.

- Paint tiles, or turn on **Fill a box** and drag. Place doors, enemies, pickups
  and props from the left panel; edit what you select on the right.
- **Play this level** opens the real game with your unsaved draft. Playtests do
  not count towards your device best.
- **Save** in Chrome or Edge asks for your Pixel-Arcade folder, then writes the
  JSON files and the generated backup module. Other browsers download the same
  files for you to put in place. Commit and push to publish.
- "Fix" problems block Play and Save. "Check" problems are only warnings.
- After the Bell plays one floor with one hall monitor, so placing the monitor,
  breaker or a pickup again moves the existing one.

Code: `dist/editor/`. `grid-mode.js` holds shared behaviour; `dungeon-mode.js`
and `bell-mode.js` hold each game's tiles, objects, fields and checks.
Test: `node tests/level-editor.mjs`.

## Common format

Both campaign files contain chapters, each with a floors array. Every floor
has name, story, theme, goal, required, lockedMessage, map, spawn, doors,
enemies, items and exit. A map is text rows of equal width with a solid
wall perimeter. Coordinates use zero-based [x, y] (east, south). Objects
are centered in the cell; angle is radians (0 east, pi/2 south, pi west).
Both games accept # (wall), . (floor), D (swinging door), or the separate
doors coordinate list. Dungeon Depths additionally supports P, C, 1, 2,
3, R, W and B terrain; After the Bell currently uses only the three
shared tiles and separate furniture props.

Example placement in either game:
```json
"spawn": {"cell": [2, 2], "angle": 0},
"doors": [[6, 3]],
"enemies": [
  {"type": "hall-monitor", "cell": [8, 2], "angle": 1.570796,
   "patrol": [[8, 4], [3, 7]]}
],
"exit": [8, 1]
```

Use the appropriate enemy ID for the game. The starting cell is
automatically included in the patrol loop. Place doors in one-cell
passages and keep items and patrol points reachable.

## After the Bell extensions

- **props:** locker, desk, light, sign, breaker. Each uses a cell and optional
  offset ([dx,dy] from the center, both in [-0.5, 0.5)). Signs have text.
  Lockers and signs have optional rotation in radians (visual orientation;
  locker collision uses the original footprint). Desks retain their fixed
  orientation. The breaker is required exactly once.
- **items:** key, fuse, battery. A pickup can have alternates, an array of
  other cells. One location is picked randomly per game, as before.
- **required:** key, fuse, power. The fuse restores power at the breaker.
  An empty array unlocks the exit immediately.
- **exitOffset:** optional offset from the exit cell center, for a wall-adjacent
  interaction point. The exit door art is oriented toward the south.
- **enemy settings:** speed, chaseSpeed, searchSpeed (cells/second), vision
  distances/angle, hearing distances, memory and patrol pauses (seconds),
  captureDistance, and model ID. Try hall-monitor-night, hall-monitor-janitor,
  or hall-monitor-prefect from the character asset pack.

Example:
```json
"items": [
  {"type": "key", "cell": [2, 2], "alternates": [[3, 11], [4, 4]]}
],
"props": [
  {"type": "locker", "cell": [7, 10], "offset": [-0.36, 0], "rotation": 1.570796},
  {"type": "desk", "cell": [2, 2]},
  {"type": "light", "cell": [8, 5]},
  {"type": "sign", "cell": [1, 3], "text": "OFFICE", "rotation": 1.570796},
  {"type": "breaker", "cell": [15, 2], "offset": [-0.35, 0]}
]
```

The school game still uses one active floor and one hall monitor.
Dungeon Depths supports multiple floors within Chapter I, with RPG-specific
stats (HP, AC, damage, etc.) and chests. Neither game requires editing the
JavaScript to change its existing level content.

## Validate and test

From the repository root:
```sh
node scripts/build-dungeon-data.mjs
node scripts/build-bell-data.mjs
node tests/dungeon-data.mjs
node tests/after-bell-data.mjs
node tests/after-bell.mjs
node tests/smoke.mjs
```

Regenerate and commit the backup modules with your JSON changes, then test
on demo before merging to main. Both games fetch the latest JSON on game
start; if a file is missing or invalid, the console logs the error and the
game uses its validated backup. Do not edit the generated chapter modules
by hand. Validation rejects a level whose exit or required objectives are cut
off by walls, but playtest each design: it does not judge difficulty.
