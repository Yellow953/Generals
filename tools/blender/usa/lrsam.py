"""Patriot M903 launching station on its semitrailer behind an M983 tractor; four canisters raised."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..") )
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
axles(b, 1.02, (4.3, 2.9), 0.62, 0.44)
axles(b, 1.02, (-3.0, -4.3), 0.62, 0.44)
chassis(b, 0.5, 1.9, 5.0, 1.2)
cab(b, 1.22, 3.5, 5.35, 1.1, 3.05, rake=0.2, glass_from=0.56)
bumper(b, 0.65, 5.5, 2.4)
for s in (-1, 1):
    headlight(b, s * 0.9, 1.35, 5.38, 0.11)
    b.box('paint', (0.55, 0.12, 2.9), (s * 1.02, 1.3, 3.6))
    b.box('accent', (0.02, 0.2, 0.6), (s * 1.24, 1.65, 4.0), bevel=0.0)
b.box('paint', (2.2, 1.2, 0.9), (0, 1.15, 2.85), bevel=0.1)  # generator behind the cab
louvres(b, 0, 2.36, 2.85, 1.6, 0.6, 6)
b.box('accent', (0.9, 0.015, 0.55), (0, 3.05, 4.2), bevel=0.0)
# semitrailer
b.box('paint', (2.3, 0.28, 7.4), (0, 1.15, -1.6), bevel=0.05)
b.box('paint', (2.2, 0.85, 1.3), (0, 1.43, 0.85), bevel=0.1)  # electronics module
louvres(b, 0, 2.29, 0.85, 1.4, 0.8, 6)
antenna(b, 0.95, 2.28, 0.4, 2.4, 0.1)
for s in (-1, 1):
    b.box('paint', (0.55, 0.1, 3.0), (s * 1.02, 1.3, -3.65))
    for z in (0.0, -2.0):
        b.box('metal', (0.2, 0.9, 0.2), (s * 1.35, 0.25, z), bevel=0.02)
        b.box('metal', (0.5, 0.08, 0.5), (s * 1.38, 0.2, z), bevel=0.0)
        b.box('metal', (0.35, 0.16, 0.16), (s * 1.18, 1.0, z), bevel=0.0)

TZ = -3.0
t = Part('turret', origin=(0, 1.45, TZ))
t.cyl('metal', 0.85, 0.2, (0, 1.53, TZ), seg=22)
t.box('paint', (2.3, 0.2, 1.6), (0, 1.6, TZ), bevel=0.04)
for s in (-1, 1):
    t.tube('metal', [(s * 0.9, 1.7, TZ + 0.5), (s * 0.9, 3.1, TZ + 1.2)], 0.11, seg=8)  # elevation rams
with t.rot((0, 1.95, TZ - 1.3), pitch=38):
    t.box('dark', (2.35, 0.14, 4.4), (0, 1.8, TZ + 0.9), bevel=0.02)
    for x in (-0.56, 0.56):
        for y in (1.96, 3.05):
            t.box('paint', (1.06, 1.04, 4.9), (x, y, TZ + 1.05), bevel=0.07)
            for dz in (-1.2, 0.2, 1.6, 3.0):
                t.box('dark', (1.09, 1.07, 0.08), (x, y - 0.015, TZ + dz), bevel=0.0)
            t.box('marking', (0.7, 0.7, 0.03), (x, y + 0.17, TZ + 3.52), bevel=0.0)
            t.box('accent', (0.5, 0.02, 0.5), (x, y + 1.045, TZ + 0.9), bevel=0.0)

export([b, t], scale=0.62, muzzle=(0, 4.6, TZ + 2.4))
