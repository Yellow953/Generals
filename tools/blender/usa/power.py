"""Power Plant: two cooling towers, turbine hall, striped smokestack, transformer yard.
Unscaled building space: footprint x, z in -3.8..3.8, ground (top of the foundation) at y = 0.5."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from lib import Part, export, reset  # noqa: E402
from military import apron, paint  # noqa: E402

reset()
paint('usa')
b = Part('body')
box, cyl, prism, tube, lathe = b.box, b.cyl, b.prism, b.tube, b.lathe
G = 0.5

apron(b, 7.6, 7.6)

# ---- cooling towers: hyperbolic shells on slanted legs ----------------------
TOWERS = [(1.9, -1.78), (1.9, 1.78)]
H0, H1, THROAT = 0.95, 6.0, 4.7


def radius(y):
    return 1.02 * math.sqrt(1 + ((y - THROAT) / 3.35) ** 2)


for tx, tz in TOWERS:
    ys = [H0 + (H1 - H0) * i / 14 for i in range(15)]
    outer = [(y, radius(y)) for y in ys]
    inner = [(y, radius(y) - 0.09) for y in reversed(ys)]
    lathe('concrete', outer + inner, (tx, 0, tz), seg=32, axis='y')
    for y, h, mat in ((H0, 0.14, 'concrete'), (H1 - 0.12, 0.14, 'concrete'), (5.38, 0.2, 'glow')):
        lathe(mat, [(y, radius(y) + 0.045), (y + h, radius(y + h) + 0.045), (y + h, radius(y + h) - 0.03), (y, radius(y) - 0.03)],
              (tx, 0, tz), seg=32, axis='y')
    n = 16
    for i in range(n):  # V-shaped columns
        a0, a1 = i * math.tau / n, (i + 0.5) * math.tau / n
        top = (tx + (radius(H0) - 0.05) * math.cos(a1), H0 + 0.03, tz + (radius(H0) - 0.05) * math.sin(a1))
        for a in (a0, a0 + math.tau / n):
            tube('concrete', [(tx + (radius(H0) + 0.08) * math.cos(a), G, tz + (radius(H0) + 0.08) * math.sin(a)), top], 0.045, seg=5)
    lathe('concrete', [(G, 1.80), (G + 0.16, 1.80), (G + 0.16, 1.62), (G, 1.62)], (tx, 0, tz), seg=32, axis='y')  # basin
    cyl('glass', 1.66, 0.04, (tx, G + 0.08, tz), seg=32)  # water
    cyl('tyre', radius(1.8) - 0.1, 0.05, (tx, 1.8, tz), seg=24)  # dark fill seen from above
    for y in (1.2, 2.0, 2.8, 3.6, 4.4, 5.2, 5.9):  # access ladder on the side facing the camera
        box('metal', (0.26, 0.035, 0.05), (tx, y, tz + radius(y) + 0.04), bevel=0.0)
    for s in (-0.13, 0.13):
        tube('metal', [(tx + s, y, tz + radius(y) + 0.04) for y in (1.0, 2.0, 3.0, 4.0, 4.7, 5.4, 6.1)], 0.018, seg=4)

# ---- turbine hall -----------------------------------------------------------
HX, HZ, HW, HD, EAVE = -2.05, 0.25, 2.9, 3.9, 2.85
box('trim', (HW + 0.08, 0.35, HD + 0.08), (HX, G, HZ), bevel=0.02)
box('wall', (HW, EAVE - G, HD), (HX, G, HZ), bevel=0.02)
# shallow pitched roof, ridge along z
for z0, z1 in ((HZ - HD / 2 - 0.1, HZ + HD / 2 + 0.1),):
    b.loft('roof', [(HX - HW / 2 - 0.12, z0), (HX + HW / 2 + 0.12, z0), (HX + HW / 2 + 0.12, z1), (HX - HW / 2 - 0.12, z1)], EAVE,
           [(HX - 0.05, z0), (HX + 0.05, z0), (HX + 0.05, z1), (HX - 0.05, z1)], EAVE + 0.62, bevel=0.015)
for i in range(11):  # corrugated cladding ribs on both long walls
    z = HZ - HD / 2 + 0.2 + i * (HD - 0.4) / 10
    for s in (-1, 1):
        box('wall', (0.07, EAVE - 1.0, 0.09), (HX + s * (HW / 2 + 0.02), 0.9, z), bevel=0.0)
for s in (-1, 1):
    for i in range(5):
        z = HZ - 1.5 + i * 0.75
        box('trim', (0.07, 0.62, 0.52), (HX + s * (HW / 2 + 0.05), 1.75, z), bevel=0.012)
        box('glass', (0.02, 0.50, 0.40), (HX + s * (HW / 2 + 0.09), 1.81, z), bevel=0.0)
        box('trim', (0.03, 0.50, 0.03), (HX + s * (HW / 2 + 0.095), 1.81, z), bevel=0.0)
# front: roller door, personnel door, high window band, team sign
FZ = HZ + HD / 2
box('trim', (1.5, 1.55, 0.08), (HX - 0.35, G, FZ + 0.02), bevel=0.012)
for i in range(11):
    box('metal', (1.34, 0.11, 0.04), (HX - 0.35, G + 0.05 + i * 0.128, FZ + 0.07), bevel=0.008)
box('trim', (0.55, 1.1, 0.08), (HX + 0.92, G, FZ + 0.02), bevel=0.012)
box('metal', (0.06, 0.06, 0.05), (HX + 1.08, G + 0.55, FZ + 0.08), bevel=0.0)
box('accent', (2.5, 0.22, 0.05), (HX, 2.2, FZ + 0.03), bevel=0.008)
for i in range(6):
    box('glass', (0.32, 0.24, 0.05), (HX - 1.1 + i * 0.44, 2.52, FZ + 0.02), bevel=0.008)
for x in (HX - 1.28, HX + 0.55):  # hazard bollards
    cyl('amber', 0.06, 0.4, (x, G + 0.2, FZ + 0.2), seg=8)
for z in (-0.9, 0.2, 1.3):  # ridge ventilators
    box('metal', (0.42, 0.24, 0.6), (HX, EAVE + 0.55, HZ + z), bevel=0.03)
    box('roof', (0.54, 0.06, 0.72), (HX, EAVE + 0.79, HZ + z), bevel=0.012)
for s in (-1, 1):
    tube('metal', [(HX + s * (HW / 2 + 0.1), EAVE, FZ - 0.05), (HX + s * (HW / 2 + 0.1), G, FZ - 0.05)], 0.045, seg=6)  # downpipes

# ---- boiler house and smokestack -------------------------------------------
box('wall', (1.9, 3.3, 1.5), (-1.55, G, -2.5), bevel=0.03)
box('roof', (2.0, 0.14, 1.6), (-1.55, G + 3.3, -2.5), bevel=0.02)
for i in range(5):
    box('trim', (1.4, 0.05, 0.04), (-1.55, 2.5 + i * 0.16, -3.26), bevel=0.0)
for x in (-1.95, -1.15):
    cyl('metal', 0.27, 0.3, (x, G + 3.55, -2.5), seg=14, bevel=0.03)
    cyl('tyre', 0.2, 0.04, (x, G + 3.72, -2.5), seg=14)
SX, SZ = -3.12, -3.05
cyl('concrete', 0.52, 0.5, (SX, G + 0.25, SZ), seg=16, bevel=0.04)
bands, h = 8, 0.82
for i in range(bands):
    y0, y1 = 1.0 + i * h, 1.0 + (i + 1) * h
    r0, r1 = 0.40 - i * 0.018, 0.40 - (i + 1) * 0.018
    lathe('red' if i % 2 else 'white', [(y0, r0), (y1, r1), (y1, r1 - 0.07), (y0, r0 - 0.07)], (SX, 0, SZ), seg=16, axis='y')
TOP = 1.0 + bands * h
for y, r in ((TOP - 1.0, 0.43), (TOP - 0.08, 0.34)):  # service platforms
    lathe('metal', [(y, r), (y + 0.06, r), (y + 0.06, r - 0.16), (y, r - 0.16)], (SX, 0, SZ), seg=16, axis='y')
cyl('tyre', 0.2, 0.05, (SX, TOP - 0.1, SZ), seg=14)
cyl('glow', 0.06, 0.12, (SX + 0.3, TOP + 0.06, SZ), seg=8)  # warning light

# ---- pipework: hall to towers, boiler to hall --------------------------------
for y, r in ((1.0, 0.17), (1.5, 0.11)):
    for tz in (-1.0, 1.0):
        tube('metal', [(HX + HW / 2, y, tz * 0.55), (-0.15, y, tz * 0.55), (0.1, y, tz * 0.9), (0.75, y, tz * 1.15)], r, seg=10)
for z in (-0.55, 0.55):
    box('trim', (0.12, 0.55, 0.12), (-0.25, G, z), bevel=0.012)
    cyl('red', 0.2, 0.08, (-0.25, 1.0, z), axis='x', seg=12)  # flange
tube('metal', [(-0.75, 3.2, -2.3), (-0.25, 3.2, -2.1), (-0.25, 2.3, -1.4), (HX + HW / 2, 2.3, -1.1)], 0.13, seg=10)
tube('metal', [(-2.5, 3.0, -2.8), (SX, 3.0, SZ)], 0.2, seg=10)  # flue

# ---- transformer yard in front of the hall ----------------------------------
for tx in (-2.3, -1.2):
    z = 3.0
    box('concrete', (0.85, 0.1, 0.8), (tx, G, z), bevel=0.012)
    box('metal', (0.55, 0.75, 0.5), (tx, G + 0.1, z), bevel=0.04)
    for s in (-1, 1):
        for i in range(5):
            box('metal', (0.14, 0.58, 0.03), (tx + s * 0.34, G + 0.17, z - 0.18 + i * 0.09), bevel=0.0)
    for dx in (-0.16, 0, 0.16):  # ceramic insulators
        cyl('metal', 0.02, 0.34, (tx + dx, G + 1.02, z), seg=6)
        for k in range(3):
            cyl('white', 0.06, 0.035, (tx + dx, G + 0.92 + k * 0.08, z), seg=10)
    box('amber', (0.2, 0.16, 0.012), (tx, G + 0.42, z + 0.26), bevel=0.0)
for x in (-2.9, -0.55):
    tube('metal', [(x, G, 3.55), (x, 2.5, 3.55)], 0.045, seg=6)
    tube('metal', [(x, 2.5, 3.55), (x, 2.5, 2.7)], 0.03, seg=5)
for z in (2.78, 3.0, 3.22):
    tube('tyre', [(-2.9, 2.5, z), (-1.75, 2.28, z), (-0.55, 2.5, z)], 0.012, seg=4)

# ---- perimeter fence (back and sides; the front stays open) ------------------
E = 3.74
for a, c in (((-E, -E), (E, -E)), ((-E, -E), (-E, E)), ((E, -E), (E, E))):
    n = 8
    for i in range(n + 1):
        box('metal', (0.07, 0.7, 0.07), (a[0] + (c[0] - a[0]) * i / n, G, a[1] + (c[1] - a[1]) * i / n), bevel=0.0)
    for y in (0.75, 0.98, 1.16):
        tube('metal', [(a[0], y, a[1]), (c[0], y, c[1])], 0.018, seg=4)

export([b], texture=1024, painted=True)
