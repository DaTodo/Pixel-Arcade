# Design a Dungeon Depths map without editing game code

## 1. Edit the campaign
Open [campaign.json](../dist/dungeon-data/campaign.json). It holds chapter
titles, story text and each floor. Each map row describes one line of tiles.
Every row must be the same width, and the perimeter must be solid wall.

| Symbol | Tile |
| --- | --- |
| # | Solid stone wall |
| . | Walkable floor |
| D | Swinging door (or use the separate doors list) |
| P | Stone pillar, blocks movement |
| C | Stacked crates, blocks movement |
| 1 | First stair height |
| 2 | Second stair height |
| 3 | Third stair height |
| R | Rubble, slows movement |
| W | Shallow water, slows movement |
| B | Low barricade, blocks walking and provides cover |

Coordinates are **[x, y]**, starting at zero in the upper-left corner.
X increases to the right and Y increases downward. The engine centers objects
inside their tiles. Example:

```json
"map": [
  "#########",
  "#.......#",
  "#..P....#",
  "####D####",
  "#..W.R..#",
  "#.......#",
  "#########"
],
"spawn": {"cell": [1, 1], "angle": 0},
"doors": [],
"enemies": [
  {"type": "shade", "cell": [6, 4], "angle": 3.14159,
   "patrol": [[6, 5], [2, 5]]}
],
"items": [{"type": "sigil", "cell": [5, 5]}],
"chests": [{"cell": [2, 1], "gold": 25, "heal": 12, "loot": "field-armor"}],
"exit": [7, 5],
"required": ["sigil"]
```

This is a partial floor example: keep the existing name, story, theme
(`slate` or `ember`), goal and optional lockedMessage fields when creating one.
Angles are radians: 0 = east, 1.5708 = south, 3.14159 = west.
The patrol loops back to the enemy's spawn. Keep patrol points reachable.
Use either D or the doors coordinate list for new doors. Existing maps use
the list. The engine deduplicates if both are specified.

## 2. Edit enemies
Open [enemies.json](../dist/dungeon-data/enemies.json).
Enemy IDs (shade, sentinel, warden) connect placements in the campaign to
the shared stats. Change hit points (hp), armor class (ac), attack bonus,
damage, initiative, movement per turn, exploration speed, XP and score.
The model field references a monster asset ID; sprite selects one of the
three existing compatibility sprites. Add new enemy IDs using existing
models/sprites or import a new model into the asset catalog first.
The current Warden-specific boss objective/reward uses the ID warden.

## 3. Edit exit rules
required may contain sigil, relic or wardenDefeated. An empty array means
the exit is unlocked from the start. Make sure required items/bosses exist
and are reachable. Add floors to the first chapter by copying a floor
object in the floors array. The game advances through them automatically.
A chapter selector and cross-chapter progression are future features.

## 4. Test and deploy
From the repository root:
```sh
node scripts/build-dungeon-data.mjs
node tests/dungeon-data.mjs
node tests/smoke.mjs
```
The build command validates the JSON and refreshes the generated
dist/dungeon-chapters.js safety copy. Do not hand-edit that module.
Commit both the JSON and regenerated backup to the demo branch for testing,
then merge to main for production. The game fetches the current JSON on
launch, so even an edit via GitHub alone is picked up on the next deployment.
If it cannot read or validate the JSON, the game logs a warning and uses its
last generated backup. Validation catches malformed maps and invalid
coordinates and unreachable exits or required objectives. Playtest your designs.

After the Bell also uses this common map format. See [shared level editing](LEVEL_EDITING.md).
