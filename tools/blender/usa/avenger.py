"""AN/TWQ-1 Avenger: Humvee with a pedestal turret carrying two Stinger pods."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..") )
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
axles(b, 0.92, (1.65, -1.65), 0.47, 0.34)
chassis(b, 0.5, -2.4, 2.0, 0.78)
b.prism('paint', [(2.1, 0.72), (2.14, 1.19), (0.9, 1.35), (0.9, 0.62), (1.1, 0.62), (1.27, 1.03), (2.05, 1.03)], 2.14, bevel=0.03)
b.box('paint', (1.4, 0.45, 1.2), (0, 0.7, 1.5))
louvres(b, 0, 1.28, 1.45, 0.86, 0.62, 8)
for i in range(7):
    b.box('tyre', (0.062, 0.26, 0.03), ((i - 3) * 0.115, 0.85, 2.14), bevel=0.0)
for s in (-1, 1):
    headlight(b, s * 0.66, 0.99, 2.15, 0.1)
    b.box('paint', (0.16, 0.1, 1.5), (s * 1.09, 1.06, 1.45))
    b.box('paint', (0.16, 0.1, 1.5), (s * 1.09, 1.06, -1.65))
bumper(b, 0.55, 2.24, 1.6)
cab(b, 1.04, -0.35, 0.95, 0.62, 1.85, rake=0.16, glass_from=0.55)
b.box('paint', (2.14, 0.4, 2.25), (0, 0.72, -1.5))
sides(b, 'accent', (0.02, 0.14, 0.7), 1.08, 0.86, -1.1)
b.box('accent', (0.8, 0.015, 0.4), (0, 1.855, 0.2), bevel=0.0)
for s in (-1, 1):
    stowage(b, s * 0.8, 1.12, -2.35, 0.5, 0.32, 0.4)
    antenna(b, s * 1.0, 1.12, -2.55, 1.9)
b.cyl('metal', 0.55, 0.14, (0, 1.19, -1.35), seg=20)

TZ = -1.35
t = Part('turret', origin=(0, 1.25, TZ))
t.cyl('dark', 0.5, 0.16, (0, 1.34, TZ), seg=20)
t.box('paint', (0.9, 0.6, 1.0), (0, 1.4, TZ), bevel=0.08)
# gunner's canopy
t.prism('paint', [(TZ - 0.45, 1.98), (TZ + 0.5, 1.98), (TZ + 0.5, 2.12), (TZ - 0.45, 2.2)], 0.78, bevel=0.03)
t.prism('glass', [(TZ + 0.5, 2.12), (TZ + 0.34, 2.62), (TZ + 0.3, 2.62), (TZ + 0.44, 2.12)], 0.7, bevel=0.0)
t.box('paint', (0.8, 0.08, 0.75), (0, 2.62, TZ - 0.05))
for s in (-1, 1):
    t.box('glass', (0.02, 0.4, 0.5), (s * 0.38, 2.18, TZ + 0.02), bevel=0.0)
    t.box('paint', (0.05, 0.5, 0.06), (s * 0.38, 2.14, TZ - 0.36), bevel=0.0)
    with t.rot((0, 2.15, TZ), pitch=12):
        x = s * 0.92
        t.box('paint', (0.62, 0.66, 1.65), (x, 1.82, TZ), bevel=0.06)
        for i in (-0.15, 0.15):
            for j in (1.97, 2.31):
                t.cyl('dark', 0.13, 0.04, (x + i, j, TZ + 0.83), axis='z', seg=10)
                t.cyl('tyre', 0.09, 0.03, (x + i, j, TZ + 0.85), axis='z', seg=10)
        t.box('accent', (0.64, 0.1, 0.18), (x, 2.4, TZ - 0.5), bevel=0.0)
    t.box('metal', (0.24, 0.2, 0.3), (s * 0.52, 2.0, TZ), bevel=0.0)
t.box('dark', (0.3, 0.28, 0.4), (0.5, 1.52, TZ + 0.55), bevel=0.05)  # FLIR
t.cyl('glass', 0.09, 0.03, (0.5, 1.66, TZ + 0.76), axis='z')
mg(t, -0.58, 1.35, TZ + 0.45, 0.9)

export([b, t], muzzle=(0.92, 2.4, TZ + 0.9))
