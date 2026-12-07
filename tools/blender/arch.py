"""Every country's buildings. Each country has its own architecture (house()) and its own
design for every building type. Footprints are the unscaled game sizes; ground is y = G."""
import math

from lib import Part, export, reset
from parts import *  # noqa: F403

# ---- country architecture ----------------------------------------------------


def disc(p, mat, x, y, z, r, h, r_top=None, seg=20):
    """Upright (optionally tapered) round solid standing on y."""
    r_top = r if r_top is None else r_top
    p.lathe(mat, [(y, 0.01), (y, r), (y + h, r_top), (y + h, 0.01)], (x, 0, z), seg=seg, axis='y')


def dome(p, mat, x, y, z, r, h=None, seg=20):
    h = h or r
    prof = [(y, 0.01)] + [(y + h * math.sin(a), max(0.01, r * math.cos(a))) for a in (0, 0.35, 0.7, 1.05, 1.35)] + [(y + h, 0.01)]
    p.lathe(mat, prof, (x, 0, z), seg=seg, axis='y')


def vault(p, mat, x, y, z, w, d, h, ends='trim'):
    """Arched roof, ridge along z."""
    ring = [(x + w / 2 * math.cos(a), y + h * math.sin(a)) for a in [math.pi * i / 10 for i in range(11)]]
    p.skin(mat, [(z - d / 2, ring), (z + d / 2, ring)])
    for i in range(1, int(d / 1.1)):
        zz = z - d / 2 + i * 1.1
        p.tube(ends, [(px, py + 0.02, zz) for px, py in ring], 0.035, seg=4)


def china_roof(p, x, y, z, w, d, h):
    hip_roof(p, x, y, z, w, d, h, top=0.45, over=0.5)
    ridge = max(w, d) * 0.5
    p.box('trim', (ridge if w >= d else 0.18, 0.16, ridge if d > w else 0.18), (x, y + h, z), bevel=0.0)
    p.box('trim', (w + 1.0, 0.07, d + 1.0), (x, y - 0.03, z), bevel=0.0)
    for sx in (-1, 1):
        for sz in (-1, 1):  # upturned eaves
            cx, cz = x + sx * (w / 2 + 0.45), z + sz * (d / 2 + 0.45)
            p.tube('trim', [(cx - sx * 0.35, y + 0.08, cz - sz * 0.35), (cx, y + 0.12, cz), (cx + sx * 0.12, y + 0.42, cz + sz * 0.12)], 0.07, seg=5)


def mansard(p, x, y, z, w, d, h):
    p.box('concrete', (w + 0.2, 0.12, d + 0.2), (x, y - 0.02, z), bevel=0.0)
    hip_roof(p, x, y + 0.08, z, w, d, h, top=0.72, over=0.02)
    p.box('trim', (w * 0.72, 0.08, d * 0.72), (x, y + h + 0.06, z), bevel=0.0)
    for i in range(max(1, int(w / 2))):
        n = max(1, int(w / 2))
        xx = x + (i - (n - 1) / 2) * 1.8
        for s in (-1, 1):
            zz = z + s * d * 0.45
            p.box('wall', (0.55, h * 0.5, 0.35), (xx, y + h * 0.18, zz), bevel=0.0)
            p.box('glass', (0.32, h * 0.32, 0.04), (xx, y + h * 0.27, zz + s * 0.18), bevel=0.0)
            gable_roof(p, xx, y + h * 0.68, zz, 0.55, 0.35, 0.22, over=0.06)


def chimney(p, x, y, z, h=0.9, mat='brick'):
    p.box(mat, (0.45, h, 0.45), (x, y, z), bevel=0.0)
    for dx in (-0.1, 0.1):
        p.cyl('trim', 0.07, 0.22, (x + dx, y + h + 0.1, z), seg=6)


def house(p, c, x, z, w, d, h, y=G, entrance=True):
    """A building in the country's own style, front facing +z. Returns the roof-top height."""
    walls(p, x, z, w, d, h, y=y, cornice=c not in ('germany', 'usa'))
    floors = max(1, int(h / 1.3))
    n = max(1, int((w - 1.8 if entrance else w - 0.6) / 1.15))
    for f in range(floors):
        wy = y + 0.45 + f * (h / floors)
        if c == 'germany':  # ribbon windows
            for s in (-1, 1):
                p.box('glass', (w - 0.5, 0.55, 0.05), (x, wy + 0.05, z + s * (d / 2 + 0.01)), bevel=0.0)
                p.box('glass', (0.05, 0.55, d - 0.7), (x + s * (w / 2 + 0.01), wy + 0.05, z), bevel=0.0)
                for i in range(int(w / 0.9)):
                    p.box('trim', (0.06, 0.58, 0.07), (x - w / 2 + 0.55 + i * 0.9, wy + 0.04, z + s * (d / 2 + 0.02)), bevel=0.0)
        else:
            frame = {'uk': 'white', 'china': 'trim', 'france': 'white'}.get(c, 'trim')
            tall = 0.8 if c == 'france' else 0.65
            if entrance and f == 0:
                for s in (-1, 1):
                    windows(p, '+z', x + s * (w * 0.32), wy, z + d / 2, max(1, n // 2), 1.0, h=tall, frame=frame)
            else:
                windows(p, '+z', x, wy, z + d / 2, n, 1.15, h=tall, frame=frame)
            windows(p, '-z', x, wy, z - d / 2, n, 1.15, h=tall, frame=frame)
            for face, s in (('+x', 1), ('-x', -1)):
                windows(p, face, x + s * w / 2, wy, z, max(1, int((d - 0.6) / 1.4)), 1.4, h=tall, frame=frame)
    if entrance:
        door(p, x, z + d / 2, w=0.85, h=1.15, y=y, canopy=c in ('usa', 'germany', 'russia'))
    top = y + h
    if c == 'usa':  # ribbed prefab steel with a low gable
        for i in range(int(w / 0.5) + 1):
            for s in (-1, 1):
                p.box('wall', (0.07, h - 0.3, 0.04), (x - w / 2 + 0.1 + i * 0.5, y + 0.28, z + s * (d / 2 + 0.005)), bevel=0.0)
        gable_roof(p, x, top, z, w, d, min(0.9, d * 0.14), along='x', over=0.18)
        p.box('trim', (w * 0.7, 0.16, 0.3), (x, top + min(0.9, d * 0.14) - 0.05, z), bevel=0.0)
        return top + min(0.9, d * 0.14)
    if c == 'uk':
        hip_roof(p, x, top, z, w, d, 1.2, top=0.3, over=0.18)
        for s in (-1, 1):
            chimney(p, x + s * w * 0.3, top + 0.3, z - d * 0.15, 1.1)
        return top + 1.2
    if c == 'germany':
        p.box('trim', (w + 0.4, 0.2, d + 0.4), (x, top, z), bevel=0.0)
        flat_roof(p, x, top + 0.2, z, w - 0.2, d - 0.2, parapet=0.12)
        for i in range(max(1, int(w / 1.6))):
            xx = x - w / 2 + 0.9 + i * 1.5
            with p.rot((xx, top + 0.55, z), pitch=22):
                p.box('glass', (1.1, 0.05, d * 0.55), (xx, top + 0.55, z), bevel=0.0)
                p.box('metal', (0.04, 0.06, d * 0.56), (xx, top + 0.56, z), bevel=0.0)
        return top + 0.9
    if c == 'france':
        mansard(p, x, top, z, w, d, 1.15)
        return top + 1.25
    if c == 'russia':  # precast panels, flat roof, red band
        for i in range(1, int(w / 1.15)):
            p.box('trim', (0.03, h - 0.3, 0.02), (x - w / 2 + i * 1.15, y + 0.28, z + d / 2 + 0.005), bevel=0.0)
        for f in range(1, floors + 1):
            p.box('trim', (w + 0.04, 0.035, d + 0.04), (x, y + f * h / floors - 0.16, z), bevel=0.0)
        p.box('red', (w + 0.06, 0.14, d + 0.06), (x, top - 0.28, z), bevel=0.0)
        flat_roof(p, x, top, z, w, d, parapet=0.3)
        ac_unit(p, x - w * 0.25, top + 0.08, z)
        for s in (0.1, 0.3):
            p.cyl('metal', 0.14, 0.5, (x + w * s, top + 0.3, z - d * 0.2), seg=8)
        return top + 0.5
    # china
    for i in range(int(w / 1.15) + 1):
        xx = x - w / 2 + i * (w / max(1, int(w / 1.15)))
        if abs(xx - x) > 0.6:
            p.cyl('red', 0.09, h, (xx, y + h / 2, z + d / 2 + 0.1), seg=8)
    p.box('concrete', (w + 0.3, 0.22, d + 0.3), (x, y, z), bevel=0.0)
    china_roof(p, x, top, z, w, d, 1.1)
    return top + 1.26


def pad_lines(p, x, z, w, d, mat='accent', y=G + 0.05):
    for s in (-1, 1):
        p.box(mat, (w, 0.02, 0.18), (x, y, z + s * d / 2), bevel=0.0)
        p.box(mat, (0.18, 0.02, d), (x + s * w / 2, y, z), bevel=0.0)


def container(p, x, y, z, mat, yaw=0):
    with p.rot((x, y, z), yaw=yaw):
        p.box(mat, (1.1, 1.05, 2.3), (x, y, z), bevel=0.02)
        for i in range(8):
            p.box('dark', (1.13, 0.95, 0.05), (x, y + 0.05, z - 0.95 + i * 0.27), bevel=0.0)


def pipes(p, pts, r=0.16, mat='metal'):
    p.tube(mat, pts, r, seg=8)
    for x, y, z in pts:
        p.box('dark', (r * 2.6, r * 2.6, r * 2.6), (x, y - r * 1.3, z), bevel=r * 0.5)


def striped_stack(p, x, z, r, h, bands=6, y=G):
    for i in range(bands):
        r0 = r * (1 - 0.35 * i / bands)
        r1 = r * (1 - 0.35 * (i + 1) / bands)
        disc(p, 'red' if i % 2 else 'white', x, y + h * i / bands, z, r0, h / bands, r1, seg=14)
    disc(p, 'tyre', x, y + h, z, r * 0.55, 0.06, seg=14)


def bunker_base(p, c, r=1.9, h=1.5):
    """The country's own plinth for a gun emplacement."""
    if c == 'usa':  # earth-filled bastion baskets
        for k in range(10):
            a = k * math.tau / 10
            x, z = r * math.sin(a), r * math.cos(a)
            with p.rot((x, G, z), yaw=math.degrees(a)):
                p.box('sand', (1.1, h * 0.75, 0.55), (x, G, z), bevel=0.06)
                for dx in (-0.35, 0, 0.35):
                    p.box('metal', (0.03, h * 0.76, 0.57), (x + dx, G, z), bevel=0.0)
        disc(p, 'concrete', 0, G, 0, r * 0.7, h, r * 0.62)
    elif c == 'russia':
        disc(p, 'concrete', 0, G, 0, r * 1.05, h * 0.5, r * 0.95, seg=8)
        disc(p, 'trim', 0, G + h * 0.5, 0, r * 0.82, h * 0.5, r * 0.65, seg=8)
    elif c == 'china':
        disc(p, 'concrete', 0, G, 0, r, h * 0.35, seg=8)
        disc(p, 'wall', 0, G + h * 0.35, 0, r * 0.85, h * 0.65, r * 0.72, seg=8)
        disc(p, 'roof', 0, G + h - 0.14, 0, r * 0.98, 0.18, r * 0.75, seg=8)
    elif c == 'uk':  # Martello-style brick drum
        disc(p, 'brick', 0, G, 0, r * 0.95, h, r * 0.82, seg=20)
        disc(p, 'concrete', 0, G + h - 0.18, 0, r * 0.94, 0.2, seg=20)
        for k in range(8):
            a = k * math.tau / 8
            p.box('tyre', (0.28, 0.18, 0.28), (r * 0.82 * math.sin(a), G + h * 0.45, r * 0.82 * math.cos(a)), bevel=0.0)
    elif c == 'germany':  # hexagonal cast concrete with sloped faces
        disc(p, 'concrete', 0, G, 0, r * 1.1, h, r * 0.75, seg=6)
        disc(p, 'trim', 0, G + h, 0, r * 0.7, 0.1, seg=6)
    else:  # france: rounded Maginot block
        dome(p, 'concrete', 0, G, 0, r * 1.1, h * 1.15)
        disc(p, 'metal', 0, G + h * 0.85, 0, r * 0.7, h * 0.2)


# ---- landscaping and props ---------------------------------------------------


def tree(p, x, z, s=1.0):
    p.cyl('wood', 0.08 * s, 0.5 * s, (x, G + 0.25 * s, z), seg=6)
    dome(p, 'leaf', x, G + 0.38 * s, z, 0.45 * s, 0.85 * s, seg=9)


def hedge(p, x0, z0, x1, z1, r=0.2):
    n = max(1, int(math.dist((x0, z0), (x1, z1)) / (r * 1.7)))
    for i in range(n + 1):
        dome(p, 'leaf', x0 + (x1 - x0) * i / n, G, z0 + (z1 - z0) * i / n, r, r * 1.3, seg=7)


def lawn(p, x, z, w, d):
    p.box('grass', (w, 0.06, d), (x, G, z), bevel=0.0)


def road(p, x, z, w, d):
    p.box('asphalt', (w, 0.05, d), (x, G, z), bevel=0.0)


def dashes(p, x, z0, z1):
    for i in range(int((z1 - z0) / 0.6)):
        p.box('marking', (0.08, 0.02, 0.32), (x, G + 0.05, z0 + 0.3 + i * 0.6), bevel=0.0)


def pallet(p, x, z, n=2, mat='wood'):
    p.box('wood', (0.75, 0.1, 0.75), (x, G, z), bevel=0.0)
    for i in range(n):
        p.box(mat, (0.66, 0.3, 0.66), (x, G + 0.1 + i * 0.32, z), bevel=0.02)
        p.box('dark', (0.68, 0.31, 0.06), (x, G + 0.1 + i * 0.32, z), bevel=0.0)


def forklift(p, x, z, yaw=0):
    with p.rot((x, G, z), yaw=yaw):
        p.box('amber', (0.55, 0.32, 0.8), (x, G + 0.14, z - 0.1), bevel=0.05)
        for sx in (-1, 1):
            for zz, r in ((-0.36, 0.14), (0.18, 0.17)):
                p.cyl('tyre', r, 0.14, (x + sx * 0.3, G + r, z + zz), axis='x', seg=10)
            p.box('metal', (0.06, 0.95, 0.06), (x + sx * 0.2, G + 0.14, z + 0.34), bevel=0.0)
            p.box('metal', (0.1, 0.04, 0.55), (x + sx * 0.16, G + 0.12, z + 0.62), bevel=0.0)
            for zz in (-0.4, 0.1):
                p.box('dark', (0.04, 0.5, 0.04), (x + sx * 0.25, G + 0.46, z + zz), bevel=0.0)
        p.box('dark', (0.6, 0.05, 0.62), (x, G + 0.96, z - 0.15), bevel=0.0)
        p.box('wood', (0.55, 0.3, 0.45), (x, G + 0.16, z + 0.64), bevel=0.02)


def gantry(p, x, z, w, h, d=0.0):
    """Yellow overhead crane with a hoist, spanning w across x."""
    for sx in (-1, 1):
        for sz in (-0.35, 0.35):
            p.tube('amber', [(x + sx * w / 2, G, z + sz), (x + sx * w / 2, G + h, z + sz * 0.3)], 0.06, seg=4)
    p.box('amber', (w + 0.25, 0.2, 0.28), (x, G + h, z), bevel=0.02)
    p.box('dark', (0.3, 0.2, 0.4), (x - w * 0.12, G + h - 0.2, z), bevel=0.02)
    p.tube('metal', [(x - w * 0.12, G + h - 0.2, z), (x - w * 0.12, G + h * 0.6, z)], 0.02, seg=3)


def hull_in_build(p, x, z):
    """A half-finished vehicle on stands."""
    for dz in (-0.6, 0.6):
        p.box('dark', (1.1, 0.22, 0.2), (x, G, z + dz), bevel=0.0)
    p.loft('paint', [(x - 0.65, z - 1.0), (x + 0.65, z - 1.0), (x + 0.65, z + 0.85), (x - 0.65, z + 0.85)], G + 0.22,
           [(x - 0.55, z - 0.9), (x + 0.55, z - 0.9), (x + 0.55, z + 1.1), (x - 0.55, z + 1.1)], G + 0.62)
    disc(p, 'tyre', x, G + 0.62, z - 0.1, 0.42, 0.04, seg=16)


def forecourt(p, c, kind):
    """What each kind of lot has going on, whoever built it."""
    if kind == 'supply':
        road(p, -1.8, 2.85, 5.6, 1.5)
        forklift(p, 0.6, 2.8, yaw=-70)
        for x, z, n, m in ((-4.4, 3.2, 3, 'wood'), (-3.5, 3.25, 2, 'paint'), (-2.6, 3.2, 1, 'wood')):
            pallet(p, x, z, n, m)
        hedge(p, -4.6, -3.45, 1.0, -3.45)
    elif kind == 'factory':
        road(p, -1.0, 3.85, 5.2, 2.1)
        dashes(p, -1.0, 2.9, 4.8)
        gantry(p, -4.6, 3.9, 2.1, 1.9)
        hull_in_build(p, -4.6, 3.9)
        for i in range(4):
            p.cyl('metal', 0.09, 1.5, (2.7, G + 0.1 + i // 2 * 0.17, 3.7 + (i % 2) * 0.22), axis='z', seg=8)
        hedge(p, -5.4, -4.6, 3.6, -4.6)
    elif kind == 'barracks':
        for x, z in ((-4.05, 3.0), (-4.05, -2.9)):
            tree(p, x, z, 0.9)
    elif kind == 'tech':
        lawn(p, 0.2, 3.7, 5.0, 1.1)
        hedge(p, -2.0, 4.15, 2.4, 4.15)
        for x, z in ((-4.7, 3.8), (4.7, -3.9), (4.7, 1.8)):
            tree(p, x, z)


# ---- command centres ---------------------------------------------------------


def pentagon(r, cz):
    return [(r * math.sin(math.pi + k * math.tau / 5), cz + r * math.cos(math.pi + k * math.tau / 5)) for k in range(5)]


def ring(p, r0, r1, h, cz, floors, bays, front_gap=False):
    """One mitred pentagonal ring with window bays on both faces, a low pitched roof and stone coping."""
    outer, inner, mid = pentagon(r1, cz), pentagon(r0, cz), pentagon((r0 + r1) / 2, cz)
    ridge_in, ridge_out = pentagon((r0 + r1) / 2 - 0.12, cz), pentagon((r0 + r1) / 2 + 0.12, cz)
    for k in range(5):
        j = (k + 1) % 5
        p.loft('wall', [inner[k], inner[j], outer[j], outer[k]], G, [inner[k], inner[j], outer[j], outer[k]], G + h, bevel=0.0)
        eave_in, eave_out = pentagon(r0 + 0.1, cz), pentagon(r1 - 0.1, cz)
        p.loft('roof', [eave_in[k], eave_in[j], eave_out[j], eave_out[k]], G + h, [ridge_in[k], ridge_in[j], ridge_out[j], ridge_out[k]], G + h + 0.34, bevel=0.0)
        for pts in (outer, inner):  # coping
            p.tube('white', [(pts[k][0], G + h + 0.03, pts[k][1]), (pts[j][0], G + h + 0.03, pts[j][1])], 0.075, seg=4)
        p.tube('roof', [(outer[k][0], G + h, outer[k][1]), (mid[k][0], G + h + 0.34, mid[k][1])], 0.05, seg=4)
        for pts, r, face, n in ((outer, r1, 1, bays), (inner, r0, -1, max(3, bays - 4))):
            mx, mz = (pts[k][0] + pts[j][0]) / 2, (pts[k][1] + pts[j][1]) / 2
            ln = math.dist(pts[k], pts[j])
            yaw = math.degrees(math.atan2(mx, mz - cz))
            with p.rot((mx, G, mz), yaw=yaw):
                step = (ln - 0.5) / n
                for i in range(n):
                    x = mx - (ln - 0.5) / 2 + step * (i + 0.5)
                    if front_gap and face > 0 and k == 2 and abs(x - mx) < 1.35:
                        continue
                    for f in range(floors):
                        p.box('glass', (step * 0.48, h / floors * 0.56, 0.05), (x, G + 0.18 + f * (h - 0.2) / floors, mz + face * 0.012), bevel=0.0)
                for i in range(n + 1):
                    p.box('white', (0.07, h - 0.12, 0.09), (mx - (ln - 0.5) / 2 + step * i, G, mz + face * 0.03), bevel=0.0)
                p.box('concrete', (ln - 0.1, 0.16, 0.12), (mx, G, mz + face * 0.03), bevel=0.0)
                if face > 0:
                    p.box('accent', (ln - 0.6, 0.1, 0.1), (mx, G + h - 0.16, mz + 0.05), bevel=0.0)


def pentagon_hq(b):
    cz = 0.35
    ring(b, 4.9, 6.55, 1.75, cz, 3, 13, front_gap=True)
    ring(b, 2.75, 4.0, 1.5, cz, 2, 9)
    for k in range(5):  # corridors joining the rings, and lawns in the light wells
        a = math.pi + k * math.tau / 5
        for aa, mat, w, h in ((a, 'wall', 0.62, 1.35), (a + math.pi / 5, 'grass', 1.3, 0.06)):
            rr = 4.45 if mat == 'wall' else 4.45 * math.cos(math.pi / 5)
            x, z = rr * math.sin(aa), cz + rr * math.cos(aa)
            with b.rot((x, G, z), yaw=math.degrees(aa)):
                b.box(mat, (w, h, 1.0 if mat == 'wall' else 0.55), (x, G, z), bevel=0.0)
                if mat == 'wall':
                    b.box('roof', (w + 0.08, 0.1, 1.0), (x, G + h, z), bevel=0.0)
    yard = pentagon(2.6, cz)
    b.loft('grass', yard, G, yard, G + 0.07, bevel=0.0)
    for k in range(5):
        b.tube('white', [(0, G + 0.07, cz), (yard[k][0], G + 0.07, yard[k][1])], 0.07, seg=4)
        a = math.pi + math.pi / 5 + k * math.tau / 5
        tree(b, 1.45 * math.sin(a), cz + 1.45 * math.cos(a), 0.8)
    disc(b, 'white', 0, G, cz, 0.55, 0.42, seg=5)
    disc(b, 'roof', 0, G + 0.42, cz, 0.72, 0.32, 0.05, seg=5)
    # entrance: steps, colonnade and pediment
    front = cz + 6.55 * math.cos(math.pi / 5)
    for i in range(3):
        b.box('concrete', (3.2 - i * 0.2, 0.09, 0.75 - i * 0.16), (0, G + i * 0.09, front + 0.4 - i * 0.08), bevel=0.0)
    b.box('wall', (2.7, 1.75, 0.1), (0, G, front + 0.02), bevel=0.0)
    for i in range(6):
        b.cyl('white', 0.1, 1.45, (-1.2 + i * 0.48, G + 1.0, front + 0.36), seg=10)
    for x in (-0.48, 0, 0.48):
        b.box('glass', (0.3, 0.95, 0.05), (x, G + 0.28, front + 0.09), bevel=0.0)
    b.box('white', (2.8, 0.24, 0.62), (0, G + 1.72, front + 0.22), bevel=0.02)
    b.skin('white', [(front + 0.02, [(-1.4, G + 1.96), (1.4, G + 1.96), (0, G + 2.5)]), (front + 0.53, [(-1.4, G + 1.96), (1.4, G + 1.96), (0, G + 2.5)])])
    b.box('accent', (0.4, 0.2, 0.04), (0, G + 2.06, front + 0.54), bevel=0.0)
    # small, tidy communications on the back roofs
    back = pentagon(5.7, cz)
    x, z = back[0]
    disc(b, 'white', x, G + 1.9, z, 0.55, 0.28, seg=12)
    dome(b, 'white', x, G + 2.15, z, 0.65, 0.75, seg=12)
    for k, yaw in ((1, 35), (4, -35)):
        x, z = back[k]
        dish(b, x, G + 2.55, z, 0.48, pitch=40, yaw=yaw)
        antenna(b, x * 0.86, G + 2.0, cz + (z - cz) * 0.86, 1.8, 0.0)
    # grounds
    for sx in (-1, 1):
        lawn(b, sx * 4.9, 6.15, 3.4, 1.2)
        hedge(b, sx * 2.2, 6.55, sx * 6.4, 6.55)
        for x, z in ((6.2, -6.1), (5.0, -6.2), (6.25, -4.9), (6.2, 5.9)):
            tree(b, sx * x, z, 1.05)
    road(b, 0, 6.45, 3.0, 0.95)


def hq(c, b):
    slab(b, 14, 14)
    if c == 'usa':  # the Pentagon
        pentagon_hq(b)
    elif c == 'russia':  # stepped tower with a spire and red star
        for s in (-1, 1):
            house(b, c, s * 4.3, -0.5, 4.6, 6.0, 4.0, entrance=False)
        walls(b, 0, 0, 5.4, 7.2, 5.2)
        for f in (1.7, 3.2):
            windows(b, '+z', 0, G + f, 3.6, 4, 1.2, h=0.9, frame='white')
        for i in range(5):
            b.cyl('white', 0.2, 2.4, (-2.2 + i * 1.1, G + 1.2, 4.1), seg=10)
        b.box('white', (5.2, 0.35, 1.1), (0, G + 2.4, 3.9), bevel=0.04)
        door(b, 0, 3.6, w=1.4, h=1.8, canopy=False)
        y = G + 5.2
        for w, h in ((4.0, 2.4), (2.8, 2.0), (1.7, 1.4)):
            walls(b, 0, -0.4, w, w, h, y=y, plinth=False)
            for face, dx, dz in (('+z', 0, w / 2), ('+x', w / 2, 0), ('-x', -w / 2, 0)):
                windows(b, face, dx, y + h * 0.3, -0.4 + dz, max(2, int(w)), 0.8, w=0.35, h=h * 0.45, frame='white')
            for sx in (-1, 1):
                for sz in (-1, 1):
                    b.box('white', (0.3, 0.7, 0.3), (sx * w / 2, y + h - 0.1, -0.4 + sz * w / 2), bevel=0.1)
            y += h
        disc(b, 'trim', 0, y, -0.4, 0.8, 2.0, 0.12, seg=8)
        b.cyl('metal', 0.07, 1.4, (0, y + 2.5, -0.4), seg=6)
        pts5 = [(0.75 if i % 2 == 0 else 0.3, i * math.pi / 5) for i in range(10)]
        star = [(r * math.sin(a), y + 3.5 + r * math.cos(a)) for r, a in pts5]
        b.skin('red', [(-0.5, star), (-0.3, star)])
        b.box('accent', (5.5, 0.18, 0.2), (0, G + 4.6, 3.62), bevel=0.0)
    elif c == 'china':  # a gate tower: massive red base, two-tier tiled pavilion
        b.loft('wall', [(-6.3, -3.6), (6.3, -3.6), (6.3, 3.6), (-6.3, 3.6)], G, [(-5.8, -3.2), (5.8, -3.2), (5.8, 3.2), (-5.8, 3.2)], G + 3.4, bevel=0.05)
        b.box('white', (12.8, 0.45, 7.4), (0, G, 0), bevel=0.05)
        for x, w in ((0, 1.7), (-3.2, 1.2), (3.2, 1.2)):
            arch = [(x - w / 2, G + 0.45)] + [(x - w / 2 * math.cos(a), G + 1.5 + w / 2 * math.sin(a)) for a in [math.pi * i / 6 for i in range(7)]] + [(x + w / 2, G + 0.45)]
            b.skin('tyre', [(3.0, arch), (3.5, arch)])
        b.box('concrete', (11.9, 0.3, 6.7), (0, G + 3.4, 0), bevel=0.0)
        for i in range(24):
            b.box('white', (0.22, 0.45, 0.12), (-5.7 + i * 0.5, G + 3.7, 3.3), bevel=0.0)
        top = G + 3.7
        for w, d, h in ((9.0, 4.4, 1.9), (6.8, 3.0, 1.4)):
            walls(b, 0, -0.2, w - 1.0, d - 1.0, h, y=top, plinth=False, cornice=False)
            for i in range(int(w / 1.1) + 1):
                x = -w / 2 + i * w / int(w / 1.1)
                for sz in (-1, 1):
                    b.cyl('red', 0.13, h, (x, top + h / 2, -0.2 + sz * d / 2), seg=8)
            windows(b, '+z', 0, top + 0.3, -0.2 + (d - 1.0) / 2, int(w / 1.3), 1.1, h=h - 0.7, frame='amber')
            china_roof(b, 0, top + h, -0.2, w, d, 1.0)
            top += h + 0.75
        for s in (-1, 1):
            b.cyl('red', 0.55, 0.9, (s * 5.4, G + 0.75, 5.0), seg=16, bevel=0.2)
            house(b, c, s * 4.6, -5.4, 3.6, 2.2, 1.8, entrance=False)
        b.box('accent', (3.2, 0.5, 0.12), (0, G + 3.0, 3.45), bevel=0.0)
    elif c == 'uk':  # brick ministry with a clock tower
        house(b, c, -2.0, -1.0, 8.6, 7.4, 4.2)
        for i in range(8):
            b.box('concrete', (0.22, 4.4, 0.22), (-6.1 + i * 1.17, G, 2.75), bevel=0.0)
        walls(b, 4.4, 1.6, 3.2, 3.2, 8.6, mat='brick')
        for f in (1.0, 3.0, 5.0):
            windows(b, '+z', 4.4, G + f, 3.2, 2, 1.0, h=1.1, frame='white')
        b.box('concrete', (3.7, 0.35, 3.7), (4.4, G + 8.6, 1.6), bevel=0.05)
        walls(b, 4.4, 1.6, 3.3, 3.3, 2.2, mat='concrete', y=G + 8.9, plinth=False)
        for yaw in (0, 90, 180, 270):
            with b.rot((4.4, G + 10.0, 1.6), yaw=yaw):
                b.cyl('white', 1.05, 0.08, (4.4, G + 10.0, 1.6 + 1.68), axis='z', seg=24)
                b.box('tyre', (0.09, 0.8, 0.06), (4.4, G + 10.0, 1.6 + 1.74), bevel=0.0)
                b.box('tyre', (0.55, 0.09, 0.06), (4.62, G + 9.96, 1.6 + 1.74), bevel=0.0)
        hip_roof(b, 4.4, G + 11.1, 1.6, 3.3, 3.3, 2.4, top=0.06, over=0.1)
        b.cyl('amber', 0.08, 1.2, (4.4, G + 14.0, 1.6), seg=6)
        b.box('accent', (6.0, 0.25, 0.15), (-2.0, G + 3.7, 2.75), bevel=0.0)
        house(b, c, 3.8, -4.6, 3.8, 3.0, 2.6, entrance=False)
    elif c == 'germany':  # stone parliament block under a glass dome
        walls(b, 0, -0.6, 11.6, 8.0, 3.8, mat='concrete')
        for i in range(12):
            b.box('glass', (0.55, 2.5, 0.05), (-5.1 + i * 0.93, G + 0.7, 3.42), bevel=0.0)
        for s in (-1, 1):
            walls(b, s * 5.0, -0.6, 2.4, 8.3, 4.9, mat='wall')
            for f in (0.6, 2.0, 3.4):
                windows(b, '+z', s * 5.0, G + f, 3.55, 2, 0.95)
                windows(b, '+x' if s > 0 else '-x', s * 6.2, G + f, -0.6, 5, 1.4)
            flat_roof(b, s * 5.0, G + 4.9, -0.6, 2.4, 8.3)
        for i in range(6):
            b.cyl('concrete', 0.28, 3.4, (-2.5 + i * 1.0, G + 1.7, 4.0), seg=10)
        b.box('concrete', (6.2, 0.5, 1.4), (0, G + 3.4, 3.9), bevel=0.04)
        gable_roof(b, 0, G + 3.9, 3.9, 6.2, 1.4, 0.9, mat='concrete', along='z', over=0.05)
        b.box('accent', (4.0, 0.22, 0.1), (0, G + 3.55, 4.62), bevel=0.0)
        door(b, 0, 3.4, w=1.3, h=1.7, canopy=False)
        flat_roof(b, 0, G + 3.8, -0.6, 7.4, 8.0)
        disc(b, 'concrete', 0, G + 3.9, -0.8, 2.9, 0.7, seg=24)
        dome(b, 'glass', 0, G + 4.6, -0.8, 2.7, 2.8, seg=16)
        for k in range(16):
            a = k * math.tau / 16
            b.tube('metal', [(2.72 * math.cos(t) * math.sin(a), G + 4.6 + 2.82 * math.sin(t), -0.8 + 2.72 * math.cos(t) * math.cos(a)) for t in (0, 0.4, 0.8, 1.2, 1.5)], 0.05, seg=4)
        b.cyl('metal', 0.5, 0.35, (0, G + 7.45, -0.8), seg=12)
        antenna(b, 0, G + 7.6, -0.8, 2.0, 0.0)
    else:  # france: chateau with a tall central pavilion and two wings
        house(b, c, 0, -1.6, 4.6, 5.2, 5.2)
        for s in (-1, 1):
            house(b, c, s * 4.1, -2.0, 3.6, 4.2, 3.4, entrance=False)
            house(b, c, s * 4.7, 2.4, 2.4, 4.4, 2.8, entrance=False)
            disc(b, 'wall', s * 6.0, G, -4.4, 1.0, 4.4, seg=14)
            disc(b, 'roof', s * 6.0, G + 4.4, -4.4, 1.2, 2.2, 0.05, seg=14)
        walls(b, 0, -1.6, 2.0, 2.0, 1.6, y=G + 6.4, plinth=False)
        b.cyl('white', 0.55, 0.08, (0, G + 7.2, -0.55), axis='z', seg=20)
        b.box('tyre', (0.06, 0.4, 0.05), (0, G + 7.2, -0.5), bevel=0.0)
        dome(b, 'roof', 0, G + 8.0, -1.6, 1.35, 1.5)
        b.cyl('amber', 0.06, 1.2, (0, G + 9.9, -1.6), seg=6)
        b.box('concrete', (3.2, 0.2, 3.4), (0, G, 3.4), bevel=0.0)
        disc(b, 'concrete', 0, G, 3.8, 1.2, 0.4)
        disc(b, 'glass', 0, G + 0.3, 3.8, 1.0, 0.15)
        b.box('accent', (3.6, 0.2, 0.12), (0, G + 4.8, 1.05), bevel=0.0)
    for x in (-3.0, 3.0):
        lamp_post(b, x, 6.4)
    b.box('glow', (0.35, 0.35, 0.35), (-6.2, G + 2.0, 6.2), bevel=0.08)
    lamp_post(b, -6.2, 6.2, h=1.5)


# ---- power plants ------------------------------------------------------------


def power(c, b):
    slab(b, 7.5, 7.5)
    if c == 'russia':  # thermal station: turbine hall, two tall stacks, big pipes
        house(b, c, -0.8, 0.7, 4.6, 3.8, 2.6)
        for x in (-2.2, 0.0):
            striped_stack(b, x, -2.5, 0.65, 8.0)
        for z in (0.0, 1.6):
            disc(b, 'metal', 2.6, G, z, 0.65, 2.0)
            dome(b, 'metal', 2.6, G + 2.0, z, 0.65, 0.4)
        pipes(b, [(2.6, G + 2.4, 0.0), (2.6, G + 3.0, -1.0), (0.0, G + 3.0, -1.6), (0.0, G + 1.6, -2.5)])
    elif c == 'china':  # coal plant: boiler tower, striped chimney, coal heap and conveyor
        house(b, c, -1.2, -1.3, 3.6, 3.0, 3.4, entrance=False)
        striped_stack(b, 2.2, -2.2, 0.75, 8.8, bands=8)
        disc(b, 'tyre', -1.8, G, 2.2, 1.5, 1.2, 0.15, seg=10)
        disc(b, 'tyre', -0.4, G, 2.6, 1.0, 0.8, 0.1, seg=9)
        with b.rot((-1.2, G + 0.6, 2.0), yaw=0, pitch=0):
            b.hexa('metal', [(-1.5, G + 0.7, 2.2), (-0.9, G + 0.7, 2.2), (-0.9, G + 2.9, 0.1), (-1.5, G + 2.9, 0.1)],
                   [(-1.5, G + 1.0, 2.2), (-0.9, G + 1.0, 2.2), (-0.9, G + 3.2, 0.1), (-1.5, G + 3.2, 0.1)])
        for z, h in ((1.9, 0.9), (1.0, 1.9)):
            b.box('metal', (0.12, h, 0.12), (-1.2, G, z), bevel=0.0)
        house(b, c, 2.0, 1.3, 2.6, 2.6, 1.8)
    elif c == 'uk':  # Battersea-style brick hall with four white chimneys
        walls(b, 0, -0.3, 5.8, 4.4, 3.6, mat='brick')
        for i in range(7):
            b.box('glass', (0.35, 2.4, 0.05), (-2.4 + i * 0.8, G + 0.7, 1.92), bevel=0.0)
            b.box('concrete', (0.14, 3.6, 0.14), (-2.8 + i * 0.93, G, 1.98), bevel=0.0)
        flat_roof(b, 0, G + 3.6, -0.3, 5.8, 4.4)
        for x in (-2.5, 2.5):
            for z in (-2.1, 1.5):
                walls(b, x, z, 1.1, 1.1, 5.0, mat='brick', plinth=False)
                disc(b, 'white', x, G + 5.0, z, 0.45, 3.0, 0.32, seg=12)
                disc(b, 'tyre', x, G + 8.0, z, 0.26, 0.05, seg=10)
        for x in (-1.2, 0, 1.2):
            b.cyl('metal', 0.35, 0.9, (x, G + 0.45, 2.9), seg=10, bevel=0.1)
    elif c == 'germany':  # wind turbines and a solar field
        for x, z, h in ((-2.2, -2.2, 8.4), (2.3, -1.5, 7.0)):
            disc(b, 'white', x, G, z, 0.32, h, 0.16, seg=12)
            b.box('white', (0.5, 0.45, 1.1), (x, G + h - 0.1, z + 0.15), bevel=0.14)
            for k in range(3):
                with b.rot((x, G + h + 0.12, z + 0.8), roll=k * 120 + (20 if x > 0 else 0)):
                    b.hexa('white', [(x - 0.2, G + h + 0.2, z + 0.76), (x + 0.12, G + h + 0.2, z + 0.76), (x + 0.03, G + h + 3.0, z + 0.78), (x - 0.03, G + h + 3.0, z + 0.78)],
                           [(x - 0.2, G + h + 0.2, z + 0.86), (x + 0.12, G + h + 0.2, z + 0.86), (x + 0.03, G + h + 3.0, z + 0.82), (x - 0.03, G + h + 3.0, z + 0.82)])
            b.cyl('white', 0.2, 0.3, (x, G + h + 0.12, z + 0.85), axis='z', seg=10)
        for z in (0.7, 2.4):
            for x in (-2.3, -0.5, 1.3):
                with b.rot((x, G + 0.6, z), pitch=-32):
                    b.box('glass', (1.6, 0.08, 1.2), (x, G + 0.6, z), bevel=0.0)
                    for dx in (-0.4, 0, 0.4):
                        b.box('metal', (0.03, 0.09, 1.2), (x + dx, G + 0.6, z), bevel=0.0)
                b.box('metal', (0.1, 0.6, 0.1), (x, G, z), bevel=0.0)
        house(b, c, 2.8, 1.6, 1.6, 2.2, 1.5, entrance=False)
    elif c == 'france':  # nuclear: hyperbolic cooling tower and domed reactor
        prof = [(G, 2.1), (G + 1.4, 1.65), (G + 3.4, 1.35), (G + 4.8, 1.42), (G + 5.6, 1.55)]
        b.lathe('white', prof + [(G + 5.6, 1.42), (G + 4.8, 1.3), (G + 3.4, 1.22), (G + 1.4, 1.52), (G, 1.96)], (-1.5, 0, -1.4), seg=24, axis='y')
        disc(b, 'tyre', -1.5, G + 5.0, -1.4, 1.28, 0.05)
        disc(b, 'white', -1.5, G + 5.4, -1.4, 0.9, 0.7, 0.5, seg=12)
        disc(b, 'concrete', 1.9, G, -1.2, 1.5, 2.6)
        dome(b, 'concrete', 1.9, G + 2.6, -1.2, 1.5, 1.2)
        b.box('accent', (0.12, 0.5, 1.2), (3.4, G + 1.6, -1.2), bevel=0.0)
        house(b, c, 0.8, 1.9, 4.4, 2.4, 1.7)
        pipes(b, [(0.6, G + 1.0, -1.2), (-0.1, G + 1.0, -1.3)], r=0.25)
    b.box('glow', (0.5, 0.2, 0.5), (3.1, G + 0.1, 3.1), bevel=0.05)
    fence(b, 7.3, 7.3)


# ---- barracks ----------------------------------------------------------------


def barracks(c, b):
    slab(b, 8.8, 6.6)
    if c == 'usa':  # two-storey brick barracks with verandas, a parade yard and a water tower
        walls(b, -0.5, -1.5, 6.6, 2.6, 2.5, mat='brick', cornice=False)
        for x in (-3.3, -1.9, 0.9, 2.3):
            for y in (0.4, 1.6):
                windows(b, '+z', x, G + y, -0.2, 1, 1, w=0.55, h=0.58, frame='white')
        for x in (-2.8, -1.4, 0.4, 1.8):
            windows(b, '-z', x, G + 1.5, -2.8, 1, 1, frame='white')
        door(b, -0.5, -0.2, w=0.8, h=1.15, canopy=False)
        windows(b, '+z', -0.5, G + 1.6, -0.2, 1, 1, w=0.75, h=0.58, frame='white')
        b.box('white', (6.8, 0.1, 0.75), (-0.5, G + 1.3, 0.15), bevel=0.0)
        for i in range(9):
            b.box('white', (0.09, 1.3, 0.09), (-3.8 + i * 0.825, G, 0.45), bevel=0.0)
        b.tube('white', [(-3.85, G + 1.7, 0.48), (2.85, G + 1.7, 0.48)], 0.035, seg=4)
        gable_roof(b, -0.5, G + 2.5, -1.5, 6.6, 2.6, 0.8, along='x', over=0.28)
        for x in (-2.4, 1.4):
            b.box('brick', (0.34, 0.8, 0.34), (x, G + 2.9, -1.9), bevel=0.0)
        b.box('accent', (1.3, 0.24, 0.08), (-0.5, G + 2.18, -0.16), bevel=0.0)
        road(b, -1.0, 1.9, 5.0, 2.1)
        for x in (-3.0, -2.0, -1.0, 0.0, 1.0):
            b.box('marking', (0.07, 0.02, 1.6), (x, G + 0.05, 1.9), bevel=0.0)
        for x in (-3.55, 1.65):
            lawn(b, x if x < 0 else 2.0, 1.9, 0.55 if x < 0 else 0.8, 2.1)
        for i in range(3):  # obstacle course
            z = 0.9 + i * 0.8
            for x in (2.7, 3.7):
                b.box('wood', (0.09, 0.3 + i * 0.14, 0.09), (x, G, z), bevel=0.0)
            b.box('wood', (1.1, 0.1, 0.1), (3.2, G + 0.3 + i * 0.14, z), bevel=0.0)
        for sx in (-1, 1):  # water tower
            for sz in (-1, 1):
                b.tube('metal', [(3.5 + sx * 0.42, G, -2.1 + sz * 0.42), (3.5 + sx * 0.28, G + 1.9, -2.1 + sz * 0.28)], 0.04, seg=4)
        disc(b, 'white', 3.5, G + 1.9, -2.1, 0.55, 0.75, seg=12)
        disc(b, 'roof', 3.5, G + 2.65, -2.1, 0.62, 0.3, 0.05, seg=12)
        b.box('accent', (0.5, 0.18, 0.03), (3.5, G + 2.18, -1.54), bevel=0.0)
        sandbags(b, [(-3.9, 3.0), (-2.4, 3.0)], rows=2)
    elif c == 'russia':  # long two-storey block with a guard box
        house(b, c, -0.5, -0.9, 7.4, 3.6, 2.9)
        walls(b, 3.5, 2.2, 1.1, 1.1, 1.8, mat='trim', plinth=False)
        flat_roof(b, 3.5, G + 1.8, 2.2, 1.3, 1.3)
        windows(b, '+z', 3.5, G + 0.9, 2.75, 1, 1)
        for i in range(5):
            b.box('red' if i % 2 else 'white', (0.35, 0.1, 0.1), (1.4 + i * 0.35, G + 0.9, 2.7), bevel=0.0)
        b.box('accent', (1.5, 0.3, 0.06), (-0.5, G + 1.5, 1.0), bevel=0.0)
    elif c == 'china':  # courtyard: main hall and two side wings
        house(b, c, 0, -1.8, 6.0, 2.2, 2.0)
        for s in (-1, 1):
            house(b, c, s * 3.2, 0.9, 1.6, 2.4, 1.4, entrance=False)
        b.box('concrete', (3.6, 0.1, 2.4), (0, G, 0.9), bevel=0.0)
        for x in (-1.2, 1.2):
            b.cyl('red', 0.26, 0.45, (x, G + 1.9, -0.6), seg=12, bevel=0.1)
        for x in (-2.2, 2.2):
            b.cyl('concrete', 0.25, 0.7, (x, G + 0.35, 2.7), seg=8)
        b.box('accent', (1.8, 0.35, 0.08), (0, G + 1.65, -0.62), bevel=0.0)
    elif c == 'uk':  # Nissen huts and a brick guardroom
        for x in (-2.9, -0.5):
            vault(b, 'roof', x, G, -0.6, 2.2, 5.0, 1.55, ends='metal')
            b.box('brick', (1.7, 1.2, 0.12), (x, G, 1.9), bevel=0.0)
            door(b, x, 1.96, w=0.6, h=1.0, canopy=False)
            for s in (-0.55, 0.55):
                windows(b, '+z', x + s, G + 0.55, 1.96, 1, 1, w=0.3, h=0.35, frame='white')
        house(b, c, 2.7, -0.4, 2.8, 3.4, 2.0)
        sandbags(b, [(1.3, 2.4), (4.1, 2.4)], rows=2)
        b.box('accent', (1.4, 0.3, 0.06), (2.7, G + 1.55, 1.32), bevel=0.0)
    elif c == 'germany':  # L-shaped modern accommodation with a bike shelter
        house(b, c, -1.0, -1.5, 6.4, 2.8, 2.7)
        house(b, c, 3.0, 0.1, 2.2, 4.6, 1.8, entrance=False)
        for x in (-3.6, -2.2, -0.8):
            b.box('metal', (0.1, 1.1, 0.1), (x, G, 1.4), bevel=0.0)
        b.box('trim', (3.4, 0.1, 1.6), (-2.2, G + 1.1, 1.6), bevel=0.0)
        for x in (-3.2, -2.5, -1.8, -1.1):
            b.tube('metal', [(x, G, 2.0), (x, G + 0.45, 1.9), (x, G + 0.45, 1.4), (x, G, 1.3)], 0.035, seg=4)
        b.box('accent', (6.5, 0.14, 0.1), (-1.0, G + 2.55, 0.02), bevel=0.0)
    else:  # france: caserne with an arched gate between two pavilions
        for s in (-1, 1):
            house(b, c, s * 2.9, -0.8, 2.6, 3.6, 2.6, entrance=False)
        walls(b, 0, -1.2, 3.2, 2.6, 2.2)
        mansard(b, 0, G + 2.2, -1.2, 3.2, 2.6, 0.8)
        arch = [(-0.8, G)] + [(-0.8 * math.cos(a), G + 1.0 + 0.6 * math.sin(a)) for a in [math.pi * i / 6 for i in range(7)]] + [(0.8, G)]
        b.skin('tyre', [(0.08, arch), (0.14, arch)])
        windows(b, '+z', 0, G + 1.75, 0.1, 3, 0.9, w=0.35, h=0.35, frame='white')
        b.box('accent', (1.9, 0.18, 0.1), (0, G + 1.62, 0.18), bevel=0.0)
        for s in (-1, 1):
            b.box('concrete', (0.35, 1.0, 0.35), (s * 1.1, G, 2.8), bevel=0.05)
    if c != 'usa':
        for x, z in ((3.6, -2.8), (4.0, -2.2)):
            drum(b, x, z, mat='trim')
    forecourt(b, c, 'barracks')
    lamp_post(b, 4.0, 2.8, h=1.9)


# ---- supply centres ----------------------------------------------------------


def supply(c, b):
    slab(b, 10, 7.6)
    if c == 'usa':  # distribution warehouse: open loading bays under a canopy, offices, containers
        walls(b, -2.0, -1.3, 5.4, 3.9, 2.3, cornice=False)
        for i in range(12):
            b.box('white', (0.06, 2.0, 0.05), (-4.65 + i * 0.482, G + 0.28, -3.26), bevel=0.0)
        for i, x in enumerate((-3.75, -2.0, -0.25)):
            b.box('tyre', (1.35, 1.35, 0.05), (x, G + 0.35, 0.66), bevel=0.0)
            for sx in (-1, 1):
                b.box('amber', (0.1, 1.45, 0.1), (x + sx * 0.72, G + 0.3, 0.7), bevel=0.0)
            if i == 1:
                for k in range(8):
                    b.box('metal', (1.35, 0.15, 0.06), (x, G + 0.35 + k * 0.17, 0.69), bevel=0.0)
            else:  # racking visible inside
                for k, (dx, y, m) in enumerate(((-0.35, 0.4, 'wood'), (0.3, 0.4, 'paint'), (-0.1, 0.9, 'wood'))):
                    b.box(m, (0.5, 0.42, 0.06), (x + dx, G + y, 0.7), bevel=0.0)
        b.box('concrete', (5.4, 0.34, 0.75), (-2.0, G, 1.0), bevel=0.02)
        b.box('roof', (5.7, 0.09, 1.1), (-2.0, G + 1.85, 1.15), bevel=0.0)
        for x in (-4.65, -2.9, -1.1, 0.65):
            b.tube('metal', [(x, G + 2.2, 0.68), (x, G + 1.92, 1.65)], 0.025, seg=3)
        gable_roof(b, -2.0, G + 2.3, -1.3, 5.4, 3.9, 0.7, along='x', over=0.22)
        for x in (-3.6, -2.0, -0.4):
            disc(b, 'metal', x, G + 2.85, -1.9, 0.2, 0.25, seg=10)
            disc(b, 'trim', x, G + 3.1, -1.9, 0.28, 0.1, 0.1, seg=10)
        b.box('accent', (2.6, 0.26, 0.07), (-2.0, G + 2.02, 0.67), bevel=0.0)
        for x, y, z, m in ((2.2, 0, -1.9, 'paint'), (3.45, 0, -1.9, 'red'), (2.8, 1.05, -1.9, 'camo'), (4.4, 0, 0.0, 'white')):
            container(b, x, G + y, z, m)
        gantry(b, 3.3, 0.0, 3.4 - 1.9, 2.2)
        crate(b, 3.3, 0.0, 0.7)
        road(b, 2.9, 2.5, 3.0, 1.8)
    elif c == 'russia':  # twin vaulted depots with a gantry hoist
        for x in (-3.0, -0.2):
            vault(b, 'roof', x, G, -0.7, 2.7, 5.6, 2.2)
            roll_door(b, x, 2.1, 1.5, 1.3)
        for x in (2.0, 4.6):
            b.box('amber', (0.22, 3.2, 0.22), (x, G, 0.0), bevel=0.0)
        b.box('amber', (2.9, 0.28, 0.3), (3.3, G + 3.2, 0.0), bevel=0.02)
        b.tube('metal', [(3.1, G + 3.2, 0), (3.1, G + 1.9, 0)], 0.025, seg=4)
        crate(b, 3.1, 0, 0.9, y=G + 1.2)
        for i in range(4):
            crate(b, 2.4 + (i % 2) * 0.9, -2.4 + (i // 2) * 0.9, 0.75)
        b.box('accent', (1.4, 0.25, 0.06), (-1.6, G + 1.9, 2.14), bevel=0.0)
    elif c == 'china':  # tiled warehouse with sacks under an open canopy
        house(b, c, -2.1, -1.2, 4.6, 3.8, 2.4)
        for x in (1.4, 4.2):
            for z in (-2.6, 1.0):
                b.cyl('red', 0.12, 2.0, (x, G + 1.0, z), seg=8)
        china_roof(b, 2.8, G + 2.0, -0.8, 2.8, 3.6, 0.7)
        sandbags(b, [(1.8, -1.8), (3.8, -1.8)], rows=4)
        sandbags(b, [(1.8, -0.8), (3.8, -0.8)], rows=3)
        for x in (1.6, 2.5, 3.4):
            drum(b, x, 0.3, mat='paint', r=0.3, h=0.8)
        b.box('accent', (1.8, 0.28, 0.08), (-2.1, G + 2.0, 0.74), bevel=0.0)
    elif c == 'uk':  # sawtooth brick depot
        walls(b, -1.8, -0.9, 5.6, 4.8, 2.4, mat='brick', cornice=False)
        for i in range(3):
            x = -3.67 + i * 1.87
            b.hexa('roof', [(x - 0.93, G + 2.4, -3.3), (x + 0.93, G + 2.4, -3.3), (x + 0.93, G + 2.4, 1.5), (x - 0.93, G + 2.4, 1.5)],
                   [(x - 0.93, G + 3.4, -3.3), (x - 0.8, G + 3.4, -3.3), (x - 0.8, G + 3.4, 1.5), (x - 0.93, G + 3.4, 1.5)])
            b.box('glass', (0.04, 0.7, 4.4), (x - 0.95, G + 2.55, -0.9), bevel=0.0)
        for x in (-3.4, -0.4):
            roll_door(b, x, 1.5, 1.7, 1.6)
        for i in range(6):
            crate(b, 2.4 + (i % 3) * 0.8, 0.4 + (i // 3) * 0.9, 0.7)
        for z in (-2.6, -1.9, -1.2):
            drum(b, 3.9, z, mat='paint', r=0.32, h=0.85)
        b.box('accent', (2.0, 0.28, 0.08), (-1.9, G + 2.1, 1.54), bevel=0.0)
    elif c == 'germany':  # high-bay logistics hall with a loading dock
        walls(b, -1.6, -1.2, 5.8, 4.2, 3.4, mat='wall', cornice=False)
        for i in range(12):
            b.box('trim', (0.05, 3.1, 0.03), (-4.25 + i * 0.48, G + 0.3, 0.91), bevel=0.0)
        b.box('trim', (6.1, 0.18, 4.5), (-1.6, G + 3.4, -1.2), bevel=0.0)
        b.box('glass', (5.2, 0.4, 0.05), (-1.6, G + 2.7, 0.93), bevel=0.0)
        b.box('concrete', (5.8, 0.55, 1.0), (-1.6, G, 1.4), bevel=0.03)
        for x in (-3.4, -1.6, 0.2):
            roll_door(b, x, 0.9, 1.3, 1.5, y=G + 0.55)
        for i, m in enumerate(('paint', 'white', 'camo')):
            container(b, 2.25 + i * 1.12, G, -1.4, m)
        container(b, 3.0, G + 1.05, -1.4, 'paint')
        b.box('accent', (3.0, 0.3, 0.06), (-1.6, G + 3.15, 0.94), bevel=0.0)
    else:  # france: stone market hall with arched bays
        walls(b, -1.8, -1.0, 5.6, 4.6, 2.4)
        mansard(b, -1.8, G + 2.4, -1.0, 5.6, 4.6, 1.1)
        for x in (-3.6, -1.8, 0.0):
            arch = [(x - 0.65, G)] + [(x - 0.65 * math.cos(a), G + 1.2 + 0.55 * math.sin(a)) for a in [math.pi * i / 6 for i in range(7)]] + [(x + 0.65, G)]
            b.skin('wood', [(1.3, arch), (1.36, arch)])
        for i in range(5):
            b.cyl('wood', 0.38, 0.8, (2.4 + (i % 2) * 0.9, G + 0.4, -2.4 + i * 0.75), seg=12, bevel=0.1)
        for i in range(4):
            crate(b, 3.8, -1.8 + i * 0.8, 0.65)
        b.box('accent', (2.4, 0.22, 0.08), (-1.8, G + 2.05, 1.36), bevel=0.0)
    pad_lines(b, 2.9, 2.5, 3.0, 1.8)
    forecourt(b, c, 'supply')


# ---- oil derricks (pumpjacks) -------------------------------------------------


def derrick(c, b):
    slab(b, 6.8, 6.8, mat='asphalt')
    post = {'usa': (0.7, 0.2), 'russia': (1.1, 0.35), 'china': (0.9, 0.15), 'uk': (0.55, 0.15), 'germany': (0.35, 0.3), 'france': (0.8, 0.1)}[c]
    wx, wt = post
    m = {'usa': 'metal', 'russia': 'trim', 'china': 'red', 'uk': 'metal', 'germany': 'white', 'france': 'trim'}[c]
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.tube(m, [(sx * wx, G, sz * 1.1), (sx * wt, G + 4.7, sz * 0.12)], 0.14, seg=6)
        b.tube(m, [(sx * wx * 0.7, G + 1.8, -0.75), (sx * wx * 0.7, G + 1.8, 0.75)], 0.07, seg=5)
    b.box('dark', (1.4, 0.8, 1.0), (0, G, -2.5), bevel=0.15)  # gearbox
    for sx in (-1, 1):
        b.cyl('metal', 0.75, 0.22, (sx * 0.82, G + 1.0, -2.3), axis='x', seg=18)
        b.box('amber', (0.24, 0.5, 0.5), (sx * 0.83, G + 0.35, -2.1), bevel=0.05)
    b.cyl('tyre', 0.07, 3.6, (0, G + 1.8, 2.75), seg=6)  # polished rod
    disc(b, 'metal', 0, G, 2.75, 0.3, 0.6)
    # storage in the country's own shape
    if c == 'russia':
        for x in (-2.4, 2.4):
            disc(b, 'trim', x, G, -2.2, 0.12, 1.0)
            dome(b, 'wall', x, G + 1.55, -2.2, 0.85, 0.85)
            b.lathe('wall', [(G + 0.7, 0.02), (G + 0.9, 0.7), (G + 1.56, 0.85), (G + 1.56, 0.02)], (x, 0, -2.2), seg=18, axis='y')
    elif c == 'china':
        for z in (-2.2, 0.0):
            disc(b, 'white', -2.4, G, z, 0.85, 2.0)
            disc(b, 'red', -2.4, G + 1.4, z, 0.87, 0.3)
    elif c == 'germany':
        for x in (-2.5, -1.5):
            disc(b, 'white', x, G, -2.3, 0.45, 3.0)
            dome(b, 'white', x, G + 3.0, -2.3, 0.45, 0.3)
    elif c == 'france':
        b.cyl('white', 0.8, 2.6, (-2.4, G + 1.0, -1.2), axis='z', seg=18, bevel=0.25)
        for z in (-2.0, -0.4):
            b.box('concrete', (1.2, 0.4, 0.3), (-2.4, G, z), bevel=0.0)
    elif c == 'uk':
        walls(b, -2.4, -2.0, 1.6, 2.0, 1.4, mat='brick', cornice=False)
        gable_roof(b, -2.4, G + 1.4, -2.0, 1.6, 2.0, 0.5)
        disc(b, 'metal', -2.4, G, 0.2, 0.8, 1.7)
    else:
        for z in (-2.3, -0.4):
            disc(b, 'paint', -2.4, G, z, 0.85, 2.1)
            disc(b, 'metal', -2.4, G + 2.1, z, 0.88, 0.1)
    b.box('accent', (0.3, 0.16, 5.0), (-3.2, G, 0), bevel=0.0)
    pipes(b, [(-1.6, G + 0.3, -0.6), (-0.6, G + 0.3, 1.6), (0, G + 0.3, 2.5)], r=0.12)
    fence(b, 6.6, 6.6)

    beam = Part('beam', origin=(0, 5.2, 0))
    beam.box('accent', (0.42, 0.45, 5.2), (0, 5.0, 0), bevel=0.05)
    head = [(2.35, 4.4), (2.9, 4.2), (3.05, 4.9), (2.95, 5.55), (2.5, 5.75), (2.35, 5.4)]
    beam.prism(m, head, 0.55, bevel=0.04)
    beam.box('dark', (0.9, 0.9, 0.8), (0, 4.65, -2.6), bevel=0.15)
    beam.cyl('metal', 0.2, 1.0, (0, 5.0, 0), axis='x', seg=10)
    return [beam]


# ---- war factories -----------------------------------------------------------


def factory(c, b):
    slab(b, 12.2, 9.9)
    pad_lines(b, 0, 3.9, 5.6, 1.9)
    front = 2.8
    if c == 'usa':  # framed assembly hall: open door on the line, clerestory, roof monitor, glazed office
        walls(b, -1.2, -1.1, 7.8, 7.2, 3.1, cornice=False)
        for x in (-5.05, -3.75, 1.35, 2.65):
            b.box('white', (0.24, 3.2, 0.24), (x, G, 2.55), bevel=0.02)
        for x in (-4.4, 2.0):
            b.box('glass', (0.95, 0.5, 0.05), (x, G + 2.25, 2.52), bevel=0.0)
            b.box('glass', (0.95, 0.5, 0.05), (x, G + 1.0, 2.52), bevel=0.0)
        b.box('tyre', (4.5, 2.45, 0.05), (-1.2, G, 2.52), bevel=0.0)
        for k in range(3):  # door rolled up
            b.box('metal', (4.5, 0.16, 0.12), (-1.2, G + 2.45 + k * 0.17, 2.56), bevel=0.0)
        for sx in (-1, 1):
            b.box('amber', (0.16, 2.5, 0.16), (-1.2 + sx * 2.33, G, 2.58), bevel=0.0)
        gantry(b, -1.2, 3.0, 3.9, 2.15)
        hull_in_build(b, -1.2, 3.0)
        for x in (-5.12, 2.72):
            for z in (-3.6, -2.0, -0.4, 1.2):
                b.box('glass', (0.05, 0.55, 1.0), (x, G + 2.2, z), bevel=0.0)
                b.box('white', (0.14, 3.1, 0.18), (x, G, z - 0.8), bevel=0.0)
        gable_roof(b, -1.2, G + 3.1, -1.1, 7.8, 7.2, 1.15, over=0.25)
        walls(b, -1.2, -1.4, 2.2, 4.8, 0.55, y=G + 3.95, plinth=False, cornice=False)
        for sx in (-1, 1):
            b.box('glass', (0.05, 0.3, 4.4), (-1.2 + sx * 1.11, G + 4.1, -1.4), bevel=0.0)
        gable_roof(b, -1.2, G + 4.5, -1.4, 2.2, 4.8, 0.4, over=0.18)
        b.box('accent', (3.2, 0.34, 0.08), (-1.2, G + 3.14, 2.58), bevel=0.0)
        walls(b, 4.35, -1.7, 2.6, 4.0, 2.2, cornice=False)  # offices
        for y in (0.35, 1.35):
            b.box('glass', (2.3, 0.62, 0.05), (4.35, G + y, 0.32), bevel=0.0)
            b.box('glass', (0.05, 0.62, 3.6), (5.67, G + y, -1.7), bevel=0.0)
            for i in range(4):
                b.box('white', (0.06, 0.64, 0.07), (3.45 + i * 0.6, G + y, 0.34), bevel=0.0)
        flat_roof(b, 4.35, G + 2.2, -1.7, 2.75, 4.15)
        for z in (-2.7, -1.0):
            ac_unit(b, 4.35, G + 2.28, z)
        for z in (-4.1, -3.3):  # exhaust stacks
            disc(b, 'metal', 3.4, G, z, 0.25, 4.3, 0.2, seg=10)
            disc(b, 'red', 3.4, G + 3.9, z, 0.24, 0.2, seg=10)
        pipes(b, [(3.4, G + 1.0, -4.1), (2.8, G + 1.0, -4.1), (2.8, G + 2.6, -4.1)], r=0.11)
    elif c == 'russia':  # sawtooth heavy works with chimneys
        walls(b, -1.0, -1.0, 8.8, 7.6, 3.4, mat='brick', cornice=False)
        for i in range(4):
            z = -3.85 + i * 1.9
            b.prism('roof', [(z - 0.95, G + 3.4), (z + 0.95, G + 3.4), (z + 0.95, G + 4.8), (z + 0.8, G + 4.8)], 8.8, x=-1.0, bevel=0.0)
            b.box('glass', (8.4, 1.0, 0.04), (-1.0, G + 3.55, z + 0.97), bevel=0.0)
        roll_door(b, -1.0, front, 4.6, 2.8)
        for i in range(9):
            b.box('concrete', (0.3, 3.4, 0.2), (-5.3 + i * 1.075, G, 2.85), bevel=0.0) if abs(-5.3 + i * 1.075 + 1.0) > 2.7 else None
        for z in (-3.4, -1.2):
            striped_stack(b, 5.0, z, 0.55, 6.8)
        b.box('accent', (4.8, 0.3, 0.08), (-1.0, G + 3.0, 2.86), bevel=0.0)
    elif c == 'china':  # double-eaved great hall
        walls(b, -0.6, -1.0, 9.2, 7.0, 3.2, cornice=False)
        for i in range(9):
            x = -5.2 + i * 1.15
            if abs(x + 0.6) > 2.6:
                b.cyl('red', 0.18, 3.2, (x, G + 1.6, 2.75), seg=10)
        china_roof(b, -0.6, G + 3.2, -1.0, 9.2, 7.0, 1.0)
        walls(b, -0.6, -1.0, 6.0, 4.2, 1.1, y=G + 4.1, plinth=False, cornice=False)
        china_roof(b, -0.6, G + 5.2, -1.0, 6.4, 4.4, 1.1)
        roll_door(b, -0.6, 2.5, 4.4, 2.7)
        house(b, c, 4.9, -2.6, 1.8, 3.0, 2.0, entrance=False)
        b.box('accent', (3.0, 0.35, 0.1), (-0.6, G + 2.85, 2.62), bevel=0.0)
    elif c == 'uk':  # twin arched sheds with a brick front
        for x in (-3.2, 1.2):
            vault(b, 'roof', x, G + 2.0, -1.0, 4.4, 7.6, 2.2, ends='metal')
            walls(b, x, -1.0, 4.4, 7.6, 2.0, mat='brick', cornice=False)
            roll_door(b, x, front, 2.9, 2.2)
            b.box('brick', (2.2, 1.1, 0.2), (x, G + 2.3, 2.75), bevel=0.02)
            windows(b, '+z', x, G + 2.5, 2.86, 2, 0.9, w=0.55, h=0.55, frame='white')
        chimney(b, 4.6, G, -3.6, 5.4)
        house(b, c, 4.8, -0.8, 2.2, 3.6, 2.0, entrance=False)
        b.box('accent', (8.8, 0.25, 0.1), (-1.0, G + 2.15, 2.86), bevel=0.0)
    elif c == 'germany':  # glass-fronted precision plant
        walls(b, -1.2, -1.2, 8.6, 7.2, 4.0, cornice=False)
        b.box('trim', (9.0, 0.3, 7.6), (-1.2, G + 4.0, -1.2), bevel=0.0)
        for i in range(8):
            x = -5.1 + i * 1.11
            if abs(x + 1.2) > 2.5:
                b.box('glass', (0.9, 3.4, 0.05), (x, G + 0.35, 2.42), bevel=0.0)
        roll_door(b, -1.2, 2.4, 4.4, 3.0)
        for i in range(4):
            gable_roof(b, -4.2 + i * 2.0, G + 4.3, -1.2, 1.2, 6.0, 0.55, mat='glass')
        house(b, c, 4.7, -2.4, 2.4, 3.4, 2.6, entrance=False)
        b.box('accent', (9.05, 0.22, 7.65), (-1.2, G + 3.7, -1.2), bevel=0.0)
    else:  # france: riveted iron-and-glass arch (Eiffel-style engineering)
        vault(b, 'glass', -1.0, G + 1.4, -1.0, 8.4, 7.4, 3.6, ends='metal')
        for s in (-1, 1):
            walls(b, -1.0 + s * 3.7, -1.0, 1.0, 7.6, 1.7, cornice=True)
        ring = [(-1.0 + 4.2 * math.cos(a), G + 1.4 + 3.6 * math.sin(a)) for a in [math.pi * i / 10 for i in range(11)]]
        b.skin('wall', [(2.55, [(-5.2, G)] + ring[::-1] + [(3.2, G)]), (2.75, [(-5.2, G)] + ring[::-1] + [(3.2, G)])])
        roll_door(b, -1.0, front - 0.03, 4.4, 2.8)
        b.cyl('glass', 0.7, 0.06, (-1.0, G + 3.9, 2.78), axis='z', seg=20)
        house(b, c, 4.8, -1.8, 2.2, 4.0, 2.0, entrance=False)
        b.box('accent', (5.0, 0.28, 0.08), (-1.0, G + 3.02, 2.82), bevel=0.0)
    for x, z in ((4.6, 2.2), (5.4, 1.4)):
        drum(b, x, z, mat='paint', r=0.35, h=0.9)
    if c == 'usa':
        pallet(b, 3.5, 2.3, 2, 'paint')
        hedge(b, -5.4, -4.6, 2.2, -4.6)
        road(b, -1.2, 3.85, 5.2, 2.1)
    else:
        forecourt(b, c, 'factory')
    crate(b, 4.4, 3.4, 0.9)
    lamp_post(b, 5.7, 4.4)


# ---- fixed gun turrets -------------------------------------------------------


def turret(c, b):
    bunker_base(b, c)
    t = Part('turret', origin=(0, 2.1, 0))
    y = 2.0
    if c == 'usa':  # angular remote turret with a long smoothbore
        t.loft('paint', [(-1.0, -1.3), (1.0, -1.3), (1.1, 0.4), (0.4, 1.2), (-0.4, 1.2), (-1.1, 0.4)], y,
               [(-0.85, -1.2), (0.85, -1.2), (0.9, 0.2), (0.35, 0.7), (-0.35, 0.7), (-0.9, 0.2)], y + 0.9, bevel=0.05)
        t.box('dark', (0.45, 0.35, 0.5), (0.5, y + 0.9, -0.2), bevel=0.06)
        gun(t, y + 0.45, 0.8, 3.7, 0.12, evac=2.3)
        L = 3.8
    elif c == 'russia':  # old cast turret buried to its ring
        dome(t, 'paint', 0, y, -0.15, 1.35, 0.95, seg=18)
        disc(t, 'paint', 0.4, y + 0.75, -0.5, 0.38, 0.28)
        t.box('paint', (0.7, 0.55, 0.6), (0, y + 0.2, 0.95), bevel=0.2)
        gun(t, y + 0.48, 1.1, 3.8, 0.11, brake=True)
        L = 3.95
    elif c == 'china':  # welded box with spaced arrow armour
        t.loft('paint', [(-0.95, -1.35), (0.95, -1.35), (1.15, 0.2), (0.25, 1.3), (-0.25, 1.3), (-1.15, 0.2)], y,
               [(-0.9, -1.3), (0.9, -1.3), (0.8, 0.0), (0.22, 0.75), (-0.22, 0.75), (-0.8, 0.0)], y + 0.8, bevel=0.03)
        for s in (-1, 1):
            smoke_pots(t, s, 1.0, y + 0.55, -0.4, n=3)
        gun(t, y + 0.42, 0.9, 3.9, 0.11, evac=2.4)
        L = 4.0
    elif c == 'uk':  # naval-style twin autocannon in a rounded gunhouse
        t.prism('paint', [(-1.2, y), (0.9, y), (1.0, y + 0.45), (0.4, y + 1.05), (-1.2, y + 1.05)], 2.1, bevel=0.2)
        for s in (-0.35, 0.35):
            gun(t, y + 0.55, 0.8, 3.3, 0.085, x=s, sleeves=2)
        L = 3.4
    elif c == 'germany':  # long, low, sharply angled schmalturm
        t.loft('paint', [(-0.9, -1.4), (0.9, -1.4), (1.05, 0.3), (0.55, 1.1), (-0.55, 1.1), (-1.05, 0.3)], y,
               [(-0.7, -1.25), (0.7, -1.25), (0.75, 0.1), (0.4, 0.55), (-0.4, 0.55), (-0.75, 0.1)], y + 0.85, bevel=0.02)
        t.cyl('paint', 0.35, 0.5, (0, y + 0.42, 1.0), axis='x', seg=14)
        gun(t, y + 0.42, 1.0, 4.4, 0.1, brake=True)
        L = 4.55
    else:  # france: rounded steel cloche with a stubby heavy gun
        dome(t, 'metal', 0, y - 0.1, 0, 1.35, 1.15, seg=20)
        disc(t, 'paint', 0, y - 0.12, 0, 1.45, 0.2)
        for s in (-0.22, 0.22):
            gun(t, y + 0.45, 1.0, 3.0, 0.1, x=s, sleeves=1)
        L = 3.1
    t.box('accent', (1.1, 0.04, 0.6), (0, y + (1.02 if c != 'france' else 1.04), -0.6), bevel=0.0)
    return [t], (0, y + 0.45, L)


# ---- artillery emplacements ----------------------------------------------------


def howitzer(c, b):
    disc(b, 'concrete', 0, G, 0, 2.5, 0.35, seg=20)
    ring = [(2.65 * math.sin(math.radians(a)), 2.65 * math.cos(math.radians(a))) for a in range(40, 321, 28)]
    if c == 'germany':
        for (x0, z0), (x1, z1) in zip(ring, ring[1:]):
            mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
            with b.rot((mx, G, mz), yaw=math.degrees(math.atan2(x1 - x0, z1 - z0))):
                b.box('concrete', (0.35, 1.0, 1.3), (mx, G, mz), bevel=0.08)
    elif c == 'china':
        for x, z in ring:
            disc(b, 'wall', x, G, z, 0.55, 0.85, 0.45, seg=8)
            disc(b, 'roof', x, G + 0.85, z, 0.5, 0.15, 0.2, seg=8)
    else:
        sandbags(b, ring, rows={'usa': 4, 'russia': 3, 'uk': 3, 'france': 2}[c])
        if c == 'france':
            for x, z in ring[::2]:
                disc(b, 'wood', x * 1.04, G, z * 1.04, 0.3, 0.95, seg=10)
        if c == 'russia':
            for x, z in ring[1::3]:
                b.box('wood', (0.2, 1.2, 0.2), (x * 1.08, G, z * 1.08), bevel=0.0)
    for i in range(4):
        b.cyl('paint', 0.14, 0.7, (-1.9 + i * 0.36, G + 0.7, -1.6), seg=8)
        b.cyl('amber', 0.145, 0.1, (-1.9 + i * 0.36, G + 0.95, -1.6), seg=8)
    crate(b, 1.8, -1.6, 0.7, y=G + 0.35)

    t = Part('turret', origin=(0, 1.2, 0))
    disc(t, 'metal', 0, G + 0.35, 0, 1.15, 0.3)
    shape = {'usa': (0.3, 1.2, 38, 0.2, True), 'russia': (0.75, 1.1, 30, 0.17, False), 'china': (0.5, 1.0, 42, 0.18, True),
             'uk': (0.9, 0.9, 40, 0.16, True), 'germany': (1.0, 1.3, 34, 0.2, True), 'france': (0.35, 0.8, 45, 0.19, False)}[c]
    sh_h, sh_w, pitch, r, brake = shape
    for s in (-1, 1):
        t.box('paint', (0.28, 1.0, 1.4), (s * 0.55, G + 0.65, -0.2), bevel=0.08)
        t.tube('paint', [(s * 0.5, G + 0.8, -0.6), (s * 1.2, G + 0.45, -2.0)], 0.13, seg=8)
        t.box('paint', (sh_w * 0.8, sh_h, 0.1), (s * (0.35 + sh_w * 0.4), G + 1.1, 0.55), bevel=0.02)
        t.box('accent', (0.3, 0.04, 0.8), (s * 0.55, G + 1.66, -0.2), bevel=0.0)
    if c == 'germany':
        t.box('paint', (2.4, 0.1, 1.6), (0, G + 2.3, -0.1), bevel=0.0)
        for s in (-1, 1):
            t.box('paint', (0.1, 0.7, 0.1), (s * 1.1, G + 1.65, 0.5), bevel=0.0)
    py = G + 1.5
    length = 4.2 if c in ('germany', 'russia') else 3.6
    with t.rot((0, py, 0), pitch=pitch):
        t.box('paint', (0.55, 0.45, 1.5), (0, py - 0.22, 0.1), bevel=0.1)
        gun(t, py, 0.6, length, r, brake=brake, sleeves=2)
        t.box('metal', (0.5, 0.5, 0.45), (0, py - 0.25, -0.85), bevel=0.06)
    a = math.radians(pitch)
    return [t], (0, py + length * math.sin(a), length * math.cos(a))


# ---- SAM sites ---------------------------------------------------------------


def sam(c, b):
    bunker_base(b, c, r=1.6, h=0.9)
    t = Part('turret', origin=(0, 1.6, 0))
    y = G + 1.1
    disc(t, 'metal', 0, y - 0.2, 0, 0.9, 0.3)
    t.box('paint', (0.9, 0.9, 0.9), (0, y, -0.1), bevel=0.12)
    py = y + 1.0
    layout = {'usa': 'box6', 'russia': 'rail4', 'china': 'tube6', 'uk': 'rail4v', 'germany': 'box4', 'france': 'tube2'}[c]
    with t.rot((0, py, 0), pitch=28):
        if layout == 'box6':
            for x in (-0.72, 0, 0.72):
                for dy in (0.0, 0.62):
                    t.box('paint', (0.62, 0.55, 2.7), (x, py - 0.2 + dy, 0.1), bevel=0.05)
                    t.box('marking', (0.42, 0.38, 0.03), (x, py - 0.12 + dy, 1.47), bevel=0.0)
            t.box('accent', (2.1, 0.03, 0.4), (0, py + 0.98, -0.6), bevel=0.0)
        elif layout in ('rail4', 'rail4v'):
            for x in (-1.2, -0.65, 0.65, 1.2):
                dy = 0.0 if layout == 'rail4' else (0.35 if abs(x) < 1 else -0.15)
                t.box('metal', (0.16, 0.12, 2.2), (x, py - 0.12 + dy, 0), bevel=0.0)
                missile(t, x, py + 0.16 + dy, 0.2, 2.8, 0.15)
            t.box('paint', (2.7, 0.22, 0.4), (0, py - 0.36, -0.3), bevel=0.05)
            t.box('accent', (0.9, 0.03, 0.4), (0, py - 0.12, -0.3), bevel=0.0)
        elif layout == 'tube6':
            for s in (-1, 1):
                for dy in (-0.1, 0.35, 0.8):
                    t.cyl('paint', 0.2, 2.8, (s * 0.8, py + dy, 0.1), axis='z', seg=12, bevel=0.03)
                    t.cyl('red', 0.14, 0.04, (s * 0.8, py + dy, 1.52), axis='z', seg=10)
                t.box('accent', (0.44, 0.03, 0.4), (s * 0.8, py + 1.01, -0.6), bevel=0.0)
        elif layout == 'box4':
            for x in (-0.45, 0.45):
                for dy in (-0.1, 0.75):
                    t.box('paint', (0.78, 0.76, 3.0), (x, py + dy - 0.1, 0.2), bevel=0.1)
                    for dz in (-0.8, 0.4, 1.5):
                        t.box('dark', (0.8, 0.78, 0.07), (x, py + dy - 0.11, dz), bevel=0.0)
                    t.cyl('marking', 0.28, 0.04, (x, py + dy + 0.28, 1.72), axis='z', seg=14)
            t.box('accent', (1.4, 0.03, 0.4), (0, py + 1.42, -0.5), bevel=0.0)
        else:
            for s in (-1, 1):
                for dy in (0.0, 0.42):
                    t.cyl('paint', 0.18, 2.2, (s * 0.68, py + dy, 0.2), axis='z', seg=12, bevel=0.02)
                    dome(t, 'glass', s * 0.68, py + dy - 0.1, 1.3, 0.14, 0.14, seg=8)
                t.box('accent', (0.4, 0.03, 0.4), (s * 0.68, py + 0.61, -0.4), bevel=0.0)
    if c in ('usa', 'germany'):
        t.tube('metal', [(0, y + 0.8, -0.5), (0, py + 1.0, -0.9)], 0.08, seg=6)
        t.box('white', (0.5, 0.7, 0.1), (0, py + 0.9 if c == 'germany' else py + 0.95, -0.9), bevel=0.02)
    if c in ('russia', 'china'):
        t.tube('metal', [(0, y + 0.8, -0.5), (0, y + 1.6, -0.8)], 0.08, seg=6)
        dish(t, 0, y + 1.9, -0.8, 0.55, pitch=15)
    if c in ('uk', 'france'):
        t.cyl('glass', 0.28, 0.3, (0, y + 1.1, 0.35), axis='z', seg=12)
    return [t], (0, py + 1.0, 1.4)


# ---- tech centres ------------------------------------------------------------


def tech(c, b):
    slab(b, 10.6, 9.1)
    if c == 'usa':  # research lab with a radome on a plinth
        house(b, c, -2.2, 1.0, 5.4, 4.2, 2.6)
        walls(b, 2.8, -1.4, 3.6, 3.6, 2.0)
        windows(b, '+z', 2.8, G + 0.8, 0.4, 3, 1.0)
        disc(b, 'concrete', 2.8, G + 2.0, -1.4, 1.5, 0.35)
        dome(b, 'white', 2.8, G + 2.3, -1.4, 1.8, 2.1, seg=14)
        dish(b, -3.4, G + 2.45, -2.8, 1.1, pitch=40, yaw=-25)
        walls(b, -3.4, -2.8, 2.4, 2.2, 1.6)
    elif c == 'russia':  # institute with a big tilted phased-array radar
        house(b, c, -1.8, 1.2, 5.8, 3.8, 3.0)
        walls(b, 2.8, -1.8, 3.6, 3.2, 1.2, mat='concrete')
        with b.rot((2.8, G + 3.1, -1.8), pitch=-18):
            b.box('trim', (3.6, 3.4, 0.7), (2.8, G + 1.4, -1.8), bevel=0.2)
            b.box('white', (3.0, 2.9, 0.06), (2.8, G + 1.65, -1.42), bevel=0.0)
            for i in range(5):
                b.box('metal', (3.0, 0.04, 0.07), (2.8, G + 1.9 + i * 0.55, -1.4), bevel=0.0)
        lattice(b, -3.8, -2.6, G, G + 6.0, 0.7, 0.15)
        b.box('red', (0.3, 0.3, 0.3), (-3.8, G + 6.0, -2.6), bevel=0.08)
    elif c == 'china':  # observatory pagoda
        house(b, c, -2.0, 1.2, 5.0, 3.6, 2.2)
        y = G
        for i, w in enumerate((3.2, 2.6, 2.0)):
            walls(b, 2.8, -1.4, w, w, 1.5, y=y, plinth=i == 0, cornice=False)
            windows(b, '+z', 2.8, y + 0.4, -1.4 + w / 2, 2, w * 0.4, frame='amber')
            china_roof(b, 2.8, y + 1.5, -1.4, w, w, 0.55)
            y += 2.0
        dish(b, 2.8, y + 0.9, -1.4, 0.9, pitch=45)
        dish(b, -3.4, G + 1.6, -2.4, 1.4, pitch=35, yaw=-30)
    elif c == 'uk':  # country-house codebreaking station with huts and aerials
        house(b, c, -1.6, 0.8, 5.8, 3.6, 2.8)
        for x in (1.4, 3.8):
            vault(b, 'roof', x, G, -2.2, 1.9, 3.6, 1.2, ends='metal')
        for x in (-4.4, 4.4):
            lattice(b, x, -3.6, G, G + 6.5, 0.45, 0.1, levels=6)
        b.tube('tyre', [(-4.4, G + 6.5, -3.6), (0, G + 5.6, -3.6), (4.4, G + 6.5, -3.6)], 0.02, seg=3)
        dome(b, 'white', 3.4, G, 1.8, 1.2, 1.4, seg=12)
    elif c == 'germany':  # glass cube lab and a radar tower
        walls(b, -2.0, 0.8, 4.8, 4.4, 3.4, mat='wall', cornice=False)
        for f in range(3):
            for face, dx, dz in (('+z', 0, 2.2), ('-x', -2.4, 0), ('+x', 2.4, 0)):
                sz = (4.5, 0.85, 0.05) if face == '+z' else (0.05, 0.85, 4.1)
                b.box('glass', sz, (-2.0 + dx, G + 0.25 + f * 1.1, 0.8 + dz), bevel=0.0)
        b.box('trim', (5.2, 0.22, 4.8), (-2.0, G + 3.4, 0.8), bevel=0.0)
        disc(b, 'concrete', 3.0, G, -1.8, 0.8, 4.6, 0.6, seg=16)
        disc(b, 'trim', 3.0, G + 4.6, -1.8, 1.2, 0.3)
        dome(b, 'white', 3.0, G + 4.9, -1.8, 1.15, 1.3, seg=14)
        for x in (-3.2, -1.2):
            dish(b, x, G + 4.3, 0.2, 0.7, pitch=40)
        house(b, c, 1.8, 2.4, 2.8, 2.4, 1.6, entrance=False)
    else:  # france: academy with an observatory dome
        house(b, c, -2.2, 1.0, 5.0, 3.8, 2.6)
        disc(b, 'wall', 2.6, G, -1.2, 2.0, 3.0, seg=16)
        disc(b, 'concrete', 2.6, G + 3.0, -1.2, 2.2, 0.3)
        dome(b, 'roof', 2.6, G + 3.3, -1.2, 1.95, 1.8, seg=20)
        b.box('tyre', (0.5, 0.1, 2.2), (2.6, G + 4.9, -0.7), bevel=0.0)
        for k in range(5):
            a = math.radians(-80 + k * 40)
            b.box('glass', (0.45, 1.2, 0.45), (2.6 + 1.85 * math.sin(a), G + 1.0, -1.2 + 1.85 * math.cos(a)), bevel=0.05)
        lattice(b, -3.8, -2.8, G, G + 5.5, 0.6, 0.1)
    b.box('accent', (2.0, 0.28, 0.08), (-2.0, G + 2.1 if c in ('usa', 'france') else G + 1.9, 3.14), bevel=0.0) if c != 'germany' else \
        b.box('accent', (4.9, 0.18, 0.1), (-2.0, G + 3.15, 3.04), bevel=0.0)
    b.box('glow', (0.4, 0.4, 0.4), (4.6, G + 0.6, 3.8), bevel=0.1)
    b.box('metal', (0.2, 0.6, 0.2), (4.6, G, 3.8), bevel=0.0)
    forecourt(b, c, 'tech')


# ---- airfields ----------------------------------------------------------------


def airfield(c, b):
    slab(b, 29.8, 15.8, mat='concrete')
    y = G + 0.04
    b.box('asphalt', (25, 0.03, 6.4), (-1.5, y, -4.2), bevel=0.0)
    for i in range(12):
        b.box('marking', (1.2, 0.015, 0.18), (-12.5 + i * 2.0, y + 0.03, -4.2), bevel=0.0)
    for x in (-13.2, 10.2):
        for k in range(5):
            b.box('marking', (1.0, 0.015, 0.32), (x, y + 0.03, -6.4 + k * 1.1), bevel=0.0)
    for s in (-1, 1):
        b.box('marking', (24.6, 0.012, 0.1), (-1.5, y + 0.03, -4.2 + s * 3.0), bevel=0.0)
    b.box('asphalt', (21, 0.02, 1.6), (-3, y, 0.7), bevel=0.0)
    b.box('amber', (21, 0.012, 0.08), (-3, y + 0.02, 0.7), bevel=0.0)
    for x, z in ((-10.5, 4.2), (-5, 4.2), (0.5, 4.2), (6, 4.2)):
        b.box('asphalt', (4.8, 0.02, 4.8), (x, y, z), bevel=0.0)
        pad_lines(b, x, z, 4.6, 4.6, mat='accent', y=y + 0.02)
        b.box('amber', (0.08, 0.012, 3.4), (x, y + 0.02, z - 1.8), bevel=0.0)
    for i in range(13):
        for z in (-7.6, -0.8):
            b.box('glow', (0.14, 0.14, 0.14), (-13.5 + i * 2.0, G, z), bevel=0.0)
    tx, tz = 12.9, -4.9
    if c == 'usa':
        disc(b, 'concrete', tx, G, tz, 0.95, 5.4, 0.75, seg=8)
        disc(b, 'trim', tx, G + 5.4, tz, 1.3, 0.25, seg=8)
        disc(b, 'glass', tx, G + 5.65, tz, 1.15, 1.1, 1.45, seg=8)
        disc(b, 'white', tx, G + 6.75, tz, 1.6, 0.25, seg=8)
        antenna(b, tx, G + 7.0, tz, 1.8, 0)
    elif c == 'russia':
        walls(b, tx, tz, 1.9, 1.9, 4.2)
        for f in (1.0, 2.4):
            windows(b, '+z', tx, G + f, tz + 0.95, 1, 1)
        b.box('glass', (2.6, 1.0, 2.6), (tx, G + 4.4, tz), bevel=0.0)
        b.box('red', (2.9, 0.3, 2.9), (tx, G + 5.4, tz), bevel=0.05)
        b.box('concrete', (2.9, 0.2, 2.9), (tx, G + 4.2, tz), bevel=0.0)
        antenna(b, tx + 0.8, G + 5.7, tz, 2.0, 0)
    elif c == 'china':
        walls(b, tx, tz, 2.0, 2.0, 4.0)
        b.box('glass', (2.3, 1.0, 2.3), (tx, G + 4.1, tz), bevel=0.0)
        china_roof(b, tx, G + 5.1, tz, 2.4, 2.4, 0.9)
    elif c == 'uk':
        walls(b, tx, tz, 2.4, 3.4, 2.8, mat='brick')
        windows(b, '+z', tx, G + 1.0, tz + 1.7, 2, 1.0, frame='white')
        b.box('white', (2.9, 0.14, 3.9), (tx, G + 2.8, tz), bevel=0.0)
        b.box('glass', (1.8, 1.0, 1.8), (tx, G + 3.0, tz), bevel=0.0)
        b.box('white', (2.1, 0.14, 2.1), (tx, G + 4.0, tz), bevel=0.0)
        antenna(b, tx - 1.0, G + 2.9, tz - 1.4, 2.4, 0)
    elif c == 'germany':
        b.box('concrete', (1.0, 5.2, 1.0), (tx, G, tz), bevel=0.05)
        b.loft('glass', [(tx - 0.8, tz - 0.8), (tx + 0.8, tz - 0.8), (tx + 0.8, tz + 0.8), (tx - 0.8, tz + 0.8)], G + 5.2,
               [(tx - 1.35, tz - 1.35), (tx + 1.35, tz - 1.35), (tx + 1.35, tz + 1.35), (tx - 1.35, tz + 1.35)], G + 6.3, bevel=0.0)
        b.box('trim', (3.0, 0.22, 3.0), (tx, G + 6.3, tz), bevel=0.0)
        dish(b, tx, G + 7.4, tz, 0.5, pitch=20)
    else:
        disc(b, 'wall', tx, G, tz, 1.0, 4.4, 0.85, seg=14)
        disc(b, 'concrete', tx, G + 4.4, tz, 1.35, 0.2)
        disc(b, 'glass', tx, G + 4.6, tz, 1.15, 1.0)
        dome(b, 'roof', tx, G + 5.6, tz, 1.3, 0.9)
    hx, hz = 12.4, 3.6
    if c == 'usa':
        vault(b, 'roof', hx, G, hz, 4.6, 6.4, 3.2)
        roll_door(b, hx, hz + 3.2, 3.0, 2.1)
    elif c == 'russia':  # earth-banked hardened shelter
        vault(b, 'concrete', hx, G, hz, 4.8, 6.0, 2.8, ends='concrete')
        for s in (-1, 1):
            b.loft('sand', [(hx + s * 1.6, hz - 3.0), (hx + s * 2.5, hz - 3.0), (hx + s * 2.5, hz + 2.6), (hx + s * 1.6, hz + 2.6)], G,
                   [(hx + s * 1.5, hz - 2.8), (hx + s * 1.7, hz - 2.8), (hx + s * 1.7, hz + 2.4), (hx + s * 1.5, hz + 2.4)], G + 1.9, bevel=0.0)
        roll_door(b, hx, hz + 3.0, 2.6, 1.8)
    elif c == 'china':
        walls(b, hx, hz, 4.4, 6.0, 2.4, cornice=False)
        china_roof(b, hx, G + 2.4, hz, 4.2, 5.8, 1.2)
        roll_door(b, hx, hz + 3.0, 3.0, 2.0)
    elif c == 'uk':
        walls(b, hx, hz, 4.6, 6.4, 2.6, mat='brick', cornice=False)
        vault(b, 'roof', hx, G + 2.6, hz, 4.6, 6.4, 1.3, ends='metal')
        roll_door(b, hx, hz + 3.2, 3.2, 2.2)
    elif c == 'germany':
        b.loft('concrete', [(hx - 2.5, hz - 3.2), (hx + 2.5, hz - 3.2), (hx + 2.5, hz + 3.2), (hx - 2.5, hz + 3.2)], G,
               [(hx - 1.4, hz - 2.6), (hx + 1.4, hz - 2.6), (hx + 1.4, hz + 3.2), (hx - 1.4, hz + 3.2)], G + 2.9, bevel=0.05)
        roll_door(b, hx, hz + 3.2, 2.5, 2.2)
    else:
        for s in (-1, 1):
            walls(b, hx + s * 1.9, hz, 0.8, 6.4, 2.2)
        vault(b, 'roof', hx, G + 2.2, hz, 4.8, 6.4, 1.8, ends='metal')
        roll_door(b, hx, hz + 3.1, 3.0, 2.2)
    b.box('accent', (2.6, 0.22, 0.1), (hx, G + 2.25, hz + 3.28), bevel=0.0)
    disc(b, 'white', 9.6, G, 7.0, 0.55, 1.4)  # fuel
    disc(b, 'white', 9.6, G, 5.6, 0.55, 1.4)


# ---- naval docks --------------------------------------------------------------


def dock(c, b):
    b.box('concrete', (13.8, 0.8, 12.1), (0, 0.1, 0), bevel=0.08)
    top = 0.9
    for s in (-1, 1):
        for i in range(7):
            b.cyl('wood', 0.22, 1.6, (s * 6.9, 0.3, -5.4 + i * 1.8), seg=8)
            b.cyl('wood', 0.22, 1.6, (-5.4 + i * 1.8, 0.3, s * 6.05), seg=8)
        b.box('amber', (13.4, 0.03, 0.2), (0, top, s * 5.6), bevel=0.0)
    b.box('asphalt', (4.6, 0.03, 10.4), (3.8, top, 0), bevel=0.0)
    house(b, c, -3.6, -2.8, 5.4, 4.0, 2.4, y=top)
    walls(b, -3.8, 2.4, 4.4, 3.4, 2.0, mat='wall', y=top, cornice=False)
    if c in ('usa', 'russia', 'uk'):
        vault(b, 'roof', -3.8, top + 2.0, 2.4, 4.4, 3.4, 1.0 if c == 'usa' else 1.4, ends='metal')
    elif c == 'china':
        china_roof(b, -3.8, top + 2.0, 2.4, 4.2, 3.2, 0.9)
    else:
        gable_roof(b, -3.8, top + 2.0, 2.4, 4.4, 3.4, 0.9)
    roll_door(b, -3.8, 4.1, 2.6, 1.5, y=top)
    cx, cz = 3.6, 1.0
    if c == 'usa':  # travelling gantry
        for x in (1.4, 5.8):
            for z in (cz - 1.1, cz + 1.1):
                b.tube('amber', [(x, top, z), (x, top + 5.6, z * 0.5 + cz * 0.5)], 0.16, seg=6)
        b.box('amber', (5.2, 0.55, 0.9), (cx, top + 5.4, cz), bevel=0.05)
        b.box('metal', (0.8, 0.6, 0.8), (cx + 0.6, top + 4.8, cz), bevel=0.05)
        b.tube('tyre', [(cx + 0.6, top + 4.8, cz), (cx + 0.6, top + 2.6, cz)], 0.03, seg=4)
    elif c in ('russia', 'france'):  # portal slewing crane
        for x in (cx - 1.0, cx + 1.0):
            for z in (cz - 1.0, cz + 1.0):
                b.box('trim' if c == 'russia' else 'white', (0.3, 3.0, 0.3), (x, top, z), bevel=0.0)
        b.box('metal', (2.6, 0.3, 2.6), (cx, top + 3.0, cz), bevel=0.0)
        b.box('wall' if c == 'russia' else 'white', (1.6, 1.4, 1.8), (cx, top + 3.3, cz - 0.2), bevel=0.15)
        b.box('glass', (1.3, 0.5, 0.05), (cx, top + 4.0, cz + 0.72), bevel=0.0)
        if c == 'russia':
            for s in (-0.4, 0.4):
                b.tube('red', [(cx + s, top + 4.4, cz), (cx + s * 0.3, top + 7.2, cz + 4.4)], 0.14, seg=6)
        else:
            b.tube('amber', [(cx, top + 4.4, cz), (cx, top + 7.6, cz + 1.6), (cx, top + 7.2, cz + 4.4)], 0.2, seg=8)
        b.tube('tyre', [(cx, top + 7.2, cz + 4.4), (cx, top + 3.0, cz + 4.4)], 0.025, seg=4)
        b.box('metal', (1.2, 0.7, 0.7), (cx, top + 3.5, cz - 1.4), bevel=0.05)
    elif c == 'china':  # ship-to-shore container crane
        for x in (cx - 1.4, cx + 1.4):
            for z in (cz - 1.2, cz + 1.2):
                b.box('red', (0.32, 5.2, 0.32), (x, top, z), bevel=0.0)
            b.box('red', (0.3, 0.4, 2.7), (x, top + 4.8, cz), bevel=0.0)
        for x in (cx - 0.5, cx + 0.5):
            b.box('red', (0.24, 0.35, 9.0), (x, top + 5.3, cz + 0.8), bevel=0.0)
            b.tube('metal', [(x, top + 7.8, cz), (x, top + 5.6, cz + 5.0)], 0.05, seg=4)
            b.box('red', (0.22, 2.6, 0.22), (x, top + 5.3, cz), bevel=0.0)
        b.box('white', (1.2, 0.9, 1.4), (cx, top + 4.3, cz + 2.4), bevel=0.1)
        for i, m in enumerate(('paint', 'red', 'white')):
            container(b, cx - 1.0 + i, top, cz - 3.6, m)
    elif c == 'uk':  # lattice jib crane
        lattice(b, cx, cz, top, top + 4.4, 0.9, 0.5, levels=4)
        b.box('wall', (1.4, 1.0, 1.4), (cx, top + 4.4, cz), bevel=0.15)
        with b.rot((cx, top + 5.0, cz), pitch=34):
            lattice_pts = [(cx, top + 5.0, cz + 0.4), (cx, top + 5.0, cz + 5.8)]
            for dx, dy in ((-0.25, 0), (0.25, 0), (0, 0.4)):
                b.tube('amber', [(cx + dx, top + 5.0 + dy, cz + 0.4), (cx, top + 5.0 + dy * 0.2, lattice_pts[1][2])], 0.07, seg=4)
        b.tube('tyre', [(cx, top + 8.0, cz + 4.9), (cx, top + 3.4, cz + 4.9)], 0.025, seg=4)
    else:  # germany: box-girder goliath crane
        for x in (1.2, 6.0):
            b.box('paint', (0.5, 5.0, 1.0), (x, top, cz), bevel=0.05)
            b.box('metal', (0.8, 0.35, 2.4), (x, top, cz), bevel=0.05)
        b.box('white', (6.2, 0.9, 0.9), (cx, top + 5.0, cz), bevel=0.08)
        b.box('accent', (6.25, 0.2, 0.95), (cx, top + 5.35, cz), bevel=0.0)
        b.tube('tyre', [(cx - 1.0, top + 5.0, cz), (cx - 1.0, top + 2.6, cz)], 0.03, seg=4)
        b.box('metal', (0.6, 0.35, 0.6), (cx - 1.0, top + 2.3, cz), bevel=0.05)
    for z in (-3.8, -1.6):
        b.cyl('metal', 0.18, 0.5, (6.2, top + 0.25, z), seg=8, bevel=0.06)
    for i in range(4):
        crate(b, 2.2 + (i % 2) * 0.9, -4.6 + (i // 2) * 0.9, 0.8, y=top)
    b.box('accent', (2.2, 0.25, 0.1), (-3.6, top + 1.9, -0.74), bevel=0.0)


# ---- national buildings -------------------------------------------------------


def satellite(c, b):
    slab(b, 10.6, 9.1)
    house(b, c, -3.0, 1.8, 4.0, 3.4, 2.2)
    disc(b, 'concrete', 1.4, G, -0.8, 1.7, 1.6, 1.3, seg=12)
    for s in (-1, 1):
        b.hexa('white', [(1.4 + s * 0.7, G + 1.5, -1.5), (1.4 + s * 1.0, G + 1.5, -1.5), (1.4 + s * 1.0, G + 1.5, -0.1), (1.4 + s * 0.7, G + 1.5, -0.1)],
               [(1.4 + s * 0.7, G + 4.4, -1.0), (1.4 + s * 1.0, G + 4.4, -1.0), (1.4 + s * 1.0, G + 4.4, -0.6), (1.4 + s * 0.7, G + 4.4, -0.6)])
    dish(b, 1.4, G + 4.6, -0.6, 3.2, pitch=42)
    for x, z in ((-3.6, -2.8), (-1.6, -3.0)):
        dish(b, x, G + 1.6, z, 0.9, pitch=50, yaw=-20)
    dome(b, 'white', 4.0, G, 2.6, 1.1, 1.5, seg=12)
    antenna(b, 4.4, G, -3.6, 5.0, 0)
    b.box('accent', (2.0, 0.25, 0.08), (-3.0, G + 1.85, 3.54), bevel=0.0)
    b.box('glow', (0.4, 0.15, 0.4), (4.6, G, 3.9), bevel=0.0)
    fence(b, 10.4, 8.9)


def patriot(c, b):
    sandbags(b, [(-1.9, 1.6), (-1.9, -1.9), (1.9, -1.9), (1.9, 1.6)], rows=3)
    slab(b, 4.0, 4.0)
    t = Part('turret', origin=(0, 1.2, 0))
    disc(t, 'metal', 0, G, 0, 1.2, 0.4)
    t.box('paint', (2.4, 0.5, 2.2), (0, G + 0.4, -0.1), bevel=0.08)
    for s in (-1, 1):
        t.tube('metal', [(s * 0.9, G + 0.9, 0.5), (s * 0.9, G + 2.3, 0.4)], 0.1, seg=8)
    with t.rot((0, 1.9, -1.0), pitch=38):
        for x in (-0.56, 0.56):
            for y in (1.55, 2.62):
                t.box('paint', (1.06, 1.02, 3.4), (x, y, 0.5), bevel=0.07)
                for dz in (-0.7, 0.5, 1.7):
                    t.box('dark', (1.09, 1.05, 0.07), (x, y - 0.015, dz), bevel=0.0)
                t.box('marking', (0.7, 0.7, 0.03), (x, y + 0.16, 2.22), bevel=0.0)
        t.box('accent', (1.5, 0.02, 0.6), (0, 3.65, -0.4), bevel=0.0)
    return [t], (0, 4.2, 1.2)


def bunker(c, b):
    slab(b, 4.1, 4.1)
    b.loft('concrete', [(-2.0, -1.7), (-1.2, -2.0), (1.2, -2.0), (2.0, -1.7), (2.0, 1.2), (1.1, 2.0), (-1.1, 2.0), (-2.0, 1.2)], G,
           [(-1.7, -1.5), (-1.1, -1.75), (1.1, -1.75), (1.7, -1.5), (1.7, 1.0), (0.9, 1.7), (-0.9, 1.7), (-1.7, 1.0)], G + 1.55, bevel=0.1)
    for s in (-1, 1):
        b.box('tyre', (0.1, 0.25, 1.4), (s * 1.84, G + 0.85, -0.2), bevel=0.0)
    sandbags(b, [(-1.6, -1.2), (-1.0, -1.7), (1.0, -1.7), (1.6, -1.2)], rows=2, y=G + 1.55)
    t = Part('turret', origin=(0, 2.1, 0))
    disc(t, 'concrete', 0, 2.05, 0, 1.25, 0.2)
    dome(t, 'paint', 0, 2.25, 0, 1.15, 0.75)
    t.box('tyre', (1.3, 0.18, 0.3), (0, 2.5, 0.88), bevel=0.0)
    gun(t, 2.6, 0.9, 2.9, 0.13, brake=True)
    t.box('accent', (0.7, 0.04, 0.5), (0, 2.99, -0.1), bevel=0.0)
    return [t], (0, 2.6, 3.0)


def pillbox(c, b):
    slab(b, 4.1, 4.1)
    disc(b, 'brick', 0, G, 0, 1.75, 1.0, seg=6)
    for k in range(6):
        a = (k + 0.5) * math.tau / 6
        x, z = 1.52 * math.sin(a), 1.52 * math.cos(a)
        with b.rot((x, G + 0.8, z), yaw=math.degrees(a)):
            b.box('tyre', (0.8, 0.22, 0.12), (x, G + 0.7, z), bevel=0.0)
            b.box('concrete', (1.0, 0.1, 0.2), (x, G + 0.95, z), bevel=0.0)
    disc(b, 'concrete', 0, G + 1.0, 0, 1.95, 0.32, seg=6)
    sandbags(b, [(-1.9, -0.8), (-1.5, -1.9), (1.5, -1.9), (1.9, -0.8)], rows=2)
    t = Part('turret', origin=(0, 2.0, 0))
    disc(t, 'metal', 0, G + 1.32, 0, 0.65, 0.18)
    mg(t, 0, G + 1.45, 0.1, 1.6, shield=True)
    t.box('accent', (0.5, 0.04, 0.4), (0, G + 1.5, -0.45), bevel=0.0)
    return [t], (0, G + 1.76, 1.6)


def autofab(c, b):
    slab(b, 8.8, 6.6)
    walls(b, -0.8, -0.8, 6.4, 4.4, 2.6, cornice=False)
    b.box('glass', (6.0, 1.5, 0.05), (-0.8, G + 0.6, 1.42), bevel=0.0)
    for i in range(7):
        b.box('trim', (0.08, 2.4, 0.1), (-3.8 + i * 1.0, G + 0.2, 1.45), bevel=0.0)
    b.box('trim', (6.8, 0.25, 4.8), (-0.8, G + 2.6, -0.8), bevel=0.0)
    for x in (-2.4, 0.6):  # roof robot arms
        disc(b, 'amber', x, G + 2.85, -0.8, 0.45, 0.35)
        b.tube('amber', [(x, G + 3.2, -0.8), (x + 0.2, G + 4.4, -1.5), (x + 0.6, G + 4.2, 0.3)], 0.18, seg=8)
        b.box('metal', (0.45, 0.45, 0.45), (x + 0.6, G + 3.8, 0.3), bevel=0.08)
    b.box('metal', (1.4, 0.35, 2.4), (3.4, G + 0.5, 0.6), bevel=0.03)  # conveyor
    for i in range(3):
        crate(b, 3.4, -0.2 + i * 0.8, 0.55, y=G + 0.85, mat='metal')
    b.box('glow', (5.6, 0.12, 0.08), (-0.8, G + 2.2, 1.46), bevel=0.0)


def railgun(c, b):
    bunker_base(b, c, r=1.8, h=1.2)
    t = Part('turret', origin=(0, 1.9, 0))
    disc(t, 'trim', 0, 1.7, 0, 1.2, 0.3)
    t.loft('paint', [(-1.0, -1.6), (1.0, -1.6), (1.0, 0.5), (-1.0, 0.5)], 2.0, [(-0.75, -1.4), (0.75, -1.4), (0.75, 0.2), (-0.75, 0.2)], 3.0, bevel=0.08)
    for dy in (-0.22, 0.22):
        t.box('metal', (0.34, 0.16, 4.2), (0, 2.5 + dy, 2.3), bevel=0.03)
    for i in range(7):
        t.box('dark', (0.62, 0.72, 0.18), (0, 2.14, 0.7 + i * 0.55), bevel=0.04)
        t.box('glow', (0.64, 0.1, 0.08), (0, 2.45, 0.7 + i * 0.55), bevel=0.0)
    for s in (-1, 1):
        for i in range(3):
            t.cyl('metal', 0.18, 0.9, (s * 1.0, 2.55, -1.3 + i * 0.45), seg=10, bevel=0.05)
    t.box('accent', (1.0, 0.04, 0.6), (0, 3.0, -0.7), bevel=0.0)
    return [t], (0, 2.5, 4.5)


def trade(c, b):
    slab(b, 10, 7.6)
    house(b, c, -2.4, -1.2, 4.4, 3.8, 3.6)
    walls(b, 2.4, -1.4, 3.8, 3.4, 2.6)
    for i in range(5):
        b.cyl('concrete', 0.2, 2.6, (0.8 + i * 0.8, G + 1.3, 0.65), seg=12)
    b.box('concrete', (4.2, 0.35, 1.0), (2.4, G + 2.6, 0.5), bevel=0.04)
    gable_roof(b, 2.4, G + 2.95, -0.7, 4.2, 3.8, 0.9)
    for x, z, h in ((-3.4, 2.4, 0), (3.6, 2.6, 0)):
        disc(b, 'concrete', x, G, z, 0.55, 0.5)
        dome(b, 'paint', x, G + 0.5, z, 0.6, 0.9, seg=10)
    for i in range(3):
        b.cyl('amber', 0.45, 0.3 + i * 0.2, (-0.8 + i * 0.9, G + 0.2 + i * 0.1, 2.5), seg=16, bevel=0.05)
    b.box('accent', (2.4, 0.3, 0.1), (2.4, G + 2.65, 1.02), bevel=0.0)
    b.box('glow', (0.3, 0.3, 0.3), (-2.4, G + 5.2, -1.2), bevel=0.08)


def eiffel(c, b):
    slab(b, 4.1, 4.1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box('concrete', (0.7, 0.4, 0.7), (sx * 1.6, G, sz * 1.6), bevel=0.08)
            b.tube('trim', [(sx * 1.6, G + 0.3, sz * 1.6), (sx * 0.95, G + 2.6, sz * 0.95), (sx * 0.55, G + 4.6, sz * 0.55), (sx * 0.3, G + 7.0, sz * 0.3), (sx * 0.12, G + 10.0, sz * 0.12)], 0.13, seg=6)
    for y, w in ((2.6, 1.05), (4.6, 0.65)):
        b.box('trim', (w * 2, 0.22, w * 2), (0, G + y, 0), bevel=0.02)
    for k in range(4):
        with b.rot((0, G, 0), yaw=k * 90):
            b.tube('trim', [(-1.3, G + 1.3, 1.3), (-0.6, G + 2.2, 1.0), (0.6, G + 2.2, 1.0), (1.3, G + 1.3, 1.3)], 0.08, seg=5)
    lattice(b, 0, 0, G + 4.7, G + 9.8, 0.5, 0.13, levels=6, mat='trim', r=0.035)
    dish(b, 0.5, G + 9.2, 0.3, 0.55, pitch=10, yaw=40)
    b.box('white', (1.5, 0.45, 0.14), (0, G + 10.2, 0), bevel=0.03)
    antenna(b, 0, G + 10.6, 0, 1.8, 0)
    b.box('accent', (2.14, 0.1, 2.14), (0, G + 2.78, 0), bevel=0.0)
    b.box('glow', (0.2, 0.2, 0.2), (0, G + 12.4, 0), bevel=0.0)


def silo(c, b):
    slab(b, 9.9, 9.9)
    disc(b, 'concrete', 0.8, G, 0.8, 3.6, 0.5, seg=8)
    disc(b, 'trim', 0.8, G + 0.5, 0.8, 2.2, 0.25, seg=24)
    disc(b, 'tyre', 0.8, G + 0.75, 0.8, 1.55, 0.04, seg=24)
    # missile rising out of the shaft
    disc(b, 'white', 0.8, G + 0.6, 0.8, 0.9, 4.2, seg=18)
    disc(b, 'red', 0.8, G + 4.8, 0.8, 0.9, 0.35, seg=18)
    dome(b, 'wall', 0.8, G + 5.15, 0.8, 0.9, 2.0, seg=18)
    for k in range(4):
        with b.rot((0.8, G, 0.8), yaw=k * 90):
            b.box('trim', (0.1, 1.2, 0.9), (0.8, G + 0.7, 2.0), bevel=0.02)
    with b.rot((3.3, G + 0.8, 0.8), roll=-62):
        disc(b, 'metal', 3.3 + 1.6, G + 0.7, 0.8, 1.7, 0.4, seg=20)  # opened hatch
    house(b, c, -3.2, -3.2, 3.2, 2.8, 2.0)
    lattice(b, -3.6, 3.2, G, G + 6.0, 0.6, 0.3)
    b.box('metal', (3.2, 0.12, 0.3), (-2.0, G + 4.4, 2.4), bevel=0.0)
    for x in (-4.2, -3.4):
        b.cyl('white', 0.4, 2.4, (x, G + 0.5, 0.0), axis='z', seg=14, bevel=0.15)
    pad_lines(b, 0.8, 0.8, 6.6, 6.6, mat='amber')
    b.box('accent', (1.8, 0.22, 0.08), (-3.2, G + 1.65, -1.78), bevel=0.0)
    fence(b, 9.7, 9.7)


def s300(c, b):
    slab(b, 4.1, 4.1)
    sandbags(b, [(-1.9, 1.4), (-1.9, -1.9), (1.9, -1.9), (1.9, 1.4)], rows=2)
    t = Part('turret', origin=(0, 1.3, 0))
    disc(t, 'metal', 0, G, 0, 1.25, 0.35)
    t.box('paint', (2.3, 0.55, 2.0), (0, G + 0.35, 0), bevel=0.08)
    for x in (-0.55, 0.55):
        for z in (-0.5, 0.55):  # four tall upright canisters
            disc(t, 'paint', x, G + 0.9, z, 0.47, 4.4, seg=14)
            for y in (1.3, 3.0, 4.9):
                disc(t, 'dark', x, G + y, z, 0.5, 0.12, seg=14)
            disc(t, 'red', x, G + 5.3, z, 0.3, 0.08, seg=14)
    for s in (-1, 1):
        t.tube('metal', [(s * 1.1, G + 0.9, -1.0), (s * 1.1, G + 3.2, -0.6)], 0.09, seg=6)
    t.box('accent', (0.06, 0.8, 0.7), (1.04, G + 2.2, 0.55), bevel=0.0)
    return [t], (0, G + 5.6, 0.2)


def propaganda(c, b):
    slab(b, 4.1, 4.1)
    for w, h, y in ((3.6, 0.35, 0.0), (2.8, 0.35, 0.35)):
        b.box('concrete', (w, h, w), (0, G + y, 0), bevel=0.05)
    walls(b, 0, 0, 1.8, 1.8, 2.0, y=G + 0.7, plinth=False)
    china_roof(b, 0, G + 2.7, 0, 1.9, 1.9, 0.5)
    lattice(b, 0, 0, G + 3.2, G + 6.8, 0.5, 0.22, levels=4, mat='red', r=0.06)
    b.box('trim', (1.3, 0.14, 1.3), (0, G + 6.8, 0), bevel=0.0)
    for k in range(4):
        with b.rot((0, G + 7.5, 0), yaw=k * 90):
            b.skin('white', [(0.2, oval(0.12, 0.12, G + 7.5, 12)), (0.95, oval(0.5, 0.5, G + 7.5, 12))])
            b.cyl('tyre', 0.4, 0.03, (0, G + 7.5, 0.97), axis='z', seg=12)
    china_roof(b, 0, G + 8.2, 0, 1.0, 1.0, 0.45)
    for s in (-1, 1):
        b.box('red', (0.08, 1.8, 0.9), (s * 0.94, G + 0.8, 0), bevel=0.0)
        b.box('glow', (0.1, 0.25, 0.6), (s * 0.95, G + 2.0, 0), bevel=0.0)
    b.box('accent', (1.5, 0.5, 0.08), (0, G + 1.8, 0.94), bevel=0.0)


def quad(c, b):
    bunker_base(b, c, r=1.7, h=1.1)
    t = Part('turret', origin=(0, 1.8, 0))
    disc(t, 'metal', 0, 1.6, 0, 1.1, 0.25)
    t.box('paint', (1.2, 1.1, 1.5), (0, 1.85, -0.3), bevel=0.15)
    for s in (-1, 1):
        x = s * 0.85
        t.cyl('paint', 0.36, 1.0, (x, 2.4, 0.1), axis='z', seg=14, bevel=0.06)
        for k in range(6):
            a = k * math.tau / 6
            t.cyl('tyre', 0.065, 2.0, (x + 0.18 * math.cos(a), 2.4 + 0.18 * math.sin(a), 1.55), axis='z', seg=6)
        for z in (1.0, 2.3):
            t.cyl('metal', 0.3, 0.1, (x, 2.4, z), axis='z', seg=14)
        t.box('dark', (0.4, 0.6, 0.7), (x, 1.75, -0.5), bevel=0.08)
    t.tube('metal', [(0, 2.9, -0.6), (0, 3.4, -0.6)], 0.08, seg=6)
    dish(t, 0, 3.7, -0.6, 0.5, pitch=10)
    t.box('accent', (0.8, 0.04, 0.6), (0, 2.95, -0.2), bevel=0.0)
    return [t], (0.85, 2.4, 2.6)


TYPES = {f.__name__: f for f in (hq, power, barracks, supply, derrick, factory, turret, howitzer, sam, tech, airfield, dock,
                                 satellite, patriot, bunker, pillbox, autofab, railgun, trade, eiffel, silo, s300, propaganda, quad)}
NATIONAL = {'usa': ('satellite', 'patriot'), 'uk': ('bunker', 'pillbox'), 'germany': ('autofab', 'railgun'),
            'france': ('trade', 'eiffel'), 'russia': ('silo', 's300'), 'china': ('propaganda', 'quad')}


def build(country, kind):
    reset()
    b = Part('body')
    out = TYPES[kind](country, b)
    parts, muzzle = [], None
    if isinstance(out, tuple):
        parts, muzzle = out
    elif out:
        parts = out
    export([b] + parts, muzzle=muzzle, texture=768, clean=True)
