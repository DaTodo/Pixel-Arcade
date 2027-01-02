# Game Studio: create games with reusable components

Open the owner-only Studio and choose a **New game template**. Blank 3D and Outdoor Adventure use the Dungeon Depths runtime (first-person exploration, optional monsters and turn-based combat). Dungeon RPG starts with a sample sigil, chest and monster. Survival Horror uses the After the Bell runtime (one monitor and one breaker are still required). Projects are local to this browser; export backups. A private playtest does not publish a game or submit official leaderboard scores.

## Create a collectible and an exit objective
1. Create a blank project and add a Decoration. Choose a built-in or imported model.
2. Select the decoration in the Inspector and enable **Interaction component**. Set the Use prompt, range and activation. Enable **Hide collectible after use** (automatically disables collision and enables single use).
3. Change the action to **Add to named counter**, Name `gems`, Amount 1. Set a message if desired. Duplicate the collectible as many times as needed. Each copy has independent interaction state.
4. Under Floor settings > Additional exit requirements, add a condition for Counter reaches value, Name `gems`, At least 3 (or the number placed).
5. Playtest. Approach and face the collectible in the dungeon engine, then use E / USE. The model disappears, counter increases, and the exit only works after collecting enough.

Use named flags for switches or milestones (case-sensitive lowercase IDs, digits, underscores and hyphens). Counters start at zero, flags start false, elapsed time starts at zero. Conditions use ALL or ANY; counters and elapsed times use greater-than-or-equal. Add actions in order. In a decoration interaction, a failed condition shows a requirements message, but does not consume the interaction. A trigger can activate on entering a cell, on start (when conditions become true), or after a delay. Timer and start events fire once per floor visit. Additional exit requirements are independent of the existing built-in required items and custom objective flag. The **Complete custom objective** action satisfies the optional custom objective flag.

## Other tools
- Attach an interaction to a solid nonanimated model such as a switch; line of sight ignores that object's own collider, but not intervening walls, other furniture or closed doors. Collectibles and the visual spin/bob animations must be non-solid.
- Use action chains to open a locked door, change a point light, play an imported sound, update flags/counters, complete a custom objective, or (Dungeon engine only) heal and activate dormant enemies.
- Set player walk/crouch speed and interaction reach per floor; in horror, set sprint speed and flashlight battery drain. Reset controller defaults to preserve the original engine settings.
- In Dungeon projects set the exit destination to a later floor or finish the chapter. The single-floor playtest intentionally ends when exiting the chosen floor; use Prepare release > Private playtest chapter for the full chapter.
- Enemy definitions and their existing stats, assets, patrol routes and dormant spawn settings remain editable.

## Code and data
- `dist/studio-data.js`: validates the optional component, condition, controller and transition fields.
- `dist/studio-runtime.js`: per-run flags, counters, event timers, entity interaction state and allowlisted actions.
- `dist/studio-extras.js`: visual-only spin, bob, and consumed-object visibility.
- `dist/level-editor/editor.js`: visual rule/action authoring, project and player controls.
- `dist/studio-projects.js`: starter templates, local project shelf and private release preparation.
- `tests/studio-game-builder.mjs`: test the two actual game simulations, validators and templates.

No arbitrary JavaScript, no new database tables, and no change to official campaign JSON. This is a foundation rather than a general-purpose physics/scripting engine: custom player combat systems, third-person camera, jumps, fully generic enemy AI and arbitrary engine/game types are not yet available.
