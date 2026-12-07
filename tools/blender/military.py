"""The military base kit: ribbed hangar halls, armoured blocks, radar masts and busy aprons.
Every country has its own shape language (hall(), block(), mast(), emblem()), and the building
types are laid out from those pieces. Front faces +z; the ground is y = G."""
import math

from arch import china_roof, chimney, container, disc, dome, mansard, pipes
from parts import *  # noqa: F403

# ---- ground ------------------------------------------------------------------


def apron(p, w, d):
    """A thick, chamfered concrete base with panel joints and marked corners."""
    def rect(a, b, c=0.45):
        return [(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)]

    p.loft('concrete', rect(w / 2 + 0.2, d / 2 + 0.2), G - 0.4, rect(w / 2, d / 2), G + 0.03, bevel=0.0)
    for i in range(1, int(w / 2.4)):
        p.box('trim', (0.05, 0.012, d - 0.4), (-w / 2 + i * w / int(w / 2.4), G + 0.032, 0), bevel=0.0)
    for i in range(1, int(d / 2.4)):
        p.box('trim', (w - 0.4, 0.012, 0.05), (0, G + 0.034, -d / 2 + i * d / int(d / 2.4)), bevel=0.0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (w / 2 - 0.55), sz * (d / 2 - 0.55)
            p.box('accent', (0.7, 0.02, 0.16), (x - sx * 0.1, G + 0.04, z + sz * 0.2), bevel=0.0)
            p.box('accent', (0.16, 0.02, 0.7), (x + sx * 0.2, G + 0.04, z - sz * 0.1), bevel=0.0)


def hazard(p, x, z, w, d=0.5):
    """Black and yellow warning strip."""
    p.box('amber', (w, 0.02, d), (x, G + 0.045, z), bevel=0.0)
    n = int(w / 0.5)
    for i in range(n):
        xx = x - w / 2 + (i + 0.5) * w / n
        p.hexa('tyre', [(xx - 0.2, G + 0.06, z - d / 2), (xx, G + 0.06, z - d / 2), (xx + 0.2, G + 0.06, z + d / 2), (xx, G + 0.06, z + d / 2)],
               [(xx - 0.2, G + 0.072, z - d / 2), (xx, G + 0.072, z - d / 2), (xx + 0.2, G + 0.072, z + d / 2), (xx, G + 0.072, z + d / 2)])


def bay(p, x, z, w, d):
    p.box('asphalt', (w, 0.02, d), (x, G + 0.04, z), bevel=0.0)
    for s in (-1, 1):
        p.box('accent', (w, 0.015, 0.14), (x, G + 0.062, z + s * (d / 2 - 0.07)), bevel=0.0)
        p.box('accent', (0.14, 0.015, d), (x + s * (w / 2 - 0.07), G + 0.062, z), bevel=0.0)


# ---- national emblems (on a wall facing +z) ----------------------------------


def star(p, mat, x, y, z, r, depth=0.06):
    pts = [((r if i % 2 == 0 else r * 0.42), i * math.pi / 5) for i in range(10)]
    ring = [(x + rr * math.sin(a), y + rr * math.cos(a)) for rr, a in pts]
    p.skin(mat, [(z, ring), (z + depth, ring)])


def emblem(p, c, x, y, z, r):
    def circle(mat, rr, k):
        p.cyl(mat, rr, 0.06, (x, y, z + k * 0.025), axis='z', seg=20)

    if c == 'usa':
        circle('blue', r, 0)
        star(p, 'white', x, y, z + 0.03, r * 0.86)
    elif c == 'russia':
        star(p, 'white', x, y, z, r * 1.2)
        star(p, 'red', x, y, z + 0.05, r * 0.95)
    elif c == 'china':
        circle('red', r, 0)
        star(p, 'amber', x, y, z + 0.03, r * 0.8)
    elif c == 'uk':
        for k, (mat, f) in enumerate((('blue', 1.0), ('white', 0.66), ('red', 0.34))):
            circle(mat, r * f, k)
    elif c == 'france':
        for k, (mat, f) in enumerate((('red', 1.0), ('white', 0.66), ('blue', 0.34))):
            circle(mat, r * f, k)
    else:  # germany: the national colours
        for i, mat in enumerate(('tyre', 'red', 'amber')):
            p.box(mat, (r * 2.2, r * 0.5, 0.07), (x, y + r * 0.25 - i * r * 0.5, z + 0.02), bevel=0.0)


# ---- roof machinery and yard gear --------------------------------------------


def fan(p, x, y, z, r=0.3):
    disc(p, 'metal', x, y, z, r, 0.22, seg=10)
    disc(p, 'tyre', x, y + 0.22, z, r * 0.75, 0.02, seg=10)
    p.box('metal', (r * 1.5, 0.03, 0.06), (x, y + 0.24, z), bevel=0.0)


def roofkit(p, x, y, z, w, d):
    """Fans, ducts, plant boxes and a whip antenna on a flat patch of roof."""
    fan(p, x - w * 0.25, y, z - d * 0.2, min(0.32, w * 0.16))
    p.box('metal', (w * 0.3, 0.3, d * 0.22), (x + w * 0.22, y, z + d * 0.18), bevel=0.04)
    p.box('trim', (w * 0.2, 0.2, d * 0.16), (x - w * 0.18, y, z + d * 0.25), bevel=0.03)
    p.tube('metal', [(x + w * 0.22, y + 0.18, z + d * 0.18), (x + w * 0.22, y + 0.18, z - d * 0.3), (x - w * 0.05, y + 0.18, z - d * 0.3), (x - w * 0.05, y - 0.05, z - d * 0.3)], 0.1, seg=8)
    antenna(p, x + w * 0.35, y, z - d * 0.3, 1.5, 0.0)


def floodlight(p, x, z, h=2.8):
    p.tube('metal', [(x, G, z), (x, G + h, z)], 0.055, seg=6)
    p.box('metal', (0.5, 0.06, 0.08), (x, G + h, z), bevel=0.0)
    for s in (-0.17, 0.17):
        p.box('lamp', (0.2, 0.16, 0.14), (x + s, G + h + 0.05, z), bevel=0.02)


def boxes(p, x, z, n=3):
    for i, (dx, dz, y, m) in enumerate(((0, 0, 0, 'paint'), (0.66, 0.05, 0, 'wood'), (0.3, 0, 0.48, 'paint'), (0.1, 0.62, 0, 'wood'))[:n]):
        p.box(m, (0.6, 0.46, 0.55), (x + dx, G + y, z + dz), bevel=0.04)
        p.box('dark', (0.62, 0.47, 0.07), (x + dx, G + y, z + dz), bevel=0.0)


def generator(p, x, z):
    p.box('paint', (1.2, 0.7, 0.7), (x, G, z), bevel=0.1)
    for i in range(5):
        p.box('tyre', (0.08, 0.4, 0.02), (x - 0.35 + i * 0.17, G + 0.18, z + 0.36), bevel=0.0)
    p.cyl('metal', 0.08, 0.5, (x + 0.4, G + 0.9, z - 0.15), seg=8)


def portal_crane(p, x, z, w, h):
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.tube('amber', [(x + sx * w / 2, G, z + sz * 0.55), (x + sx * w / 2, G + h, z + sz * 0.15)], 0.09, seg=6)
        p.box('dark', (0.3, 0.2, 1.4), (x + sx * w / 2, G, z), bevel=0.04)
    p.box('amber', (w + 0.5, 0.34, 0.42), (x, G + h, z), bevel=0.05)
    p.box('trim', (0.55, 0.35, 0.6), (x - w * 0.15, G + h - 0.33, z), bevel=0.06)
    p.tube('tyre', [(x - w * 0.15, G + h - 0.3, z), (x - w * 0.15, G + h * 0.55, z)], 0.025, seg=4)
    p.box('wood', (0.65, 0.45, 0.65), (x - w * 0.15, G + h * 0.55 - 0.45, z), bevel=0.03)


def vehicle_in_build(p, x, z):
    for dz in (-0.7, 0.7):
        p.box('dark', (1.7, 0.24, 0.22), (x, G, z + dz), bevel=0.02)
    for s in (-1, 1):
        p.box('tyre', (0.34, 0.45, 2.5), (x + s * 0.72, G + 0.24, z), bevel=0.14)
    p.loft('paint', [(x - 0.7, z - 1.2), (x + 0.7, z - 1.2), (x + 0.7, z + 1.1), (x - 0.7, z + 1.1)], G + 0.5,
           [(x - 0.6, z - 1.1), (x + 0.6, z - 1.1), (x + 0.6, z + 1.4), (x - 0.6, z + 1.4)], G + 0.95)
    disc(p, 'tyre', x, G + 0.95, z - 0.1, 0.45, 0.04, seg=14)


# ---- halls: each country's big vaulted structure -----------------------------


def profile(c, w, h):
    """Cross-section of the country's hall: (x, y above ground) from the left foot to the right foot."""
    if c == 'usa':
        pts = [(-0.5, 0), (-0.5, 0.56), (-0.37, 0.86), (-0.18, 1), (0.18, 1), (0.37, 0.86), (0.5, 0.56), (0.5, 0)]
    elif c == 'russia':
        pts = [(-0.5, 0), (-0.42, 0.74), (-0.3, 0.94), (0.3, 0.94), (0.42, 0.74), (0.5, 0)]
    elif c == 'uk':
        pts = [(-0.5, 0), (-0.5, 0.4)] + [(-0.5 * math.cos(a), 0.4 + 0.6 * math.sin(a)) for a in [math.pi * i / 10 for i in range(1, 10)]] + [(0.5, 0.4), (0.5, 0)]
    elif c == 'france':
        pts = [(-0.5, 0), (-0.5, 0.34)] + [(-0.5 + i / 10, 0.34 + 0.66 * (1 - abs(i / 5 - 1) ** 1.7)) for i in range(1, 10)] + [(0.5, 0.34), (0.5, 0)]
    else:  # germany: one long pitch
        pts = [(-0.5, 0), (-0.5, 0.68), (-0.4, 0.74), (0.4, 1), (0.5, 0.94), (0.5, 0)]
    return [(px * w, py * h) for px, py in pts]


def hall(p, c, x, z, w, d, h, door=None, badge=True):
    """door = (width, height) of a framed vehicle door on the front."""
    front = z + d / 2
    if c == 'china':  # a great hall under two tiled roofs
        body = h * 0.62
        walls(p, x, z, w, d, body, cornice=False)
        n = max(2, int(w / 1.3))
        for i in range(n + 1):
            xx = x - w / 2 + i * w / n
            if not door or abs(xx - x) > door[0] / 2 + 0.2:
                p.cyl('red', 0.13, body, (xx, G + body / 2, front + 0.12), seg=8)
        china_roof(p, x, G + body, z, w, d, h * 0.17)
        walls(p, x, z, w * 0.62, d * 0.62, h * 0.13, y=G + body + h * 0.15, plinth=False, cornice=False)
        china_roof(p, x, G + body + h * 0.27, z, w * 0.66, d * 0.66, h * 0.18)
        p.box('accent', (w * 0.98, 0.12, 0.1), (x, G + body - 0.22, front + 0.05), bevel=0.0)
        top = G + body
    else:
        pts = profile(c, w, h)
        shell = [(x + px, G + py) for px, py in pts]
        p.skin('roof', [(z - d / 2 + 0.08, shell), (front - 0.08, shell)])
        eave = pts[1][1] if c != 'russia' else h * 0.42
        for s in (-1, 1):  # solid side walls up to the eaves, and the team stripe
            if c != 'russia':
                p.box('wall', (0.14, eave, d - 0.1), (x + s * (w / 2 - 0.02), G, z), bevel=0.0)
            sx = x + s * (w / 2 + 0.06 - (w * 0.045 if c == 'russia' else 0))
            if c == 'germany' and s > 0:
                eave = h * 0.68
            p.box('accent', (0.12, 0.2, d + 0.06), (sx, G + eave - 0.1, z), bevel=0.0)
        n = max(2, round(d / 1.35))
        for i in range(n + 1):  # structural ribs
            zz = z - d / 2 + 0.1 + (d - 0.2) * i / n
            end = i in (0, n)
            p.tube('white' if c in ('usa', 'germany') else ('metal' if c == 'uk' else 'trim'), [(px, py + 0.02, zz) for px, py in shell], 0.14 if end else 0.07, seg=6 if end else 4)
        for zz, s in ((front - 0.08, 1), (z - d / 2 + 0.08, -1)):  # end walls
            cap = [(x + px * 0.97, G + py * 0.97) for px, py in pts]
            p.skin('brick' if c == 'uk' else 'wall', [(zz - 0.04 * s, cap), (zz + 0.02 * s, cap)])
        if c == 'russia':  # buttresses and monitor skylights
            for i in range(n):
                zz = z - d / 2 + (i + 0.5) * d / n
                for s in (-1, 1):
                    foot, head = x + s * (w / 2 + 0.34), x + s * (w * 0.43)
                    p.hexa('concrete', [(foot, G, zz - 0.18), (foot - s * 0.5, G, zz - 0.18), (foot - s * 0.5, G, zz + 0.18), (foot, G, zz + 0.18)],
                           [(head + s * 0.08, G + h * 0.66, zz - 0.18), (head - s * 0.1, G + h * 0.66, zz - 0.18), (head - s * 0.1, G + h * 0.66, zz + 0.18), (head + s * 0.08, G + h * 0.66, zz + 0.18)])
            for i in range(max(1, n - 1)):
                zz = z - d / 2 + (i + 1) * d / n
                p.prism('roof', [(zz - 0.4, G + h * 0.94), (zz + 0.35, G + h * 0.94), (zz + 0.35, G + h * 1.12)], w * 0.5, x, bevel=0.0)
                p.box('glass', (w * 0.46, h * 0.13, 0.04), (x, G + h * 0.955, zz + 0.37), bevel=0.0)
        elif c == 'germany':  # solar field on the slope and a glazed clerestory
            slope = math.degrees(math.atan2(h * 0.26, w * 0.8))
            for i in range(max(2, int(d / 1.7))):
                zz = z - d / 2 + 0.9 + i * (d - 1.4) / max(2, int(d / 1.7))
                with p.rot((x, G + h * 0.87, zz), roll=-slope):
                    p.box('glass', (w * 0.62, 0.07, 1.1), (x, G + h * 0.9, zz), bevel=0.0)
                    p.box('metal', (w * 0.64, 0.04, 0.06), (x, G + h * 0.9, zz), bevel=0.0)
            p.box('glass', (0.06, h * 0.12, d * 0.86), (x + w / 2 + 0.03, G + h * 0.74, z), bevel=0.0)
        else:  # ridge spine with ventilators
            p.box('trim', (w * 0.22, 0.2, d * 0.82), (x, G + h - 0.02, z), bevel=0.05)
            for i in range(max(2, int(d / 1.8))):
                zz = z - d * 0.32 + i * d * 0.64 / (max(2, int(d / 1.8)) - 1)
                if c == 'france':
                    p.box('glass', (w * 0.16, 0.24, 0.7), (x, G + h + 0.16, zz), bevel=0.08)
                else:
                    fan(p, x, G + h + 0.16, zz, min(0.32, w * 0.07))
        top = G + (h if c != 'germany' else h * 0.78)
    if door:
        dw, dh = door
        zz = front + (0.02 if c != 'china' else 0.03)
        p.box('tyre', (dw, dh, 0.06), (x, G, zz), bevel=0.0)
        for k in range(4):
            p.box('metal', (dw, 0.13, 0.1), (x, G + dh - 0.14 * (k + 1), zz + 0.03), bevel=0.0)
        for s in (-1, 1):
            p.box('trim', (0.34, dh + 0.3, 0.42), (x + s * (dw / 2 + 0.17), G, zz + 0.12), bevel=0.06)
            p.box('amber', (0.1, dh, 0.06), (x + s * (dw / 2 - 0.03), G, zz + 0.1), bevel=0.0)
            p.box('lamp', (0.18, 0.12, 0.08), (x + s * (dw / 2 + 0.17), G + dh + 0.05, zz + 0.36), bevel=0.02)
        p.box('trim', (dw + 0.9, 0.34, 0.5), (x, G + dh + 0.14, zz + 0.12), bevel=0.08)
        p.box('accent', (dw * 0.8, 0.12, 0.04), (x, G + dh + 0.25, zz + 0.39), bevel=0.0)
        room = h - dh - 0.5
        if badge and c != 'china' and room > 0.5:
            r = min(0.62, room * 0.42)
            emblem(p, c, x, G + dh + 0.5 + room * 0.45, front + 0.0, r)
        elif badge:
            emblem(p, c, x, G + dh + 0.31, zz + 0.4, 0.28)
    return top


# ---- blocks: each country's armoured office module ---------------------------


def octo(x, z, w, d, k=0.55):
    a, b = w / 2, d / 2
    k = min(k, a * 0.4, b * 0.4)
    return [(x - a + k, z - b), (x + a - k, z - b), (x + a, z - b + k), (x + a, z + b - k), (x + a - k, z + b), (x - a + k, z + b), (x - a, z + b - k), (x - a, z - b + k)]


def slits(p, x, z, w, d, y, h=0.34, inset=0.62):
    for s in (-1, 1):
        n = max(1, int((w - inset * 2 + 0.3) / 0.75))
        for i in range(n):
            xx = x + (i - (n - 1) / 2) * 0.75
            p.box('glass', (0.5, h, 0.06), (xx, y, z + s * (d / 2 + 0.01)), bevel=0.0)
        m = max(1, int((d - inset * 2 + 0.3) / 0.75))
        for i in range(m):
            zz = z + (i - (m - 1) / 2) * 0.75
            p.box('glass', (0.06, h, 0.5), (x + s * (w / 2 + 0.01), y, zz), bevel=0.0)


def block(p, c, x, z, w, d, h, y=None, kit=True, door=False):
    """Returns the height of the roof."""
    y = G if y is None else y
    top = y + h
    rows = [y + h * 0.5] if h < 2.2 else [y + h * 0.24, y + h * 0.62]
    if c == 'usa':  # chamfered steel module
        p.loft('wall', octo(x, z, w, d), y, octo(x, z, w, d), top, bevel=0.05)
        p.loft('trim', octo(x, z, w + 0.2, d + 0.2), y, octo(x, z, w + 0.12, d + 0.12), y + 0.3, bevel=0.0)
        for r in rows:
            slits(p, x, z, w, d, r)
        p.loft('accent', octo(x, z, w + 0.07, d + 0.07), top - 0.24, octo(x, z, w + 0.07, d + 0.07), top - 0.1, bevel=0.0)
        p.loft('white', octo(x, z, w + 0.16, d + 0.16), top - 0.08, octo(x, z, w + 0.16, d + 0.16), top + 0.1, bevel=0.0)
        p.loft('roof', octo(x, z, w - 0.25, d - 0.25), top + 0.1, octo(x, z, w - 0.5, d - 0.5), top + 0.18, bevel=0.0)
        top += 0.18
    elif c == 'russia':  # battered concrete bastion
        p.loft('wall', octo(x, z, w + 0.5, d + 0.5, 0.2), y, octo(x, z, w - 0.1, d - 0.1, 0.2), top, bevel=0.05)
        for r in rows:
            slits(p, x, z, w + 0.5 - 0.6 * (r - y) / h, d + 0.5 - 0.6 * (r - y) / h, r, h=0.26)
        p.box('red', (w + 0.08, 0.2, d + 0.08), (x, top - 0.28, z), bevel=0.0)
        p.box('accent', (w + 0.12, 0.09, d + 0.12), (x, top - 0.06, z), bevel=0.0)
        flat_roof(p, x, top + 0.03, z, w - 0.1, d - 0.1, parapet=0.28)
        top += 0.11
    elif c == 'china':  # red-columned pavilion
        walls(p, x, z, w, d, h, y=y, cornice=False)
        slits(p, x, z, w, d, rows[-1], h=0.45)
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.cyl('red', 0.15, h, (x + sx * w / 2, y + h / 2, z + sz * d / 2), seg=8)
        p.box('accent', (w + 0.08, 0.12, d + 0.08), (x, top - 0.2, z), bevel=0.0)
        china_roof(p, x, top, z, w, d, min(1.0, 0.3 + d * 0.14))
        top += min(1.0, 0.3 + d * 0.14)
        kit = False
    elif c == 'uk':  # brick with white stone bands
        walls(p, x, z, w, d, h, mat='brick', y=y, cornice=False)
        for r in rows:
            slits(p, x, z, w, d, r, h=0.44)
            p.box('white', (w + 0.06, 0.07, d + 0.06), (x, r - 0.1, z), bevel=0.0)
        p.box('accent', (w + 0.08, 0.12, d + 0.08), (x, top - 0.2, z), bevel=0.0)
        p.box('white', (w + 0.2, 0.14, d + 0.2), (x, top - 0.06, z), bevel=0.0)
        flat_roof(p, x, top + 0.08, z, w - 0.1, d - 0.1, parapet=0.3)
        for sx in (-1, 1):
            chimney(p, x + sx * w * 0.36, top, z - d * 0.34, 0.8)
        top += 0.16
    elif c == 'germany':  # glass ribbons under a floating slab
        walls(p, x, z, w, d, h, y=y, cornice=False)
        for r in rows:
            p.box('glass', (w + 0.05, 0.42, d + 0.05), (x, r, z), bevel=0.0)
            for i in range(int(w / 0.9) + 1):
                for s in (-1, 1):
                    p.box('trim', (0.07, 0.44, 0.04), (x - w / 2 + i * w / max(1, int(w / 0.9)), r, z + s * (d / 2 + 0.03)), bevel=0.0)
        p.box('trim', (w + 0.55, 0.2, d + 0.55), (x, top, z), bevel=0.05)
        p.box('accent', (w + 0.58, 0.07, d + 0.58), (x, top + 0.05, z), bevel=0.0)
        p.box('roof', (w + 0.3, 0.06, d + 0.3), (x, top + 0.2, z), bevel=0.0)
        top += 0.26
    else:  # france: pale stone under a mansard
        walls(p, x, z, w, d, h, y=y)
        for r in rows:
            slits(p, x, z, w, d, r, h=0.55)
        p.box('accent', (w + 0.14, 0.12, d + 0.14), (x, top - 0.22, z), bevel=0.0)
        mansard(p, x, top, z, w, d, min(1.1, 0.4 + d * 0.12))
        top += min(1.1, 0.4 + d * 0.12) + 0.1
        kit = False
    if door:
        zz = z + d / 2 + (0.14 if c == 'russia' else 0.03)
        p.box('tyre', (0.9, 1.15, 0.08), (x, y, zz), bevel=0.0)
        p.box('trim', (1.35, 0.18, 0.5), (x, y + 1.18, zz + 0.12), bevel=0.04)
        for s in (-1, 1):
            p.box('trim', (0.18, 1.2, 0.3), (x + s * 0.55, y, zz + 0.05), bevel=0.03)
        emblem(p, c, x, y + 1.62, zz, 0.24)
    if kit and w > 1.4 and d > 1.4:
        roofkit(p, x, top, z, w * 0.8, d * 0.8)
    return top


# ---- masts: each country's sensor tower --------------------------------------


def mast(p, c, x, z, h, r=1.0, y=None):
    y = G if y is None else y
    top = y + h
    if c == 'germany':  # slim concrete shaft with a radome
        disc(p, 'concrete', x, y, z, 0.42, h, 0.28, seg=12)
        disc(p, 'trim', x, top - 0.1, z, r * 0.75, 0.18, seg=12)
        dome(p, 'white', x, top + 0.08, z, r * 0.65, r * 0.8, seg=12)
        antenna(p, x, top + r * 0.8, z, 1.2, 0.0)
        return
    if c == 'france':  # curved iron legs
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.tube('trim', [(x + sx * 0.85, y, z + sz * 0.85), (x + sx * 0.42, y + h * 0.35, z + sz * 0.42), (x + sx * 0.18, top, z + sz * 0.18)], 0.07, seg=5)
        for f, wdt in ((0.18, 0.63), (0.35, 0.45), (0.62, 0.31), (0.85, 0.23)):
            for s in (-1, 1):
                p.tube('trim', [(x - wdt, y + h * f, z + s * wdt), (x + wdt, y + h * f, z + s * wdt)], 0.04, seg=4)
                p.tube('trim', [(x + s * wdt, y + h * f, z - wdt), (x + s * wdt, y + h * f, z + wdt)], 0.04, seg=4)
    else:
        lattice(p, x, z, y, top, 0.62, 0.24, levels=max(3, int(h / 0.9)), mat='red' if c == 'china' else 'metal')
    p.box('trim', (0.8, 0.12, 0.8), (x, top, z), bevel=0.02)
    if c == 'russia':  # flat radar array
        with p.rot((x, top + 0.8, z), pitch=-12):
            p.box('trim', (r * 1.8, r * 1.2, 0.18), (x, top + 0.18, z), bevel=0.04)
            for i in range(4):
                p.box('white', (r * 1.65, r * 0.2, 0.04), (x, top + 0.24 + i * r * 0.27, z + 0.11), bevel=0.0)
        p.box('red', (0.18, 0.18, 0.18), (x, top + 0.2 + r * 1.2, z), bevel=0.05)
    elif c == 'uk':  # rotating bar antenna
        p.cyl('metal', 0.1, 0.5, (x, top + 0.3, z), seg=8)
        p.hexa('white', [(x - r, top + 0.5, z - 0.05), (x + r, top + 0.5, z - 0.05), (x + r, top + 0.5, z + 0.25), (x - r, top + 0.5, z + 0.25)],
               [(x - r, top + 0.95, z - 0.2), (x + r, top + 0.95, z - 0.2), (x + r, top + 0.95, z - 0.1), (x - r, top + 0.95, z - 0.1)])
    elif c == 'china':
        dish(p, x, top + r * 0.8, z, r * 0.85, pitch=40, yaw=20)
        disc(p, 'amber', x, top + 0.12, z, 0.2, 0.2, seg=8)
    else:
        dish(p, x, top + r * 0.8, z, r, pitch=40, yaw=25)


def watchtower(p, c, x, z, h=2.6):
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.tube('red' if c == 'china' else 'metal', [(x + sx * 0.5, G, z + sz * 0.5), (x + sx * 0.36, G + h, z + sz * 0.36)], 0.06, seg=4)
        p.tube('metal', [(x - 0.45, G + h * 0.3, z + sx * 0.45), (x + 0.4, G + h * 0.75, z + sx * 0.4)], 0.03, seg=3)
    p.box('trim', (1.15, 0.12, 1.15), (x, G + h, z), bevel=0.02)
    p.box('brick' if c == 'uk' else 'wall', (1.0, 0.4, 1.0), (x, G + h + 0.12, z), bevel=0.05)
    p.box('glass', (0.92, 0.35, 0.92), (x, G + h + 0.52, z), bevel=0.0)
    y = G + h + 0.87
    if c == 'china':
        china_roof(p, x, y, z, 0.9, 0.9, 0.45)
    elif c == 'france':
        disc(p, 'roof', x, y, z, 0.8, 0.6, 0.05, seg=8)
    else:
        hip_roof(p, x, y, z, 1.1, 1.1, 0.28 if c != 'russia' else 0.14, top=0.35 if c != 'russia' else 0.95, over=0.1)
        floodz = z + 0.55
        p.box('lamp', (0.22, 0.16, 0.14), (x, y - 0.12, floodz), bevel=0.02)


# ---- command centres ---------------------------------------------------------


def pentagon(x, z, r):
    return [(x + r * math.sin(math.pi + k * math.tau / 5), z + r * math.cos(math.pi + k * math.tau / 5)) for k in range(5)]


def hq(c, b):
    apron(b, 14, 14)
    cz = -1.4
    # two wings
    for s in (-1, 1):
        hall(b, c, s * 4.9, -0.7, 3.2, 8.4, 3.0, door=(1.7, 1.5))
        hazard(b, s * 4.9, 4.2, 2.2)
    # the core, each country's own
    if c == 'usa':  # a two-tier pentagon fortress
        for r, y0, y1 in ((3.9, 0, 2.5), (2.7, 2.5, 4.3)):
            b.loft('wall', pentagon(0, cz, r + 0.25), G + y0, pentagon(0, cz, r), G + y1, bevel=0.07)
            for k in range(5):
                a, d2 = pentagon(0, cz, r + 0.12)[k], pentagon(0, cz, r + 0.12)[(k + 1) % 5]
                mx, mz = (a[0] + d2[0]) / 2, (a[1] + d2[1]) / 2
                with b.rot((mx, G, mz), yaw=math.degrees(math.atan2(mx, mz - cz))):
                    ln = math.dist(a, d2)
                    for i in range(int(ln / 0.62) - 1):
                        b.box('glass', (0.38, 0.55, 0.1), (mx - ln / 2 + 0.75 + i * 0.62, G + y0 + 0.75, mz - 0.02), bevel=0.0)
            b.loft('accent', pentagon(0, cz, r + 0.09), G + y1 - 0.3, pentagon(0, cz, r + 0.09), G + y1 - 0.14, bevel=0.0)
            b.loft('white', pentagon(0, cz, r + 0.16), G + y1 - 0.06, pentagon(0, cz, r + 0.16), G + y1 + 0.14, bevel=0.0)
            b.loft('roof', pentagon(0, cz, r - 0.2), G + y1 + 0.14, pentagon(0, cz, r - 0.45), G + y1 + 0.2, bevel=0.0)
        for sx in (-1, 1):
            roofkit(b, sx * 2.2, G + 2.7, cz + 0.5, 1.2, 1.6)
        mast(b, c, 0, cz - 0.4, 3.2, 2.0, y=G + 4.5)
        dome(b, 'white', 1.35, G + 4.5, cz + 0.5, 0.6, 0.7)
    elif c == 'russia':  # stepped bastion under a spire and star
        y = G
        for w, h in ((6.4, 2.6), (4.6, 1.8), (3.0, 1.5)):
            y = block(b, c, 0, cz, w, w * 0.9, h, y=y, kit=False)
        disc(b, 'trim', 0, y, cz, 0.85, 1.7, 0.14, seg=8)
        b.cyl('metal', 0.07, 1.0, (0, y + 2.1, cz), seg=6)
        star(b, 'red', 0, y + 2.9, cz - 0.06, 0.65, depth=0.14)
        for sx in (-1, 1):
            mast(b, c, sx * 2.5, cz - 2.0, 1.6, 0.8, y=G + 2.6)
    elif c == 'china':  # octagonal tiered command pagoda
        y = G
        for i, (r, h) in enumerate(((3.6, 2.2), (2.7, 1.5), (1.9, 1.3))):
            disc(b, 'wall', 0, y, cz, r, h, seg=8)
            for k in range(8):
                a = k * math.tau / 8
                b.cyl('red', 0.16, h, (r * math.cos(a), y + h / 2, cz + r * math.sin(a)), seg=8)
            for k in range(8):
                a = (k + 0.5) * math.tau / 8
                xx, zz = r * 0.93 * math.sin(a), cz + r * 0.93 * math.cos(a)
                with b.rot((xx, y, zz), yaw=math.degrees(a)):
                    b.box('glass', (r * 0.4, h * 0.45, 0.06), (xx, y + h * 0.28, zz), bevel=0.0)
            disc(b, 'accent', 0, y + h - 0.2, cz, r + 0.06, 0.14, seg=8)
            disc(b, 'roof', 0, y + h, cz, r + 0.85, 0.65, r * 0.55, seg=8)
            disc(b, 'trim', 0, y + h - 0.05, cz, r + 0.9, 0.09, seg=8)
            y += h + 0.6
        disc(b, 'amber', 0, y, cz, 0.3, 0.8, 0.05, seg=8)
        dish(b, 0, y + 1.6, cz, 0.9, pitch=40, yaw=20)
    elif c == 'uk':  # brick keep with a clock tower
        block(b, c, 0, cz, 6.4, 5.6, 2.8)
        y = block(b, c, 0, cz - 0.6, 2.8, 2.8, 4.2, y=G + 2.9, kit=False)
        b.box('white', (2.5, 1.5, 2.5), (0, y, cz - 0.6), bevel=0.1)
        for yaw in (0, 90, 180, 270):
            with b.rot((0, y + 0.75, cz - 0.6), yaw=yaw):
                b.cyl('marking', 0.6, 0.08, (0, y + 0.75, cz + 0.66), axis='z', seg=20)
                b.box('tyre', (0.08, 0.48, 0.05), (0, y + 0.75, cz + 0.72), bevel=0.0)
                b.box('tyre', (0.34, 0.08, 0.05), (0.13, y + 0.71, cz + 0.72), bevel=0.0)
        hip_roof(b, 0, y + 1.5, cz - 0.6, 2.7, 2.7, 1.6, top=0.08, over=0.1)
        for sx in (-1, 1):
            mast(b, c, sx * 2.4, cz - 1.9, 1.4, 0.9, y=G + 3.0)
    elif c == 'germany':  # slab block under a glazed dome
        block(b, c, 0, cz, 6.4, 5.8, 2.8, kit=False)
        disc(b, 'trim', 0, G + 3.05, cz, 2.3, 0.7, seg=20)
        dome(b, 'glass', 0, G + 3.75, cz, 2.15, 1.9, seg=20)
        for k in range(10):
            a = k * math.tau / 10
            b.tube('white', [(2.18 * math.cos(t) * math.cos(a), G + 3.75 + 1.93 * math.sin(t), cz + 2.18 * math.cos(t) * math.sin(a)) for t in (0, 0.4, 0.8, 1.15, 1.5)], 0.045, seg=4)
        disc(b, 'amber', 0, G + 5.6, cz, 0.35, 0.2, seg=10)
        for sx in (-1, 1):
            mast(b, c, sx * 2.6, cz - 2.2, 2.4, 0.8, y=G + 3.0)
    else:  # france: citadel with corner turrets and a gilded dome
        block(b, c, 0, cz, 5.8, 5.4, 3.0)
        for sx in (-1, 1):
            for sz in (-1, 1):
                x, zz = sx * 2.9, cz + sz * 2.7
                disc(b, 'wall', x, G, zz, 0.8, 4.0, seg=12)
                disc(b, 'accent', x, G + 3.6, zz, 0.85, 0.14, seg=12)
                disc(b, 'roof', x, G + 4.0, zz, 0.98, 1.4, 0.05, seg=12)
        disc(b, 'wall', 0, G + 3.0, cz, 1.7, 1.9, seg=16)
        for k in range(8):
            a = k * math.tau / 8
            b.box('glass', (0.36, 0.8, 0.36), (1.62 * math.sin(a), G + 3.9, cz + 1.62 * math.cos(a)), bevel=0.05)
        dome(b, 'roof', 0, G + 4.9, cz, 1.85, 1.8, seg=20)
        disc(b, 'amber', 0, G + 6.6, cz, 0.3, 0.8, 0.05, seg=8)
        mast(b, c, 0, cz - 2.2, 2.0, 0.8, y=G + 4.1)
    # entrance portal and helipad
    front = cz + (3.15 if c == 'usa' else 2.9)
    block(b, c, 0, front + 0.35, 3.0, 1.3, 1.7, kit=False, door=True)
    disc(b, 'asphalt', 0, G + 0.04, 4.85, 1.85, 0.02, seg=24)
    b.tube('accent', [(1.6 * math.cos(a), G + 0.07, 4.85 + 1.6 * math.sin(a)) for a in [i * math.tau / 20 for i in range(20)]], 0.07, seg=4, closed=True)
    for x, w, zz, d in ((-0.5, 0.2, 4.85, 1.4), (0.5, 0.2, 4.85, 1.4), (0, 0.85, 4.85, 0.2)):
        b.box('marking', (w, 0.02, d), (x, G + 0.065, zz), bevel=0.0)
    for sx in (-1, 1):
        floodlight(b, sx * 2.6, 6.3)
        boxes(b, sx * 2.4 - 0.3, 4.3)
        generator(b, sx * 4.9, -6.0)
    antenna(b, -6.4, G, -6.3, 4.5, 0.0)
    antenna(b, 6.4, G, -6.3, 4.5, 0.0)


# ---- war factory -------------------------------------------------------------


def factory(c, b):
    apron(b, 12.2, 9.9)
    # the assembly hall with its big door
    hall(b, c, -1.5, -1.2, 7.6, 6.8, 4.5, door=(4.8, 2.6))
    bay(b, -1.5, 3.6, 5.2, 2.5)
    hazard(b, -1.5, 2.6, 4.8)
    vehicle_in_build(b, -1.5, 2.9)
    # engineering annex with its own roof plant
    top = block(b, c, 4.3, -1.0, 2.8, 4.6, 2.4)
    block(b, c, 4.3, -2.1, 1.8, 1.8, 1.0, y=top, kit=False)
    # exhaust stacks, tanks and pipe runs
    for x in (3.5, 4.5):
        disc(b, 'metal', x, G, -4.2, 0.34, 5.4, 0.26, seg=10)
        for y in (1.6, 3.2, 4.7):
            disc(b, 'trim', x, G + y, -4.2, 0.38, 0.14, seg=10)
        disc(b, 'tyre', x, G + 5.4, -4.2, 0.2, 0.05, seg=10)
    for z in (1.9, 2.9):
        b.cyl('white', 0.45, 1.7, (4.6, G + 0.65, z), axis='x', seg=12, bevel=0.1)
        for x in (4.0, 5.2):
            b.box('dark', (0.16, 0.35, 0.7), (x, G, z), bevel=0.0)
    pipes(b, [(3.5, G + 2.0, -4.2), (3.5, G + 2.0, -3.4), (2.6, G + 2.0, -3.4)], r=0.14)
    mast(b, c, -5.5, -4.0, 4.2, 1.0)
    watchtower(b, c, 5.3, 4.1, 1.9)
    boxes(b, -5.6, 3.0, 4)
    generator(b, -5.2, 1.3) if c != 'russia' else boxes(b, -5.6, 1.2)
    floodlight(b, 2.0, 4.5)
    fence(b, 12.0, 9.7)


# ---- supply centre -----------------------------------------------------------


def supply(c, b):
    apron(b, 10, 7.6)
    hall(b, c, -2.6, -1.0, 4.4, 5.0, 3.1, door=(2.5, 1.7))
    hazard(b, -2.6, 1.9, 2.6, 0.4)
    top = block(b, c, 0.7, -2.4, 2.0, 2.2, 2.0)
    mast(b, c, 0.7, -2.7, 1.5, 0.75, y=top)
    # loading yard: crane over the stock, containers behind, a marked truck bay in front
    for x, y, z, m in ((2.7, 0, -2.2, 'paint'), (4.0, 0, -2.2, 'camo'), (3.35, 1.05, -2.2, 'accent'), (4.2, 0, 0.25, 'red')):
        container(b, x, G + y, z, m)
    portal_crane(b, 2.6, 0.2, 2.1, 2.7)
    bay(b, 2.8, 2.45, 3.6, 2.1)
    boxes(b, -4.5, 2.5, 4)
    boxes(b, -3.0, 2.7)
    boxes(b, 0.2, 0.0)
    floodlight(b, 0.4, 3.2)
    floodlight(b, -4.6, -3.4)
    fence(b, 9.8, 7.4)


# ---- barracks ----------------------------------------------------------------


def barracks(c, b):
    apron(b, 8.8, 6.6)
    hall(b, c, -2.2, -0.7, 3.5, 4.6, 2.7, door=(1.4, 1.35))
    block(b, c, 1.7, -1.4, 3.8, 2.8, 2.2, door=True)
    watchtower(b, c, 3.5, 1.9, 2.2)
    bay(b, 0.7, 1.9, 3.2, 1.9)
    for x in (-0.3, 0.7, 1.7):
        b.box('marking', (0.08, 0.015, 1.3), (x, G + 0.063, 1.9), bevel=0.0)
    sandbags(b, [(-4.0, 2.2), (-4.0, 2.9), (-2.6, 2.9)], rows=3)
    sandbags(b, [(-1.7, 2.9), (-1.0, 2.9)], rows=3)
    hazard(b, -2.2, 2.0, 1.6, 0.35)
    boxes(b, 3.2, -3.0)
    antenna(b, -4.1, G, -3.0, 3.6, 0.0)
    floodlight(b, 4.1, 0.2, 2.2)
    fence(b, 8.6, 6.4)


# ---- tech centre -------------------------------------------------------------


def tech(c, b):
    apron(b, 10.6, 9.1)
    block(b, c, -2.2, 1.0, 5.0, 3.8, 2.6, door=True)
    hall(b, c, -2.6, -2.8, 3.6, 2.6, 2.0)
    # the research dome on a drum
    x, z = 2.7, -1.5
    disc(b, 'wall', x, G, z, 2.0, 1.8, 1.85, seg=8)
    disc(b, 'accent', x, G + 1.5, z, 1.95, 0.14, seg=8)
    disc(b, 'trim', x, G + 1.8, z, 2.05, 0.22, seg=8)
    for k in range(8):
        a = (k + 0.5) * math.tau / 8
        b.box('glass', (0.55, 0.6, 0.55), (x + 1.62 * math.sin(a), G + 0.65, z + 1.62 * math.cos(a)), bevel=0.05)
    mat = 'white' if c in ('usa', 'russia', 'germany') else 'roof'
    dome(b, mat, x, G + 2.0, z, 1.7, 1.9, seg=16)
    if c != 'usa':
        for k in range(6):
            a = k * math.tau / 6
            b.tube('trim', [(x + 1.72 * math.cos(t) * math.cos(a), G + 2.0 + 1.93 * math.sin(t), z + 1.72 * math.cos(t) * math.sin(a)) for t in (0, 0.4, 0.8, 1.2, 1.55)], 0.05, seg=4)
    mast(b, c, -4.4, -0.2 if c == 'germany' else -3.9, 3.6, 0.9)
    dish(b, 1.3, G + 1.2, 2.7, 0.9, pitch=45, yaw=20)
    dish(b, 3.5, G + 1.0, 3.0, 0.7, pitch=50, yaw=-20)
    pipes(b, [(0.4, G + 0.6, 0.6), (1.4, G + 0.6, 0.6), (1.4, G + 0.6, -0.4)], r=0.13)
    generator(b, 4.2, 1.5)
    b.box('glow', (0.4, 0.4, 0.4), (4.6, G + 0.6, 3.8), bevel=0.1)
    b.box('metal', (0.2, 0.6, 0.2), (4.6, G, 3.8), bevel=0.0)
    fence(b, 10.4, 8.9)


TYPES = {f.__name__: f for f in (hq, factory, supply, barracks, tech)}
