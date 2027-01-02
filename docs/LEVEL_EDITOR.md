# RetroPlayForge level editor

Open **/level-editor/** on the arcade or the local demo server. Choose Dungeon
Depths or After the Bell; the editor opens the current published campaign and
enemy JSON files. It saves a separate local browser draft for each game.
No accounts or backend writes are required, and a draft is not a published level.

## Design a level

1. Choose a chapter and floor. Dungeon Depths lets you add/delete floors;
   After the Bell currently plays one school floor and one monitor.
2. Choose a terrain brush and draw by clicking or dragging. D creates a
   swinging door; its underlying cell remains floor. The perimeter is locked
   to walls. Use zoom or Pan map to navigate large maps.
3. Place the player, exit, enemies, items and chests/props. Select any
   marker or choose it from the object list to change its coordinates or
   move/delete it. Use the inspector to edit properties and add patrol or
   alternate pickup points. Multiple objects on the same cell can be
   selected by clicking repeatedly or using the object list.
4. Set objective text, requirements and the theme under Floor settings.
   Chapter settings changes story text. Enemy definitions edits the shared
   type's stats/model; duplicate an enemy type if you want a custom variant.
5. Validate. The games' actual JSON compilers check tile symbols, map shape,
   placements and objectives. Validation does not guarantee reachability
   or that a door looks appropriate in an open room: playtest your changes.
   Resizing retains existing placements even if they become invalid, so
   reposition any affected objects. Undo and redo support edits in the current
   editor session.

## Playtest without affecting scores

Click **Playtest floor** and start the ordinary game. The selected floor is
loaded from same-tab session storage using the same compiler and real game
renderer. The game page is marked Editor playtest, skips account initialization,
and does not save personal bests or submit ranked scores. Click Return to
level editor to reopen the local draft. Only the selected floor is playtested;
cross-floor campaign progression is not tested by this mode.

## Export and publish

- Export project saves a combined JSON backup, including both files.
- Export campaign.json and enemies.json creates the exact files the engines
  read, ready for the matching dist/dungeon-data or dist/after-bell-data folder.
- Import accepts a combined project, a campaign, or enemy definitions.
  The editor validates imported data before replacing the draft.
- Reload published discards the current local draft after confirmation.
- Browser drafts may be lost if site data is cleared; export frequently.
- To publish, commit the two exported JSON files to your GitHub demo branch
  after testing. Regenerate the corresponding compatibility backup:
  node scripts/build-dungeon-data.mjs or node scripts/build-bell-data.mjs.
  Merge to main when ready. The editor does not write to GitHub itself.

## Gallery

The linked asset gallery includes all model collections and a PBR materials
collection, search, copyable asset IDs, model animation previews, per-map
texture downloads and 3D material sphere previews. New original procedural
cut stone, flagstone and aged wood materials are gallery-ready. They are
not yet assigned to Dungeon Depths geometry. The editor can assign compatible
enemy model IDs; arbitrary new prop/material assignment is a future engine
and schema feature. School furniture and dungeon tiles currently use the
existing engine-supported asset types.

## Materials, characters and sound FX

Use **Asset library** to import files from your computer. Select a built-in
or imported material under Level materials; select a map cell for a local
override. Walls use the solid wall cell, floors and ceilings the open cell,
and door panels the door cell. Decorations and furniture keep their original
materials. Material imports accept a color image and optional normal and
roughness maps (PNG, JPEG or WebP; 256 KiB per map).

For a character, choose a model in Enemy definitions to change all enemies
of that type, or choose an individual enemy in the inspector to override it.
Imported GLB files (768 KiB max) must contain simple static meshes with
TRS transforms and no skins, animations, compression or external images.
The game fits the model to the enemy; imported static models do not have
the original articulated animation.

In the Sound FX mixer, select an event and choose a scope: entire floor,
selected cell, or selected monitor (After the Bell only). Choose the original
sound, mute, or an imported WAV, MP3 or OGG effect (512 KiB max). For custom
effects set volume and playback speed/pitch, then preview. Player footsteps
and door sounds use their actual map cells; the monitor can carry its own
footstep, spotted and caught overrides as it moves. Custom one-shots play
without spatial attenuation; the original soundtrack and procedural sound
remain unchanged when no replacement is configured. Use the game's Sound
toggle during playtesting.

Imported files are embedded in campaign.json, with a conservative shared
1.8 million-character payload limit per project to fit browser storage.
Both the project export and campaign export contain the imported files.
Export your work regularly. Publishing requires committing campaign.json
(and enemies.json when changed), not uploading from the public editor.
For bigger textures, models and sound banks, use repository assets instead
of the embedded format; a separate asset-folder workflow is future work.

## Editor workflow improvements

Drop a single GLB, WAV, MP3, OGG, or a set of material images on the asset
import area. For a material set, name normal and roughness files with
"normal" / "rough" in their filenames. Confirm the name and import. File
selection and the original limits remain available.

Click **Save to shelf** next to an imported asset to keep an IndexedDB copy
shared between the two games on this browser. In another game open Shared
asset shelf and choose Use in project. This is not online/cloud storage.
Each project copies imported data into its campaign export, so publishing
and playtesting still work without access to the shelf.

The 3D asset preview lets you browse original gallery assets and imported
materials/models. Drag to orbit; close the preview to release GPU resources.
Select an enemy and edit Visual scale, Model yaw, and Height offset; use
Preview selected model. These settings change visual appearance in WebGL,
not collision or AI. The dungeon compatibility renderer retains its sprites.
Cell, patrol, and starting heading remain independent gameplay settings.

The sound FX mixer supports hearing radius (0 = previous non-spatial
behavior), random pitch variation and an optional alternate sound. Stereo
panning and distance attenuation use the player position and heading;
custom sounds do not yet include wall occlusion/reverb. Select a map cell
and add an ambient sound zone to loop an imported effect within its radius.
The map displays the zone outline. Up to four nearby zones play together;
loops stop on exit, pause, mute, or level transition. Original game audio
remains unchanged. Only import audio that you have rights to use.

Visual scale/yaw/height also apply to collectible items and dungeon chests.
Position offsets for enemies, pickups and chests are constrained to their
selected map cell. The school furniture continues to use its existing position
and rotation controls; its physical dimensions are unchanged.

## RetroPlayForge Game Studio

Open **/studio/** (the original **/level-editor/** still works). The Studio
uses the same campaign/enemies JSON, browser drafts and unranked playtest mode.

- **2D map / 3D scene / Split** switches the workspace view. Drag to orbit,
  scroll to zoom, click a tile in either view to select or apply the current
  editing tool. Use Walk and WASD/arrows (or the on-screen arrow buttons)
  to inspect the level from near player eye height. In Orbit, hold Shift and
  drag (or drag with the middle mouse button) to translate the camera without
  rotating it. Pan 3D enables the same movement with a plain drag on mouse
  or touch, without painting or selecting tiles. Scroll to zoom; panning is
  finer when zoomed in. Return to Orbit to click and edit cells. Home view resets the
  camera to the level's spawn and overview. The Walk camera is for editing,
  not gameplay; it does not run enemies, objectives or dynamic door collision.
- **Decoration** places a GLB model from any built-in asset pack, or a
  previously imported static GLB. Select the asset in the tool's dropdown
  and click a walkable cell. Alternatively, select an asset in the 3D asset
  preview and click or drag Place model on map onto either viewport.
  Change position/offset, rotation, size and height in the inspector. Scene
  decorations are cosmetic and do not change gameplay collision. Use existing
  terrain and fixture tools for actual barriers.
- **Point light** creates an individual light. Select it to edit color,
  brightness, radius, height, position and flicker. Turn on Light preview to
  reduce the editor's fill light and inspect the custom lighting. Both games
  load these point lights in their WebGL renderers; existing game lights are
  preserved. Custom lights are visual only, not AI visibility modifiers.
- Imported and catalog models can be combined in the same project;
  existing furniture and enemy definitions remain independent.
- Each floor supports up to 100 decorative models and 8 custom point lights.
  Scene rendering is an approximate editing view, with simplified versions
  of base terrain, pickups, fixtures and doors; playtest remains the final
  check of the actual gameplay, lighting, animations and collision.
- A published game still requires validated JSON exports to be committed
  to GitHub. The public Studio cannot upload to production by itself.

## Studio logic and scene hierarchy

Use **Scene hierarchy** to search by object name, group or cell. Decorations, lights and event triggers can be named. Select one of these objects (or a treasure chest), choose **Duplicate**, then click its new position. All edits participate in the existing undo/redo and project export workflow.

### Solid decorations

Select a decoration and choose **Collision → Solid cell**. The entire tile is reserved for movement collision and enemy routing, regardless of model size, rotation or offset. The 2D logic overlay draws a red outline; the 3D scene shows a red floor pad. Solid cells cannot contain a spawn, exit, door, patrol waypoint, pickup (including alternates), chest, prop, another solid decoration or trigger. This is intentionally grid-based collision, not automatically generated mesh physics. It does not block vision, attacks, or cast additional shadows.

### Events

Choose **Event trigger**, then click a clear floor tile. Configure:

- **Condition:** always, or a game-specific objective flag (key/fuse/power or sigil/relic/wardenDefeated).
- **Action:** show a message, or unlock and animate a target door open. Choose an existing door from the drop-down or pick it on the map.
- **Door starts locked:** if enabled, the player and AI cannot open the door until a configured event activates it. The door is removed from AI routing while locked. Events do not award score.
- **Activation:** once per floor visit/run, or each re-entry. If the condition becomes true while the player is inside the cell, the event activates on the next update. State resets on restarting or re-entering a floor. Multiple events targeting the same locked door act as alternative unlocks.
- **Message:** optional for door events and required for message events (44 characters max).

A teal dashed link on the 2D map (or teal line in 3D) connects an event to its target. A trigger stays invisible in gameplay. Moving a door through the editor updates its linked events; a referenced door cannot be removed before its event target is changed. Logic overlays can be toggled separately from the light preview.

Example floor JSON fields:

```json
{
  "decorations": [
    {"name":"Stone obstacle","cell":[3,2],"pack":"outdoor","model":"boulder","solid":true}
  ],
  "triggers": [
    {"name":"Secret passage","cell":[2,3],"action":"open-door","target":[5,4],"condition":"sigil","lockOnStart":true,"once":true,"message":"Secret passage unlocked"}
  ]
}
```

The example assumes clear map cells and an existing door at [5,4]. Substitute condition "key" for After the Bell. Older maps work without these optional fields. Validate the project, then use **Playtest floor** to check accessibility, objective order and gameplay. The format validator does not solve the entire level or guarantee reachability. Export the campaign and enemy JSON to publish through GitHub; local drafts never automatically replace production maps.

## Private Game Studio — phases 4–8 (first release)

### Access
Sign into the existing RetroPlayForge administrator account, then choose **Game Studio**
on the account page, or open `/studio/` directly. The Cloudflare Worker validates the
**existing** server-side administrator/session RPC before serving the editor, asset gallery
or project-manager script. It denies unauthorized requests even when an owner tool URL
is known. The public game engine, published maps and shared game assets remain public.
No service-role credentials or new database permissions are needed. Owner access uses
a short-lived secure HTTP-only cookie and checks the live admin role for protected requests.
Use **Lock Studio** when finished, and sign out of the arcade on a shared computer.
Local browser storage is not encrypted: avoid using shared browser profiles and export backups.

### Create and manage independent projects
Select Dungeon Depths (RPG) or After the Bell (school horror) while in the official draft,
then choose **New blank project** or **Copy current project**. Named projects are separate
from the official drafts and are saved in IndexedDB in the current browser. Open, rename,
delete, import or export projects independently. A complete project import creates a new
named project. Add chapters with **+ Chapter** and dungeon floors with **+ Floor**.
Playtest the current floor or prepare a release and privately play the selected chapter
(all its dungeon floors, or one school floor). Existing official campaigns are not overwritten.

### Visual scripting
Place an event trigger and edit its ordered visual cards. Set activation, condition, and up to
12 actions. Move actions up/down, remove actions and append additional actions. Supported actions:
- Display a message.
- Unlock and open a door (optionally lock it at start).
- Play a project-imported sound.
- Enable or disable point lights at a target cell.
- Complete a custom objective; optionally require it to exit a floor.
- Activate a dormant enemy (Dungeon Depths only).

For example, place a dormant enemy, place a trigger, add an unlock-door action, then an
activate-enemy action targeting that enemy cell and a complete-objective action.
Conditions can use the existing engine's quest flags or the custom objective flag.
Runtime state resets on republication/playtest/re-entry; events never award official score.
There is no arbitrary JavaScript execution or general node-graph scripting.

### Character animation and terrain
Select an enemy to change animation speed/style without changing gameplay stats.
Supported built-in articulated rigs can preview idle, walk, run, search and attack/catch.
Imported static GLBs remain static; full skeletal animation import is not supported.
Square and round brushes support radius 0–4 cells. For Dungeon Depths choose
**Environment → Open-air terrain**, paint stairs/raised platforms, rubble, water,
and place outdoor models. This is grid-based stepped terrain, not smooth mesh sculpting.
School levels retain the one-monitor interior engine.

### Prefabs and release
Select a decoration, point light or chest, save it to the prefab shelf, then place the
same configured object from the shelf in another project. The shelf includes referenced
imported model data where needed; format and collision rules still apply.
**Prepare release** makes a validated snapshot for private chapter playtest or export to
JSON. Exporting does not deploy or expose your game. Publishing to the public arcade
requires an intentional GitHub integration/review and deployment; Studio has no Github
write credential and no public user-creation/share-link platform.

### Code guide
- `dist/studio-projects.js`: local project/prefab persistence, release validation.
- `dist/studio-data.js`: shared JSON schema, events and settings.
- `dist/studio-runtime.js`: event execution and collision state.
- `dist/level-editor/editor.js`: workspace, project manager, action chain, terrain and inspector.
- `dist/assets/3d/studio-animation.js`: per-character animation overrides.
- `src/studio-access.js`, `src/worker.js`, `wrangler.jsonc`: server-side owner access.
- `tests/studio-phase8.mjs`, `tests/studio-access.mjs`: feature and authorization tests.

## Private R2 asset manager

1. In the Cloudflare dashboard, open **R2 Object Storage**. Activate R2 only
   after reviewing the billing terms/free allowances.
2. Create a **Standard** bucket called `retroplayforge-studio`. Leave public
   access and the public development URL disabled. Do not generate API keys.
3. Bind it to the existing `retroplayforge` Worker under variable
   `STUDIO_ASSETS`, type **R2 bucket**. The durable Wrangler configuration is:
   
   ```json
   "r2_buckets": [
     { "binding": "STUDIO_ASSETS", "bucket_name": "retroplayforge-studio" }
   ]
   ```

   Add the binding to `wrangler.jsonc` after the bucket exists; a redeployment
   then preserves it. Until the binding is present, the Worker returns a clear
   unavailable status and Studio supports its previous local embedded mode.
4. Sign in as the arcade owner and open Studio. Choose **Private cloud library**.
   Download the 1K ZIP from your asset source and drag it into the importer.
   Review detected assets, set source/creator and license, then optimize/import.
   The catalog is stored as small R2 JSON manifests, so no database migration
   or extra Supabase storage is required. Project drafts remain local.

Optimization: economy mode caps color/NormalGL at 1024px and roughness/metalness
at 512px, target sizes 180/220/80 KiB respectively; it chooses WebP with adaptive
quality/downscaling or retains a smaller suitable original. Detail mode allows
up to 2048px. The actual optimized byte sizes are shown after import; target
sizes are not guaranteed. ZIP archive files are never stored. Preview images,
unsupported application files, AO, height/displacement and DirectX normals
are skipped for named PBR sets. The runtime supports color, NormalGL,
roughness and metalness. Import static compatible GLBs as-is; arbitrary
animations, Draco/meshopt, rigged GLBs and mesh simplification are not supported.
OGG/MP3 are retained; WAV can be downsampled to 24 kHz PCM, retaining up to two
channels. Convert large sounds to OGG/MP3 offline for more substantial savings.

R2 keys contain SHA-256 hashes, so identical optimized bytes are stored once,
even across projects. The Studio displays current bucket occupancy, with an
8 GB upload target and 12 MiB per-file / 24 MiB per-request limits. The target
is an app-level check, not a Cloudflare billing cap or account-wide meter;
concurrent writes, other buckets, operation usage and peak monthly occupancy
can affect the bill. Only authorized owner requests can list, upload or read
the files; use the Cloudflare dashboard to monitor actual account usage.
The library deliberately has no destructive delete action to avoid breaking
saved projects; removing an asset from a project does not delete its blob.
Use the explicit **Prepare release** workflow to download a ZIP containing
cloud files under `dist/assets/studio-releases/` and reviewed JSON referencing
those paths. This is a manual release package, not direct public publishing.
Keep private draft JSON backups and the R2 bucket; raw project JSON containing
private references is not a standalone backup of the binaries.

Code: `dist/level-editor/asset-import.js` (ZIP parsing and optimization),
`cloud-assets.js` (owner-only API client), `src/studio-storage.js`
(R2 upload/catalog/usage), `tests/asset-import.mjs`, `tests/studio-storage.mjs`.

## Precision furniture placement (both games)

1. Select **Decoration** and a model (e.g. school locker). Select a placement snap
   of 0.1 or 0.05 cell, or **Free**, and click the floor. The object origin can
   share a cell with other decorations.
2. In the Inspector, choose **Model bounds (automatic)** or **Fit collision to
   model**. Studio reads the actual GLB geometry and saves normalized width,
   height and depth in the level JSON. This also works for imported static GLBs.
   A **Custom box** uses world-cell dimensions; editing width, height or depth
   converts automatic bounds to custom. Local offsets move the box relative
   to the object's rotation. **None** is visual-only; **Legacy full cell** is
   provided for compatibility.
3. With the object selected, choose **Move freely (2D / 3D)** and click or drag
   to reposition. Alt+drag vertically in 3D or edit Height offset numerically.
   Shift+drag remains camera pan. World X/Z let you enter exact coordinates.
4. Select **Duplicate**, enable **Repeat placement / duplicate**, and click
   multiple destinations. Select exits repeat mode. Each copy keeps its
   model, scale, rotation, lift and collision settings.
5. Enable **Collision bounds** in the view toolbar. Cyan shows individual
   bounds; orange shows overlapping solid decorations. Overlaps between
   furniture are warnings, not errors. Blocking a gameplay spawn, pickup,
   trigger or door is still a validation error. Playtest before publishing.

The model-based bounds are an oriented rectangular approximation of the GLB,
not per-triangle physics. Box height determines whether the character can
walk underneath. Runtime movement uses a circle against an oriented box;
AI still plans using cell-center waypoints and checks the connecting paths,
so particularly narrow/off-center passages should be playtested. Native
school props retain their existing behavior (e.g. hideable lockers);
use Decoration for individually adjustable furniture models.

JSON example (size order is X, height, Z):
```json
{"cell":[4,4],"offset":[-0.25,-0.25],"pack":"school","model":"school-locker","scale":0.8,"rotation":0,"lift":0,"solid":true,"collision":{"mode":"model","size":[0.3,1,0.25],"offset":[0,0,0]}}
```

The ratios above are illustrative; Fit collision to model calculates the
actual asset's proportions. Old JSON with only `solid: true` still uses the
full legacy tile; convert it in the Inspector when desired. No database
migration or changes to the Studio authorization gate are required.

## Duplicate cells and furniture groups

- Select a cell in either workspace view and click **Duplicate cell furniture**.
  Click a destination cell. All decorations, point lights and non-objective
  school props anchored in the source cell are copied with their original
  offsets, scale, rotation, lift, collision and other settings. **Repeat
  placement / duplicate** stamps the same source repeatedly, without drift.
  This deliberately does not duplicate terrain, player spawn, enemies, quest
  objects, chests, doors, or event triggers.
- **Select cell furniture** selects all eligible objects in a cell. To select
  objects across multiple cells, hold Ctrl (Cmd on Mac) and click the 3D models
  or Scene hierarchy entries; on touch enable **Multi-select**. The Inspector
  lists individual members. Click **Group / rename** (or Ctrl+G) to save group
  membership to the draft; ordinary selection of a member reselects the group.
- **Duplicate group** (Ctrl+D) stamps the entire selection at once. **Move
  group** uses the clicked destination as the group's center with the current
  placement snap, preserving the relative offsets. The Inspector also accepts
  exact group center coordinates and relative rotation in degrees, including
  +/-90 degree buttons. Rotation is about the average member position.
- **Save group prefab** stores the assembly on the existing private,
  browser-local prefab shelf. Open it using **Prefab shelf → Place prefab**
  in any level. Imported model references are reused rather than duplicating
  their binaries; cross-game placement of native school props is restricted.
  Click a member in the group Inspector to edit it separately; **Ungroup**
  removes grouping metadata without removing the objects.
- Copies receive distinct group IDs. Group moves and stamps are a single
  undo step; out-of-bounds, invalid gameplay conflicts and object limits
  reject the whole edit. Furniture collision overlaps remain warnings.
  Native school props retain their existing engine collision behavior.

Group metadata (`studioGroup` and `studioGroupName`) is editor-only, stored
with raw objects in the draft/export. Both game compilers continue to ignore
it and receive the usual individually positioned objects, so no runtime or
database migration is needed.

## Replace built-in objects and customize scene appearance

Select a yellow **X** (Exit), door, pickup, chest, or school prop in the
Inspector. In **Object appearance**, choose **Custom asset / material**.
Select an imported texture from Material, a GLB from 3D model, or both.
Choose Game default to restore the old visual. Imported files still use the
existing private asset library and release-export workflow.

- **Exit:** set model/material, scale, rotation, height and local visual
  offsets. Use a blank sign label to hide the sign (for a model with a
  built-in sign). After the Bell also supports a custom interaction prompt.
  Optional swing, slide or lift animation starts when the existing objective
  requirements are met. In After the Bell the player still activates the
  exit; Dungeon Depths still advances when the player approaches it.
  Interaction offset X/Y is separate from visual offset X/Z.
- **Regular door:** set the moving leaf's material/model. The model is fitted
  to the original leaf dimensions and follows its hinge. Fixed frame/jamb
  geometry remains unchanged, so physical collision and opening logic stay
  aligned. Moving/deleting a door moves/removes its appearance override.
- **School props, pickups and dungeon chests:** choose a replacement model or
  textured primitive; reuse the original object role, e.g. fuse pickup,
  breaker, hiding locker or chest loot. A styled chest is a static model in
  both closed and opened states. Existing native prop collision does not
  change with the replacement visual; use adjustable decorations when an
  independent furniture collider is needed.
- **Dungeon special terrain:** select a pillar, crate, rubble, water or
  barricade cell. Selected cell assets → Terrain asset allows a model or
  material override without changing the terrain's mechanical role.
- **Floor settings:** background, fog color, ambient light color/intensity,
  and a switch to disable automatically generated dungeon wall torches.
  Light preview uses the selected ambient settings. Custom point lights
  remain visual effects, not a replacement for every stealth-light rule.

These are optional JSON fields: `exitStyle`, `doorStyles` (by cell),
`style` on items/props/chests, `terrainStyles` (by cell), and
`sceneSettings`. Old campaigns work unchanged. Use the game playtest to
confirm visual/interaction alignment. Custom assets are rendered in the
WebGL view; Dungeon Depths' emergency 2D fallback uses its original sprites.
