# The ghost

`ghost.blend` holds the rigged mascot with seven actions: idle, wave, hop, cheer, scared, knock and fall. The site loads one export of it, zipped and unzipped.

| File                         | Used for                            |
| ---------------------------- | ----------------------------------- |
| `public/models/ghost.glb.gz` | every scene with the mascot         |
| `public/models/ghost.glb`    | the same, for browsers without gzip |

## Change him

Edit `ghost.blend` in Blender 5, save it, then run this from the root of the repository:

```bash
cd blender
blender -b ghost.blend -P export_glb.py
cd ..
node scripts/optimise-models.mjs blender/ghost.glb public/models/ghost.glb
```

The last step drops animation channels that never move and compresses the meshes and writes the `.gz` next to it.

The site finds things by name, so keep the action names, the materials and the bone called `head`.

## Rebuild him from nothing

`build_ghost.py` makes the mesh, materials and rig in code and runs `actions.py` for the animations. It overwrites `ghost.blend`, including anything changed by hand:

```bash
blender -b --factory-startup -P blender/build_ghost.py
```
