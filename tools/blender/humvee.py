"""M1151 HMMWV, traced from a side drawing: 112 px = 1 unit (1 unit ~ 1 m), origin mid-wheelbase.
Keep the gun near y = 2.3 (muzzle in combat.js)."""
import math
import os
import sys

sys.path.append(os.path.dirname(__file__))
from lib import Part, export, reset  # noqa: E402

reset()
body = Part('body')
box, cyl, prism, tube = body.box, body.cyl, body.prism, body.tube


def P(px, py):
    return ((258 - px) / 112, (263 - py) / 112)


def side(points):
    return [P(*p) for p in points]


FRONT_Z, REAR_Z, R = 1.65, -1.65, 0.47
BELT = 1.37
NOSE_Z = 2.14
lean = lambda y: 1 - max(0, y - BELT) * 0.1  # cab sides lean in above the belt line

# ---- hull ------------------------------------------------------------------
# lower shell with both wheel arches cut out of its side profile
prism('paint', side([(24, 188), (22, 131), (36, 124), (168, 111), (385, 111), (537, 125), (537, 188),
                     (504, 188), (495, 163), (473, 147), (415, 147), (394, 163), (383, 213),
                     (136, 213), (123, 163), (101, 147), (46, 147), (30, 165)]), 2.14, bevel=0.035)
box('dark', (1.35, 0.5, 4.2), (0, 0.48, -0.15), bevel=0.02)  # inner tub behind the wheels
# cab and slant back
prism('paint', [(0.86, 1.30), (0.85, BELT), (0.775, 1.87), (-1.13, 1.87), (-1.13, 1.30)], 2.14, taper=lean, bevel=0.04)
prism('paint', [(-1.12, 1.30), (-1.12, 1.87), (-1.45, 1.80), (-2.46, 1.26), (-2.46, 1.20)], 2.08,
      taper=lambda y: 1 - max(0, y - BELT) * 0.12, bevel=0.035)
box('paint', (1.96, 0.05, 1.8), (0, 1.855, -0.19), bevel=0.02)  # roof plate
for s in (-1, 1):
    box('paint', (0.06, 0.06, 1.85), (s * 0.97, 1.88, -0.19), bevel=0.01)  # drip rail

# ---- windscreen: two flat, nearly upright panes -----------------------------
ws = lambda y: 0.85 - (y - BELT) * 0.15  # z of the cab face at height y
for x in (-0.47, 0.47):
    prism('dark', [(ws(1.40) - 0.01, 1.40), (ws(1.40) + 0.018, 1.40), (ws(1.80) + 0.018, 1.80), (ws(1.80) - 0.01, 1.80)], 0.88, x=x, bevel=0.01)
    prism('glass', [(ws(1.44), 1.44), (ws(1.44) + 0.026, 1.44), (ws(1.76) + 0.026, 1.76), (ws(1.76), 1.76)], 0.80, x=x, bevel=0.0)
    tube('tyre', [(x + 0.18, 1.82, ws(1.82) + 0.05), (x + 0.05, 1.75, ws(1.75) + 0.055), (x - 0.22, 1.58, ws(1.58) + 0.055)], 0.012, seg=4)

# ---- doors, armoured windows, hinges ---------------------------------------
front_door = [(0.76, 0.62), (0.80, 1.05), (0.79, BELT), (0.72, 1.82), (-0.07, 1.82), (-0.07, 0.62)]
rear_door = [(-0.12, 0.62), (-0.12, BELT), (-0.12, 1.82), (-1.09, 1.82), (-1.09, 1.00), (-0.93, 0.62)]
for door in (front_door, rear_door):
    prism('paint', door, 2.19, taper=lean, bevel=0.018)
for z0, z1 in ((0.06, 0.60), (-0.84, -0.30)):
    prism('paint', [(z0 - 0.07, 1.36), (z1 + 0.07, 1.36), (z1 + 0.07, 1.78), (z0 - 0.07, 1.78)], 2.225, taper=lean, bevel=0.015)
    prism('dark', [(z0 - 0.015, 1.41), (z1 + 0.015, 1.41), (z1 + 0.015, 1.73), (z0 - 0.015, 1.73)], 2.235, taper=lean, bevel=0.0)
    prism('glass', [(z0 + 0.02, 1.44), (z1 - 0.02, 1.44), (z1 - 0.02, 1.70), (z0 + 0.02, 1.70)], 2.245, taper=lean, bevel=0.0)
for s in (-1, 1):
    for z in (0.74, -0.15):  # hinges
        for y in (0.82, 1.22):
            box('paint', (0.06, 0.13, 0.08), (s * 1.10, y, z), bevel=0.012)
            cyl('metal', 0.022, 0.15, (s * 1.135, y + 0.065, z + 0.03), seg=6)
    for z in (0.10, -0.92):  # handles
        tube('dark', [(s * 1.095, 1.20, z - 0.02), (s * 1.145, 1.20, z), (s * 1.145, 1.20, z + 0.16), (s * 1.095, 1.20, z + 0.18)], 0.018, seg=5)
    for i in range(12):  # rivet rows along the rocker and belt line
        z = 0.70 - i * 0.155
        box('metal', (0.014, 0.028, 0.028), (s * 1.096, 0.66, z), bevel=0.0)
        box('metal', (0.014, 0.028, 0.028), (s * 1.096, 1.30, z), bevel=0.0)
    box('accent', (0.012, 0.13, 0.42), (s * 1.097, 0.92, -0.56), bevel=0.0)  # team marking
    tube('dark', [(s * 1.16, 0.48, 0.65), (s * 1.16, 0.48, -0.85)], 0.04)  # side step
    for z in (0.55, -0.75):
        tube('dark', [(s * 0.9, 0.55, z), (s * 1.16, 0.48, z)], 0.03, seg=5)

    # mirrors on tube brackets
    tube('dark', [(s * 1.08, 1.74, 0.80), (s * 1.30, 1.74, 0.98), (s * 1.34, 1.40, 0.98), (s * 1.09, 1.28, 0.82)], 0.018, seg=5)
    box('dark', (0.17, 0.34, 0.07), (s * 1.36, 1.42, 0.98), bevel=0.025)
    box('glass', (0.13, 0.28, 0.008), (s * 1.36, 1.45, 0.942), bevel=0.0)

    # wide fender lips around the arches
    for cz in (FRONT_Z, REAR_Z):
        lip = [(cz + 0.64, 0.72), (cz + 0.52, 0.91), (cz + 0.33, 1.05), (cz - 0.33, 1.05), (cz - 0.52, 0.91), (cz - 0.62, 0.68),
               (cz - 0.54, 0.68), (cz - 0.46, 0.86), (cz - 0.30, 0.98), (cz + 0.30, 0.98), (cz + 0.46, 0.86), (cz + 0.56, 0.70)]
        lip = [(min(z, NOSE_Z), y) for z, y in lip]
        prism('paint', lip, 0.13, x=s * 1.09, bevel=0.012)
    box('tyre', (0.42, 0.42, 0.04), (s * 0.9, 0.34, -2.32), bevel=0.008)  # mud flap

    # side vent on the slant back
    box('dark', (0.015, 0.19, 0.74), (s * 1.036, 1.25, -1.78), bevel=0.0)
    for i in range(7):
        box('paint', (0.04, 0.155, 0.055), (s * 1.037, 1.268, -1.47 - i * 0.1), bevel=0.012)

# ---- bonnet ----------------------------------------------------------------
hood = lambda z: 1.178 + (1.98 - z) * (1.357 - 1.178) / 1.18  # y of the sloping bonnet
for s in (-1, 1):
    prism('dark', [(0.92, hood(0.92)), (1.98, hood(1.98)), (1.98, hood(1.98) + 0.006), (0.92, hood(0.92) + 0.006)], 0.012, x=s * 0.66, bevel=0.0)
    for z in (1.02, 1.9):  # lifting eyes
        tube('metal', [(s * 0.5, hood(z), z - 0.05), (s * 0.5, hood(z) + 0.08, z - 0.03), (s * 0.5, hood(z) + 0.08, z + 0.03), (s * 0.5, hood(z), z + 0.05)], 0.016, seg=5)
    tube('dark', [(s * 1.05, 1.0, 1.0), (s * 1.09, 1.2, 0.92)], 0.03)  # bonnet latch
prism('tyre', [(1.14, hood(1.14)), (1.78, hood(1.78)), (1.78, hood(1.78) + 0.018), (1.14, hood(1.14) + 0.018)], 0.92, bevel=0.004)
for i in range(9):  # louvres
    z = 1.19 + i * 0.068
    prism('paint', [(z, hood(z) + 0.012), (z + 0.034, hood(z + 0.034) + 0.012), (z + 0.034, hood(z + 0.034) + 0.038), (z, hood(z) + 0.038)], 0.84, bevel=0.005)

# ---- nose: slotted grille, round headlights, indicators, bumper -------------
NOSE = 2.10
box('paint', (0.90, 0.38, 0.06), (0, 0.80, NOSE), bevel=0.02)
for i in range(7):
    box('tyre', (0.062, 0.28, 0.02), ((i - 3) * 0.115, 0.85, NOSE + 0.035), bevel=0.008)
for s in (-1, 1):
    cyl('paint', 0.155, 0.08, (s * 0.62, 0.99, NOSE + 0.03), axis='z', seg=16, bevel=0.015)
    cyl('metal', 0.125, 0.05, (s * 0.62, 0.99, NOSE + 0.065), axis='z', seg=16, bevel=0.008)
    cyl('lamp', 0.100, 0.04, (s * 0.62, 0.99, NOSE + 0.085), axis='z', seg=16, bevel=0.012)
    cyl('metal', 0.065, 0.05, (s * 0.90, 1.07, NOSE + 0.03), axis='z', seg=10)
    cyl('amber', 0.050, 0.04, (s * 0.90, 1.07, NOSE + 0.06), axis='z', seg=10, bevel=0.01)
    cyl('amber', 0.035, 0.03, (s * 1.075, 1.04, 1.97), axis='x', seg=8)
    # towing shackles
    tube('metal', [(s * 0.46, 0.74, 2.36), (s * 0.46, 0.68, 2.43), (s * 0.46, 0.59, 2.42), (s * 0.46, 0.57, 2.36)], 0.026, seg=6)
    box('metal', (0.1, 0.16, 0.1), (s * 0.46, 0.60, 2.33), bevel=0.012)
box('metal', (1.62, 0.22, 0.17), (0, 0.55, 2.24), bevel=0.03)
box('dark', (0.5, 0.17, 0.06), (0, 0.575, 2.33), bevel=0.012)  # winch fairlead
box('tyre', (0.28, 0.06, 0.02), (0, 0.63, 2.365), bevel=0.004)
box('dark', (1.1, 0.12, 0.2), (0, 0.44, 2.08), bevel=0.02)

# ---- wheels: tyre, chunky tread, dished rim ---------------------------------
for s in (-1, 1):
    for cz in (FRONT_Z, REAR_Z):
        at = (s * 0.93, R, cz)
        body.lathe('tyre', [(-0.17, 0.27), (-0.17, 0.39), (-0.13, 0.44), (0.13, 0.44), (0.17, 0.39), (0.17, 0.27),
                            (0.12, 0.25), (-0.12, 0.25)], at)
        for k in range(20):  # two staggered rows of tread blocks
            for row, off in ((-1, 0.0), (1, 0.5)):
                a = (k + off) * math.tau / 20
                da = 0.095
                pts = [(at[2] + r * math.sin(a + d), at[1] + r * math.cos(a + d)) for d, r in ((-da, 0.43), (da, 0.43), (da * 0.8, R), (-da * 0.8, R))]
                prism('tyre', pts, 0.15, x=at[0] + row * 0.083, bevel=0.0)
        body.lathe('metal', [(s * 0.02, 0.0), (s * 0.02, 0.255), (s * 0.15, 0.27), (s * 0.165, 0.25), (s * 0.09, 0.215), (s * 0.075, 0.0)], at, seg=20)
        cyl('dark', 0.105, 0.12, (at[0] + s * 0.12, R, cz), axis='x', seg=12, bevel=0.015)
        cyl('metal', 0.045, 0.10, (at[0] + s * 0.17, R, cz), axis='x', seg=8, bevel=0.01)
        for k in range(8):
            a = k * math.tau / 8
            cyl('dark', 0.022, 0.07, (at[0] + s * 0.09, R + 0.165 * math.cos(a), cz + 0.165 * math.sin(a)), axis='x', seg=6)

# ---- underside -------------------------------------------------------------
for cz in (FRONT_Z, REAR_Z):
    cyl('metal', 0.055, 1.6, (0, R, cz), axis='x', seg=8)
    box('metal', (0.34, 0.3, 0.34), (0, R - 0.15, cz), bevel=0.09)
    for s in (-1, 1):
        tube('metal', [(s * 0.4, R + 0.18, cz), (s * 0.74, R, cz)], 0.045)
for s in (-1, 1):
    box('dark', (0.12, 0.14, 4.3), (s * 0.52, 0.42, -0.1), bevel=0.015)
tube('metal', [(0.3, 0.46, 0.9), (0.3, 0.42, -2.0), (0.62, 0.46, -2.42)], 0.065)

# ---- rear ------------------------------------------------------------------
box('metal', (2.0, 0.18, 0.14), (0, 0.56, -2.50), bevel=0.025)
box('dark', (0.14, 0.12, 0.2), (0, 0.50, -2.62), bevel=0.02)  # pintle hitch
for s in (-1, 1):
    box('dark', (0.2, 0.26, 0.04), (s * 0.84, 0.86, -2.47), bevel=0.01)
    box('amber', (0.13, 0.09, 0.03), (s * 0.84, 0.99, -2.49), bevel=0.006)
    box('paint', (0.34, 0.36, 0.18), (s * 0.62, 1.30, -2.22), bevel=0.045)  # jerry cans
    tube('dark', [(s * 0.55, 1.66, -2.22), (s * 0.62, 1.70, -2.22), (s * 0.69, 1.66, -2.22)], 0.018, seg=5)
    cyl('dark', 0.045, 0.14, (s * 0.96, 1.62, -1.62), seg=8)  # antenna base and whip
    tube('tyre', [(s * 0.96, 1.69, -1.62), (s * 0.99, 2.5, -1.74), (s * 1.0, 3.15, -1.95)], 0.012, seg=4)
box('accent', (0.9, 0.012, 0.42), (0, 1.885, -0.88), bevel=0.0)  # roof recognition panel

# ---- air intake stack, beside the windscreen --------------------------------
cyl('paint', 0.085, 0.80, (-1.06, 1.55, 0.94), seg=10)
cyl('dark', 0.11, 0.13, (-1.06, 2.0, 0.94), seg=10, bevel=0.025)
tube('paint', [(-1.06, 1.2, 0.94), (-1.0, 1.1, 1.0)], 0.08, seg=8)

# ---- gun turret with armour shields and a .50 cal ---------------------------
TZ = -0.15
turret = Part('turret', origin=(0, 1.90, TZ), place=(0, 1.90, 0))
turret.cyl('dark', 0.58, 0.08, (0, 1.94, TZ), seg=24, bevel=0.015)
turret.cyl('paint', 0.52, 0.07, (0, 2.0, TZ), seg=24, bevel=0.012)
turret.cyl('tyre', 0.37, 0.02, (0, 2.04, TZ), seg=20)  # open hatch
for s in (-1, 1):
    # front shield halves leave a gun slot, side plates fold back
    turret.prism('paint', [(0.40, 2.02), (0.45, 2.02), (0.30, 2.58), (0.25, 2.58)], 0.40, x=s * 0.30, bevel=0.008)
    turret.prism('paint', [(-0.50, 2.02), (0.40, 2.02), (0.30, 2.46), (-0.42, 2.46)], 0.05, x=s * 0.55, bevel=0.008)
    turret.box('accent', (0.30, 0.05, 0.065), (s * 0.30, 2.56, 0.275), bevel=0.0)
    for z in (-0.3, 0.2):
        turret.box('metal', (0.012, 0.03, 0.03), (s * 0.58, 2.2, z), bevel=0.0)
turret.box('paint', (0.9, 0.32, 0.05), (0, 2.02, -0.60), bevel=0.01)
turret.tube('metal', [(0, 2.02, 0.12), (0, 2.22, 0.12)], 0.05)  # pintle
turret.box('metal', (0.17, 0.17, 0.62), (0, 2.21, 0.06), bevel=0.02)  # receiver
turret.cyl('metal', 0.055, 0.34, (0, 2.30, 0.52), axis='z', seg=10, bevel=0.008)  # barrel jacket
for i in range(4):
    turret.cyl('tyre', 0.062, 0.03, (0, 2.30, 0.42 + i * 0.07), axis='z', seg=10)
turret.cyl('tyre', 0.032, 0.62, (0, 2.30, 0.98), axis='z', seg=8)
turret.cyl('tyre', 0.048, 0.1, (0, 2.30, 1.30), axis='z', seg=8, bevel=0.01)
turret.box('dark', (0.19, 0.2, 0.3), (0.2, 2.17, 0.08), bevel=0.025)  # ammo can
for s in (-1, 1):
    turret.tube('tyre', [(s * 0.05, 2.33, -0.25), (s * 0.08, 2.33, -0.36), (s * 0.08, 2.23, -0.36)], 0.02, seg=5)

export([body, turret])
