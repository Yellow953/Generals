"""M1A2 Abrams, modelled in metres (hull 7.9 x 3.66, roof 2.4) and exported at 0.75.
If the gun changes, update the tank muzzle in combat.js (z 5.8, y 1.9, times the scale)."""
import math
import os
import sys

sys.path.append(os.path.dirname(__file__))
from lib import Part, export, reset  # noqa: E402

reset()
hull = Part('body')
box, cyl, prism, tube, loft = hull.box, hull.cyl, hull.prism, hull.tube, hull.loft
TX = 1.45  # track centre line


def mirror(pts):
    """Plan outline given for x >= 0, front to back -> full symmetric outline."""
    return pts + [(-x, z) for x, z in reversed(pts)]


# ---- hull ------------------------------------------------------------------
prism('dark', [(3.3, 0.45), (3.9, 0.95), (-3.8, 0.95), (-3.5, 0.45)], 2.2, bevel=0.02)  # belly between tracks
# upper hull: long shallow glacis, flat deck, engine deck
prism('paint', [(3.98, 0.98), (2.35, 1.43), (-1.7, 1.45), (-1.95, 1.58), (-3.92, 1.56), (-3.92, 0.92), (3.7, 0.86)], 2.24, bevel=0.04)
prism('paint', [(3.98, 0.98), (3.3, 0.45), (2.9, 0.45), (2.9, 0.98)], 2.22, bevel=0.03)  # lower front plate
for s in (-1, 1):
    # fenders over the tracks, with sloped front mudguards and black flaps
    prism('paint', [(3.3, 1.30), (2.7, 1.45), (-1.7, 1.46), (-1.95, 1.57), (-3.92, 1.55), (-3.92, 1.36), (3.3, 1.22)], 0.74, x=s * 1.46, bevel=0.025)
    prism('paint', [(3.3, 1.30), (3.98, 1.02), (3.98, 0.94), (3.3, 1.20)], 0.74, x=s * 1.46, bevel=0.015)
    box('tyre', (0.72, 0.30, 0.07), (s * 1.46, 0.70, 3.98), bevel=0.012)
    box('tyre', (0.70, 0.45, 0.05), (s * 1.46, 0.80, -3.95), bevel=0.01)
    # headlights in guards
    box('dark', (0.30, 0.14, 0.16), (s * 1.30, 1.22, 3.45), bevel=0.03)
    for dx in (-0.07, 0.07):
        cyl('lamp', 0.05, 0.04, (s * 1.30 + dx, 1.29, 3.54), axis='z', seg=8)
    tube('paint', [(s * 1.12, 1.18, 3.55), (s * 1.12, 1.42, 3.52), (s * 1.48, 1.42, 3.52), (s * 1.48, 1.18, 3.55)], 0.022, seg=5)
    # tow hooks
    tube('metal', [(s * 0.75, 0.82, 3.82), (s * 0.75, 0.78, 3.98), (s * 0.75, 0.64, 3.92), (s * 0.75, 0.64, 3.72)], 0.05, seg=6)
    # tow cable along the deck
    tube('metal', [(s * 1.02, 1.50, -1.9), (s * 1.12, 1.49, 0.4), (s * 1.30, 1.49, 1.5), (s * 0.95, 1.47, 2.2)], 0.025, seg=5)
    for z in (1.9, 0.9, -0.4):  # deck hatches and stowage on the sponsons
        box('paint', (0.55, 0.07, 0.7), (s * 1.45, 1.45, z), bevel=0.018)
        box('metal', (0.08, 0.03, 0.14), (s * 1.45, 1.52, z), bevel=0.0)

    # side skirts: armour tiles with gaps, thicker toward the front
    for i in range(9):
        z1 = 3.25 - i * 0.73
        z0 = z1 - 0.70
        x = s * (1.87 if i < 6 else 1.84)
        th = 0.13 if i < 6 else 0.07
        if i == 0:
            prism('paint', [(z0, 0.62), (z1 - 0.2, 0.62), (z1 + 0.12, 1.05), (z1 + 0.12, 1.38), (z0, 1.38)], th, x=x, bevel=0.018)
        else:
            box('paint', (th, 0.37, z1 - z0), (x, 1.01, (z0 + z1) / 2), bevel=0.018)
            box('paint', (th, 0.37, z1 - z0), (x, 0.62, (z0 + z1) / 2), bevel=0.018)
        for y in (0.75, 1.25):
            box('metal', (0.02, 0.05, 0.05), (x + s * th / 2, y, z1 - 0.12), bevel=0.0)
    box('paint', (0.05, 0.12, 6.7), (s * 1.83, 1.36, -0.05), bevel=0.01)
    box('accent', (0.015, 0.20, 0.55), (s * 1.945, 1.09, 0.34), bevel=0.0)  # team marking

# ---- driver's hatch --------------------------------------------------------
cyl('paint', 0.38, 0.10, (0, 1.46, 2.15), seg=18, bevel=0.02)
for dx, dz in ((-0.2, 0.22), (0, 0.30), (0.2, 0.22)):
    box('dark', (0.17, 0.12, 0.11), (dx, 1.47, 2.15 + dz), bevel=0.02)
    box('glass', (0.14, 0.06, 0.012), (dx, 1.51, 2.15 + dz + 0.058), bevel=0.0)

# ---- engine deck grilles and rear exhaust -----------------------------------
for x in (-0.62, 0.62):
    box('tyre', (0.95, 0.02, 1.25), (x, 1.575, -2.9), bevel=0.0)
    for i in range(10):
        box('paint', (0.93, 0.035, 0.055), (x, 1.58, -2.35 - i * 0.125), bevel=0.008)
for x in (-1.4, 1.4):
    cyl('paint', 0.27, 0.06, (x, 1.59, -3.0), seg=14, bevel=0.015)
box('tyre', (1.5, 0.42, 0.04), (0, 1.02, -3.93), bevel=0.0)
for i in range(6):
    box('metal', (1.46, 0.035, 0.07), (0, 1.05 + i * 0.068, -3.95), bevel=0.006)
for s in (-1, 1):
    box('dark', (0.38, 0.22, 0.1), (s * 1.18, 1.14, -3.96), bevel=0.025)
    box('amber', (0.09, 0.07, 0.03), (s * 1.28, 1.22, -4.02), bevel=0.0)
    box('metal', (0.14, 0.2, 0.14), (s * 0.7, 0.75, -3.95), bevel=0.02)


# ---- running gear ----------------------------------------------------------
def wheel(s, z, y, r, w=0.5):
    at = (s * TX, y, z)
    hull.lathe('tyre', [(-w / 2, r - 0.07), (-w / 2, r - 0.015), (-w / 2 + 0.03, r), (w / 2 - 0.03, r), (w / 2, r - 0.015), (w / 2, r - 0.07)], at, seg=14)
    hull.lathe('paint', [(-w / 2 + 0.02, 0.0), (-w / 2 + 0.02, r - 0.07), (s * (w / 2), r - 0.07), (s * (w / 2 - 0.09), r - 0.14), (s * (w / 2 - 0.09), 0.0)]
               if s > 0 else
               [(w / 2 - 0.02, 0.0), (w / 2 - 0.02, r - 0.07), (-w / 2, r - 0.07), (-w / 2 + 0.09, r - 0.14), (-w / 2 + 0.09, 0.0)], at, seg=14)
    cyl('dark', r * 0.30, 0.14, (at[0] + s * (w / 2 - 0.07), y, z), axis='x', seg=8)
    for k in range(6):
        a = k * math.tau / 6
        cyl('metal', 0.022, 0.05, (at[0] + s * (w / 2 - 0.08), y + r * 0.46 * math.cos(a), z + r * 0.46 * math.sin(a)), axis='x', seg=5)


ROAD = [2.38 - i * 0.77 for i in range(7)]
IDLER, SPROCKET = (3.28, 0.70, 0.31), (-3.38, 0.76, 0.33)  # z, y, radius
for s in (-1, 1):
    for z in ROAD:
        wheel(s, z, 0.40, 0.33)
    wheel(s, IDLER[0], IDLER[1], IDLER[2] - 0.02, w=0.42)
    wheel(s, SPROCKET[0], SPROCKET[1], 0.26, w=0.46)
    for k in range(11):  # sprocket teeth
        a = k * math.tau / 11
        pts = [(SPROCKET[0] + r * math.sin(a + d), SPROCKET[1] + r * math.cos(a + d)) for d, r in ((-0.13, 0.24), (0.13, 0.24), (0.06, 0.37), (-0.06, 0.37))]
        for dx in (-0.2, 0.2):
            prism('metal', pts, 0.06, x=s * TX + dx, bevel=0.0)


def arc(cz, cy, r, a0, a1, n=8):  # angle 0 = up, positive toward the front
    return [(cz + r * math.sin(a0 + (a1 - a0) * i / n), cy + r * math.cos(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


# closed loop of the track: top run, round the idler, under the road wheels, up round the sprocket
loop = ([(SPROCKET[0], SPROCKET[1] + SPROCKET[2] + 0.04), (-1.6, 0.98), (1.6, 0.98)]
        + arc(IDLER[0], IDLER[1], IDLER[2] + 0.03, 0.0, math.radians(145))
        + arc(ROAD[0], 0.40, 0.365, math.radians(145), math.pi, 3)
        + arc(ROAD[-1], 0.40, 0.365, math.pi, math.radians(215), 3)
        + arc(SPROCKET[0], SPROCKET[1], SPROCKET[2] + 0.04, math.radians(215), math.tau))
segs = [(a, b, math.dist(a, b)) for a, b in zip(loop, loop[1:] + loop[:1]) if math.dist(a, b) > 1e-4]
total = sum(s[2] for s in segs)
count = int(total / 0.19)
pitch = total / count
for i in range(count):
    d = i * pitch
    for a, b, ln in segs:
        if d <= ln:
            break
        d -= ln
    tz, ty = (b[0] - a[0]) / ln, (b[1] - a[1]) / ln
    cz, cy = a[0] + tz * d, a[1] + ty * d
    nz, ny = -ty, tz  # out of the loop
    if ny * (cy - 0.7) + nz * cz < 0:
        nz, ny = -nz, -ny

    def quad(half, n0, n1):
        return [(cz + tz * u + nz * v, cy + ty * u + ny * v) for u, v in ((-half, n0), (half, n0), (half, n1), (-half, n1))]

    for s in (-1, 1):
        prism('metal', quad(pitch * 0.46, -0.035, 0.025), 0.64, x=s * TX, bevel=0.0)
        prism('tyre', quad(pitch * 0.30, 0.02, 0.058), 0.54, x=s * TX, bevel=0.0)  # rubber pad

# ---- turret ----------------------------------------------------------------
turret = Part('turret', origin=(0, 1.48, 0))
box, cyl, prism, tube, loft = turret.box, turret.cyl, turret.prism, turret.tube, turret.loft
cyl('dark', 1.12, 0.12, (0, 1.50, 0), seg=28)
# wedge-shaped welded shell: lower edge undercut, cheeks sloping back to the roof
low = mirror([(0.40, 1.95), (1.42, 0.95), (1.62, -0.45), (1.55, -1.55)])
mid = mirror([(0.42, 2.15), (1.62, 1.00), (1.74, -0.45), (1.64, -1.55)])
top = mirror([(0.40, 1.50), (1.30, 0.78), (1.50, -0.45), (1.46, -1.55)])
loft('paint', low, 1.55, mid, 1.82, bevel=0.025)
loft('paint', mid, 1.82, top, 2.36, bevel=0.025)
box('paint', (2.9, 0.62, 0.85), (0, 1.68, -1.95), bevel=0.05)  # bustle
for x in (-0.55, 0.55):
    box('paint', (0.95, 0.03, 0.8), (x, 2.36, -1.35), bevel=0.008)  # ammunition blow-off panels

# mantlet and 120 mm gun
GY = 1.90
box('paint', (0.74, 0.50, 0.55), (0, GY - 0.25, 1.98), bevel=0.09)
cyl('paint', 0.19, 0.42, (0, GY, 2.42), axis='z', seg=14, bevel=0.025)
cyl('paint', 0.135, 1.15, (0, GY, 3.2), axis='z', seg=14)
cyl('paint', 0.225, 0.68, (0, GY, 4.1), axis='z', seg=16, bevel=0.07)  # bore evacuator
cyl('paint', 0.115, 1.32, (0, GY, 5.08), axis='z', seg=14)
for z in (2.75, 3.55, 4.55, 5.2):
    cyl('dark', 0.15 if z < 4 else 0.128, 0.05, (0, GY, z), axis='z', seg=14)
cyl('paint', 0.135, 0.16, (0, GY, 5.72), axis='z', seg=14, bevel=0.02)
cyl('tyre', 0.075, 0.02, (0, GY, 5.805), axis='z', seg=12)
box('paint', (0.11, 0.09, 0.14), (0, GY + 0.11, 5.70), bevel=0.02)  # muzzle reference sensor
cyl('tyre', 0.04, 0.12, (0.26, GY + 0.06, 2.28), axis='z', seg=8)  # coaxial MG

# gunner's sight "doghouse" (right) and commander's thermal viewer (left)
box('paint', (0.55, 0.30, 0.62), (-0.82, 2.34, 0.62), bevel=0.04)
box('glass', (0.40, 0.17, 0.02), (-0.82, 2.41, 0.94), bevel=0.0)
cyl('paint', 0.22, 0.14, (0.62, 2.43, 0.45), seg=14, bevel=0.02)
cyl('paint', 0.18, 0.30, (0.62, 2.64, 0.45), seg=14, bevel=0.04)
box('glass', (0.17, 0.15, 0.02), (0.62, 2.58, 0.63), bevel=0.0)

# commander's cupola with remote weapon station and .50 cal
cyl('paint', 0.45, 0.16, (-0.68, 2.43, -0.40), seg=20, bevel=0.03)
for k in range(8):
    a = k * math.tau / 8
    box('glass', (0.1, 0.07, 0.1), (-0.68 + 0.40 * math.sin(a), 2.47, -0.40 + 0.40 * math.cos(a)), bevel=0.015)
box('paint', (0.34, 0.22, 0.36), (-0.68, 2.50, -0.36), bevel=0.04)
box('metal', (0.18, 0.17, 0.55), (-0.68, 2.74, -0.22), bevel=0.025)
cyl('tyre', 0.042, 0.35, (-0.68, 2.83, 0.22), axis='z', seg=8)
cyl('tyre', 0.026, 0.50, (-0.68, 2.83, 0.62), axis='z', seg=8)
box('dark', (0.2, 0.26, 0.3), (-0.45, 2.70, -0.28), bevel=0.03)
box('paint', (0.2, 0.24, 0.24), (-0.92, 2.72, -0.28), bevel=0.04)
cyl('glass', 0.07, 0.03, (-0.92, 2.84, -0.15), axis='z', seg=10)

# loader's hatch with machine gun and shields
cyl('paint', 0.38, 0.09, (0.68, 2.39, -0.48), seg=18, bevel=0.02)
tube('metal', [(0.68, 2.44, -0.14), (0.68, 2.66, -0.14)], 0.03)
box('metal', (0.1, 0.12, 0.4), (0.68, 2.64, -0.14), bevel=0.015)
cyl('tyre', 0.022, 0.55, (0.68, 2.70, 0.32), axis='z', seg=6)
for x, w in ((0.46, 0.28), (0.92, 0.28)):
    box('paint', (w, 0.34, 0.04), (x, 2.52, 0.0), bevel=0.01)

for s in (-1, 1):
    # smoke grenade launchers on the turret sides
    box('paint', (0.12, 0.34, 0.52), (s * 1.68, 1.86, 0.30), bevel=0.02)
    for i in range(3):
        for j in range(2):
            z, y = 0.14 + i * 0.16, 1.94 + j * 0.16
            tube('dark', [(s * 1.70, y, z), (s * 1.88, y + 0.09, z + 0.04)], 0.055, seg=8)
    box('paint', (0.14, 0.34, 0.72), (s * 1.66, 1.84, -0.55), bevel=0.04)  # side stowage box
    box('accent', (0.015, 0.14, 0.44), (s * 1.735, 1.94, -0.55), bevel=0.0)
    # bustle rack rails
    for y in (1.80, 2.08, 2.34):
        tube('paint', [(s * 1.62, y, -0.95), (s * 1.74, y, -1.7), (s * 1.62, y, -2.72), (0, y, -2.74)], 0.024, seg=5)
    for x, z in ((1.67, -1.2), (1.74, -1.7), (1.68, -2.3), (1.62, -2.72), (0.75, -2.74)):
        tube('paint', [(s * x, 1.78, z), (s * x, 2.36, z)], 0.022, seg=5)
    box('paint', (0.02, 0.02, 0.02), (s * 1.5, 2.36, -0.2), bevel=0.0)
    cyl('dark', 0.07, 0.14, (s * 1.18, 2.42, -2.05), seg=8)  # antennas
    tube('tyre', [(s * 1.18, 2.48, -2.05), (s * 1.2, 3.3, -2.18), (s * 1.21, 4.0, -2.4)], 0.014, seg=4)
# bags and crates in the rack
box('dark', (0.8, 0.30, 0.34), (-0.8, 1.72, -2.54), bevel=0.11)
box('paint', (0.55, 0.34, 0.32), (0.05, 1.72, -2.55), bevel=0.04)
box('dark', (0.6, 0.26, 0.32), (0.85, 1.72, -2.54), bevel=0.10)
box('accent', (0.7, 0.014, 0.45), (0, 2.31, -1.97), bevel=0.0)  # roof recognition panel
# wind sensor mast
tube('metal', [(0, 2.34, -1.72), (0, 2.80, -1.72)], 0.025, seg=6)
cyl('dark', 0.05, 0.16, (0, 2.86, -1.72), seg=8)

export([hull, turret], scale=0.75)
