"""Ticonderoga class: two tall superstructure blocks, two lattice masts, 5-inch guns fore and aft."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
H = [(-8.2, 1.35, 0.85), (-6.0, 1.6, 0.85), (-1.0, 1.7, 0.9), (3.5, 1.55, 0.95), (6.0, 1.0, 1.15), (7.5, 0.45, 1.3), (8.5, 0.03, 1.45)]
ship_hull(b, H, keel=-0.75, waterline=0.05)
rails(b, H)
block(b, 0, 0.9, 2.1, 2.9, 1.7, 2.8, slope=0.14, windows=7)
block(b, 0, 2.6, 2.2, 2.3, 0.75, 2.0, slope=0.1, windows=6)
block(b, 0, 0.9, -3.4, 2.8, 1.65, 2.6, slope=0.14)
for s in (-1, 1):
    for z in (3.2, -4.4):
        with b.rot((s * 1.42, 1.85, z), yaw=s * (45 if z > 0 else 135)):
            b.cyl('deck', 0.58, 0.08, (s * 1.42, 1.85, z), axis='z', seg=8)
for z in (-0.2, -1.6):
    block(b, 0, 0.9, z, 1.8, 0.9, 1.1, slope=0.1)
    for x in (-0.3, 0.3):
        b.cyl('hull', 0.26, 1.1, (x, 2.3, z), seg=10)
        b.cyl('tyre', 0.2, 0.1, (x, 2.88, z), seg=10)
for z, y, h in ((1.4, 3.35, 2.0), (-3.0, 2.55, 2.8)):
    lattice(b, 0, z, y, y + h, 0.45, 0.18, levels=4, mat='hull', r=0.04)
    b.box('hull', (1.7, 0.06, 0.1), (0, y + h * 0.75, z), bevel=0.0)
    b.box('white', (0.8, 0.18, 0.14), (0, y + h, z), bevel=0.0)
dish(b, 0, 3.8, 3.0, 0.32, pitch=35)
dish(b, 0, 3.0, -4.2, 0.4, pitch=35, yaw=180)
vls(b, 0, 1.12, 5.0, 4, 4, 0.28)
vls(b, 0, 0.9, -6.2, 4, 4, 0.28)
for s in (-1, 1):
    b.cyl('white', 0.2, 0.42, (s * 1.1, 2.95, -2.4), seg=10)
    b.cyl('hull', 0.24, 0.2, (s * 1.1, 2.65, -2.4), seg=10)
    b.box('deck', (0.5, 0.35, 0.9), (s * 1.2, 0.92, -0.9), bevel=0.05)
# aft gun
b.loft('hull', [(-0.55, -7.9), (0.55, -7.9), (0.55, -6.9), (-0.55, -6.9)], 0.88, [(-0.35, -7.65), (0.35, -7.65), (0.35, -7.05), (-0.35, -7.05)], 1.5, bevel=0.0)
gun(b, 1.24, -9.1, -7.75, 0.07, mat='hull', sleeves=1)
sides(b, 'accent', (0.04, 0.22, 2.0), 1.65, 0.48, -1.2)
b.box('accent', (1.1, 0.03, 1.0), (0, 3.36, 2.1), bevel=0.0)

t = Part('turret', origin=(0, 1.1, 6.35))
t.loft('hull', [(-0.55, 5.85), (0.55, 5.85), (0.55, 6.95), (-0.55, 6.95)], 1.12, [(-0.35, 6.0), (0.35, 6.0), (0.35, 6.6), (-0.35, 6.6)], 1.76, bevel=0.04)
gun(t, 1.48, 6.7, 8.1, 0.07, mat='hull', sleeves=1)

export([b, t], muzzle=(0, 1.48, 8.2))
