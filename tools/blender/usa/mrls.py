"""M142 HIMARS: armoured FMTV 6x6 with one six-rocket pod on a turntable."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..") )
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
axles(b, 1.0, (2.35, -1.0, -2.35), 0.6, 0.42)
chassis(b, 0.5, -3.3, 3.1, 1.15)
cab(b, 1.18, 1.35, 3.25, 1.05, 2.9, rake=0.28, glass_from=0.58)
b.box('paint', (2.42, 0.5, 0.3), (0, 0.8, 3.3), bevel=0.06)
for s in (-1, 1):
    headlight(b, s * 0.9, 1.05, 3.46, 0.1)
    b.box('paint', (0.5, 0.12, 1.45), (s * 1.0, 1.22, 2.35))
    b.box('paint', (0.5, 0.1, 2.9), (s * 1.0, 1.24, -1.65))
    b.box('accent', (0.02, 0.18, 0.6), (s * 1.2, 1.55, 2.0), bevel=0.0)
    b.box('tyre', (0.42, 0.5, 0.05), (s * 1.0, 0.45, -3.15), bevel=0.0)
bumper(b, 0.55, 3.45, 2.2)
louvres(b, 0, 1.5, 3.1, 1.0, 0.2, 3)
stowage(b, 0.95, 1.2, 0.75, 0.5, 0.75, 0.8)
b.cyl('metal', 0.34, 0.9, (-0.9, 1.55, 0.8), seg=14, bevel=0.05)  # spare / air filter
b.box('accent', (0.9, 0.015, 0.5), (0, 2.9, 2.1), bevel=0.0)
antenna(b, 1.05, 2.9, 1.45, 1.4)
b.cyl('metal', 0.8, 0.18, (0, 1.26, -1.7), seg=22)

TZ = -1.7
t = Part('turret', origin=(0, 1.35, TZ))
t.box('paint', (1.7, 0.35, 1.7), (0, 1.35, TZ), bevel=0.07)
for s in (-1, 1):
    t.hexa('paint', [(s * 0.95, 1.4, TZ - 1.2), (s * 1.1, 1.4, TZ - 1.2), (s * 1.1, 1.4, TZ + 0.4), (s * 0.95, 1.4, TZ + 0.4)],
           [(s * 0.95, 2.2, TZ - 1.2), (s * 1.1, 2.2, TZ - 1.2), (s * 1.1, 1.9, TZ + 0.2), (s * 0.95, 1.9, TZ + 0.2)])
with t.rot((0, 2.0, TZ - 1.1), pitch=24):
    t.box('paint', (1.8, 1.0, 3.7), (0, 1.8, TZ + 0.55), bevel=0.08)
    for i in range(7):  # ribbed pod
        t.box('dark', (1.84, 1.04, 0.07), (0, 1.78, TZ - 1.1 + i * 0.55), bevel=0.0)
    for i in range(3):
        for j in range(2):
            x, y = (i - 1) * 0.55, 2.05 + j * 0.5
            t.cyl('dark', 0.22, 0.05, (x, y, TZ + 2.42), axis='z', seg=14)
            t.cyl('tyre', 0.17, 0.04, (x, y, TZ + 2.45), axis='z', seg=14)
    t.box('accent', (0.9, 0.02, 0.55), (0, 2.81, TZ - 0.2), bevel=0.0)

export([b, t], scale=0.74, muzzle=(0, 3.3, TZ + 2.1))
