"""Writes crowd.glb from ghost.blend: the light ghost of the team page.

    blender -b ghost.blend -P export_crowd.py

One mesh without a rig. The eyes and ears are vertex colours, so it needs a single material.
"""

import os

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
WHITE = (1, 1, 1, 1)
EYE = (0.006, 0.006, 0.008, 1)
EAR = (0.03, 0.032, 0.04, 1)
# Object name: (most triangles it may have, colour)
PARTS = {
    "Ghost": (1700, WHITE),
    "Eye.R": (60, EYE),
    "Eye.L": (60, EYE),
    "InnerEar.R": (60, EAR),
    "InnerEar.L": (60, EAR),
}


def select_only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def bake_meshes():
    """The parts as plain meshes, in the rest pose, with their modifiers applied."""
    bpy.data.objects["GhostRig"].data.pose_position = "REST"
    bpy.data.objects["Ghost"].modifiers["Smooth"].levels = 1
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    return {
        name: bpy.data.meshes.new_from_object(bpy.data.objects[name].evaluated_get(graph))
        for name in PARTS
    }


def remove_inside(mesh):
    names = [material.name for material in mesh.materials]
    edit = bmesh.new()
    edit.from_mesh(mesh)
    inside = [face for face in edit.faces if names[face.material_index] == "ghost inside"]
    bmesh.ops.delete(edit, geom=inside, context="FACES")
    edit.to_mesh(mesh)
    edit.free()


def build_part(name, mesh):
    max_triangles, colour = PARTS[name]
    if name == "Ghost":
        remove_inside(mesh)
    part = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(part)
    triangles = sum(len(polygon.vertices) - 2 for polygon in mesh.polygons)
    decimate = part.modifiers.new("Decimate", "DECIMATE")
    decimate.ratio = min(1, max_triangles / triangles)
    select_only(part)
    bpy.ops.object.modifier_apply(modifier="Decimate")
    colours = mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    for point in colours.data:
        point.color = colour
    mesh.color_attributes.active_color = colours
    return part


meshes = bake_meshes()
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj)

parts = [build_part(name, mesh) for name, mesh in meshes.items()]
crowd_ghost = parts[0]
select_only(crowd_ghost)
for part in parts:
    part.select_set(True)
bpy.ops.object.join()
crowd_ghost.name = "mid"
crowd_ghost.data.materials.clear()
bpy.ops.object.shade_smooth()

bpy.ops.export_scene.gltf(
    filepath=os.path.join(HERE, "crowd.glb"),
    export_format="GLB",
    export_animations=False,
    export_vertex_color="ACTIVE",
    export_yup=True,
)
