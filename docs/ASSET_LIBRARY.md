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

The first props are code-defined assemblies, not imported GLB models. Next add
a shared glTF/GLB model loader with original artist-created meshes (chairs,
lockers, doors, carts, characters) and modular dungeon stone/wood assets.
Test mobile performance before increasing texture dimensions or polygon counts.
