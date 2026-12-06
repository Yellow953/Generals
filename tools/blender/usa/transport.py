"""San Antonio class amphibious transport dock: tall flared hull, two enclosed pyramid masts, aft flight deck."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
H = [(-6.4, 1.95, 1.35), (-3.0, 2.1, 1.35), (1.0, 2.1, 1.55), (3.8, 1.8, 1.75), (5.4, 1.1, 1.9), (6.6, 0.1, 2.05)]
ship_hull(b, H, keel=-0.75, waterline=0.05)
rails(b, H)
b.box('deck', (2.6, 1.0, 0.06), (0, 0.15, -6.42), bevel=0.0)  # well-deck gate
block(b, 0, 1.4, 1.2, 3.6, 1.5, 3.6, slope=0.3, windows=7)
block(b, 0, 1.4, -1.4, 3.3, 1.25, 1.8, slope=0.3)
for z, y, h, w in ((1.8, 2.9, 2.6, 0.75), (-1.4, 2.65, 2.4, 0.7)):  # AEM/S masts
    b.loft('hull', [(-w, z - w), (w, z - w), (w, z + w), (-w, z + w)], y,
           [(-w * 0.6, z - w * 0.6), (w * 0.6, z - w * 0.6), (w * 0.6, z + w * 0.6), (-w * 0.6, z + w * 0.6)], y + h * 0.55, bevel=0.0)
    b.loft('hull', [(-w * 0.6, z - w * 0.6), (w * 0.6, z - w * 0.6), (w * 0.6, z + w * 0.6), (-w * 0.6, z + w * 0.6)], y + h * 0.55,
           [(-w * 0.25, z - w * 0.25), (w * 0.25, z - w * 0.25), (w * 0.25, z + w * 0.25), (-w * 0.25, z + w * 0.25)], y + h, bevel=0.0)
b.box('deck', (3.9, 0.06, 3.8), (0, 1.38, -4.4), bevel=0.0)
for z in (-3.5, -5.3):
    b.cyl('marking', 0.8, 0.015, (0, 1.44, z), seg=20)
    b.cyl('deck', 0.68, 0.02, (0, 1.445, z), seg=20)
    b.box('marking', (0.08, 0.02, 1.2), (0, 1.455, z), bevel=0.0)
vls(b, 0, 1.78, 4.4, 4, 2, 0.28)
for s in (-1, 1):
    b.box('antifoul', (0.35, 0.35, 1.2), (s * 1.9, 1.5, -1.4), bevel=0.15)  # boats
    b.cyl('white', 0.18, 0.4, (s * 1.2, 3.1, 0.0), seg=8)
sides(b, 'accent', (0.04, 0.28, 2.2), 2.08, 0.7, 0.0)
b.box('accent', (1.2, 0.03, 1.0), (0, 2.91, 0.4), bevel=0.0)

export([b])
