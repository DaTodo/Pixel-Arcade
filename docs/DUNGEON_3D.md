# Dungeon Depths: real-time 3D engine (first pass)

Dungeon Depths retains its existing RPG model. The new WebGL renderer is a
view over that model, not a second game implementation.

## Files and responsibilities

| File | Responsibility |
| --- | --- |
| dist/dungeon-depths.js | Game simulation, classes, inventory, enemy AI, initiative, dice results, map exploration and HUD. |
| dist/dungeon-renderer.js | Reusable Three.js scene, camera, textures, GPU instancing, imported props and monsters, lights and doors. |
| dist/raycast.js | Grid geometry and collision, door segments, line of sight and world-to-screen projection. |
| dist/dungeon-data/campaign.json | Editable ASCII maps and enemy/chest/item placement. |
| dist/dungeon-data/enemies.json | Editable enemy stats and model IDs. |
| dist/dungeon-chapters.js | Generated compatibility backup; do not edit manually. |
| dist/dungeon-lighting.js | Torch/orb radius, falloff and flicker. |
| dist/assets/3d/model-library.js | Shared GLB loading and cloning. |
| dist/assets/3d/monster-animation.js | Reusable monster motion. |
| dist/main.js | Start, quality settings, renderer lifecycle and compatibility fallback. |
| tests/dungeon-renderer.mjs | Door alignment, real Three.js scene construction, projection, terrain, props, models, floor transitions, and resource cleanup. |

## Geometry and lighting

One grid cell = 2.4 Three.js world units. World X maps to dungeon X, world Z
maps to dungeon Y. Vertical heights and door geometry come from the same
collision/visibility rules as the RPG model. The player's eye is the model's
interpolated eyeHeight + elevation. Full stone walls, ceilings, floors, raised
landings, barriers, pillars, crates, puddles and rubble use opaque depth-tested
geometry. Existing model packs supply props and monsters; fallback meshes
are shown until the corresponding GLB loads.

The camera projection deliberately matches the previous raycaster's horizontal
and vertical scale so existing click/target logic and damage overlays align.
The world renders into the top 640x300 region of the original 640x384 game
rectangle. The existing HUD is a separate transparent 2D overlay, still
receiving pointer/touch events. The torch/orb is a physical camera-relative
mesh attached to the camera and provides the corresponding light radius,
tint and flicker. Fog limits long-distance visibility; High quality enables
point-light shadows. Class weapon art remains a 2D foreground overlay in
this first pass.

## Lifecycle and performance

Three.js is lazy-loaded on game start. If WebGL initialization fails or
the graphics context is lost, the original sprite raycaster continues the
same adventure. Static tile geometry is instanced; model data is shared
across instances. The quality selector adjusts render-buffer resolution
and enables expensive shadows only on High. Map transitions rebuild the
visible scene and discard stale async model placements. Leaving or
restarting a game disposes owned GPU resources. Low/Medium use no shadow maps.

## Test

```sh
node tests/dungeon-renderer.mjs
THREE_MODULE=/path/to/three.module.mjs node tests/dungeon-renderer.mjs
node tests/smoke.mjs
```

The full test uses actual Three.js math, geometry and model decoding and mocks
the browser GPU renderer; actual device rendering/performance should also be
tested. No simulation rules or campaign content have been changed.

See [Dungeon map editing](DUNGEON_MAPS.md) for the JSON layout and map legend.
