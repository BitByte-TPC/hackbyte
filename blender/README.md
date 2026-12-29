# The ghost

`ghost.blend` holds the rigged mascot with seven actions: idle, wave, hop, cheer, scared, knock and fall. The site loads two exports of it.

| File                      | Used for                            | Made by           |
| ------------------------- | ----------------------------------- | ----------------- |
| `public/models/ghost.glb` | every scene with the mascot         | `export_glb.py`   |
| `public/models/crowd.glb` | the ghosts on the team page, no rig | `export_crowd.py` |

## Change him

Edit `ghost.blend` in Blender 5, save it, then run this from the root of the repository:

```bash
cd blender
blender -b ghost.blend -P export_glb.py
blender -b ghost.blend -P export_crowd.py
cd ..
node scripts/optimise-models.mjs blender/ghost.glb public/models/ghost.glb
node scripts/optimise-models.mjs blender/crowd.glb public/models/crowd.glb
```

The last step drops animation channels that never move and compresses the meshes. It takes the ghost from 892 KB to 394 KB.

The site finds things by name, so keep the action names, the materials and the bone called `head`.

## Rebuild him from nothing

`build_ghost.py` makes the mesh, materials and rig in code and runs `actions.py` for the animations. It overwrites `ghost.blend`, including anything changed by hand:

```bash
blender -b --factory-startup -P blender/build_ghost.py
```
