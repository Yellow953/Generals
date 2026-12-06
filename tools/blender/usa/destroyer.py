"""Arleigh Burke class: knuckled hull, octagonal AEGIS arrays, two raked funnels, tripod mast, 5-inch gun."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
H = [(-6.6, 1.15, 0.8), (-5.0, 1.4, 0.8), (-1.0, 1.55, 0.85), (2.5, 1.45, 0.9), (4.8, 0.95, 1.05), (6.2, 0.45, 1.2), (7.2, 0.03, 1.35)]
ship_hull(b, H, keel=-0.7, waterline=0.05)
rails(b, H)
block(b, 0, 0.85, 1.1, 2.5, 1.35, 2.6, slope=0.22, windows=6)
block(b, 0, 2.2, 1.3, 1.9, 0.7, 1.6, slope=0.14, windows=5)
for s in (-1, 1):  # SPY-1D faces on the forward corners and aft quarters
    for z, yaw in ((2.22, 45), (0.0, 135)):
        with b.rot((s * 1.05, 1.62, z), yaw=s * yaw):
            b.cyl('deck', 0.5, 0.06, (s * 1.05, 1.62, z + 0.02), axis='z', seg=8)
for z in (-0.9, -3.0):  # funnel houses with raked uptakes
    block(b, 0, 0.85, z, 1.7, 1.0, 1.3, slope=0.15)
    b.loft('hull', [(-0.55, z - 0.45), (0.55, z - 0.45), (0.55, z + 0.4), (-0.55, z + 0.4)], 1.85,
           [(-0.4, z - 0.65), (0.4, z - 0.65), (0.4, z + 0.05), (-0.4, z + 0.05)], 2.75, bevel=0.0)
    for x in (-0.2, 0.2):
        b.cyl('tyre', 0.13, 0.14, (x, 2.8, z - 0.3), seg=8)
mast(b, 0, 2.9, 0.75, 2.2, yards=2)
dish(b, 0, 3.35, 0.1, 0.35, pitch=30, yaw=180)
vls(b, 0, 1.0, 3.4, 4, 5, 0.26)
vls(b, 0, 0.86, -4.1, 4, 4, 0.26)
for z, y in ((2.85, 2.2), (-1.8, 1.85)):  # CIWS
    b.cyl('white', 0.2, 0.4, (0, y + 0.45, z), seg=10)
    b.cyl('hull', 0.24, 0.26, (0, y + 0.13, z), seg=10)
    b.cyl('tyre', 0.05, 0.45, (0, y + 0.25, z + (0.35 if z > 0 else -0.35)), axis='z', seg=6)
b.box('marking', (1.9, 0.02, 0.07), (0, 0.86, -5.0), bevel=0.0)
b.cyl('marking', 0.55, 0.015, (0, 0.85, -5.7), seg=18)
b.cyl('deck', 0.45, 0.02, (0, 0.855, -5.7), seg=18)
sides(b, 'accent', (0.04, 0.2, 1.6), 1.5, 0.45, -1.0)
b.box('accent', (0.9, 0.03, 0.9), (0, 2.91, 1.55), bevel=0.0)

t = Part('turret', origin=(0, 1.05, 4.75))
t.loft('hull', [(-0.55, 4.2), (0.55, 4.2), (0.55, 5.35), (-0.55, 5.35)], 1.05, [(-0.35, 4.35), (0.35, 4.35), (0.35, 5.0), (-0.35, 5.0)], 1.7, bevel=0.04)
gun(t, 1.42, 5.1, 6.5, 0.07, mat='hull', sleeves=1)

export([b, t], muzzle=(0, 1.42, 6.6))
