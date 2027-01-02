# RetroPlayForge 3D asset library

After the Bell is the first game using shared 3D assets. Its original gameplay,
collision geometry, map, doors and score mechanics are unchanged.

## Where to find things

- `dist/assets/3d/material-library.js`: material IDs, physical properties, async loading, caching and disposal.
- `dist/assets/3d/materials/<material-id>/color.webp`: visible color and surface detail.
- `normal.webp`: RGB surface direction; changes how light hits a surface without adding polygons.
- `roughness.webp`: grayscale surface roughness; dark = shinier, light = more matte.
- `dist/assets/3d/prefabs/school-props.js`: reusable locker and desk assemblies; box positions, sizes and material keys.
- `dist/after-bell-renderer.js`: builds the school and uses these assets.
- `dist/after-bell.js`: simulation and collisions (not edited for this upgrade).
- `scripts/generate-3d-materials.py`: original deterministic texture generator; Python with NumPy and Pillow. Run from the repository root to regenerate assets.
- `tests/asset-library.mjs`: map file, loading, cleanup and placement tests.

## First material collection

| ID | Used for |
|---|---|
| school-painted-wall | Worn two-tone corridor/classroom paint |
| school-terrazzo | Tiled school floor |
| school-acoustic-ceiling | Acoustic ceiling panels |
| school-varnished-wood | Desks and door leaves |
| school-painted-steel | Lockers and exit hardware |

All 15 maps are original, generated for this project, 512 × 512 WebP. No third-party art or recordings are included. Shared materials use the same downloaded maps across all objects, and the existing box instancing keeps draw calls low. The old canvas textures remain a fallback while files load or if the network fails.

## Using a material in another Three.js game

```js
import {MaterialLibrary} from './assets/3d/material-library.js';
const assets = new MaterialLibrary(THREE, renderer.capabilities.getMaxAnisotropy());
const material = assets.material('school-painted-steel');
const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.5), material);
scene.add(mesh);
// On scene exit, dispose your geometry and the shared material library.
assets.dispose();
```

Adjust roughness, metalness or normalStrength in the material manifest to tune
lighting. The roughness image overrides the flat roughness value once loaded.
Material objects are shared: changing one affects every object using that ID.

## Where to go next

The initial code-defined locker and desk remain in use; the new GLB packs below expand the choices for future games. Test mobile performance before increasing texture dimensions or polygon counts.

## Model packs: original GLB assets

Version 2 includes 39 models in four standard glTF 2.0 binary (GLB) packs:
12 dungeon, 12 school, 12 outdoor and three hall monitor variants. Models are
original, stylized, low-poly geometry using shared opaque PBR materials.
The packs can be imported into Blender individually; each named root is one
reusable asset. They use Y-up coordinates and metres, with floor-level origins
and +Z forward for characters. Parts may overlap intentionally as assemblies.
They are not skinned; the hall monitors now use 12 named articulated groups.

- `dist/assets/3d/models/dungeon.glb`: stone wall, arch, pillar, stairs, iron gate, door, treasure chest, barrel, torch, crate, altar and rubble.
- `dist/assets/3d/models/school.glb`: locker, student desk, chair, teacher desk, chalkboard, bookshelf, file cabinet, water fountain, clock, bench, bin and janitor cart.
- `dist/assets/3d/models/outdoor.glb`: pine, oak, birch, boulder, bush, grass, reeds, fallen log, fence, campfire, trail sign and footbridge.
- `dist/assets/3d/models/characters.glb`: Night Monitor, Custodian and Prefect.
- `dist/assets/3d/models/catalog.json`: names, IDs, descriptions and pack keys.
- `dist/assets/3d/model-library.js`: compact runtime loader for these packs, with shared materials and mesh buffers.
- `dist/asset-gallery/index.html`: interactive catalog (served at /asset-gallery/).
- `scripts/generate-3d-models.py`: editable original model generator; run with Python 3, NumPy and Pillow from any directory.
- `tests/model-library.mjs`: structure, plus optional actual Three.js runtime tests.

### Use a model

```js
import {ModelLibrary} from './assets/3d/model-library.js';
const models = new ModelLibrary(THREE);
const arch = await models.create('dungeon', 'stone-arch');
arch.position.set(3, 0, 6);
scene.add(arch);
const tree = await models.create('outdoor', 'oak-tree');
scene.add(tree);
// On scene exit, remove meshes and dispose this library.
models.dispose();
```

The library loads each pack once, and creates independent model transforms
while sharing geometry and materials. Do not dispose shared mesh geometry
individually while other model instances are still in the scene. This loader
supports the deliberately simple RetroPlayForge pack format (indexed or non-indexed
triangle geometry, UVs, embedded PNG color maps, opaque PBR materials, TRS nodes); use Three.js's official
GLTFLoader for arbitrary externally authored glTF files. The dungeon, school and outdoor GLB packs use solid PBR colors. The character pack includes embedded original fabric and skin color maps with UVs; the existing school surface texture sets remain separate.

### Hall monitor integration

After the Bell starts with the previous procedural enemy as a fallback.
It asynchronously swaps in `hall-monitor-night` when its GLB pack is loaded.
Twelve local pivots (head, spine, shoulders, elbows, hips, knees and ankles) receive the shared articulated animation system. The position, AI, line
of sight, difficulty and collision behavior remain unchanged. The two
alternate models are available to preview and are not randomized in gameplay.

## Hall monitor v2 details

- `scripts/hall_monitor_models.py`: character proportions, sculpted ring profiles, facial details, uniform details, embedded original fabric/skin textures, and joint hierarchies. The main generator imports this module.
- `dist/assets/3d/monitor-animation.js`: reusable distance-driven animation poses for idle, patrol, search, chase and capture; frame-rate-independent easing for joint rotations and heading.
- `dist/asset-gallery/index.html?collection=characters`: choose any of the three characters and use the animation preview menu.
- `tests/monitor-animation.mjs`: stride, joint articulation, easing, search, capture and turning tests.

Night Monitor remains the default in the game. Custodian and Prefect are gallery assets for future levels. Movement, AI, hit/collision sizes, scoring and audio are unchanged. These are stylized articulated meshes, not a weighted skeleton or motion-capture rig. The embedded textures multiply uniform/skin material tints and are shared across the three designs.

## Dungeon monster collection

Six original reusable GLB models in `dist/assets/3d/models/monsters.glb`.
Hollow Shade, Stone Sentinel and Hollow Warden correspond to the existing
Dungeon Depths enemy types. Ashbone Guard, Mirefang Crawler and Rift Golem are
ready for future chapters; they do not change current enemy placement or stats.
Humanoids have joint groups compatible with the shared pose system; the six-legged
crawler has its own leg pivots and preview animation.

The current Dungeon Depths renderer is a 2.5D raycaster, not Three.js. To use the
new art now without rewriting the game, `monster-sprites.webp` contains 24
transparent model-rendered frames (four directions, idle/attack, three enemies).
`dist/assets/3d/monster-sprites.js` selects and shades those frames. The raycaster
draws them in its existing wall/cover depth strips, preserving fog, orientation,
targeting, combat, and the original pixel-art fallback. These are pre-rendered
sprites in the present game, not real-time skeletal 3D meshes.

Regenerate the models and atlas:
1. `python scripts/generate-3d-models.py` (NumPy/Pillow)
2. `blender -b -t 2 --python scripts/render-monster-sprites.py`
3. `python scripts/prepare-monster-sprites.py`

Gallery: /asset-gallery/?collection=monsters. Editable model designs:
`scripts/dungeon_monster_models.py`. Animation preview adapter:
`dist/assets/3d/monster-animation.js`. Tests: `tests/monster-sprites.mjs`.

## Dungeon 3D engine

See [DUNGEON_3D.md](DUNGEON_3D.md) for the rendering architecture, model assets, lighting and gameplay boundaries.

## Surface material gallery and level editor

The gallery now has a searchable PBR materials collection showing color, normal and roughness maps and a shaded sphere preview. Use the Copy asset ID button to reference a model from JSON or the [level editor](LEVEL_EDITOR.md). The three new original textures are dungeon-cut-stone, dungeon-flagstone and dungeon-aged-wood (generate with `python scripts/generate-dungeon-materials.py`). They are available for preview and download, but have not yet replaced the live dungeon renderer’s materials.
