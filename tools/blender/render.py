"""Renders one GLB to a PNG, framed to fit (used by tools/preview-model.mjs).
blender -b -P render.py -- model.glb out.png"""
import math
import sys

import bpy
from mathutils import Vector

import os

sys.path.append(os.path.dirname(__file__))
from lib import use_gpu  # noqa: E402

glb, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
scene = bpy.context.scene
corners = [o.matrix_world @ Vector(c) for o in scene.objects if o.type == 'MESH' for c in o.bound_box]
lo = Vector([min(c[i] for c in corners) for i in range(3)])
hi = Vector([max(c[i] for c in corners) for i in range(3)])
mid = (lo + hi) / 2

world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.6, 0.68, 0.8, 1)
bg.inputs[1].default_value = 0.8
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, min(lo.z, 0)))
ground = bpy.data.materials.new('ground')
ground.use_nodes = True
ground.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.25, 0.2, 0.13, 1)
bpy.context.object.data.materials.append(ground)
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy = 4
lamp = bpy.data.objects.new('sun', sun)
lamp.rotation_euler = (math.radians(50), 0, math.radians(35))
scene.collection.objects.link(lamp)

cam = bpy.data.cameras.new('cam')
cam.lens = 70
eye = bpy.data.objects.new('cam', cam)
scene.collection.objects.link(eye)
scene.camera = eye
# game forward is Blender -Y: look from the front right, slightly above
direction = Vector((0.62, -0.75, 0.42)).normalized()
radius = max((c - mid).length for c in corners)
eye.location = mid + direction * radius / math.sin(cam.angle_y / 2 if cam.angle_y < cam.angle_x else cam.angle_x / 2) * 0.8
eye.rotation_euler = (mid - eye.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.engine = 'CYCLES'
use_gpu(scene)
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 800, 560
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
