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
