"""usa War Factory: a long low assembly hangar with segmented curved shoulders and a raised roof spine,
a forge block with twin stacks feeding it by conveyor, and an open service yard. Clean painted textures
(lib._painter). Front +z, ground y = G."""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
import lib  # noqa: E402

G = 0.5
for name, tone, size in (('armor', 0x9d9e95, (2.3, 1.5)), ('armor2', 0x7d7f78, (1.5, 1.1)),
                         ('plate', 0xa6a79e, (2.4, 2.4)), ('roofd', 0x62655f, (0.8, 0.8))):
    lib.PAINT[name] = (tone, 'panel', size)
lib.PAINT['trim'] = (0xc6c4b6, 'noise', None)
lib.PAINT['pad'] = (0xa7a293, 'slab', (1.5, 1.5))
lib.reset()
b = lib.Part('body')


def box(m, w, h, d, x, y, z, bev=0.04):
    b.box(m, (w, h, d), (x, y, z), bevel=bev)


def tube(m, pts, r, seg=8):
    b.tube(m, pts, r, seg=seg)


def disc(m, r, h, x, y, z, seg=16):
    b.cyl(m, r, h, (x, y + h / 2, z), seg=seg)


def extrude(m, profile, z0, z1, bev=0.05):
    """Cross-section [(x, y), ...] run from z0 to z1."""
    b.skin(m, [(z0, profile), (z1, profile)], bevel=bev)


def band(m, outer, inner, z0, z1, bev=0.03):
    """A thick strip between two matching open outlines."""
    for i in range(len(outer) - 1):
        extrude(m, [outer[i], outer[i + 1], inner[i + 1], inner[i]], z0, z1, bev)


def fan(x, y, z, r):
    box('armor2', r * 2.4, 0.14, r * 2.4, x, y, z, 0.06)
    b.lathe('trim', [(0, r * 1.12), (0.3, r), (0.3, r * 0.82), (0.05, r * 0.82)], (x, y + 0.12, z), seg=24, axis='y')
    disc('void', r * 0.84, 0.08, x, y + 0.12, z, 24)
    blades = lib.moving('fan', (x, y + 0.32, z), 3) or b  # they turn
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        blades.tube('trim', [(x, y + 0.32, z), (x + math.cos(a) * r * 0.78, y + 0.32, z + math.sin(a) * r * 0.78)], 0.07, seg=4)
    blades.lathe('steel', [(y + 0.2, 0.01), (y + 0.2, r * 0.24), (y + 0.42, r * 0.24), (y + 0.42, 0.01)], (x, 0, z), seg=12, axis='y')


def louvre(x, y, z, w, h, side=None):
    """A framed dark grille on a wall facing +z, or on a side wall (side = -1 / +1)."""
    n = max(2, int(h / 0.16))
    if side is None:
        box('armor2', w + 0.16, h + 0.16, 0.1, x, y - 0.08, z, 0.03)
        box('void', w, h, 0.04, x, y, z + 0.06, 0.0)
        for i in range(n):
            box('steel', w, 0.06, 0.05, x, y + (i + 0.3) * h / n, z + 0.08, 0.0)
    else:
        box('armor2', 0.1, h + 0.16, w + 0.16, x, y - 0.08, z, 0.03)
        box('void', 0.04, h, w, x + side * 0.06, y, z, 0.0)
        for i in range(n):
            box('steel', 0.05, 0.06, w, x + side * 0.08, y + (i + 0.3) * h / n, z, 0.0)


def ladder(x, z, y0, y1):
    for s in (-0.17, 0.17):
        tube('steel', [(x, y0, z + s), (x, y1, z + s)], 0.028, 4)
    for i in range(int((y1 - y0) / 0.24)):
        tube('steel', [(x, y0 + 0.15 + i * 0.24, z - 0.17), (x, y0 + 0.15 + i * 0.24, z + 0.17)], 0.018, 3)


def fence(a, c, h=0.95):
    """Posts, rails and a diagonal wire mesh."""
    length = math.dist(a, c)
    at = lambda t: (a[0] + (c[0] - a[0]) * t / length, a[1] + (c[1] - a[1]) * t / length)
    for i in range(int(length / 1.2) + 1):
        x, z = at(i * length / int(length / 1.2))
        tube('trim', [(x, G, z), (x, G + h + 0.08, z)], 0.045, 5)
    for y in (0.14, h):
        tube('trim', [(a[0], G + y, a[1]), (c[0], G + y, c[1])], 0.025, 4)
    t = 0.0
    while t < length - 0.5:
        for p, q in (((t, 0.14), (t + 0.5, h)), ((t + 0.5, 0.14), (t, h))):
            tube('armor2', [(at(p[0])[0], G + p[1], at(p[0])[1]), (at(q[0])[0], G + q[1], at(q[0])[1])], 0.012, 3)
        t += 0.3


# ---- ground --------------------------------------------------------------------
def rect(a, c, k=0.35):
    return [(-a + k, -c), (a - k, -c), (a, -c + k), (a, c - k), (a - k, c), (-a + k, c), (-a, c - k), (-a, -c + k)]


b.loft('pad', rect(6.3, 5.1), G - 0.45, rect(6.15, 4.95), G + 0.04, bevel=0.0)

# ---- assembly hangar: long and low ---------------------------------------------
HX, Z0, Z1 = -2.55, -4.65, 2.85
W, DW = 2.8, 1.75  # half width of the walls and of the flat deck
EAVE, DECK = G + 2.35, G + 3.4
LEN, MID = Z1 - Z0, (Z0 + Z1) / 2


def shoulder(half, deck_half, eave, deck, n=7):
    """Right-hand roof shoulder from eave to deck, as offsets from the hall's centre line."""
    return [(deck_half + (half - deck_half) * math.cos(i / n * math.pi / 2), eave + (deck - eave) * math.sin(i / n * math.pi / 2)) for i in range(n + 1)]


def side(pts, s):
    return [(HX + s * x, y) for x, y in pts]


def outline(grow=0.0):
    right = shoulder(W + grow, DW + grow * 0.4, EAVE, DECK + grow)
    return [(HX + W + grow, G)] + side(right, 1) + side(list(reversed(right)), -1) + [(HX - W - grow, G)]


extrude('armor', outline(), Z0, Z1, 0.04)
n = 7
step = (LEN - 0.3) / n
for i in range(n):
    z0 = Z0 + 0.12 + i * step
    for s in (-1, 1):
        inner = side(shoulder(W, DW, EAVE + 0.05, DECK), s)
        band('plate', side(shoulder(W + 0.17, DW + 0.04, EAVE + 0.05, DECK + 0.17), s), inner, z0 + 0.07, z0 + step - 0.13, 0.03)
        band('armor2', side(shoulder(W + 0.25, DW + 0.07, EAVE + 0.05, DECK + 0.25), s), inner, z0 + step - 0.11, z0 + step + 0.03, 0.02)
        if i % 2 == 1:  # small hatch on every other segment
            x, y = side(shoulder(W + 0.17, DW + 0.04, EAVE + 0.05, DECK + 0.17), s)[3]
            with b.rot((x, y, z0 + step / 2), roll=s * 40):
                box('armor2', 0.34, 0.12, 0.4, x, y - 0.02, z0 + step / 2)
# walls: team stripe on a ledge, plinth, pilasters, vents and a ladder
for s in (-1, 1):
    edge = HX + s * W
    box('armor2', 0.46, 0.2, LEN, edge + s * 0.1, EAVE - 0.3, MID, 0.04)
    box('accent', 0.44, 0.28, LEN + 0.04, edge + s * 0.18, EAVE - 0.1, MID, 0.05)
    box('armor2', 0.3, 0.36, LEN, edge + s * 0.02, G, MID, 0.08)
    for z in (-3.55, -1.65, 0.25, 2.15):
        box('armor', 0.3, EAVE - G - 0.3, 0.42, edge + s * 0.06, G, z, 0.08)
        box('trim', 0.36, 0.12, 0.48, edge + s * 0.06, G + 1.35, z, 0.03)
    for z in (-2.6, -0.7, 1.2):
        louvre(edge + s * 0.02, G + 0.6, z, 0.85, 0.6, side=s)
        box('glass', 0.05, 0.22, 0.85, edge + s * 0.02, G + 1.5, z, 0.0)
ladder(HX - W - 0.24, -4.15, G, EAVE - 0.1)
# raised roof spine with louvred flanks, fans on top
SZ0, SZ1 = Z0 + 0.55, Z1 - 0.9
SY = DECK + 0.72
box('roofd', DW * 2 - 0.05, 0.16, LEN - 0.4, HX, DECK, MID)
extrude('armor', [(HX - 1.12, DECK + 0.1), (HX + 1.12, DECK + 0.1), (HX + 0.92, SY), (HX - 0.92, SY)], SZ0, SZ1, 0.07)
box('trim', 2.0, 0.12, SZ1 - SZ0 + 0.16, HX, SY, (SZ0 + SZ1) / 2, 0.04)
box('roofd', 1.7, 0.08, SZ1 - SZ0 - 0.2, HX, SY + 0.12, (SZ0 + SZ1) / 2)
for s in (-1, 1):
    for i in range(7):
        z = SZ0 + 0.5 + i * (SZ1 - SZ0 - 1.0) / 6
        box('void', 0.12, 0.28, 0.5, HX + s * 1.02, DECK + 0.26, z, 0.0)
        box('trim', 0.16, 0.05, 0.58, HX + s * 1.03, DECK + 0.54, z, 0.01)
    for i in range(10):  # equipment boxes along the deck edge
        z = Z0 + 0.55 + i * 0.72
        box('plate', 0.4, 0.16, 0.4, HX + s * 1.47, DECK + 0.16, z, 0.04)
        box('void', 0.24, 0.02, 0.09, HX + s * 1.47, DECK + 0.32, z, 0.0)
    tube('steel', [(HX + s * 1.74, DECK + 0.24, Z0 + 0.3), (HX + s * 1.74, DECK + 0.24, Z1 - 0.2)], 0.08, 8)
for z in (-1.75, -0.35):
    fan(HX, SY + 0.18, z, 0.54)
for z in (-3.25, 0.9):
    box('steel', 1.1, 0.18, 0.75, HX, SY + 0.18, z)
    for i in range(4):
        box('void', 0.9, 0.02, 0.09, HX, SY + 0.36, z - 0.25 + i * 0.17, 0.0)
tube('steel', [(HX + 0.7, SY, SZ0 + 0.2), (HX + 0.7, SY + 1.5, SZ0 + 0.2)], 0.028, 4)
tube('steel', [(HX - 0.7, SY, SZ0 + 0.2), (HX - 0.7, SY + 1.0, SZ0 + 0.2)], 0.028, 4)

# ---- front gable ---------------------------------------------------------------
FZ = Z1 + 0.45


def arch(half, height, cut):
    return [(HX + half, G), (HX + half, G + height - cut), (HX + half - cut, G + height), (HX - half + cut, G + height), (HX - half, G + height - cut), (HX - half, G)]


extrude('armor', outline(0.14), Z1 - 0.15, FZ - 0.18, 0.08)
for s in (-1, 1):  # heavy jambs with a lamp
    box('armor2', 0.86, EAVE - G - 0.1, 0.56, HX + s * 2.45, G, FZ - 0.2, 0.18)
    box('accent', 0.96, 0.28, 0.66, HX + s * 2.45, EAVE - 0.1, FZ - 0.2, 0.05)
    box('armor', 0.98, 0.42, 0.7, HX + s * 2.45, G, FZ - 0.2, 0.12)
    box('steel', 0.24, 0.34, 0.06, HX + s * 2.45, G + 1.25, FZ + 0.09, 0.02)
    box('glow', 0.14, 0.2, 0.06, HX + s * 2.45, G + 1.32, FZ + 0.12, 0.02)
for s in (1, -1):  # the stripe climbs over the gable
    band('armor2', side(shoulder(W + 0.24, DW + 0.08, EAVE + 0.1, DECK + 0.26), s), side(shoulder(W - 0.2, DW - 0.1, EAVE + 0.1, DECK - 0.14), s), Z1 - 0.05, FZ - 0.02, 0.03)
    band('accent', side(shoulder(W + 0.32, DW + 0.12, EAVE + 0.1, DECK + 0.34), s), side(shoulder(W + 0.1, DW + 0.02, EAVE + 0.1, DECK + 0.12), s), FZ - 0.18, FZ + 0.05, 0.02)
box('armor2', 2 * DW, 0.4, 0.45, HX, DECK - 0.14, FZ - 0.24)
box('accent', 2 * (DW + 0.12), 0.22, 0.24, HX, DECK + 0.12, FZ - 0.07, 0.02)
band('trim', arch(2.12, 2.86, 0.82), arch(1.86, 2.62, 0.72), FZ - 0.25, FZ + 0.02, 0.04)
extrude('void', arch(1.86, 2.62, 0.72), FZ - 0.2, FZ - 0.14, 0.0)
gate = lib.moving('door', (HX, G + 2.5, FZ - 0.12))
gate.skin('door', [(FZ - 0.14, arch(1.8, 2.5, 0.68)), (FZ - 0.1, arch(1.8, 2.5, 0.68))])
for x in (-0.62, 0.62):
    gate.box('steel', (0.07, 2.45, 0.05), (HX + x, G, FZ - 0.08), bevel=0.0)
for x in (-0.7, 0.0, 0.7):
    box('lamp', 0.22, 0.1, 0.06, HX + x, G + 2.92, FZ - 0.0, 0.02)
extrude('armor2', outline(0.1), Z0 - 0.15, Z0 + 0.15, 0.06)

# ramp out of the door, striped kerbs, lane markings
b.hexa('lane', [(HX - 1.9, G + 0.04, FZ), (HX + 1.9, G + 0.04, FZ), (HX + 2.05, G + 0.04, 4.92), (HX - 2.05, G + 0.04, 4.92)],
       [(HX - 1.9, G + 0.18, FZ), (HX + 1.9, G + 0.18, FZ), (HX + 2.05, G + 0.06, 4.92), (HX - 2.05, G + 0.06, 4.92)])
for s in (-1, 1):
    b.hexa('kerb', [(HX + s * 1.9, G, FZ), (HX + s * 2.2, G, FZ), (HX + s * 2.35, G, 4.9), (HX + s * 2.05, G, 4.9)],
           [(HX + s * 1.9, G + 0.32, FZ), (HX + s * 2.2, G + 0.32, FZ), (HX + s * 2.35, G + 0.18, 4.9), (HX + s * 2.05, G + 0.18, 4.9)])
    with b.rot((HX + s * 0.8, G + 0.12, 4.1), pitch=-4.5):
        box('trim', 0.09, 0.02, 1.4, HX + s * 0.8, G + 0.12, 4.1, 0.0)

# ---- forge block with twin stacks (back right) ---------------------------------
FX, FF = 3.75, -2.1  # centre x, front face z
extrude('armor', [(FX - 1.75, G), (FX + 1.75, G), (FX + 1.75, G + 1.85), (FX + 1.3, G + 2.4), (FX - 1.3, G + 2.4), (FX - 1.75, G + 1.85)], -4.65, FF, 0.1)
box('trim', 2.75, 0.16, 2.45, FX, G + 2.37, -3.37, 0.05)
box('roofd', 2.4, 0.12, 2.1, FX, G + 2.5, -3.37)
box('armor2', 2.5, 0.2, 0.34, FX, G + 1.72, FF + 0.05)
louvre(FX, G + 0.35, FF + 0.05, 2.1, 1.15)
box('accent', 3.54, 0.26, 0.12, FX, G + 1.92, FF - 0.06, 0.02)
for s in (-1, 1):
    box('armor2', 0.45, 1.85, 0.4, FX + s * 1.55, G, FF, 0.1)
    louvre(FX + s * 1.76, G + 0.5, -3.4, 1.4, 0.9, side=s)
    x = FX + s * 0.66
    disc('armor2', 0.55, 0.42, x, G + 2.55, -3.6, 20)
    b.lathe('plate', [(0, 0.42), (2.9, 0.32), (2.9, 0.0), (0, 0.0)], (x, G + 2.95, -3.6), seg=22, axis='y')
    for y in (3.5, 4.35):
        disc('trim', 0.44, 0.09, x, G + y, -3.6, 22)
    disc('accent', 0.4, 0.5, x, G + 5.2, -3.6, 22)
    disc('trim', 0.43, 0.1, x, G + 5.7, -3.6, 22)
    disc('void', 0.23, 0.03, x, G + 5.8, -3.6, 16)
    box('steel', 0.75, 0.18, 0.5, FX + s * 0.6, G + 2.6, -2.55)
    box('void', 0.5, 0.02, 0.28, FX + s * 0.6, G + 2.78, -2.55, 0.0)
# covered conveyor from the forge into the hall
CX0, CX1 = HX + W, FX - 1.75
cx, cw = (CX0 + CX1) / 2, CX1 - CX0
for x in (cx - cw * 0.25, cx + cw * 0.25):
    for z in (-3.75, -2.95):
        box('steel', 0.12, 0.9, 0.12, x, G, z, 0.0)
box('armor2', cw, 0.22, 1.1, cx, G + 0.85, -3.35)
box('void', cw, 0.04, 0.78, cx, G + 1.07, -3.35, 0.0)
for s in (-1, 1):
    box('trim', cw, 0.16, 0.12, cx, G + 1.05, -3.35 + s * 0.5)
for i in range(int(cw / 0.28)):
    box('steel', 0.12, 0.04, 0.78, CX0 + 0.2 + i * 0.28, G + 1.1, -3.35, 0.0)
box('plate', 0.6, 0.3, 0.6, cx, G + 1.1, -3.35, 0.08)

# ---- service yard (front right): drive-on ramps and a small jib crane ----------
PX = 3.35
box('lane', 3.9, 0.05, 3.9, PX, G + 0.04, 2.2, 0.0)
for s in (-1, 1):
    box('kerb', 0.24, 0.17, 3.9, PX + s * 2.07, G + 0.04, 2.2)
    x = PX + s * 0.72
    b.prism('armor2', [(0.5, G + 0.04), (0.5, G + 0.36), (3.0, G + 0.36), (3.9, G + 0.06), (3.9, G + 0.04)], 0.66, x, bevel=0.03)
    for i in range(10):
        box('steel', 0.58, 0.03, 0.08, x, G + 0.36, 0.7 + i * 0.24, 0.0)
disc('armor2', 0.55, 0.35, 5.35, G, -0.55, 12)
disc('armor', 0.38, 1.35, 5.35, G + 0.3, -0.55, 12)
disc('accent', 0.42, 0.2, 5.35, G + 1.25, -0.55, 12)
arm = lib.moving('crane', (5.35, G + 1.65, -0.55))
arm.box('steel', (0.62, 0.45, 0.62), (5.35, G + 1.65, -0.55), bevel=0.12)
arm.tube('warn', [(5.35, G + 1.9, -0.55), (4.5, G + 2.6, 0.45), (3.55, G + 2.35, 1.55)], 0.13, seg=8)
arm.tube('steel', [(5.35, G + 2.15, -0.55), (4.5, G + 2.85, 0.45)], 0.05, seg=6)
arm.tube('void', [(3.55, G + 2.35, 1.55), (3.55, G + 1.55, 1.55)], 0.025, seg=4)
arm.box('steel', (0.3, 0.2, 0.3), (3.55, G + 1.38, 1.55), bevel=0.06)
# parts, drums and a tool cabinet beside the yard
for x, z, y in ((1.0, -0.9, 0), (1.62, -0.9, 0), (1.3, -0.9, 0.46)):
    box('armor2', 0.56, 0.45, 0.55, x, G + y, z, 0.07)
    box('trim', 0.58, 0.07, 0.57, x, G + y + 0.3, z, 0.0)
for i, (x, z) in enumerate(((2.45, -1.2), (2.92, -1.25), (2.68, -0.8))):
    disc('warn' if i == 2 else 'steel', 0.21, 0.6, x, G, z, 12)
    for y in (0.15, 0.42):
        disc('trim', 0.225, 0.04, x, G + y, z, 12)
box('armor', 0.8, 0.75, 0.42, 4.2, G, -1.5, 0.06)
louvre(4.2, G + 0.2, -1.29, 0.55, 0.35)

# ---- lights and fence ----------------------------------------------------------
for x, z in ((5.8, 4.55), (5.85, -4.65), (0.5, -4.65)):
    tube('trim', [(x, G, z), (x, G + 2.5, z)], 0.065, 8)
    box('steel', 0.5, 0.15, 0.28, x, G + 2.5, z)
    box('lamp', 0.4, 0.04, 0.2, x, G + 2.46, z, 0.0)
fence((0.45, -4.82), (6.05, -4.82))
fence((6.05, -4.82), (6.05, 4.2))

lib.export([b], texture=1024, painted=True)
