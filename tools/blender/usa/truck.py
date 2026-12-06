"""Oshkosh HEMTT 8x8 cargo truck with a material-handling crane; containers or fuel drums as cargo."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..") )
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
axles(b, 1.02, (3.55, 2.1, -1.9, -3.35), 0.62, 0.44)
chassis(b, 0.5, -4.4, 4.2, 1.2)
cab(b, 1.22, 2.7, 4.75, 1.1, 3.0, rake=0.18, glass_from=0.54)
bumper(b, 0.65, 4.95, 2.4)
for s in (-1, 1):
    headlight(b, s * 0.9, 0.9, 5.05, 0.11)
    b.box('paint', (0.55, 0.12, 3.0), (s * 1.02, 1.3, 2.85))
    b.box('paint', (0.55, 0.12, 3.0), (s * 1.02, 1.3, -2.62))
    b.box('accent', (0.02, 0.2, 0.6), (s * 1.24, 1.6, 3.3), bevel=0.0)
b.box('paint', (2.4, 0.55, 0.12), (0, 1.1, 4.78), bevel=0.02)
louvres(b, 0, 3.02, 3.2, 1.4, 0.7, 5)
b.box('accent', (1.0, 0.015, 0.45), (0, 3.01, 4.1), bevel=0.0)
b.box('paint', (2.1, 0.95, 0.8), (0, 1.2, 2.15), bevel=0.1)  # engine
b.cyl('metal', 0.13, 1.7, (0.95, 2.45, 2.3), seg=10)  # exhaust stack
# cargo bed
b.box('paint', (2.5, 0.2, 5.6), (0, 1.45, -1.3), bevel=0.03)
for s in (-1, 1):
    b.box('paint', (0.1, 0.38, 5.6), (s * 1.22, 1.65, -1.3), bevel=0.02)
    for i in range(7):
        b.box('dark', (0.04, 0.38, 0.07), (s * 1.28, 1.65, 1.4 - i * 0.9), bevel=0.0)
b.box('paint', (2.5, 0.75, 0.1), (0, 1.65, 1.48), bevel=0.02)
b.box('paint', (2.5, 0.38, 0.1), (0, 1.65, -4.08), bevel=0.02)
# crane folded at the back
b.cyl('metal', 0.18, 1.2, (0.9, 2.2, -4.35), seg=10)
b.tube('paint', [(0.9, 2.8, -4.35), (0.9, 3.25, -3.5), (0.9, 2.75, -1.9)], 0.12, seg=8)
for s in (-1, 1):
    b.box('dark', (0.22, 0.22, 0.05), (s * 1.0, 0.95, -4.5), bevel=0.0)

c = Part('crate', origin=(0, 1.65, -1.3))
for z, mat in ((0.35, 'paint'), (-1.6, 'wood')):
    c.box(mat, (2.2, 1.35, 1.8), (0, 1.66, z - 0.35), bevel=0.04)
    for i in range(6):
        c.box('dark', (2.24, 1.2, 0.05), (0, 1.74, z - 1.1 + i * 0.3), bevel=0.0)
c.box('accent', (2.26, 0.14, 0.9), (0, 2.5, -1.0), bevel=0.0)

d = Part('barrels', origin=(0, 1.65, -1.3))
for x in (-0.55, 0.55):
    for z in (0.6, -0.55, -1.7, -2.85):
        drum(d, x, z, y=1.66, mat='tyre', r=0.5, h=1.25)
        d.cyl('accent', 0.52, 0.12, (x, 2.55, z), seg=12)

export([b, c, d], scale=0.6)
