"""M777 155 mm lightweight howitzer, deployed: split trails with spades and two front stabilisers."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..") )
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
for s in (-1, 1):
    wheel(b, s, 1.35, 0.1, 0.55, 0.32)
    b.tube('paint', [(s * 0.35, 0.85, 0.1), (s * 1.15, 0.55, 0.1)], 0.1)
    # long rear trails
    b.tube('paint', [(s * 0.35, 0.75, -0.2), (s * 1.0, 0.4, -2.2), (s * 1.55, 0.2, -4.0)], 0.13, seg=8)
    b.box('dark', (0.65, 0.32, 0.22), (s * 1.62, 0.02, -4.15), bevel=0.03)
    # front stabilisers
    b.tube('paint', [(s * 0.35, 0.7, 0.6), (s * 1.25, 0.18, 1.9)], 0.1, seg=8)
    b.box('dark', (0.42, 0.1, 0.42), (s * 1.28, 0.05, 1.95), bevel=0.02)
    b.box('metal', (0.18, 0.5, 1.0), (s * 0.3, 0.7, -0.2), bevel=0.03)
    b.box('accent', (0.02, 0.1, 0.5), (s * 0.4, 0.95, -0.2), bevel=0.0)
b.box('paint', (0.7, 0.3, 1.2), (0, 0.55, 0.15), bevel=0.06)
b.cyl('metal', 0.13, 1.0, (0, 1.15, -0.1), axis='x', seg=10)
with b.rot((0, 1.2, -0.1), pitch=17):
    b.box('paint', (0.42, 0.3, 2.3), (0, 0.95, 0.5), bevel=0.05)  # cradle
    for s in (-1, 1):
        b.cyl('metal', 0.075, 2.0, (s * 0.2, 1.1, 0.9), axis='z', seg=8)
    gun(b, 1.36, -0.9, 4.9, 0.12, brake=True, sleeves=2)
    b.box('paint', (0.42, 0.45, 0.6), (0, 1.15, -1.0), bevel=0.06)  # breech
    b.box('dark', (0.2, 0.25, 0.4), (-0.4, 1.45, -0.1), bevel=0.03)  # sight
for x, z in ((1.9, -1.4), (2.15, -1.4), (-1.9, -2.3)):
    b.cyl('paint', 0.09, 0.6, (x, 0.3, z), seg=8)
    b.cyl('amber', 0.095, 0.08, (x, 0.5, z), seg=8)
crate(b, -1.9, -1.3, 0.55, y=0.0)

export([b], scale=0.6, muzzle=(0, 2.85, 4.6))
