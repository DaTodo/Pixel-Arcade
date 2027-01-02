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
They are not rigged/skinned; character limbs use separate joint groups.

- `dist/assets/3d/models/dungeon.glb`: stone wall, arch, pillar, stairs, iron gate, door, treasure chest, barrel, torch, crate, altar and rubble.
- `dist/assets/3d/models/school.glb`: locker, student desk, chair, teacher desk, chalkboard, bookshelf, file cabinet, water fountain, clock, bench, bin and janitor cart.
- `dist/assets/3d/models/outdoor.glb`: pine, oak, birch, boulder, bush, grass, reeds, fallen log, fence, campfire, trail sign and footbridge.
- `dist/assets/3d/models/characters.glb`: Night Monitor, Custodian and Prefect.
- `dist/assets/3d/models/catalog.json`: names, IDs, descriptions and pack keys.
- `dist/assets/3d/model-library.js`: compact runtime loader for these packs, with shared materials and mesh buffers.
- `dist/asset-gallery/index.html`: interactive catalog (served at /asset-gallery/).
- `scripts/generate-3d-models.py`: editable original model generator; run with Python 3 and NumPy from any directory.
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
supports the deliberately simple RetroPlayForge pack format (non-indexed
triangle geometry, opaque PBR materials, TRS nodes); use Three.js's official
GLTFLoader for arbitrary externally authored glTF files. These new GLB
models have solid PBR colors, not UV texture maps; the existing school
surface textures remain separate and continue to be used by After the Bell.

### Hall monitor integration

After the Bell starts with the previous procedural enemy as a fallback.
It asynchronously swaps in `hall-monitor-night` when its GLB pack is loaded.
Five local pivots named head, leftArm, rightArm, leftLeg and rightLeg receive
the existing head-look and walk/chase animations. The position, AI, line
of sight, difficulty and collision behavior remain unchanged. The two
alternate models are available to preview and are not randomized in gameplay.
