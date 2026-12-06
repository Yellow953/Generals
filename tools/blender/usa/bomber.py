"""B-52H Stratofortress: long slab fuselage, drooping swept wings, eight engines in four pods, tall fin."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
fuselage(b, 'jetdark', [(-23.5, 0.15, 0.3, 2.4), (-18.0, 0.95, 1.2, 2.1), (-10.0, 1.6, 1.85, 1.7), (14.0, 1.6, 1.85, 1.7), (19.0, 1.45, 1.6, 1.7),
                        (22.0, 1.0, 1.05, 1.55), (23.8, 0.3, 0.3, 1.4)], n=12, flat=0.75)
for s in (-1, 1):
    b.box('glass', (0.7, 0.6, 1.3), (s * 0.55, 2.75, 19.6), bevel=0.2)
wing(b, 'jetdark', (1.4, 3.2, 7.5, -4.0), (28.0, 2.2, -9.0, -12.5), t=0.7)
wing(b, 'accent', (23.5, 2.42, -6.25, -11.4), (27.0, 2.26, -8.4, -12.3), t=0.62)
for s in (-1, 1):
    for x, z in ((9.5, 3.6), (17.5, -1.4)):
        b.hexa('jetdark', [(s * (x - 0.2), 1.0, z - 1.0), (s * (x + 0.2), 1.0, z - 1.0), (s * (x + 0.2), 1.0, z - 3.0), (s * (x - 0.2), 1.0, z - 3.0)],
               [(s * (x - 0.2), 2.8, z - 2.4), (s * (x + 0.2), 2.8, z - 2.4), (s * (x + 0.2), 2.8, z - 4.6), (s * (x - 0.2), 2.8, z - 4.6)])
        for dx in (-0.95, 0.95):
            fuselage(b, 'jet', [(z - 3.2, 0.5, 0.5, 0.75), (z - 1.0, 0.82, 0.82, 0.75), (z + 1.4, 0.86, 0.86, 0.75)], n=12, x=s * (x + dx))
            b.cyl('tyre', 0.68, 0.06, (s * (x + dx), 0.75, z + 1.44), axis='z', seg=14)
            b.cyl('metal', 0.18, 0.5, (s * (x + dx), 0.75, z + 1.5), axis='z', seg=8)
    fuselage(b, 'jetdark', [(-10.5, 0.1, 0.1, 1.7), (-8.0, 0.65, 0.65, 1.7), (-3.5, 0.65, 0.65, 1.7), (-1.0, 0.1, 0.1, 1.7)], x=s * 23.0)  # fuel tanks
    gear(b, s * 24.0, -7.0, 2.2, -1.4, 0.55)
wing(b, 'jetdark', (0.8, 2.4, -16.0, -21.5), (9.0, 2.6, -21.5, -23.5), t=0.35)
fin(b, 'jetdark', 0, 3.0, (-13.5, -21.5), (-21.5, -24.0), 7.6, t=0.5)
b.box('accent', (0.4, 1.4, 2.0), (0, 9.2, -22.6), bevel=0.0)
for z in (11.0, -9.0):
    for s in (-1, 1):
        gear(b, s * 1.2, z, 0.3, -1.4, 0.75, twin=True)
b.cyl('tyre', 0.22, 0.5, (0, 1.9, -23.7), axis='z', seg=8)

export([b], scale=0.25)
