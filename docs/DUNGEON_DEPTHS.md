# Dungeon Depths — Chapter I: The Ember Seal
Original first-person fantasy adventure with a reusable grid raycaster. Chapter I has two authored floors, a bronze sigil, the Ember Seal, healing draughts, gold, enemy encounters and the Hollow Warden boss. The player has HP, defense, an experience-based level, a chosen class, six attributes and d20-style attacks. This is a self-contained local campaign (no ranked scores/online profile XP; device best is retained, but chapter and character progress reset when leaving or restarting).

Architecture:
- `dist/raycast.js`: wall traversal, collision, camera projection and grid pathfinding.
- `dist/dungeon-chapters.js`: original chapter content, maps, objectives, enemy and item spawn data.
- `dist/dungeon-depths.js`: first-person renderer, campaign state, combat, items and completion.
- `dist/games.js`: arcade registration and original game artwork.
- `dist/game-pages.js`: public page and instructions.

Future chapters can extend chapter data and the game state machine with persistent character saves, quest flags, dialogue, inventory, character creation choices and branching paths. Chapter selection/persistent saves are not included in this first release. Add a versioned save schema and server-side authorization before syncing campaign saves to accounts. Keep tabletop-inspired rules and lore original; do not copy published maps, settings, monsters or artwork.

Test: `node tests/dungeon-depths.mjs`, `node tests/smoke.mjs`, `npm run test:seo`. Manual: verify mouse drag and keyboard, touch pad and STRIKE, portal progression, death, victory, fullscreen and account/device score handling.

## Torchlight, fog of war and combat dice
Most classes carry a torch; Mage and Cleric carry a magic orb. Geometry and entities beyond it fade into darkness. Enemy activation uses that range, and previously awakened enemies still pursue. Fog of war reveals only cells traversed by rays in the camera cone and lit range; explored cells persist for the current floor and quest/exit markers require actual line of sight. Each floor starts unexplored. The light profile is selected by class. The lower-right HUD displays the player's and enemy's last actual d20, attack bonus, defense, result and damage dice separately. A miss never rolls damage; critical attacks show both damage dice. No extra gameplay random numbers are used for the dice visual.

## Combat and interactions
Doors occupy one grid cell, but now render as independent geometry: two fixed stone jambs, a fixed lintel and a 64%-wide, 78%-height hinged panel. The panel swings 90 degrees away from the opener and stays in the world. A closed or moving door blocks movement through its grid cell; after fully open, the rotated panel and jambs retain physical collision. Raycasts and fog use the actual panel geometry, including during the swing. Treasure chests can be opened once for gold and a heal. The torch and orb have tighter falloff for dramatic exploration.

An alerted enemy within melee range and line of sight starts a one-on-one encounter; ranged classes can also initiate at their weapon range. Exploration and the other enemies pause. Each rolls a d20 plus its initiative modifier (ties favor the player); the winner acts first and the turns alternate. The player chooses a single action: STRIKE (Space), GUARD (Q, +4 defense and +2 on the next strike), or RETREAT (backward, only if there is enough room). Held inputs cannot queue actions; release and press again. Guard uses one turn, not stamina. Enemies automatically approach into melee range if needed and attack on their turns. Retreat grants a short grace period. The next duel rolls fresh initiative. The explicit phase timers in `combatTiming` control initiative animation (1.65 s), initiative reveal (1.10 s), attack dice (1.40 s), and result hold (1.05 s). Damage and initiative use the actual RNG only when a roll resolves; spinning faces are cosmetic. No cloud/leaderboard changes.

## Enemy vision, noise and surprise attacks
Stealth tuning lives in `dist/dungeon-stealth.js`, which contains perception, sound propagation and suspicion rules. Chapter data includes patrol waypoints; enemies walk between them, pause, turn gradually and investigate sights/sounds. Their vision has a 100-degree main cone and weaker peripheral light awareness. The carried light remains visible, and nearby fixed torches increase exposure. Walls and hinged doors occlude vision. Standing proximity (1.08 tiles) or crouched proximity (0.76 tiles) reveals the player regardless of facing if there is clear sight.

Press C / CROUCH to toggle quiet movement (1.04 tiles/s rather than 2.45). Crouching lowers camera height, footstep noise and visual detection speed. Actual travel emits footsteps rather than held keys; normal footsteps reach 2.85 tiles, crouched ones 0.90. Doors and chests make noise; crouching reduces it. Sound travels along open grid corridors, with extra cost through closed doors. This is a simplified grid sound model, not full acoustic simulation.

Enemies accumulate suspicion rather than instantly detecting every sound. At suspicion 0.24 they turn toward a sound, and at 0.44 they approach its last position. If visual suspicion reaches 1 or the player gets too close, the enemy is alerted. Alerted enemies pursue their last seen location, search for a few seconds after losing sight, then return to their patrol. Visible enemies show ? or !; the HUD displays stance, noise and awareness of foes in view.

A crouched player can make a sneak attack when an unaware enemy has low suspicion, is outside its direct view, within 1.6 tiles and aimed at. Press STRIKE to roll two d20 (keep the higher) and add d6 to successful damage. Critical hits double base and bonus damage dice. The surprise strike comes before initiative; surviving foes turn to face the player, who stands for combat. No profile or ranked-score changes.


## Classes and attributes
Choose a class before starting Chapter I. Restarting or replaying returns to the class picker. Press I or Character to inspect the current sheet; the game pauses while it is open. Use F (or SKILL on touch) during your combat turn for the class ability. Every ability has two charges per floor.

| Class | Primary | Weapon | Ability |
| --- | --- | --- | --- |
| Warrior | STR | Longsword d8 | Power Strike |
| Rogue | DEX | Dagger d6 | Shadow Strike |
| Mage | INT | Arcane staff d8 | Arcane Burst |
| Ranger | DEX | Longbow d8 | Piercing Shot |
| Cleric | WIS | Runic mace d6 | Mend |
| Bard | CHA | Resonant wand d6 | Rally |

The original class templates and formulas are in `dist/dungeon-characters.js`. An attribute modifier is the floor of (score - 10) / 2. Primary modifiers affect attack and damage; DEX influences defense, initiative, footstep noise and crouched movement; CON determines starting health and health growth; WIS improves healing. INT powers mage attacks and CHA powers bard attacks. Armor, reach and light type also depend on class. On leveling, increase the primary attribute by one (cap 20) and CON by one on even levels, with health growth and gradually increasing proficiency/defense. Rogue has an additional quieter movement multiplier. Ability rolls, like normal attacks, resolve once after animation.

This is a first balancing pass, not a complete tabletop rules implementation. Class attributes are preset with automatic level growth. Manual allocation, spell lists, dialogue checks and persistent characters are future work; no account schema or online ranking changes.
