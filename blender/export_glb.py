"""Writes ghost.glb from ghost.blend:  blender -b ghost.blend -P export_glb.py
glTF cannot hide objects over time, run drivers or subdivide, so this bakes them:
body subdivided once, hiding becomes a 'gone' shape key, rig motion is sampled per frame."""

import bpy, os

HERE = os.path.dirname(os.path.abspath(__file__))
arm = bpy.data.objects["GhostRig"]
vl = bpy.context.view_layer


def pick(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    vl.objects.active = o


for o in [o for o in bpy.context.scene.objects if o.type == "MESH"]:
    hide = {}
    for d in list(o.animation_data.drivers if o.animation_data else []):
        if d.data_path == "hide_render":
            hide = {
                "expr": d.driver.expression,
                "vars": [(v.name, v.targets[0].data_path) for v in d.driver.variables],
            }
    for p in ("hide_render", "hide_viewport"):
        if hide:
            o.driver_remove(p)
        setattr(o, p, False)
    if hide:
        if not o.data.shape_keys:
            o.shape_key_add(name="Basis")
        k = o.shape_key_add(name="gone")
        base = o.data.shape_keys.reference_key.data
        n = len(base)
        c = sum((v.co for v in base), base[0].co * 0) / n
        c.y = 0
        for q in k.data:
            q.co = c  # collapses to a point inside the body
        d = k.driver_add("value").driver
        d.type = "SCRIPTED"
        for name, path in hide["vars"]:
            v = d.variables.new()
            v.name = name
            v.targets[0].id = arm
            v.targets[0].data_path = path
        d.expression = "1.0 if (%s) else 0.0" % hide["expr"]
        for (
            q
        ) in o.data.shape_keys.key_blocks:  # other keys must not pull the collapsed point around
            if q.name in ("blink", "open"):
                f = [
                    f
                    for f in o.data.shape_keys.animation_data.drivers
                    if '"%s"' % q.name in f.data_path
                ][0].driver
                v = f.variables.new()
                v.name = "cr"
                v.targets[0].id = arm
                v.targets[0].data_path = 'pose.bones["root"]["crash"]'
                f.expression = "(%s)*(cr<=.5)" % f.expression
    pick(o)
    for m in list(o.modifiers):
        if m.type == "SUBSURF":
            if o.data.shape_keys:
                o.modifiers.remove(m)
            else:
                m.levels = 1
                bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0)
                bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(
    filepath=os.path.join(HERE, "ghost.glb"),
    export_format="GLB",
    use_visible=False,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_def_bones=True,
    export_optimize_animation_size=True,
    export_morph=True,
    export_morph_animation=True,
    export_skins=True,
    export_yup=True,
)
print("GLB", os.path.getsize(os.path.join(HERE, "ghost.glb")))
