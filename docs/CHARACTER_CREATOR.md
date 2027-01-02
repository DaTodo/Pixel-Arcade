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

## Anatomical Creator (upgrade)

New **Hollow stalker**, **Revenant**, and **Ash wraith** designs start in
Anatomical mode. Existing presets/drafts continue to use Classic mode; switch
**Mesh style** at any time for a different workflow. Anatomical characters use
original UV-mapped lofted surfaces and weighted bones across elbows and knees.
Head, torso, fingers and clothing surfaces are separate overlapping components,
not a single watertight sculpt. Body/face controls rebuild the mesh at export
time (baked deformation) rather than storing editable glTF morph targets in
the resulting file. Preset JSON retains those parameters.

- Sculpt body proportions, gauntness, ribs, hunch, eye sockets, jaw, mouth and
  finger/leg length.
- Select natural/pale/mottled/cracked/stone/scaled surface, adjust weathering,
  veins and roughness. Three original 128×128 procedural PNG maps (base color,
  normal, metallic/roughness) are embedded in the model, so previews and
  published models need no separate textures.
- Use Face view or Horror lighting to inspect the result. Gear options remain
  in Classic mode pending equipment support for skinned meshes.
- Export or save to the private R2 library as before. Typical advanced models
  are about 530–575 KiB, within the existing 768 KiB embedded-model limit.
  Multiple embedded models may hit the project-wide limit; use R2 to reuse them.

Custom self-contained GLBs can now use the pinned Three.js GLTFLoader for
standard skeletal meshes, morph targets and animation clips. Clip names such as
Idle, Walk, Run, Search and Attack are mapped to game states. Models with
arbitrary external URLs, excessive complexity, or required Draco/Meshopt/KTX2
decoders are rejected; export uncompressed embedded GLB. The lightweight loader
continues to handle our original and anatomical packs. Each skinned model
instance gets independent bones. No existing levels, public release data,
Supabase credentials or R2 bindings are modified.

For full Node regression checks, supply the pinned Three module and the
matching GLTFLoader module (with its imports resolved locally):
`THREE_MODULE=/path/to/three.module.mjs GLTF_LOADER_MODULE=/path/to/GLTFLoader.mjs node tests/anatomical-creator.mjs`.
