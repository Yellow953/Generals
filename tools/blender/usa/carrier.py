"""Gerald R. Ford class: angled flight deck with electromagnetic catapults, small island set far aft to starboard."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
H = [(-14.0, 2.7, 1.3), (-10.0, 3.2, 1.3), (0.0, 3.3, 1.3), (9.0, 2.9, 1.3), (12.5, 1.7, 1.35), (15.2, 0.1, 1.45)]
ship_hull(b, H, keel=-0.85, waterline=0.05)
# flight deck: wider than the hull, with the angled landing area bulging to port (+x)
outline = [(-4.2, -14.4), (-5.4, -9.0), (-5.4, 8.0), (-3.2, 15.4), (2.6, 15.4), (4.0, 8.0), (6.4, 2.0), (6.4, -8.0), (4.6, -14.4)]
b.loft('hull', [(x * 0.82, z) for x, z in outline], 1.4, outline, 1.95, bevel=0.0)
b.loft('asphalt', outline, 1.95, outline, 2.05, bevel=0.0)
with b.rot((1.0, 2.05, -5.0), yaw=9):
    for s in (-1.9, 1.9):
        b.box('marking', (0.14, 0.015, 18.0), (1.0 + s, 2.05, -5.0), bevel=0.0)
    for i in range(12):
        b.box('marking', (0.14, 0.016, 0.8), (1.0, 2.05, -13.0 + i * 1.5), bevel=0.0)
    for i in range(3):  # arrestor wires
        b.box('metal', (3.8, 0.03, 0.05), (1.0, 2.06, -11.6 + i * 1.0), bevel=0.0)
for x in (-2.0, 0.7):  # bow catapults
    b.box('metal', (0.12, 0.015, 8.0), (x, 2.055, 10.5), bevel=0.0)
    b.box('dark', (1.3, 0.35, 0.08), (x, 2.06, 6.2), bevel=0.0)
for x, z in ((-4.4, -0.5), (-4.4, 5.0), (5.3, -6.0)):  # deck-edge elevators
    b.box('marking', (1.7, 0.012, 0.07), (x, 2.05, z - 1.2), bevel=0.0)
    b.box('marking', (1.7, 0.012, 0.07), (x, 2.05, z + 1.2), bevel=0.0)
b.box('marking', (0.35, 0.02, 1.6), (-0.6, 2.05, -13.0), bevel=0.0)
# island, starboard and well aft
block(b, -4.25, 2.05, -7.8, 1.7, 1.7, 2.6, slope=0.08)
block(b, -4.25, 3.75, -7.7, 1.95, 0.75, 2.1, slope=0.04, windows=5)
for z in (-6.68, -8.9):
    b.box('glass', (1.8, 0.28, 0.04), (-4.25, 4.1, z), bevel=0.0)
for s in (-1, 1):
    b.box('deck', (0.05, 0.9, 0.9), (-4.25 + s * 0.84, 2.45, -7.8), bevel=0.0)  # radar arrays
block(b, -4.25, 4.5, -8.2, 1.1, 0.8, 1.0, slope=0.12)
mast(b, -4.25, 5.3, -8.2, 2.0, yards=2)
b.box('accent', (1.3, 0.04, 0.9), (-4.25, 4.52, -7.0), bevel=0.0)
for s, z in ((-1, 10.0), (1, -12.8), (-1, -12.8)):
    b.box('hull', (0.7, 0.4, 0.9), (s * 4.9 if z < 0 else s * 5.1, 1.35, z), bevel=0.05)
    b.cyl('white', 0.18, 0.4, (s * 4.9 if z < 0 else s * 5.1, 2.0, z), seg=8)
sides(b, 'accent', (0.05, 0.3, 3.0), 3.32, 0.7, -1.0)
b.box('accent', (2.0, 0.02, 0.3), (-0.4, 2.06, 14.8), bevel=0.0)

t = Part('turret', origin=(5.0, 2.05, 5.0))
t.box('hull', (0.8, 0.45, 0.9), (5.0, 2.05, 5.0), bevel=0.08)
t.box('deck', (0.6, 0.45, 0.8), (5.0, 2.5, 5.0), bevel=0.1)
for x in (-0.14, 0.14):
    for y in (2.65, 2.85):
        t.cyl('tyre', 0.08, 0.05, (5.0 + x, y, 5.42), axis='z', seg=8)

export([b, t], muzzle=(5.0, 2.8, 5.5))
