"""Aircraft of Russia, China, the UK, Germany and France (the US ones have their own scripts).
Nose = +z. Wheel bottoms sit at about y = -0.97 so parked aircraft stand on the pad at the game scale."""
import math

from lib import Part, export, reset
from parts import *  # noqa: F403

SCALE = {'jet': 0.36, 'fighter': 0.36, 'bomber': 0.19, 'heli': 0.5, 'drone': 0.36}
GEAR = -0.97


def canopy(b, z, y, w=0.48, h=0.5, length=2.6, mat='glass'):
    fuselage(b, mat, [(z - length * 0.45, w * 0.3, h * 0.2, y), (z - length * 0.1, w, h, y), (z + length * 0.25, w * 0.9, h * 0.9, y - 0.05),
                      (z + length * 0.55, 0.08, 0.06, y - 0.22)], n=10)


def intake(b, x, y0, y1, z0, z1, w, mat='jetdark'):
    for s in (-1, 1):
        b.box(mat, (w, y1 - y0, z1 - z0), (s * x, y0, (z0 + z1) / 2), bevel=0.12)
        b.box('tyre', (w * 0.75, (y1 - y0) * 0.75, 0.05), (s * x, y0 + (y1 - y0) * 0.12, z1 + 0.01), bevel=0.0)


def undercarriage(b, x, z_main, z_nose, top=0.2, r=0.34):
    for s in (-1, 1):
        gear(b, s * x, z_main, top, GEAR, r)
    gear(b, 0, z_nose, top, GEAR, r * 0.75, twin=True)


def store(b, x, y, z, length=3.0, r=0.13):
    b.box('jetdark', (0.1, 0.3, 1.1), (x, y + r, z - 0.2), bevel=0.0)
    missile(b, x, y, z, length, r)


# ---- fighters -------------------------------------------------------------------


def jet(c):
    b = Part('body')
    if c == 'russia':  # Su-35: wide blended body, twin upright fins, widely spaced engines, tail sting
        fuselage(b, 'jet', [(-6.0, 0.9, 0.35, 0.5), (-2.0, 1.2, 0.55, 0.6), (2.5, 0.85, 0.7, 0.75), (6.0, 0.7, 0.65, 0.8), (8.4, 0.42, 0.42, 0.75), (10.2, 0.03, 0.03, 0.7)])
        fuselage(b, 'jet', [(-9.6, 0.1, 0.1, 0.55), (-6.0, 0.3, 0.3, 0.55)])  # tail sting
        canopy(b, 4.9, 1.45)
        for s in (-1, 1):
            fuselage(b, 'jet', [(-7.2, 0.55, 0.55, 0.3), (-3.0, 0.72, 0.68, 0.25), (1.6, 0.66, 0.62, 0.2)], n=12, flat=0.8, x=s * 1.35)
            b.box('tyre', (1.05, 0.95, 0.06), (s * 1.35, -0.28, 1.62), bevel=0.0)
            nozzle(b, s * 1.35, 0.3, -7.7, 0.52, 1.0)
            fin(b, 'jet', s * 2.05, 0.6, (-3.6, -6.8), (-6.2, -7.4), 3.2, t=0.16)
            b.box('accent', (0.1, 0.5, 0.8), (s * 2.05, 3.3, -6.9), bevel=0.0)
            for x, z in ((3.4, -1.0), (5.0, -1.9)):
                store(b, s * x, 0.25, z, 3.2)
            missile(b, s * 7.45, 0.72, -3.4, 2.8, 0.09)
        wing(b, 'jet', (0.8, 0.82, 5.4, 0.6), (2.2, 0.8, 1.6, 0.6), t=0.14)
        wing(b, 'jet', (1.8, 0.75, 1.8, -3.8), (7.3, 0.7, -2.4, -4.1), t=0.2)
        wing(b, 'accent', (6.0, 0.72, -1.4, -4.0), (7.0, 0.7, -2.2, -4.1), t=0.2)
        wing(b, 'jet', (2.0, 0.5, -5.0, -7.6), (4.9, 0.45, -7.4, -8.4), t=0.14)
        undercarriage(b, 1.7, -1.0, 5.6)
    elif c == 'china':  # J-20: canards, long chined stealth body, small canted all-moving fins
        fuselage(b, 'jetdark', [(-7.6, 1.2, 0.38, 0.55), (-4.0, 1.55, 0.6, 0.55), (0.0, 1.5, 0.72, 0.6), (3.5, 1.05, 0.75, 0.65), (6.5, 0.75, 0.55, 0.65),
                                (9.0, 0.35, 0.3, 0.6), (10.6, 0.03, 0.03, 0.58)], n=8, flat=1.5)
        canopy(b, 5.4, 1.3, 0.46, 0.46, 2.6, mat='amber')
        intake(b, 1.55, 0.05, 0.95, -0.5, 3.0, 0.75)
        wing(b, 'jetdark', (1.5, 0.75, 5.0, 3.2), (3.4, 0.82, 2.8, 2.2), t=0.12)  # canards
        wing(b, 'jetdark', (1.7, 0.65, 1.2, -5.2), (6.4, 0.55, -3.8, -5.4), t=0.18)
        wing(b, 'accent', (5.3, 0.6, -2.75, -5.3), (6.1, 0.57, -3.5, -5.4), t=0.19)
        for s in (-1, 1):
            nozzle(b, s * 0.65, 0.55, -8.0, 0.48, 0.9)
            fin(b, 'jetdark', s * 1.35, 0.9, (-4.6, -7.0), (-6.4, -7.4), 2.2, cant=s * 1.0, t=0.16)
            fin(b, 'jetdark', s * 1.2, -0.65, (-5.4, -7.2), (-5.0, -6.8), 0.7, cant=-s * 0.35, t=0.08)
            b.box('accent', (0.08, 0.35, 0.7), (s * 2.25, 2.7, -6.9), bevel=0.0)
        undercarriage(b, 1.5, -1.4, 5.8)
    elif c == 'uk':  # Typhoon: delta with foreplanes, single fin, chin intake, twin engines
        fuselage(b, 'jet', [(-6.8, 0.9, 0.5, 0.55), (-3.0, 1.05, 0.65, 0.6), (1.5, 0.8, 0.8, 0.65), (4.8, 0.65, 0.65, 0.75), (7.6, 0.38, 0.4, 0.72), (9.2, 0.03, 0.03, 0.68)])
        b.skin('jetdark', [(-1.0, [(-0.8, -0.2), (0.8, -0.2), (0.8, 0.5), (-0.8, 0.5)]), (4.0, [(-0.75, -0.35), (0.75, -0.35), (0.65, 0.35), (-0.65, 0.35)])])
        b.box('tyre', (1.3, 0.6, 0.05), (0, -0.3, 4.02), bevel=0.0)
        canopy(b, 4.4, 1.42, 0.46, 0.5, 2.8)
        wing(b, 'jet', (0.55, 0.9, 7.0, 6.0), (2.2, 0.8, 5.9, 5.5), t=0.1)
        wing(b, 'jet', (0.9, 0.5, 2.2, -5.4), (5.9, 0.5, -3.8, -5.4), t=0.18)
        wing(b, 'accent', (4.9, 0.5, -2.6, -5.4), (5.8, 0.5, -3.65, -5.4), t=0.19)
        fin(b, 'jet', 0, 1.0, (-2.4, -6.6), (-5.6, -7.2), 3.2, t=0.2)
        b.box('accent', (0.14, 0.5, 0.9), (0, 3.75, -6.55), bevel=0.0)
        for s in (-1, 1):
            nozzle(b, s * 0.48, 0.55, -7.2, 0.42, 0.8)
            for x, z in ((2.4, -2.2), (3.8, -3.0)):
                store(b, s * x, 0.15, z)
            missile(b, s * 6.0, 0.5, -4.5, 2.6, 0.09)
        undercarriage(b, 1.3, -2.0, 4.6)
    elif c == 'germany':  # Tornado: high swing wings, huge single fin, box intakes, big tailerons
        fuselage(b, 'jetdark', [(-7.2, 0.85, 0.5, 0.6), (-3.0, 1.0, 0.7, 0.6), (2.0, 0.85, 0.75, 0.65), (5.2, 0.7, 0.68, 0.65), (7.8, 0.4, 0.42, 0.6), (9.4, 0.03, 0.03, 0.55)])
        canopy(b, 4.5, 1.4, 0.5, 0.52, 3.6)
        b.box('jetdark', (1.0, 0.07, 0.1), (0, 1.86, 4.0), bevel=0.0)
        intake(b, 1.2, 0.1, 1.05, -2.0, 2.6, 0.75, mat='jetdark')
        wing(b, 'jetdark', (1.2, 1.12, 2.2, -1.6), (2.8, 1.12, 0.4, -1.8), t=0.22)  # glove
        wing(b, 'jetdark', (2.6, 1.1, 0.5, -1.7), (6.8, 1.05, -2.9, -4.0), t=0.16)  # swept outer wing
        wing(b, 'accent', (5.8, 1.06, -2.1, -3.7), (6.7, 1.05, -2.85, -4.0), t=0.17)
        wing(b, 'jetdark', (1.0, 0.7, -4.4, -7.4), (4.2, 0.65, -7.0, -8.0), t=0.14)
        fin(b, 'jetdark', 0, 1.1, (-2.0, -7.0), (-6.4, -8.0), 4.0, t=0.22)
        b.box('accent', (0.16, 0.6, 1.2), (0, 4.65, -7.3), bevel=0.0)
        for s in (-1, 1):
            nozzle(b, s * 0.5, 0.6, -7.5, 0.43, 0.7)
            store(b, s * 3.3, 0.55, -1.2, 3.4, 0.16)
            fuselage(b, 'jetdark', [(-2.6, 0.05, 0.05, 0.4), (-1.6, 0.36, 0.36, 0.4), (1.2, 0.36, 0.36, 0.4), (2.4, 0.05, 0.05, 0.4)], x=s * 2.1)
        undercarriage(b, 1.4, -1.2, 5.0)
    else:  # france, Mirage 2000: tailless delta, single engine, half-cone intakes
        fuselage(b, 'jet', [(-6.8, 0.62, 0.62, 0.55), (-3.0, 0.9, 0.7, 0.6), (1.5, 0.75, 0.72, 0.65), (4.5, 0.58, 0.6, 0.68), (7.4, 0.35, 0.36, 0.64), (9.4, 0.02, 0.02, 0.6)])
        b.cyl('metal', 0.025, 1.4, (0, 0.6, 10.0), axis='z', seg=5)
        canopy(b, 4.2, 1.36, 0.42, 0.46, 2.7)
        for s in (-1, 1):
            fuselage(b, 'jetdark', [(-0.5, 0.45, 0.52, 0.55), (2.8, 0.42, 0.5, 0.55)], x=s * 0.95)
            b.skin('white', [(2.8, [(s * 0.95 + px, py) for px, py in oval(0.2, 0.25, 0.55, 10)]), (3.5, [(s * 0.95 + px, py) for px, py in oval(0.02, 0.02, 0.55, 10)])])
            store(b, s * 2.4, 0.15, -2.4)
            missile(b, s * 4.0, 0.2, -3.6, 2.4, 0.09)
        wing(b, 'jet', (0.8, 0.45, 2.4, -6.0), (4.9, 0.45, -4.7, -5.8), t=0.18)
        wing(b, 'accent', (4.1, 0.45, -3.35, -5.85), (4.85, 0.45, -4.6, -5.8), t=0.19)
        fin(b, 'jet', 0, 1.0, (-2.0, -6.2), (-5.8, -7.2), 3.4, t=0.2)
        b.box('accent', (0.14, 0.55, 1.0), (0, 3.9, -6.5), bevel=0.0)
        nozzle(b, 0, 0.55, -7.2, 0.55, 0.9)
        undercarriage(b, 1.4, -1.8, 4.2)
    return [b], None


# ---- carrier fighters ---------------------------------------------------------------


def fighter(c):
    b = Part('body')
    if c == 'uk':  # F-35B: short deep stealth body, single engine, lift-fan door, canted twin fins
        fuselage(b, 'jetdark', [(-5.8, 0.7, 0.55, 0.6), (-2.5, 1.55, 0.7, 0.65), (1.0, 1.5, 0.85, 0.7), (3.8, 0.95, 0.8, 0.75), (6.2, 0.6, 0.55, 0.72), (8.0, 0.03, 0.03, 0.65)], n=8, flat=1.4)
        canopy(b, 4.1, 1.45, 0.52, 0.52, 2.8, mat='amber')
        intake(b, 1.55, 0.2, 1.1, 0.0, 2.8, 0.7)
        b.box('jet', (1.2, 0.07, 1.6), (0, 1.52, 1.0), bevel=0.0)  # lift-fan door
        wing(b, 'jetdark', (1.6, 0.7, 1.4, -3.4), (5.4, 0.65, -1.6, -3.0), t=0.2)
        wing(b, 'accent', (4.4, 0.67, -0.8, -3.1), (5.35, 0.65, -1.55, -3.0), t=0.21)
        wing(b, 'jetdark', (1.0, 0.65, -4.0, -6.4), (3.6, 0.6, -6.2, -7.2), t=0.14)
        for s in (-1, 1):
            fin(b, 'jetdark', s * 1.2, 0.9, (-2.8, -5.6), (-5.0, -6.2), 2.3, cant=s * 0.95, t=0.16)
            b.box('accent', (0.08, 0.35, 0.7), (s * 2.14, 2.8, -5.65), bevel=0.0)
        nozzle(b, 0, 0.62, -6.3, 0.66, 1.0)
        undercarriage(b, 1.5, -1.2, 4.4)
    elif c == 'france':  # Rafale M: close-coupled canards, kidney intakes, single fin, hook
        fuselage(b, 'jet', [(-6.6, 0.85, 0.5, 0.55), (-3.0, 1.05, 0.65, 0.6), (1.5, 0.78, 0.8, 0.68), (4.8, 0.6, 0.66, 0.75), (7.4, 0.36, 0.38, 0.72), (9.0, 0.03, 0.03, 0.68)])
        canopy(b, 4.6, 1.45, 0.45, 0.5, 2.7)
        b.cyl('metal', 0.06, 1.6, (0.55, 1.25, 6.6), axis='z', seg=6)  # refuelling probe
        for s in (-1, 1):
            fuselage(b, 'jetdark', [(-1.0, 0.45, 0.45, 0.25), (3.2, 0.4, 0.52, 0.2)], flat=0.8, x=s * 0.95)
            b.box('tyre', (0.6, 0.85, 0.05), (s * 0.95, -0.22, 3.22), bevel=0.0)
            nozzle(b, s * 0.48, 0.55, -7.0, 0.42, 0.8)
            for x, z in ((2.3, -2.0), (3.7, -2.8)):
                store(b, s * x, 0.2, z)
            missile(b, s * 5.6, 0.6, -4.2, 2.7, 0.09)
        wing(b, 'jet', (0.9, 1.15, 4.0, 2.3), (2.7, 1.2, 2.2, 1.5), t=0.1)
        wing(b, 'jet', (0.9, 0.6, 1.8, -5.0), (5.5, 0.6, -3.4, -5.0), t=0.18)
        wing(b, 'accent', (4.5, 0.6, -2.2, -5.0), (5.4, 0.6, -3.25, -5.0), t=0.19)
        fin(b, 'jet', 0, 1.0, (-2.2, -6.4), (-5.4, -7.0), 3.1, t=0.2)
        b.box('accent', (0.14, 0.5, 0.9), (0, 3.65, -6.35), bevel=0.0)
        b.tube('metal', [(0, 0.1, -5.0), (0, -0.25, -7.2)], 0.06, seg=5)
        undercarriage(b, 1.4, -1.8, 4.6)
    else:  # china, J-15: Flanker airframe with canards, twin fins and a hook
        fuselage(b, 'jet', [(-6.0, 0.9, 0.35, 0.5), (-2.0, 1.2, 0.55, 0.6), (2.5, 0.85, 0.7, 0.75), (6.0, 0.7, 0.65, 0.8), (8.4, 0.42, 0.42, 0.75), (10.0, 0.03, 0.03, 0.7)])
        fuselage(b, 'jet', [(-8.4, 0.1, 0.1, 0.55), (-6.0, 0.3, 0.3, 0.55)])
        canopy(b, 4.9, 1.45)
        wing(b, 'jet', (1.2, 0.85, 4.2, 2.4), (3.2, 0.85, 2.4, 1.7), t=0.1)  # canards
        wing(b, 'jet', (1.6, 0.72, 2.0, -3.8), (6.8, 0.68, -2.0, -3.9), t=0.2)
        wing(b, 'accent', (5.5, 0.69, -1.0, -3.85), (6.6, 0.68, -1.85, -3.9), t=0.2)
        wing(b, 'jet', (2.0, 0.5, -5.0, -7.4), (4.6, 0.45, -7.2, -8.2), t=0.14)
        for s in (-1, 1):
            fuselage(b, 'jet', [(-6.8, 0.55, 0.55, 0.3), (-3.0, 0.7, 0.66, 0.25), (1.6, 0.64, 0.6, 0.2)], n=12, flat=0.8, x=s * 1.3)
            b.box('tyre', (1.0, 0.9, 0.06), (s * 1.3, -0.25, 1.62), bevel=0.0)
            nozzle(b, s * 1.3, 0.3, -7.3, 0.5, 0.9)
            fin(b, 'jet', s * 2.0, 0.6, (-3.4, -6.4), (-5.8, -7.0), 2.9, t=0.16)
            b.box('accent', (0.1, 0.5, 0.8), (s * 2.0, 3.0, -6.5), bevel=0.0)
            for x, z in ((3.4, -1.0), (5.0, -1.7)):
                store(b, s * x, 0.22, z)
        b.tube('metal', [(0, 0.2, -5.4), (0, -0.2, -8.0)], 0.07, seg=5)
        undercarriage(b, 1.7, -1.0, 5.4)
    return [b], None


# ---- heavy bombers ---------------------------------------------------------------------


def bomber(c):
    b = Part('body')
    if c == 'russia':  # Tu-95: long tube, swept wing, four turboprops with contra-rotating props
        fuselage(b, 'jet', [(-23.0, 0.25, 0.35, 2.2), (-17.0, 1.0, 1.15, 1.9), (-8.0, 1.45, 1.5, 1.6), (14.0, 1.45, 1.5, 1.6), (19.0, 1.25, 1.3, 1.6), (22.5, 0.35, 0.35, 1.5)])
        fuselage(b, 'glass', [(17.8, 0.9, 0.6, 2.5), (19.4, 0.75, 0.5, 2.45)])
        b.cyl('metal', 0.12, 3.0, (0, 2.0, 23.8), axis='z', seg=6)
        wing(b, 'jet', (1.3, 2.2, 5.0, -3.0), (25.0, 2.0, -10.0, -12.8), t=0.6)
        wing(b, 'accent', (21.0, 2.03, -7.5, -11.2), (24.5, 2.0, -9.7, -12.7), t=0.55)
        for s in (-1, 1):
            for x, z in ((7.5, 3.2), (14.0, -0.9)):
                fuselage(b, 'jet', [(z - 6.0, 0.15, 0.2, 1.9), (z - 3.0, 0.7, 0.75, 1.75), (z + 1.8, 0.75, 0.8, 1.7)], x=s * x)
                b.skin('metal', [(z + 1.8, [(s * x + px, py) for px, py in oval(0.55, 0.55, 1.7)]), (z + 2.9, [(s * x + px, py) for px, py in oval(0.06, 0.06, 1.7)])])
                for dz, off in ((2.05, 0), (2.55, 45)):
                    for k in range(4):
                        with b.rot((s * x, 1.7, z + dz), roll=k * 90 + off):
                            b.box('tyre', (0.32, 2.5, 0.07), (s * x, 2.0, z + dz), bevel=0.0)
                            b.box('amber', (0.33, 0.25, 0.075), (s * x, 4.25, z + dz), bevel=0.0)
            gear(b, s * 7.5, -0.5, 1.2, -1.4, 0.85, twin=True)
        wing(b, 'jet', (0.7, 2.4, -16.0, -21.0), (8.0, 2.5, -21.0, -23.0), t=0.3)
        fin(b, 'jet', 0, 3.0, (-13.0, -21.0), (-21.0, -23.8), 7.0, t=0.45)
        b.box('accent', (0.35, 1.3, 2.0), (0, 8.7, -22.4), bevel=0.0)
        gear(b, 0, 15.0, 0.4, -1.4, 0.7, twin=True)
        b.cyl('tyre', 0.25, 0.5, (0, 2.2, -23.2), axis='z', seg=8)
    else:  # H-6K: engines buried in the wing roots, radome nose, big stand-off missiles
        fuselage(b, 'hull', [(-19.0, 0.3, 0.4, 2.0), (-13.0, 1.15, 1.25, 1.8), (-4.0, 1.5, 1.6, 1.6), (11.0, 1.5, 1.6, 1.6), (16.0, 1.3, 1.4, 1.6), (18.5, 0.85, 0.9, 1.55)])
        fuselage(b, 'white', [(18.5, 0.85, 0.9, 1.55), (20.2, 0.55, 0.6, 1.45), (21.2, 0.05, 0.05, 1.4)])
        for s in (-1, 1):
            b.box('glass', (0.6, 0.5, 1.3), (s * 0.5, 2.75, 14.6), bevel=0.18)
            fuselage(b, 'hull', [(-6.5, 0.5, 0.55, 1.5), (-2.0, 1.05, 0.95, 1.5), (5.0, 1.15, 1.0, 1.5)], flat=0.8, x=s * 2.1)
            b.box('tyre', (1.6, 1.4, 0.1), (s * 2.1, 0.8, 5.05), bevel=0.25)
            nozzle(b, s * 2.1, 1.5, -6.9, 0.55, 0.9)
            fuselage(b, 'hull', [(-9.0, 0.1, 0.1, 1.3), (-6.0, 0.6, 0.6, 1.3), (-1.5, 0.55, 0.55, 1.3), (0.5, 0.1, 0.1, 1.3)], x=s * 9.5)  # gear pods
            for x, z in ((6.0, -0.8), (13.0, -4.6)):
                b.box('jetdark', (0.25, 0.7, 2.0), (s * x, 0.9, z), bevel=0.0)
                missile(b, s * x, 0.45, z + 0.2, 6.0, 0.4)
            gear(b, s * 9.5, -4.0, 1.0, -1.4, 0.75, twin=True)
        wing(b, 'hull', (2.8, 1.9, 5.5, -3.6), (9.5, 1.8, -0.5, -5.6), t=0.65)
        wing(b, 'hull', (9.3, 1.8, -0.3, -5.5), (19.0, 1.55, -7.8, -10.2), t=0.4)
        wing(b, 'accent', (16.0, 1.62, -5.5, -9.0), (18.8, 1.55, -7.65, -10.15), t=0.38)
        wing(b, 'hull', (0.7, 2.0, -12.5, -17.0), (7.0, 2.1, -17.0, -19.0), t=0.3)
        fin(b, 'hull', 0, 2.9, (-10.5, -17.5), (-17.5, -20.0), 6.2, t=0.45)
        b.box('accent', (0.35, 1.2, 1.7), (0, 8.0, -18.7), bevel=0.0)
        gear(b, 0, 12.0, 0.4, -1.4, 0.7, twin=True)
    return [b], None


# ---- attack helicopters ---------------------------------------------------------------------


def main_rotor(y, blades, length, chord=0.48, z=0.0, tip='amber', yaw0=20):
    r = Part('rotor', origin=(0, y, z))
    r.cyl('metal', 0.13, 0.5, (0, y - 0.1, z), seg=8)
    r.cyl('dark', 0.36, 0.18, (0, y, z), seg=12)
    for k in range(blades):
        with r.rot((0, y, z), yaw=k * 360 / blades + yaw0):
            r.box('metal', (0.18, 0.1, 0.8), (0, y - 0.04, z + 0.6), bevel=0.0)
            r.box('tyre', (chord, 0.06, length - 1.0), (0.08, y - 0.02, z + 1.0 + (length - 1.0) / 2), bevel=0.0)
            r.box(tip, (chord + 0.02, 0.065, 0.3), (0.08, y - 0.02, z + length - 0.15), bevel=0.0)
    return r


def tail_rotor(x, y, z, blades, radius):
    t = Part('trotor', origin=(x, y, z))
    t.cyl('metal', 0.12, 0.25, (x, y, z), axis='x', seg=8)
    for k in range(blades):
        with t.rot((x, y, z), pitch=k * 360 / blades + 10):
            t.box('tyre', (0.06, 0.18, radius), (x + 0.06, y - 0.09, z + radius / 2), bevel=0.0)
    return t


def rocket_pod(b, x, y, z, r=0.28, length=1.4):
    b.cyl('metal', r, length, (x, y, z), axis='z', seg=12)
    for k in range(6):
        a = k * math.tau / 6
        b.cyl('tyre', r * 0.18, 0.04, (x + r * 0.55 * math.cos(a), y + r * 0.55 * math.sin(a), z + length / 2 + 0.01), axis='z', seg=6)


def heli(c):
    b = Part('body')
    if c == 'russia':  # Mi-24: stepped bubble canopies, deep troop cabin, anhedral wings, five blades
        fuselage(b, 'camo', [(-3.0, 0.5, 0.75, 0.1), (-1.0, 0.9, 1.05, -0.1), (2.2, 0.85, 1.0, -0.15), (4.4, 0.65, 0.75, -0.35), (6.2, 0.45, 0.5, -0.55), (7.0, 0.15, 0.18, -0.65)], flat=0.8)
        for z, y in ((5.3, 0.15), (3.6, 0.6)):
            fuselage(b, 'glass', [(z - 0.85, 0.3, 0.3, y), (z - 0.1, 0.52, 0.55, y + 0.05), (z + 0.9, 0.2, 0.2, y - 0.2)], n=10)
        fuselage(b, 'camo', [(-10.0, 0.16, 0.24, 0.6), (-3.0, 0.5, 0.65, 0.2)])
        fuselage(b, 'camo', [(-2.2, 0.55, 0.45, 1.25), (1.6, 0.8, 0.55, 1.3), (2.8, 0.5, 0.4, 1.2)], flat=0.7)  # engine deck
        for s in (-1, 1):
            b.cyl('tyre', 0.24, 0.05, (s * 0.38, 1.3, 2.85), axis='z', seg=10)
            wing(b, 'camo', (0.85, 0.0, 0.5, -0.9), (3.2, -0.55, -0.1, -0.9), t=0.2, side=s)
            for x in (1.7, 2.45):
                rocket_pod(b, s * x, -0.7 - (x - 1.7) * 0.2, -0.3)
            for dx in (-0.14, 0.14):
                missile(b, s * 3.2 + dx, -0.85, -0.4, 1.7, 0.09, mat='dark')
            b.box('dark', (0.04, 0.7, 1.3), (s * 0.89, -0.5, 0.8), bevel=0.0)
            for z in (0.4, 1.2):
                b.cyl('glass', 0.18, 0.05, (s * 0.9, -0.1, z), axis='x', seg=10)
            gear(b, s * 1.15, 0.0, -0.8, -1.75, 0.34)
            b.box('accent', (0.04, 0.2, 0.8), (s * 0.78, 0.35, -2.0), bevel=0.0)
        fin(b, 'camo', 0, 0.7, (-8.6, -10.2), (-10.2, -11.0), 2.4, t=0.26)
        wing(b, 'camo', (0.2, 0.55, -7.8, -8.8), (1.8, 0.55, -8.2, -8.9), t=0.1)
        gear(b, 0, 4.6, -0.9, -1.75, 0.26, twin=True)
        b.cyl('metal', 0.3, 0.4, (0, -1.15, 6.2), seg=10)
        b.cyl('tyre', 0.08, 1.2, (0, -1.3, 6.9), axis='z', seg=8)
        r = main_rotor(2.15, 5, 8.2)
        t = tail_rotor(-0.35, 2.4, -10.5, 3, 1.6)
        return [b, r, t], (0, -1.3, 7.4)
    if c == 'china':  # Z-10: slim tandem gunship with faceted nose and small stub wings
        fuselage(b, 'dark', [(-2.8, 0.38, 0.55, 0.15), (-0.8, 0.62, 0.9, 0.0), (2.0, 0.5, 0.85, -0.1), (4.6, 0.42, 0.6, -0.35), (6.4, 0.22, 0.3, -0.55)], n=8, flat=1.4)
        for z, y in ((3.9, 0.35), (2.2, 0.68)):
            fuselage(b, 'glass', [(z - 0.8, 0.4, 0.34, y), (z - 0.1, 0.4, 0.46, y + 0.04), (z + 0.9, 0.28, 0.14, y - 0.2)], n=8, flat=1.2)
        fuselage(b, 'dark', [(-9.4, 0.12, 0.18, 0.5), (-2.8, 0.4, 0.55, 0.2)], n=8)
        for s in (-1, 1):
            fuselage(b, 'dark', [(-2.2, 0.25, 0.3, 0.75), (-1.0, 0.4, 0.45, 0.75), (1.0, 0.38, 0.42, 0.75)], x=s * 0.8)
            b.cyl('tyre', 0.24, 0.05, (s * 0.8, 0.75, 1.03), axis='z', seg=10)
            wing(b, 'dark', (0.55, -0.1, 0.6, -0.5), (2.5, -0.2, 0.35, -0.4), t=0.15, side=s)
            rocket_pod(b, s * 1.35, -0.62, 0.15)
            for dx in (-0.16, 0.16):
                for dy in (-0.55, -0.82):
                    missile(b, s * 2.15 + dx, dy, 0.1, 1.5, 0.08, mat='dark')
            gear(b, s * 0.95, 2.4, -0.6, -1.75, 0.3)
            b.box('accent', (0.4, 0.03, 0.45), (s * 2.25, -0.1, 0.0), bevel=0.0)
        fin(b, 'dark', 0, 0.6, (-8.0, -9.6), (-9.2, -10.0), 1.9, t=0.2)
        wing(b, 'dark', (0.15, 0.4, -7.0, -7.8), (1.5, 0.4, -7.4, -8.0), t=0.1)
        gear(b, 0, -8.6, 0.2, -1.1, 0.2)
        b.cyl('dark', 0.34, 0.45, (0, -0.65, 6.6), seg=10, bevel=0.1)
        b.cyl('glass', 0.17, 0.05, (0, -0.65, 6.95), axis='z', seg=10)
        b.cyl('tyre', 0.07, 1.5, (0, -1.3, 4.9), axis='z', seg=8)
        b.cyl('metal', 0.22, 0.4, (0, -1.1, 4.2), seg=10)
        r = main_rotor(1.9, 5, 7.0, 0.45)
        t = tail_rotor(0.4, 1.7, -9.5, 4, 1.25)
        return [b, r, t], (0, -1.3, 5.7)
    if c == 'uk':  # Wildcat: boxy naval-derived cabin, blunt nose sensor, paddle-tipped blades
        fuselage(b, 'hull', [(-2.8, 0.55, 0.65, 0.15), (-1.0, 1.0, 1.0, 0.0), (2.6, 1.0, 1.0, -0.05), (4.4, 0.75, 0.7, -0.3), (5.4, 0.25, 0.3, -0.45)], flat=0.65)
        fuselage(b, 'glass', [(2.7, 0.9, 0.55, 0.45), (3.9, 0.74, 0.46, 0.18), (4.65, 0.45, 0.2, -0.02)], flat=0.7)
        fuselage(b, 'hull', [(-8.2, 0.18, 0.26, 0.55), (-2.8, 0.5, 0.6, 0.2)])
        fuselage(b, 'hull', [(-2.0, 0.6, 0.35, 1.15), (0.8, 0.75, 0.45, 1.15), (2.0, 0.45, 0.3, 1.05)], flat=0.7)
        b.cyl('dark', 0.35, 0.4, (0, -0.35, 5.6), axis='z', seg=12, bevel=0.1)
        for s in (-1, 1):
            b.box('glass', (0.05, 0.55, 1.0), (s * 1.0, 0.15, 0.9), bevel=0.0)
            b.box('dark', (0.03, 1.4, 0.05), (s * 1.01, -0.75, 0.3), bevel=0.0)
            wing(b, 'hull', (0.9, -0.55, 0.6, -0.2), (2.2, -0.55, 0.5, -0.2), t=0.14, side=s)
            for dx in (-0.2, 0.2):
                b.cyl('dark', 0.15, 1.5, (s * 2.1 + dx, -0.8, 0.2), axis='z', seg=10)
            gear(b, s * 1.25, -0.8, -0.6, -1.75, 0.34)
            b.box('accent', (0.04, 0.25, 0.9), (s * 0.62, 0.35, -3.2), bevel=0.0)
        fin(b, 'hull', 0, 0.65, (-7.2, -8.4), (-8.4, -9.2), 1.9, t=0.25)
        wing(b, 'hull', (0.2, 0.55, -6.6, -7.4), (1.7, 0.55, -6.8, -7.5), t=0.1)
        gear(b, 0, 3.2, -0.8, -1.75, 0.25, twin=True)
        mg(b, 1.05, -0.5, 1.2, 0.9)
        r = main_rotor(1.95, 4, 6.6, 0.46, tip='tyre')
        for k in range(4):
            with r.rot((0, 1.95, 0), yaw=k * 90 + 20):
                r.box('amber', (0.78, 0.065, 0.9), (0.16, 1.93, 5.9), bevel=0.0)
        t = tail_rotor(0.4, 1.8, -8.6, 4, 1.15)
        return [b, r, t], (1.05, -0.2, 2.2)
    if c == 'germany':  # H145M: rounded egg cabin, enclosed fenestron fan, skids
        fuselage(b, 'paint', [(-2.6, 0.4, 0.5, 0.3), (-1.0, 0.95, 1.0, 0.0), (1.6, 1.0, 1.05, -0.05), (3.4, 0.78, 0.82, -0.15), (4.6, 0.3, 0.35, -0.3)], n=14)
        fuselage(b, 'glass', [(2.0, 0.96, 0.62, 0.25), (3.4, 0.8, 0.62, 0.0), (4.4, 0.38, 0.32, -0.2)], n=14)
        fuselage(b, 'paint', [(-7.6, 0.2, 0.24, 0.6), (-2.4, 0.42, 0.5, 0.35)])
        fuselage(b, 'paint', [(-1.8, 0.5, 0.35, 1.05), (0.8, 0.65, 0.42, 1.05), (1.6, 0.35, 0.25, 0.95)])
        b.lathe('paint', [(-0.2, 0.72), (-0.2, 1.0), (0.2, 1.0), (0.2, 0.72)], (0, 0.75, -8.4), seg=22, axis='x')
        fin(b, 'paint', 0, 1.6, (-7.9, -9.2), (-9.0, -9.9), 1.2, t=0.3)
        wing(b, 'paint', (0.2, 0.6, -6.2, -7.0), (1.9, 0.6, -6.4, -7.0), t=0.1)
        for s in (-1, 1):
            fin(b, 'paint', s * 1.85, 0.2, (-6.2, -7.1), (-6.6, -7.2), 0.9, t=0.08)
            b.box('glass', (0.05, 0.6, 1.1), (s * 0.99, 0.0, 0.8), bevel=0.0)
            b.tube('metal', [(s * 1.25, -1.7, 3.2), (s * 1.25, -1.75, 2.8), (s * 1.25, -1.75, -1.4)], 0.09, seg=6)
            for z in (1.8, -0.6):
                b.tube('metal', [(s * 0.7, -0.75, z), (s * 1.25, -1.7, z)], 0.07, seg=5)
            b.box('metal', (1.5, 0.1, 0.35), (s * 1.6, -0.6, 0.3), bevel=0.0)  # weapon plank
            rocket_pod(b, s * 2.1, -0.9, 0.3, 0.3, 1.4)
            b.box('accent', (0.04, 0.2, 0.8), (s * 0.5, 0.4, -3.4), bevel=0.0)
        b.cyl('dark', 0.3, 0.35, (0, -0.95, 3.4), seg=10, bevel=0.08)
        r = main_rotor(1.85, 4, 6.2, 0.4)
        t = tail_rotor(0.0, 0.75, -8.4, 8, 0.68)
        return [b, r, t], (2.1, -0.9, 1.2)
    # france, Tiger: narrow tandem with the pilot in front, roof sight, endplate fins
    fuselage(b, 'paint', [(-2.8, 0.42, 0.6, 0.15), (-0.8, 0.7, 0.92, 0.0), (2.0, 0.6, 0.9, -0.1), (4.4, 0.5, 0.65, -0.35), (6.2, 0.18, 0.22, -0.55)], flat=0.85)
    for z, y in ((3.7, 0.35), (2.0, 0.68)):
        fuselage(b, 'glass', [(z - 0.85, 0.42, 0.36, y), (z - 0.1, 0.46, 0.5, y + 0.04), (z + 1.0, 0.28, 0.15, y - 0.2)], n=10)
    fuselage(b, 'paint', [(-9.2, 0.13, 0.2, 0.5), (-2.8, 0.45, 0.6, 0.2)])
    for s in (-1, 1):
        fuselage(b, 'paint', [(-2.4, 0.25, 0.3, 0.75), (-1.2, 0.45, 0.46, 0.75), (0.8, 0.42, 0.44, 0.75)], flat=0.7, x=s * 0.85)
        b.cyl('tyre', 0.25, 0.05, (s * 0.85, 0.75, 0.83), axis='z', seg=10)
        wing(b, 'paint', (0.6, -0.15, 0.7, -0.6), (2.7, -0.45, 0.3, -0.5), t=0.18, side=s)
        rocket_pod(b, s * 1.5, -0.75, 0.1)
        for dx in (-0.14, 0.14):
            missile(b, s * 2.5 + dx, -0.72, 0.0, 1.8, 0.09, mat='dark')
        gear(b, s * 1.1, 1.8, -0.6, -1.75, 0.32)
        wing(b, 'paint', (0.15, 0.45, -7.2, -8.2), (1.9, 0.45, -7.5, -8.3), t=0.1, side=s)
        fin(b, 'paint', s * 1.9, -0.1, (-7.3, -8.4), (-7.8, -8.6), 1.3, t=0.1)
        b.box('accent', (0.12, 0.3, 0.6), (s * 1.9, 0.9, -8.1), bevel=0.0)
    fin(b, 'paint', 0, 0.6, (-7.8, -9.4), (-9.0, -10.0), 2.0, t=0.22)
    gear(b, 0, -8.2, 0.2, -1.2, 0.22)
    b.cyl('metal', 0.2, 0.55, (0, 2.0, 1.1), seg=8)
    b.cyl('paint', 0.32, 0.5, (0, 2.4, 1.1), axis='z', seg=12, bevel=0.1)  # mast sight
    b.cyl('glass', 0.18, 0.05, (0, 2.4, 1.37), axis='z', seg=10)
    b.cyl('metal', 0.24, 0.4, (0, -1.15, 4.4), seg=10)
    b.cyl('tyre', 0.08, 1.5, (0, -1.35, 5.2), axis='z', seg=8)
    r = main_rotor(1.85, 4, 7.0, 0.5, z=-0.4)
    t = tail_rotor(0.42, 1.7, -9.3, 3, 1.3)
    return [b, r, t], (0, -1.35, 6.0)


# ---- drones ---------------------------------------------------------------------------------


def prop(z, y, blades=3, radius=1.3):
    p = Part('prop', origin=(0, y, z))
    p.cyl('dark', 0.2, 0.35, (0, y, z), axis='z', seg=10)
    for k in range(blades):
        with p.rot((0, y, z), roll=k * 360 / blades):
            p.box('tyre', (0.18, radius, 0.05), (0, y + 0.1, z), bevel=0.0)
    return p


def drone(c):
    b = Part('body')
    low = -1.6
    if c == 'uk':  # Protector (MQ-9B): longer wing with winglets, V-tail, Brimstone triples
        fuselage(b, 'hull', [(-5.0, 0.22, 0.22, 0), (-3.0, 0.52, 0.55, 0), (1.5, 0.58, 0.6, 0), (3.8, 0.66, 0.8, 0.2), (5.0, 0.52, 0.6, 0.15), (5.9, 0.08, 0.08, 0.05)])
        wing(b, 'hull', (0.4, 0.0, 0.8, -0.7), (11.5, 0.45, 0.0, -0.5), t=0.15)
        for s in (-1, 1):
            fin(b, 'hull', s * 11.5, 0.45, (0.0, -0.5), (-0.35, -0.65), 0.9, cant=s * 0.25, t=0.08)
            b.box('accent', (0.9, 0.17, 0.3), (s * 10.6, 0.37, -0.2), bevel=0.0)
            fin(b, 'hull', s * 0.3, 0.2, (-3.4, -4.6), (-4.4, -5.1), 1.8, cant=s * 1.6)
            for x in (2.0, 3.4):
                b.box('metal', (0.08, 0.22, 0.7), (s * x, -0.3, -0.1), bevel=0.0)
                for dx, dy in ((-0.14, -0.4), (0.14, -0.4), (0, -0.58)):
                    missile(b, s * x + dx, dy, 0.0, 1.5, 0.065, mat='white')
            gear(b, s * 1.2, -0.8, -0.35, low, 0.28)
        fin(b, 'hull', 0, -1.2, (-4.3, -4.9), (-3.9, -4.8), 1.1)
        gear(b, 0, 3.8, -0.5, low, 0.22)
        b.cyl('hull', 0.34, 0.35, (0, -0.65, 4.0), seg=12)
        b.cyl('glass', 0.18, 0.04, (0, -0.65, 4.34), axis='z')
        pr = prop(-5.15, 0, 3)
    elif c == 'russia':  # Orion: slim body, long straight wing, V-tail, belly stores
        fuselage(b, 'white', [(-4.6, 0.18, 0.18, 0), (-2.0, 0.42, 0.45, 0), (1.5, 0.45, 0.48, 0), (3.4, 0.52, 0.58, 0.08), (4.6, 0.34, 0.36, 0.05), (5.2, 0.06, 0.06, 0)])
        wing(b, 'white', (0.35, 0.3, 0.55, -0.55), (8.4, 0.45, 0.1, -0.35), t=0.13)
        for s in (-1, 1):
            b.box('accent', (1.0, 0.15, 0.35), (s * 7.6, 0.37, -0.1), bevel=0.0)
            fin(b, 'white', s * 0.22, 0.15, (-3.2, -4.3), (-4.0, -4.6), 1.5, cant=s * 1.1)
            b.box('metal', (0.08, 0.22, 0.6), (s * 2.2, 0.0, 0.0), bevel=0.0)
            fuselage(b, 'jetdark', [(-0.8, 0.04, 0.04, -0.18), (-0.2, 0.2, 0.2, -0.18), (0.8, 0.2, 0.2, -0.18), (1.1, 0.04, 0.04, -0.18)], x=s * 2.2)
            gear(b, s * 0.9, -0.5, -0.25, low, 0.26)
        gear(b, 0, 3.2, -0.3, low, 0.22)
        b.cyl('metal', 0.3, 0.32, (0, -0.52, 3.4), seg=12)
        pr = prop(-4.75, 0, 2, 1.15)
    elif c == 'germany':  # Heron TP: deep body, twin tail booms joined by a flat tailplane
        fuselage(b, 'hull', [(-3.4, 0.35, 0.4, 0.05), (-2.0, 0.7, 0.75, 0.05), (1.8, 0.72, 0.78, 0.05), (3.6, 0.55, 0.62, 0.0), (4.8, 0.1, 0.12, -0.1)])
        fuselage(b, 'white', [(-0.4, 0.3, 0.3, 0.85), (1.4, 0.45, 0.45, 0.85), (2.6, 0.1, 0.1, 0.75)])  # satcom hump
        wing(b, 'hull', (0.5, 0.55, 0.9, -0.8), (11.0, 0.8, 0.2, -0.55), t=0.16)
        for s in (-1, 1):
            b.box('accent', (1.1, 0.18, 0.4), (s * 10.0, 0.69, -0.15), bevel=0.0)
            fuselage(b, 'hull', [(-6.4, 0.12, 0.14, 0.55), (0.6, 0.2, 0.22, 0.55)], x=s * 2.2)
            fin(b, 'hull', s * 2.2, 0.55, (-5.2, -6.4), (-5.9, -6.7), 1.7, t=0.12)
            gear(b, s * 2.2, -0.6, 0.4, low, 0.3)
        wing(b, 'hull', (0.0, 2.15, -5.8, -6.6), (2.2, 2.15, -5.8, -6.6), t=0.1)
        gear(b, 0, 3.0, -0.5, low, 0.24)
        b.cyl('metal', 0.4, 0.4, (0, -0.85, 2.8), seg=14, bevel=0.1)
        pr = prop(-3.55, 0.05, 3, 1.4)
    elif c == 'france':  # Patroller: motor-glider with nose propeller, long thin wing, T-tail
        fuselage(b, 'white', [(-5.2, 0.12, 0.14, 0.1), (-2.0, 0.3, 0.35, 0.05), (0.5, 0.52, 0.6, 0.05), (2.6, 0.48, 0.55, 0.0), (4.2, 0.32, 0.34, 0.0)])
        canopy(b, 1.4, 0.5, 0.4, 0.35, 2.4, mat='jetdark')
        wing(b, 'white', (0.45, -0.15, 1.0, -0.4), (10.5, 0.35, 0.35, -0.3), t=0.14)
        for s in (-1, 1):
            b.box('accent', (1.2, 0.15, 0.35), (s * 9.5, 0.23, -0.15), bevel=0.0)
            fuselage(b, 'jetdark', [(-1.2, 0.05, 0.05, -0.35), (-0.4, 0.3, 0.3, -0.35), (1.2, 0.3, 0.3, -0.35), (2.0, 0.05, 0.05, -0.35)], x=s * 2.6)
            gear(b, s * 1.3, 0.2, -0.3, low, 0.3)
        fin(b, 'white', 0, 0.2, (-3.8, -5.1), (-4.9, -5.6), 1.9)
        wing(b, 'white', (0.0, 2.15, -4.7, -5.5), (2.4, 2.15, -5.1, -5.6), t=0.09)
        gear(b, 0, -4.8, 0.0, -0.9, 0.16)
        b.cyl('metal', 0.3, 0.35, (0, -0.7, 2.2), seg=12, bevel=0.06)
        pr = prop(4.35, 0.0, 2, 1.25)
    else:  # china, Wing Loong II: bulbous nose, V-tail, three pylons a side
        fuselage(b, 'jet', [(-4.8, 0.2, 0.2, 0), (-2.4, 0.46, 0.5, 0), (1.5, 0.48, 0.52, 0), (3.2, 0.64, 0.72, 0.18), (4.4, 0.55, 0.6, 0.1), (5.5, 0.06, 0.06, 0)])
        wing(b, 'jet', (0.4, 0.15, 0.7, -0.65), (9.6, 0.35, -0.35, -0.85), t=0.14)
        for s in (-1, 1):
            b.box('accent', (1.1, 0.16, 0.35), (s * 8.7, 0.25, -0.6), bevel=0.0)
            fin(b, 'jet', s * 0.25, 0.2, (-3.0, -4.4), (-4.2, -4.9), 1.9, cant=s * 1.25)
            for x in (1.4, 2.6, 3.8):
                b.box('metal', (0.07, 0.2, 0.6), (s * x, -0.12, -0.2), bevel=0.0)
                missile(b, s * x, -0.27, -0.1, 1.4, 0.08, mat='white')
            gear(b, s * 1.0, -0.6, -0.3, low, 0.28)
        gear(b, 0, 3.4, -0.4, low, 0.22)
        b.cyl('white', 0.34, 0.4, (0, -0.6, 3.6), seg=12, bevel=0.08)
        pr = prop(-4.95, 0, 3)
    return [b, pr], None


TYPES = {f.__name__: f for f in (jet, fighter, bomber, heli, drone)}


def build(country, role):
    reset()
    parts, muzzle = TYPES[role](country)
    export(parts, scale=SCALE[role], muzzle=muzzle)
