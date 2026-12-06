"""F/A-18E Super Hornet: leading-edge extensions, square intakes, outward-canted fins, tip missiles, hook."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from lib import Part, export, reset  # noqa: E402
from parts import *  # noqa: E402,F403

reset()
b = Part('body')
fuselage(b, 'jet', [(-7.7, 1.0, 0.5, 0.55), (-5.0, 1.25, 0.65, 0.6), (0.0, 1.15, 0.75, 0.65), (3.0, 0.82, 0.78, 0.72), (6.0, 0.62, 0.62, 0.7),
                    (7.8, 0.36, 0.38, 0.65), (9.1, 0.04, 0.04, 0.6)], n=12, flat=1.2)
fuselage(b, 'glass', [(3.0, 0.15, 0.1, 1.42), (4.2, 0.48, 0.5, 1.4), (5.4, 0.45, 0.46, 1.3), (6.7, 0.08, 0.06, 1.08)], n=10)
b.box('jet', (0.96, 0.08, 0.1), (0, 1.88, 4.3), bevel=0.0)
wing(b, 'jet', (0.6, 0.82, 6.0, 0.8), (1.9, 0.82, 1.4, 0.8), t=0.14)  # leading-edge extensions
wing(b, 'jet', (1.1, 0.78, 1.2, -3.2), (6.4, 0.7, -1.7, -3.3), t=0.2)
wing(b, 'jetdark', (1.2, 0.82, -2.3, -3.1), (5.9, 0.76, -2.75, -3.25), t=0.17)
wing(b, 'accent', (5.2, 0.74, -1.1, -3.1), (6.1, 0.72, -1.6, -3.2), t=0.2)
wing(b, 'jet', (0.9, 0.6, -4.8, -7.6), (3.9, 0.55, -6.9, -8.1), t=0.14)
for s in (-1, 1):
    b.box('jetdark', (0.7, 0.85, 4.2), (s * 1.35, 0.05, -0.3), bevel=0.12)
    b.box('tyre', (0.55, 0.68, 0.05), (s * 1.35, 0.14, 1.82), bevel=0.0)
    nozzle(b, s * 0.55, 0.52, -8.0, 0.46, 0.8)
    fin(b, 'jet', s * 1.0, 1.0, (-2.6, -5.8), (-4.9, -6.4), 2.7, cant=s * 1.0, t=0.18)
    b.box('accent', (0.06, 0.4, 0.8), (s * 1.9, 3.1, -5.5), bevel=0.0)
    missile(b, s * 6.55, 0.7, -2.3, 2.9, 0.09)
    for x in (2.8, 4.2):
        b.box('jetdark', (0.1, 0.32, 1.2), (s * x, 0.38, -1.7), bevel=0.0)
        missile(b, s * x, 0.25, -1.5, 3.0, 0.14)
    gear(b, s * 1.4, -1.4, 0.2, -0.97, 0.36)
fuselage(b, 'jetdark', [(-3.2, 0.05, 0.05, -0.2), (-2.0, 0.4, 0.4, -0.2), (1.2, 0.4, 0.4, -0.2), (2.6, 0.05, 0.05, -0.2)])  # drop tank
gear(b, 0, 5.4, 0.2, -0.97, 0.26, twin=True)
b.tube('metal', [(0, 0.1, -5.5), (0, -0.25, -7.8)], 0.06, seg=5)

export([b], scale=0.36)
