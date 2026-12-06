"""M9 ACE armoured combat earthmover: low tracked hull with a bowl and dozer blade."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..") )
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
tracks(b, 1.2, 0.5, [1.35, 0.35, -0.65, -1.65], 0.38, (-2.45, 0.7, 0.34), (2.1, 0.7, 0.34))
b.box('paint', (1.85, 0.9, 5.2), (0, 0.55, -0.2), bevel=0.08)
for s in (-1, 1):
    b.prism('paint', [(2.45, 1.15), (2.2, 1.35), (-2.85, 1.35), (-2.85, 1.15)], 0.62, x=s * 1.22, bevel=0.03)
    b.box('accent', (0.02, 0.16, 0.7), (s * 1.545, 1.17, -0.5), bevel=0.0)
    # earth bowl walls
    b.prism('paint', [(2.3, 1.35), (2.45, 2.0), (0.45, 2.0), (0.2, 1.35)], 0.14, x=s * 1.15, bevel=0.02)
    # blade arms and rams
    b.tube('paint', [(s * 1.5, 1.0, 1.2), (s * 1.55, 0.7, 2.85)], 0.13, seg=8)
    b.tube('metal', [(s * 1.4, 1.5, 1.6), (s * 1.45, 1.1, 2.85)], 0.08, seg=8)
    headlight(b, s * 1.35, 1.62, 0.2, 0.09)
b.box('dark', (2.16, 0.1, 1.7), (0, 1.38, 1.35), bevel=0.0)
for x, z, sx in ((-0.4, 1.6, 0.9), (0.45, 1.0, 0.8), (0.2, 1.9, 0.7)):
    b.box('sand', (sx, 0.3, 0.7), (x, 1.4, z), bevel=0.14)
b.box('paint', (2.2, 0.7, 0.14), (0, 1.35, 0.38), bevel=0.02)
# curved blade
for z, y, p_ in ((3.0, 0.14, -18), (3.1, 0.52, 0), (3.0, 0.9, 20)):
    with b.rot((0, y + 0.2, z), pitch=p_):
        b.box('paint', (3.4, 0.44, 0.14), (0, y, z), bevel=0.02)
b.box('metal', (3.44, 0.12, 0.2), (0, 0.08, 2.96), bevel=0.0)
for i in range(7):
    b.box('metal', (0.16, 0.12, 0.26), (-1.5 + i * 0.5, 0.05, 3.08), bevel=0.0)
sides(b, 'paint', (0.12, 1.2, 0.5), 1.74, 0.15, 3.0)
# driver's station and engine deck
b.box('paint', (0.9, 0.55, 1.0), (-0.45, 1.45, -0.55), bevel=0.1)
b.cyl('paint', 0.36, 0.16, (-0.45, 2.06, -0.55), seg=16)
for k in range(6):
    a = k * math.tau / 6
    b.box('glass', (0.13, 0.1, 0.13), (-0.45 + 0.33 * math.sin(a), 2.02, -0.55 + 0.33 * math.cos(a)), bevel=0.0)
louvres(b, 0.45, 1.46, -1.7, 0.85, 1.3, 9)
b.cyl('metal', 0.14, 1.0, (0.75, 1.9, -0.7), seg=10)
stowage(b, -0.5, 1.45, -2.1, 0.8, 0.35, 0.9)
b.box('accent', (0.8, 0.015, 0.45), (-0.45, 2.01, -1.15), bevel=0.0)
antenna(b, -0.95, 1.45, -2.65, 2.0)
b.box('metal', (0.2, 0.18, 0.3), (0, 0.7, -2.95), bevel=0.02)

export([b], scale=0.82)
