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
The current adventurer carries a torch with a 4.65-tile visual range. Geometry and entities beyond it fade into darkness. Enemy activation uses that range, and previously awakened enemies still pursue. Fog of war reveals only cells traversed by rays in the camera cone and lit range; explored cells persist for the current floor and quest/exit markers require actual line of sight. Each floor starts unexplored. The lighting module also includes a cooler 5.25-tile orb profile for later mage classes; no class selection was added. The lower-right HUD displays the player's and enemy's last actual d20, attack bonus, defense, result and damage dice separately. A miss never rolls damage; critical attacks show both damage dice. No extra gameplay random numbers are used for the dice visual.

## Combat and interactions
Doors are solid raycast tiles until opened with E / USE. Their upward opening animation completes before collision disappears, and the fog is recomputed. Treasure chests can be opened once for gold and a small heal, and remain visibly open. The current chapter uses optional chests and normal doors, with quest gates still controlled by the chapter objective. Enemy movement bobs, attacks telegraph before impact, and a player can evade by moving out of reach or hold Q / GUARD for +4 defense while stamina lasts (no attacks initiated while guarding). Each player attack winds up for 0.24 seconds before the actual d20 resolves. Cosmetic dice cycling during wind-up consumes no combat RNG. Actual dice results, slash effects, a hit flash, floating damage, and enemy reactions are drawn locally. Existing account/leaderboard behavior is unchanged.
