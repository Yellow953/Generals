"""M109A7 Paladin: boxy aluminium hull, big rear-set turret, 155 mm gun."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..") )
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
tracks(b, 1.3, 0.46, [2.0, 1.2, 0.4, -0.4, -1.2, -2.0, -2.7], 0.31, (-3.3, 0.68, 0.3), (2.85, 0.74, 0.32))
b.prism('paint', [(3.35, 1.05), (2.2, 1.55), (-3.4, 1.55), (-3.4, 0.7), (-3.0, 0.5), (2.8, 0.5)], 2.1)
for s in (-1, 1):
    b.prism('paint', [(3.35, 1.18), (2.7, 1.4), (-3.4, 1.4), (-3.4, 1.18)], 0.56, x=s * 1.32, bevel=0.02)
    for i in range(5):
        b.box('paint', (0.06, 0.34, 1.2), (s * 1.6, 0.95, 2.3 - i * 1.3), bevel=0.0)
    headlight(b, s * 1.25, 1.42, 3.0, 0.08)
    b.box('accent', (0.02, 0.16, 0.6), (s * 1.64, 1.04, 1.0), bevel=0.0)
    b.box('tyre', (0.5, 0.3, 0.05), (s * 1.3, 0.55, -3.45), bevel=0.0)
louvres(b, 0.55, 1.56, 2.0, 0.8, 0.8, 8)
b.cyl('paint', 0.34, 0.12, (-0.55, 1.6, 2.0), seg=16)
for dx in (-0.18, 0.18):
    b.box('glass', (0.14, 0.09, 0.06), (-0.55 + dx, 1.66, 2.3), bevel=0.0)
b.box('metal', (0.12, 0.6, 0.12), (0, 1.55, 2.6), bevel=0.0)  # travel lock
for s in (-1, 1):
    b.box('dark', (0.3, 0.7, 0.2), (s * 0.7, 0.35, -3.5), bevel=0.0)  # spades

t = Part('turret', origin=(0, 1.56, 0))
t.cyl('dark', 1.05, 0.1, (0, 1.58, -1.0), seg=24)
low = [(0.7, 0.75), (1.55, 0.05), (1.55, -3.3), (-1.55, -3.3), (-1.55, 0.05), (-0.7, 0.75)]
top = [(0.6, 0.35), (1.38, -0.2), (1.38, -3.2), (-1.38, -3.2), (-1.38, -0.2), (-0.6, 0.35)]
t.loft('paint', low, 1.62, top, 2.85, bevel=0.05)
t.box('paint', (0.8, 0.75, 0.55), (0, 1.85, 0.75), bevel=0.15)  # mantlet
gun(t, 2.22, 0.9, 6.0, 0.14, evac=4.2, brake=True)
for s in (-1, 1):
    stowage(t, s * 1.55, 1.9, -1.9, 0.22, 0.6, 1.1)
    smoke_pots(t, s, 1.5, 2.45, -0.2)
    t.box('accent', (0.02, 0.18, 0.55), (s * 1.5, 2.3, -0.9), bevel=0.0)
    antenna(t, s * 1.15, 2.85, -2.9, 1.7)
stowage(t, 0, 1.9, -3.55, 2.4, 0.55, 0.45)
t.cyl('paint', 0.42, 0.18, (-0.65, 2.94, -1.2), seg=18, bevel=0.03)
mg(t, -0.65, 2.98, -0.85, 1.1, shield=True)
t.cyl('paint', 0.34, 0.08, (0.65, 2.9, -1.6), seg=16)
t.box('paint', (0.45, 0.3, 0.5), (0.75, 2.85, -0.45), bevel=0.05)
t.box('glass', (0.3, 0.16, 0.02), (0.75, 2.94, -0.19), bevel=0.0)
t.box('accent', (0.8, 0.02, 0.45), (0, 2.855, -2.6), bevel=0.0)

export([b, t], scale=0.72, muzzle=(0, 2.22, 6.15))
