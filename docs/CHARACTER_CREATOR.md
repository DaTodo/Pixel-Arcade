# Character Creator

Open **Game Studio → Character creator** (private owner access). It is also at
`/studio/characters/`.

1. Choose a base: human, hall monitor, knight, goblin, skeleton or brute.
2. Edit the name, height, width, head size, arm length, six colors, hair/headwear
   and equipment. Drag the 3D preview; choose idle, walk, run, search, attack or
   neutral pose. Toggle the collision guide to see the neutral model bounds.
3. **Save design on this device** saves the editable slider settings. Export
   preset JSON to transfer those settings between computers. This does not
   upload a model or change existing characters.
4. **Save to cloud library** creates a compact GLB and uses the existing private,
   content-addressed R2 asset upload. **Save to browser asset shelf** is an
   offline alternative. **Download GLB model** exports the same model.
5. Return to Game Studio, choose the desired project, then in Asset library
   refresh the cloud library (or browser shelf) and use the character in the
   project. Select the model in Enemy definitions. Configure speed, health,
   damage, behavior, gameplay collision and visual scale in the level editor.
6. Private playtest before publishing. Existing games stay unchanged unless you
   assign a new model and publish the relevant game or level.

## Implementation

`dist/studio/characters/character-core.js` defines original procedural
humanoid meshes, articulated named pivot nodes, preset validation, and a compact
GLB writer. Geometry and materials are shared; there are no textures, external
assets or paid generation services. Preview and export use identical meshes.
The existing runtime animation system drives the pivot nodes, so GLB animation
clips and skeletal skinning are not needed. The After the Bell runtime now
animates imported models with valid pivots, while static models remain static.
Dungeon Depths already supports the same rig. Gameplay sizing remains
controlled by the existing renderer fitting, visual scale and simulation; the
height slider changes asset proportions/size, not the game's collision logic.

All creator files are under `/studio/` and inherit the existing owner-only
Cloudflare Worker routes. Models saved to R2 are private unless the owner
explicitly includes them in a published game. The browser shelf and editable
designs are device-local. Generated files are suitable for browser games, not
photorealistic human scanning or arbitrary skinned animation imports.

Run the tests using the pinned Three.js 0.160.1 module:
`THREE_MODULE=/path/to/three.module.mjs node tests/character-creator.mjs`.
