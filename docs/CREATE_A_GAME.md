# Build a new game from scratch — RetroPlayForge Game Studio

This release combines the shared 3D engine and a visual game-authoring workflow.
It does not overwrite Dungeon Depths, After the Bell, or any ranked game.

## 1. Create a project

Open **Game Studio** → **Create new game**. Enter a title, choose:

- **Exploration / puzzles:** no player attacks and no enemy contact damage by default.
- **Survival horror:** evade patrolling enemies; a detected enemy that reaches the player causes defeat. No school-specific breaker, fuse, key, or monitor is required.
- **Real-time action:** an attack button, configurable damage, reach, attack cooldown, enemy contact damage and health.
- **Dice-based RPG:** initiative, dice, classes, equipment, turn movement and enemy turns.

Each game has its own saved project ID and starts with Chapter 1 / Level 1.
The project header shows your game title and **independent game**, not Dungeon
Depths. Select an existing title under **Independent games** and click **Open**.
Studio remembers the last open project in this browser. Use **Open official
draft** to deliberately return to Dungeon Depths or After the Bell. Independent
games share the 3D runtime, not the official campaigns.

Every new project starts with an enclosed, empty map, a spawn and exit. Select
**Game settings** to adjust the defaults. Walk/crouch and interaction settings
on a floor can override the profile. These presets are first-person games;
the editor does not implement third-person or top-down camera modes.

Set the description, starting HP, movement, stamina, light, combat options,
minimap, visible statistics and inventory. XP and leveling are optional.
Turn-based attacks use the chosen class's dice and equipment; real-time damage,
reach and cooldown fields apply to real-time combat only.

## 2. Design the world

- Use **Terrain** to paint walls, doors, stairs, pillars, rubble, water.
- Click **3D scene** or **Split** to inspect it. Shift + drag or middle-mouse
  drags pan; scroll zooms; use **Walk** to inspect the scene at player height.
- Place and reposition the player spawn and exit. Import GLB objects,
  texture/materials, and sound effects. Use model-based collision or a custom
  box. Multiple furniture pieces may share cells; warnings help find overlaps.
- Set indoor/outdoor environment, lighting, surface materials, custom doors,
  exit model and labels. Use **+ Floor** and **+ Chapter** to create additional
  levels. Each chapter has its own opening and ending text. The game continues
  across chapters with the same inventory; a whole-game playtest follows all of them.

Select an enemy, set its character model, appearance, behavior and patrol, or
duplicate an enemy definition to create a different enemy type. Set enemy HP,
attack, movement and speed in the enemy definition section. The common adventure
profile supports both built-in monster and character packs.

## 3. Add game logic without code

**Example: The Lost Key**

1. Place a non-solid decoration (the key's model), enable interaction, set
   **Hide collectible after use**, and add **Give quest item**.
2. Enter ID `custom-exit-key`, display name "Exit key", amount 1.
3. In Floor settings → **Additional exit requirements**, add **Player has quest
   item** with the same ID and quantity 1.
4. Place or style the exit and write the objective and locked message.
5. In playtest, the exit won't work until the player collects the key.

For a puzzle lock or door, add an interactable with an item condition, a
**Consume quest item** action, and **Unlock and open door** with the target cell.
For an enemy challenge, use a counter requirement named `defeated-enemies`
with the number of enemies to defeat on that floor. The engine increments
that counter on defeat. Use **Damage player / hazard** on an enter trigger
to create an obstacle that hurts the player, or **Award score** on a successful
objective. Event conditions, flags, timers, sounds, lights, healing and
dormant enemy activation work without custom JavaScript. Name/counter rules
are per-floor; inventory is per-game.

## 4. Playtest

**Playtest floor** starts only the current floor. **Prepare release → Private
playtest chapter** starts the chosen chapter; **Test entire game** starts all
chapters from the beginning. The independent player has keyboard, touch joystick,
look, attack/use, inventory, pause and fullscreen controls. No ranked score
or account progression is submitted.

Use **Back to Studio** to edit again. Export a JSON backup; named draft projects
are stored in the current browser, not on the public site.

## 5. Release

For a deployed Cloudflare Worker with the existing `STUDIO_ASSETS` binding:
open **Prepare release**, enter a unique lowercase public URL ID, and explicitly
confirm redistribution rights. Click **Publish to arcade** and confirm the URL.
The game appears under **New adventures** on the homepage at
`/play/?game=your-game-id`. It is separate from the original games and unranked.
Publish the same ID with an explicit replacement confirmation to update it.
Use **Unpublish** to remove the release, while keeping your draft and R2 library.

Only referenced cloud assets are allowlisted via the specific published game's
URL. The catalog and private blob endpoints remain owner-only; the underlying
R2 bucket stays private. Unpublish revokes future access through the public
release routes, but cannot recall any files already downloaded. Embedded assets
that are included in a published game's JSON are likewise public. Review licenses
and never put confidential material in a project you intend to publish.

The owner gate checks Supabase administrator authorization server-side on all
publishing mutations. Public players are guests; no new account or leaderboard
rules are needed. Limits: 3 MB release request, 40 published games. Cloud storage
continues to use the existing bucket. Releases add small manifests and reuse
existing hashed asset bytes, with no duplicate cloud model or texture upload.

For the **demo branch**, run the existing Windows demo launcher or
`node scripts/demo-server.mjs`. In local Studio the release button is titled
**Release to local demo**. It creates a playable URL and catalog entry on loopback
only; releases last until you stop the local server. Embedded assets work but
private R2 files are unavailable in the local launcher. This is not a public deploy.

To promote the demo to production, preserve the existing main-branch
`STUDIO_ASSETS` R2 binding (bucket `retroplayforge-studio`) and the new
`/api/studio-games` worker routes. Verify owner-only Studio and try a test release,
play it in a signed-out browser and unpublish afterward.

## Scope and tests

This is a complete first-person author → test → release workflow within the
provided game systems, **not** an arbitrary game programming language. Physics
jumping, freeform scripts, custom gun models/ballistics, dialogue trees, save
checkpoints, arbitrary HUD layout, global leaderboard registration and 2D games
are future extensions. Legacy Bell projects are still supported as single-floor
escape releases; new configurable escape projects support multiple floors and
chapters. Existing game-specific presentation is preserved.

Run `node tests/studio-new-game.mjs` for the new game simulation and release security tests.
For actual Three.js scene/model checks set `THREE_MODULE` to the pinned version
0.160.1 module, then run `tests/dungeon-renderer.mjs` and `tests/model-library.mjs`.
