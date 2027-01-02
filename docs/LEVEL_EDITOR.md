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
