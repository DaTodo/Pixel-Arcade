# Dungeon Depths — Chapter I: The Ember Seal
Original first-person fantasy adventure with a reusable grid raycaster. Chapter I has two authored floors, a bronze sigil, the Ember Seal, healing draughts, gold, enemy encounters and the Hollow Warden boss. The player has HP, defense, an experience-based level, a chosen class, six attributes, equipment, and d20-style attacks. This is a self-contained local campaign (no ranked scores/online profile XP; device best is retained, but chapter and character progress reset when leaving or restarting).

Architecture:
- `dist/raycast.js`: wall traversal, collision, camera projection and grid pathfinding.
- `dist/dungeon-chapters.js`: original chapter content, maps, objectives, enemy and item spawn data.
- `dist/dungeon-inventory.js`: item definitions, equipped slots, inventory ownership and stat modifiers.
- `dist/dungeon-depths.js`: first-person renderer, campaign state, combat, items and completion.
- `dist/games.js`: arcade registration and original game artwork.
- `dist/game-pages.js`: public page and instructions.

Future chapters can extend chapter data and the game state machine with persistent character saves, quest flags, dialogue, expanded inventory, character creation choices and branching paths. Chapter selection/persistent saves are not included in this first release. Add a versioned save schema and server-side authorization before syncing campaign saves to accounts. Keep tabletop-inspired rules and lore original; do not copy published maps, settings, monsters or artwork.

Test: `node tests/dungeon-depths.mjs`, `node tests/smoke.mjs`, `npm run test:seo`. Manual: verify mouse drag and keyboard, touch pad and STRIKE, portal progression, death, victory, fullscreen and account/device score handling.

## Torchlight, fog of war and combat dice
Most classes carry a torch; Mage and Cleric carry a magic orb. Geometry and entities beyond it fade into darkness. Enemy activation uses that range, and previously awakened enemies still pursue. Fog of war reveals only cells traversed by rays in the camera cone and lit range; explored cells persist for the current floor and quest/exit markers require actual line of sight. Each floor starts unexplored. The light profile is selected by class. The lower-right HUD displays the player's and enemy's last actual d20, attack bonus, defense, result and damage dice separately. A miss never rolls damage; critical attacks show both damage dice. No extra gameplay random numbers are used for the dice visual.

## Combat and interactions
Doors occupy one grid cell, but now render as independent geometry: two fixed stone jambs, a fixed lintel and a 64%-wide, 78%-height hinged panel. The panel swings 90 degrees away from the opener and stays in the world. A closed or moving door blocks movement through its grid cell; after fully open, the rotated panel and jambs retain physical collision. Raycasts and fog use the actual panel geometry, including during the swing. Treasure chests can be opened once for gold and a heal. The torch and orb have tighter falloff for dramatic exploration.

An alerted enemy within melee range and line of sight starts a group encounter; ranged classes can also initiate at their weapon range. Nearby foes within 3.2 tiles with clear line of sight join if alert or within 1.8 tiles of the primary enemy. Membership is fixed for the encounter; other enemies pause. Each surviving participant rolls a d20 plus its initiative modifier, sorted descending (ties favor the player, then original foe order). The same initiative order repeats each round; defeated foes are skipped. The upper-left display shows roll, modifier, total, current actor and defeated entries. Use T / Next target to cycle living foes on your turn; melee and ranged reach and wall occlusion still apply. The camera faces the selected target or the enemy acting. Each player turn is one STRIKE (Space), SKILL (F), GUARD (Q, +4 defense until next player turn and +2 next strike), POTION (H), or RETREAT (backward, only if every foe can be escaped). Target switching is free. Held inputs cannot queue actions. Enemies approach and attack on their own turns. Retreat grants a short grace period. The next encounter rolls fresh initiative. The explicit phase timers in `combatTiming` control initiative animation (1.65 s), initiative reveal (1.10 s), attack dice (1.40 s), and result hold (1.05 s). Damage and initiative use the actual RNG only when a roll resolves; spinning faces are cosmetic. No cloud/leaderboard changes.

## Enemy vision, noise and surprise attacks
Stealth tuning lives in `dist/dungeon-stealth.js`, which contains perception, sound propagation and suspicion rules. Chapter data includes patrol waypoints; enemies walk between them, pause, turn gradually and investigate sights/sounds. Their vision has a 100-degree main cone and weaker peripheral light awareness. The carried light remains visible, and nearby fixed torches increase exposure. Walls and hinged doors occlude vision. Standing proximity (1.08 tiles) or crouched proximity (0.76 tiles) reveals the player regardless of facing if there is clear sight.

Press C / CROUCH to toggle quiet movement (1.04 tiles/s rather than 2.45). Crouching lowers camera height, footstep noise and visual detection speed. Actual travel emits footsteps rather than held keys; normal footsteps reach 2.85 tiles, crouched ones 0.90. Doors and chests make noise; crouching reduces it. Sound travels along open grid corridors, with extra cost through closed doors. This is a simplified grid sound model, not full acoustic simulation.

Enemies accumulate suspicion rather than instantly detecting every sound. At suspicion 0.24 they turn toward a sound, and at 0.44 they approach its last position. If visual suspicion reaches 1 or the player gets too close, the enemy is alerted. Alerted enemies pursue their last seen location, search for a few seconds after losing sight, then return to their patrol. Visible enemies show ? or !; the HUD displays stance, noise and awareness of foes in view.

A crouched player can make a sneak attack when an unaware enemy has low suspicion, is outside its direct view, within 1.6 tiles and aimed at. Press STRIKE to roll two d20 (keep the higher) and add d6 to successful damage. Critical hits double base and bonus damage dice. The surprise strike comes before initiative; all surviving nearby participants roll, and surviving foes turn to face the player, who stands for combat. No profile or ranked-score changes.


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



## Inventory and equipment
Press I or Character & gear. It pauses the adventure and displays owned items, equipped slots, current stats, and item effects. Each class starts with its own weapon, travel gear, and one healing draught. Looted equipment is run-local and stays equipped across floors. Equip only owned gear outside encounters; replacing a slot does not stack bonuses. A trinket may be removed. Chests award their original gold and immediate healing, plus a stored draught and a defined equipment reward. Walk over draughts to collect them even at full HP. Press H, Potion, or Drink in the sheet to restore up to 20 plus WIS and equipment healing bonuses. It is never consumed at full HP or outside the player's turn during combat; a combat potion consumes the turn.

| Equipment | Slot | Effect |
| --- | --- | --- |
| Tempered class weapon | Weapon | +1 attack, +1 damage |
| Padded brigandine | Armor | +1 AC, 4% louder footsteps |
| Iron ward | Armor | +2 AC, 18% louder footsteps |
| Quickstep charm | Trinket | +2 initiative, 10% quieter movement |
| Ember talisman | Trinket | +1 AC, +4 potion healing |

Gear bonuses are derived on top of character/class modifiers. Loot locations are deterministic; the Warden drops the Ember talisman. No selling, equipment durability, randomized affixes, weight, magic spell lists, persistent saves or enemy reinforcements mid-fight yet. The class weapon's appearance, reach and damage die remain unchanged by the first upgrade.
