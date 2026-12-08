"""Military airlifters that fly the paradrop power: each country's own type. Nose = +z, flying (no gear).
C-17 (usa), C-130J (uk), A400M (germany), C-160 Transall (france), Il-76 (russia), Y-20 (china)."""
import math

from lib import Part, export, reset
from parts import *  # noqa: F403

# span, length, body radius, engines per side, propellers, T-tail, wing sweep, colour
TYPES = {
    'usa': dict(span=11.0, length=18.0, r=1.55, engines=2, prop=False, tee=True, sweep=3.2, mat='jet', winglet=True),
    'uk': dict(span=10.0, length=14.0, r=1.25, engines=2, prop=True, tee=False, sweep=0.2, mat='jetdark', winglet=False),
    'germany': dict(span=11.0, length=16.0, r=1.5, engines=2, prop=True, tee=True, sweep=1.8, mat='jetdark', winglet=False),
    'france': dict(span=10.0, length=14.5, r=1.3, engines=1, prop=True, tee=False, sweep=0.4, mat='jet', winglet=False),
    'russia': dict(span=11.5, length=19.0, r=1.4, engines=2, prop=False, tee=True, sweep=3.8, mat='white', winglet=False),
    'china': dict(span=11.2, length=18.5, r=1.65, engines=2, prop=False, tee=True, sweep=3.4, mat='jet', winglet=True),
}


def pod(b, x, y, z, prop, blades):
    """Engine nacelle under the wing: a turbofan with its dark intake, or a turboprop with its blades."""
    if prop:
        fuselage(b, 'jetdark', [(z - 2.2, 0.2, 0.22, y), (z, 0.46, 0.5, y), (z + 1.5, 0.42, 0.45, y), (z + 1.9, 0.12, 0.12, y)], n=10, x=x)
        for k in range(blades):
            with b.rot((x, y, z + 1.75), roll=k * 360 / blades + 12):
                b.box('tyre', (0.17, 1.35, 0.05), (x, y + 0.15, z + 1.75), bevel=0.0)
                b.box('amber', (0.17, 0.16, 0.06), (x, y + 1.34, z + 1.75), bevel=0.0)
    else:
        fuselage(b, 'jet', [(z - 1.5, 0.3, 0.3, y), (z - 0.4, 0.55, 0.55, y), (z + 1.0, 0.62, 0.62, y)], n=14, x=x)
        b.cyl('tyre', 0.47, 0.06, (x, y, z + 1.02), axis='z', seg=14)
        b.cyl('metal', 0.16, 0.2, (x, y, z + 1.05), axis='z', seg=10)
        nozzle(b, x, y, z - 1.75, 0.3, 0.5)
    b.box('jetdark', (0.14, 0.5, 1.2), (x, y + 0.3, z - 0.2), bevel=0.03)  # pylon


def build(country):
    reset()
    t = TYPES[country]
    b = Part('body')
    m, r, half = t['mat'], t['r'], t['length'] / 2
    # deep cargo fuselage: blunt nose, upswept tail with the loading ramp
    fuselage(b, m, [(-half, 0.22, 0.24, r * 0.85), (-half * 0.55, r * 0.66, r * 0.62, r * 0.45), (-half * 0.3, r, r, 0.0),
                    (half * 0.62, r, r, 0.0), (half * 0.85, r * 0.75, r * 0.74, -r * 0.12), (half, 0.18, 0.18, -r * 0.2)], n=16)
    b.box('glass', (r * 1.05, 0.36, 0.7), (0, r * 0.35, half * 0.8), bevel=0.14)  # flight deck
    b.box('jetdark', (r * 1.1, 0.06, half * 0.4), (0, -r * 0.62, -half * 0.45), bevel=0.0)  # ramp seam
    for s in (-1, 1):
        b.box(m, (0.55, 0.7, half * 0.55), (s * r * 0.92, -r * 0.95, -0.4), bevel=0.22)  # gear sponson
        for i in range(7):
            b.cyl('glass', 0.09, 0.05, (s * (r + 0.005), 0.25, half * 0.5 - i * 0.75), axis='x', seg=8)
    # high wing
    span, sw = t['span'], t['sweep']
    wing(b, m, (r * 0.4, r * 0.86, 2.4, -1.2), (span, r * 0.62, 2.4 - sw - 1.6, -1.2 - sw), t=0.3)
    wing(b, 'accent', (span * 0.82, r * 0.67, 2.4 - sw * 0.82 - 1.3, -1.2 - sw * 0.93), (span, r * 0.625, 2.4 - sw - 1.6, -1.2 - sw), t=0.33)
    b.box(m, (r * 1.5, 0.35, 3.8), (0, r * 0.78, 0.6), bevel=0.15)  # wing box fairing
    for k in range(t['engines']):
        x = r + 1.7 + k * 2.9
        if t['engines'] == 1:
            x = r + 2.6
        z = 2.2 - sw * x / span
        for s in (-1, 1):
            pod(b, s * x, r * 0.25, z, t['prop'], 8 if country == 'germany' else 6 if country == 'uk' else 4)
    if t['winglet']:
        for s in (-1, 1):
            fin(b, m, s * span, r * 0.62, (-0.4 - sw, -1.2 - sw), (-1.5 - sw, -2.0 - sw), 1.0, cant=s * 0.3, t=0.1)
    # tail
    height = r * 2.7
    fin(b, m, 0, r * 0.5, (-half * 0.52, -half * 0.93), (-half * 0.88, -half * 1.04), height, t=0.28)
    fin(b, 'accent', 0, r * 0.5 + height * 0.68, (-half * 0.77, -half * 1.01), (-half * 0.86, -half * 1.035), height * 0.2, t=0.34)
    if t['tee']:
        wing(b, m, (0.1, r * 0.5 + height, -half * 0.84, -half * 1.03), (span * 0.37, r * 0.5 + height, -half * 1.0, -half * 1.1), t=0.18)
    else:
        wing(b, m, (r * 0.3, r * 0.62, -half * 0.68, -half * 0.94), (span * 0.4, r * 0.62, -half * 0.84, -half * 0.97), t=0.18)
    export([b], texture=512)
