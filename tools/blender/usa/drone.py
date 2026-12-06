"""MQ-9 Reaper: bulged satcom nose, long straight wings, V-tail with ventral fin, pusher propeller, Hellfires."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
fuselage(b, 'jet', [(-4.9, 0.22, 0.22, 0.0), (-3.0, 0.5, 0.55, 0.0), (1.0, 0.55, 0.6, 0.0), (2.6, 0.5, 0.62, 0.1), (3.6, 0.62, 0.78, 0.2),
                    (4.8, 0.52, 0.62, 0.15), (5.6, 0.1, 0.1, 0.05)], n=12)
wing(b, 'jet', (0.4, 0.0, 0.7, -0.7), (10.0, 0.35, 0.05, -0.55), t=0.14)
wing(b, 'accent', (8.6, 0.3, 0.17, -0.58), (10.05, 0.36, 0.05, -0.55), t=0.15)
for s in (-1, 1):
    fin(b, 'jet', s * 0.3, 0.2, (-3.3, -4.5), (-4.3, -4.9), 1.7, cant=s * 1.5, t=0.1)
    for x in (1.8, 3.1):
        b.box('metal', (0.08, 0.22, 0.7), (s * x, -0.3, -0.1), bevel=0.0)
        missile(b, s * x, -0.42, 0.0, 1.6, 0.09, mat='dark')
    gear(b, s * 1.1, -0.8, -0.35, -1.6, 0.28)
gear(b, 0, 3.6, -0.5, -1.6, 0.22)
fin(b, 'jet', 0, -1.3, (-4.2, -4.8), (-3.8, -4.7), 1.2, t=0.1)
b.cyl('jetdark', 0.34, 0.35, (0, -0.65, 3.8), seg=12)  # sensor turret
b.cyl('glass', 0.18, 0.04, (0, -0.65, 4.14), axis='z')
b.box('tyre', (0.5, 0.18, 0.7), (0, 0.52, -1.6), bevel=0.06)

pr = Part('prop', origin=(0, 0, -5.05))
pr.cyl('dark', 0.2, 0.35, (0, 0, -5.05), axis='z', seg=10)
for k in range(3):
    with pr.rot((0, 0, -5.05), roll=k * 120):
        pr.box('tyre', (0.18, 1.35, 0.05), (0, 0.1, -5.05), bevel=0.0)

export([b, pr], scale=0.36)
