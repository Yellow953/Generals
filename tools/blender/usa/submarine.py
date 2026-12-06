"""Virginia class attack submarine: long cylindrical hull, upright sail, X of tail planes, pump-jet."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
stations = [(-6.6, 0.32), (-5.2, 0.72), (-3.2, 1.02), (-1.0, 1.08), (3.8, 1.08), (5.4, 0.92), (6.4, 0.62), (7.0, 0.2)]
fuselage(b, 'sub', [(z, r, r * 0.92, -0.05) for z, r in stations], n=16)
b.skin('sub', [(z, [(-w, y0), (w, y0), (w * 0.85, y0 + h), (-w * 0.85, y0 + h)]) for z, w, y0, h in
               ((0.7, 0.04, 0.85, 1.5), (1.3, 0.34, 0.85, 1.55), (2.6, 0.36, 0.85, 1.55), (3.3, 0.06, 0.85, 1.5))])  # sail
for dz, h in ((1.8, 0.8), (2.1, 1.15), (2.45, 0.55)):
    b.cyl('metal', 0.045, h, (0, 2.4 + h / 2, dz), seg=6)
b.box('accent', (0.5, 0.03, 0.9), (0, 2.4, 1.85), bevel=0.0)
b.box('deck', (0.9, 0.05, 6.5), (0, 0.9, -1.4), bevel=0.0)
for i in range(6):  # payload hatches
    b.cyl('sub', 0.22, 0.05, (0, 0.96, 5.0 - i * 0.55 if i < 3 else -1.0 - (i - 3) * 0.7), seg=10)
for roll in (45, 135, 225, 315):
    with b.rot((0, -0.05, -5.8), roll=roll):
        fin(b, 'sub', 0, 0.35, (-5.0, -6.2), (-5.6, -6.2), 1.25, t=0.12)
for r0, z in ((0.55, -7.0),):
    b.skin('metal', [(z + 0.55, oval(r0, r0, -0.05, 14)), (z, oval(r0 * 0.8, r0 * 0.8, -0.05, 14))])
    b.cyl('tyre', 0.38, 0.03, (0, -0.05, z - 0.02), axis='z', seg=14)
wing(b, 'sub', (0.8, -0.2, 4.9, 4.1), (1.9, -0.2, 4.5, 4.1), t=0.1)
sides(b, 'accent', (0.04, 0.12, 1.4), 1.08, 0.05, 1.5)

export([b])
