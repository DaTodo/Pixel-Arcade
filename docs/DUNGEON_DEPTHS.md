# Dungeon Depths — Chapter I: The Ember Seal
Original first-person fantasy adventure with a reusable grid raycaster. Chapter I has two authored floors, a bronze sigil, the Ember Seal, healing draughts, gold, enemy encounters and the Hollow Warden boss. The player has HP, defense, an experience-based level, a sword and d20-style attacks. This is a self-contained local campaign (no ranked scores/online profile XP; device best is retained, but chapter and character progress reset when leaving or restarting).

Architecture:
- `dist/raycast.js`: wall traversal, collision, camera projection and grid pathfinding.
- `dist/dungeon-chapters.js`: original chapter content, maps, objectives, enemy and item spawn data.
- `dist/dungeon-depths.js`: first-person renderer, campaign state, combat, items and completion.
- `dist/games.js`: arcade registration and original game artwork.
- `dist/game-pages.js`: public page and instructions.

Future chapters can extend chapter data and the game state machine with persistent character saves, quest flags, dialogue, inventory, class choices and branching paths. Chapter selection/persistent saves are not included in this first release. Add a versioned save schema and server-side authorization before syncing campaign saves to accounts. Keep tabletop-inspired rules and lore original; do not copy published maps, settings, monsters or artwork.

Test: `node tests/dungeon-depths.mjs`, `node tests/smoke.mjs`, `npm run test:seo`. Manual: verify mouse drag and keyboard, touch pad and STRIKE, portal progression, death, victory, fullscreen and account/device score handling.

## Torchlight, fog of war and combat dice
The current adventurer carries a torch with a 3.15-tile visual range. Geometry and entities beyond it fade into darkness. Enemy activation uses that range, and previously awakened enemies still pursue. Fog of war reveals only cells traversed by rays in the camera cone and lit range; explored cells persist for the current floor and quest/exit markers require actual line of sight. Each floor starts unexplored. The lighting module also includes a cooler 3.85-tile orb profile for later mage classes; no class selection was added. The lower-right HUD displays the player's and enemy's last actual d20, attack bonus, defense, result and damage dice separately. A miss never rolls damage; critical attacks show both damage dice. No extra gameplay random numbers are used for the dice visual.

## Combat and interactions
Doors occupy one grid cell, but now render as independent geometry: two fixed stone jambs, a fixed lintel and a 64%-wide, 78%-height hinged panel. The panel swings 90 degrees away from the opener and stays in the world. A closed or moving door blocks movement through its grid cell; after fully open, the rotated panel and jambs retain physical collision. Raycasts and fog use the actual panel geometry, including during the swing. Treasure chests can be opened once for gold and a heal. The torch and orb have tighter falloff for dramatic exploration.

An alerted enemy within 1.4 tiles and line of sight starts a one-on-one encounter. Exploration and the other enemies pause. Each rolls a d20 initiative (ties favor the player); the winner acts first and the turns alternate. The player chooses a single action: STRIKE (Space), GUARD (Q, +4 defense and +2 on the next strike), or RETREAT (backward, only if there is enough room). Held inputs cannot queue actions; release and press again. Guard uses one turn, not stamina. Enemies automatically attack on their turns. Retreat grants a short grace period. The next duel rolls fresh initiative. The explicit phase timers in `combatTiming` control initiative animation (1.65 s), initiative reveal (1.10 s), attack dice (1.40 s), and result hold (1.05 s). Damage and initiative use the actual RNG only when a roll resolves; spinning faces are cosmetic. No cloud/leaderboard changes.

## Enemy vision and surprise attacks
Enemy facing angles are authored per spawn in `dungeon-chapters.js`. Vision is independent of the player's camera: a 100-degree cone, 3.15-tile range, and awareness within 0.62 tiles regardless of facing. Walls and the actual door slab/jambs occlude sight. Alerted foes pursue the last seen point, search briefly if they lose sight, and eventually become unaware. Enemy back-facing sprites hide the eyes. This version uses stationary unalerted enemies rather than patrol routes; lighting is visual, not a separate stealth modifier.

An unalerted enemy outside its cone and within 1.6 tiles, line of sight and the player's aim displays SNEAK ATTACK. Press STRIKE to roll two d20 (advantage, keep the higher) and add one d6 to successful damage. Critical hits double both base and bonus damage dice. This free surprise strike happens before initiative, including on a miss; if the enemy survives, it turns to face the player and initiative proceeds normally. Two dice and the actual damage breakdown are shown in the HUD. No profile or ranked-score changes.
