"""AH-64E Apache Guardian: stepped tandem canopy, side engines, stub wings with Hellfires and rocket pods, chin gun, mast radar."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
fuselage(b, 'dark', [(-2.6, 0.45, 0.6, 0.2), (-1.0, 0.7, 0.95, 0.0), (1.5, 0.62, 0.9, -0.1), (4.0, 0.52, 0.72, -0.3), (5.6, 0.42, 0.5, -0.45), (6.6, 0.18, 0.22, -0.55)], n=10, flat=0.65)
# stepped canopies
for z, y, h in ((3.7, 0.22, 0.72), (2.0, 0.55, 0.85)):
    fuselage(b, 'glass', [(z - 0.85, 0.46, h * 0.55, y + 0.12), (z - 0.2, 0.46, h * 0.62, y + 0.14), (z + 1.0, 0.34, h * 0.2, y - 0.1)], n=8, flat=0.6)
    b.box('dark', (0.9, 0.07, 0.08), (0, y + h * 0.7, z - 0.4), bevel=0.0)
fuselage(b, 'dark', [(-9.6, 0.14, 0.2, 0.5), (-6.0, 0.24, 0.36, 0.35), (-2.5, 0.45, 0.6, 0.2)], n=8, flat=0.7)  # tail boom
fin(b, 'dark', 0, 0.55, (-8.2, -9.8), (-9.4, -10.2), 2.0, t=0.22)
wing(b, 'dark', (0.2, 0.45, -8.4, -9.3), (1.7, 0.45, -8.9, -9.4), t=0.1)
for s in (-1, 1):
    fuselage(b, 'dark', [(-2.2, 0.28, 0.32, 0.65), (-1.2, 0.46, 0.5, 0.65), (0.9, 0.46, 0.5, 0.65), (1.5, 0.3, 0.34, 0.65)], n=10, x=s * 1.0)  # engines
    b.cyl('tyre', 0.24, 0.05, (s * 1.0, 0.65, 1.53), axis='z', seg=12)
    b.box('metal', (0.45, 0.4, 0.5), (s * 1.05, 0.6, -2.5), bevel=0.08)
    wing(b, 'dark', (0.65, -0.15, 0.8, -0.5), (2.85, -0.3, 0.55, -0.35), t=0.18, side=s)
    b.cyl('metal', 0.3, 1.5, (s * 1.5, -0.72, 0.15), axis='z', seg=12)  # rocket pod
    for k in range(7):
        a = k * math.tau / 6
        r = 0.17 if k < 6 else 0
        b.cyl('tyre', 0.055, 0.04, (s * 1.5 + r * math.cos(a), -0.72 + r * math.sin(a), 0.92), axis='z', seg=6)
    for dx in (-0.18, 0.18):
        for dy in (-0.62, -0.92):
            missile(b, s * 2.4 + dx, dy, 0.2, 1.5, 0.09, mat='dark')
    b.box('metal', (0.55, 0.08, 0.8), (s * 2.4, -0.5, 0.1), bevel=0.0)
    b.box('accent', (0.5, 0.03, 0.5), (s * 2.6, -0.16, 0.1), bevel=0.0)
    gear(b, s * 0.95, 2.6, -0.6, -1.75, 0.32)
    b.box('dark', (0.5, 0.5, 2.4), (s * 0.72, -0.75, 1.8), bevel=0.1)  # side avionics bays
b.box('accent', (0.04, 0.5, 0.7), (0.0, 2.1, -9.85), bevel=0.0)
gear(b, 0, -8.6, 0.2, -1.1, 0.2)
# nose sensor and chin gun
b.cyl('dark', 0.34, 0.55, (0, -0.35, 6.75), axis='x', seg=12)
b.cyl('glass', 0.16, 0.05, (0.12, -0.35, 7.08), axis='z', seg=10)
b.cyl('metal', 0.22, 0.4, (0, -1.15, 4.0), seg=10)
b.cyl('tyre', 0.07, 1.6, (0, -1.4, 4.8), axis='z', seg=8)
b.cyl('metal', 0.2, 0.7, (0, 1.45, 0.0), seg=10)  # mast fairing

r = Part('rotor', origin=(0, 2.0, 0))
r.cyl('metal', 0.14, 0.6, (0, 1.95, 0), seg=8)
r.cyl('dark', 0.36, 0.16, (0, 1.95, 0), seg=12)
r.cyl('dark', 0.62, 0.36, (0, 2.55, 0), seg=18, bevel=0.14)  # Longbow radar dome
for k in range(4):
    with r.rot((0, 2.0, 0), yaw=k * 90 + 20):
        r.box('metal', (0.2, 0.1, 1.0), (0, 1.95, 0.7), bevel=0.0)
        r.box('tyre', (0.52, 0.06, 6.2), (0.1, 1.97, 4.2), bevel=0.0)
        r.box('amber', (0.53, 0.065, 0.3), (0.1, 1.97, 7.1), bevel=0.0)

tr = Part('trotor', origin=(0.42, 1.7, -9.7))
tr.cyl('metal', 0.14, 0.3, (0.38, 1.7, -9.7), axis='x', seg=8)
for k in range(4):
    with tr.rot((0.45, 1.7, -9.7), pitch=k * 90 + (15 if k % 2 else 0)):
        tr.box('tyre', (0.06, 0.2, 1.35), (0.5, 1.6, -9.0), bevel=0.0)

export([b, r, tr], scale=0.5, muzzle=(0, -1.4, 5.6))
