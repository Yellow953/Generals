"""Every country's buildings. Each country has its own architecture (house()) and its own
design for every building type. Footprints are the unscaled game sizes; ground is y = G."""
import contextlib
import math

from mathutils import Matrix

from lib import Part, export, reset
from parts import *  # noqa: F403


def apron(p, w, d):
    from military import apron as lay
    lay(p, w, d)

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
    from military import block
    return block(p, c, x, z, w, d, h, y=y, door=entrance)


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


def emplacement_pad(p, r):
    def octagon(rr):
        return [(rr * math.sin((k + 0.5) * math.tau / 8), rr * math.cos((k + 0.5) * math.tau / 8)) for k in range(8)]

    p.loft('concrete', octagon(r * 1.09), G - 0.4, octagon(r), G + 0.05, bevel=0.0)
    for k in range(8):
        a = k * math.tau / 8
        x, z = r * 0.88 * math.sin(a), r * 0.88 * math.cos(a)
        with p.rot((x, G, z), yaw=math.degrees(a)):
            p.box('accent' if k % 2 == 0 else 'tyre', (r * 0.34, 0.03, 0.16), (x, G + 0.05, z), bevel=0.0)


def bunker_base(p, c, r=1.9, h=1.5):
    """The country's own plinth for a gun emplacement."""
    emplacement_pad(p, r * 1.3)
    for x, z in ((-r * 0.95, -r * 0.75), (-r * 0.7, -r * 1.0)):
        p.box('paint', (0.42, 0.34, 0.3), (x, G + 0.05, z), bevel=0.04)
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


# ---- power plants ------------------------------------------------------------


def power(c, b):
    apron(b, 7.5, 7.5)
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


# ---- oil derricks (pumpjacks) -------------------------------------------------


def derrick(c, b):
    from military import block, floodlight, hazard
    apron(b, 6.8, 6.8)
    b.box('asphalt', (5.6, 0.03, 5.6), (0, G + 0.03, 0), bevel=0.0)
    block(b, c, 2.35, -2.2, 1.5, 1.6, 1.3, kit=False)
    floodlight(b, 2.9, 2.9, 2.6)
    hazard(b, 1.9, 2.8, 1.4, 0.35)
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
    from military import block, floodlight
    emplacement_pad(b, 3.3)
    disc(b, 'concrete', 0, G, 0, 2.5, 0.35, seg=20)
    block(b, c, 0, -2.75, 1.7, 1.0, 0.9, kit=False)
    floodlight(b, 2.5, -1.9, 2.2)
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


# ---- airfields ----------------------------------------------------------------


def airfield(c, b):
    """A forward air base. Aircraft leave a stand, taxi east along the parallel taxiway, turn up the link onto
    the runway and roll west; landing is the reverse through the west link. Layout is mirrored in defs.js (PAD_SPOTS, RUNWAY)."""
    from military import apron as lay, drums, floodlight, hall, hazard, mast
    lay(b, 29.8, 15.8)
    y = G + 0.04
    RZ, TZ = -4.6, -0.9  # runway and taxiway centrelines
    # runway: threshold bars, centreline, touchdown zones, edge lights
    b.box('asphalt', (25.6, 0.03, 5.0), (-1.3, y, RZ), bevel=0.0)
    for i in range(11):
        b.box('marking', (1.2, 0.015, 0.2), (-12.5 + i * 2.2, y + 0.03, RZ), bevel=0.0)
    for x in (-13.2, 10.6):
        for k in range(5):
            b.box('marking', (1.3, 0.015, 0.3), (x, y + 0.03, RZ - 1.9 + k * 0.95), bevel=0.0)
    for x in (-8.5, 5.5):
        for sg in (-1, 1):
            b.box('marking', (2.0, 0.016, 0.5), (x, y + 0.03, RZ + sg * 1.2), bevel=0.0)
    for sg in (-1, 1):
        b.box('kerb', (25.6, 0.1, 0.2), (-1.3, y, RZ + sg * 2.6), bevel=0.0)
        for i in range(14):
            b.box('glow', (0.15, 0.15, 0.15), (-13.6 + i * 1.95, y + 0.1, RZ + sg * 2.6), bevel=0.02)
    # parallel taxiway with a link at each end and a lead-in to every stand
    b.box('asphalt', (27.4, 0.02, 1.8), (-0.6, y, TZ), bevel=0.0)
    b.box('amber', (27.0, 0.012, 0.08), (-0.6, y + 0.02, TZ), bevel=0.0)
    for x in (-13.0, 11.3):
        b.box('asphalt', (1.8, 0.02, 2.3), (x, y, (RZ + 2.5 + TZ - 0.9) / 2), bevel=0.0)
        b.box('amber', (0.08, 0.012, 2.3), (x, y + 0.02, (RZ + 2.5 + TZ - 0.9) / 2), bevel=0.0)
    for k, x in enumerate((-10.5, -5, 0.5, 6)):
        # stand with a hardened shelter behind it; the jet parks nose out, in front of the door
        b.box('asphalt', (4.4, 0.02, 4.2), (x, y, 2.3), bevel=0.0)
        pad_lines(b, x, 2.4, 4.0, 4.2, mat='accent', y=y + 0.02)
        b.box('amber', (0.08, 0.012, 1.8), (x, y + 0.02, 0.6), bevel=0.0)
        for i in range(k + 1):  # stand number as pips
            b.box('marking', (0.16, 0.014, 0.4), (x - k * 0.17 + i * 0.34, y + 0.025, 1.0), bevel=0.0)
        # shelter: sloped roof, dark doorway, tinted door frame, vent
        b.prism('wall2', [(4.4, y), (7.7, y), (7.7, y + 0.9), (4.4, y + 1.35)], 4.1, x, bevel=0.06)
        b.box('void', (3.3, 1.1, 0.08), (x, y, 4.37), bevel=0.0)
        b.box('door', (3.5, 0.16, 0.14), (x, y + 1.12, 4.36), bevel=0.03)
        for sg in (-1, 1):
            b.box('door', (0.18, 1.15, 0.14), (x + sg * 1.72, y, 4.36), bevel=0.03)
        b.box('accent', (4.0, 0.12, 0.1), (x, y + 1.27, 4.33), bevel=0.0)
        b.box('trim', (1.0, 0.14, 0.7), (x, y + 1.05, 6.3), bevel=0.04)
        b.box('glow', (0.18, 0.14, 0.18), (x - 1.5, y + 1.3, 4.3), bevel=0.03)
    # revetment walls between the stands
    for x in (-13.25, -7.75, -2.25, 3.25, 8.75):
        b.prism('wall', [(0.9, y), (4.4, y), (4.4, y + 0.9), (1.6, y + 0.9), (0.9, y + 0.35)], 0.4, x, bevel=0.06)
        b.box('accent', (0.44, 0.12, 3.0), (x, y + 0.6, 2.9), bevel=0.0)
        hazard(b, x, 0.7, 0.5, 0.35)
    # control tower, in the country's own style
    # control tower, in the country's own style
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
    # maintenance hangar at the east end (doors face the taxiway, so aircraft towed here come out onto it)
    hall(b, c, 12.4, 4.7, 4.6, 5.2, 3.8, door=(3.1, 2.4))
    hazard(b, 12.4, 7.4, 3.0, 0.4)
    mast(b, c, 14.2, 0.9, 3.4, 0.85)
    for x in (10.8, 12.0):  # fuel farm beside the taxiway
        disc(b, 'white', x, y, -3.0, 0.5, 1.4, seg=14)
        disc(b, 'red', x, y + 0.9, -3.0, 0.52, 0.18, seg=14)
    pipes(b, [(10.8, y + 0.2, -2.4), (12.0, y + 0.2, -2.4)], r=0.08)
    drums(b, 11.4, 1.6)
    for i in range(3):  # missile rack
        missile(b, -14.4 + i * 0.32, y + 0.42, 1.5, 1.7, 0.1)
    b.box('metal', (1.2, 0.3, 0.2), (-14.08, y, 0.9), bevel=0.0)
    b.box('metal', (1.2, 0.3, 0.2), (-14.08, y, 2.0), bevel=0.0)
    for x, z in ((14.4, 7.4), (-14.4, 7.4), (-14.4, -7.5), (4.0, -7.6)):
        floodlight(b, x, z, 3.0)


# ---- naval docks --------------------------------------------------------------


@contextlib.contextmanager
def lifted(p, dy):
    mark = len(p.pieces)
    yield
    for ob in p.pieces[mark:]:
        ob.data.transform(Matrix.Translation((0, 0, dy)))  # Blender z is up


def dock(c, b):
    b.box('concrete', (13.8, 0.8, 12.1), (0, 0.1, 0), bevel=0.08)
    top = 0.9
    for s in (-1, 1):
        for i in range(7):
            b.cyl('wood', 0.22, 1.6, (s * 6.9, 0.3, -5.4 + i * 1.8), seg=8)
            b.cyl('wood', 0.22, 1.6, (-5.4 + i * 1.8, 0.3, s * 6.05), seg=8)
        b.box('amber', (13.4, 0.03, 0.2), (0, top, s * 5.6), bevel=0.0)
    b.box('asphalt', (4.6, 0.03, 10.4), (3.8, top, 0), bevel=0.0)
    from military import block, boxes, floodlight, hall, mast
    # kit pieces stand on the ground, so lift them onto the quay
    with lifted(b, top - G):
        hall(b, c, -3.8, 2.0, 4.6, 4.4, 3.0, door=(2.7, 1.7))
        roof = block(b, c, -3.8, -3.0, 4.6, 3.4, 2.2, door=True)
        mast(b, c, -3.8, -3.6, 1.8, 0.8, y=roof)
        boxes(b, -0.4, 4.6, 4)
        boxes(b, -0.6, -4.6)
        floodlight(b, -0.6, 0.0)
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
    apron(b, 10.6, 9.1)
    from military import block, generator
    block(b, c, -3.0, 1.8, 4.0, 3.4, 2.2, door=True)
    generator(b, -4.0, -0.8)
    disc(b, 'concrete', 1.4, G, -0.8, 1.7, 1.6, 1.3, seg=12)
    for s in (-1, 1):
        b.hexa('white', [(1.4 + s * 0.7, G + 1.5, -1.5), (1.4 + s * 1.0, G + 1.5, -1.5), (1.4 + s * 1.0, G + 1.5, -0.1), (1.4 + s * 0.7, G + 1.5, -0.1)],
               [(1.4 + s * 0.7, G + 4.4, -1.0), (1.4 + s * 1.0, G + 4.4, -1.0), (1.4 + s * 1.0, G + 4.4, -0.6), (1.4 + s * 0.7, G + 4.4, -0.6)])
    dish(b, 1.4, G + 4.6, -0.6, 3.2, pitch=42)
    for x, z in ((-3.6, -2.8), (-1.6, -3.0)):
        dish(b, x, G + 1.6, z, 0.9, pitch=50, yaw=-20)
    dome(b, 'white', 4.0, G, 2.6, 1.1, 1.5, seg=12)
    antenna(b, 4.4, G, -3.6, 5.0, 0)
    b.box('glow', (0.4, 0.15, 0.4), (4.6, G, 3.9), bevel=0.0)
    fence(b, 10.4, 8.9)


def patriot(c, b):
    sandbags(b, [(-1.9, 1.6), (-1.9, -1.9), (1.9, -1.9), (1.9, 1.6)], rows=3)
    apron(b, 4.0, 4.0)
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
    apron(b, 4.1, 4.1)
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
    apron(b, 4.1, 4.1)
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
    from military import block, boxes, floodlight, hall, hazard
    apron(b, 8.8, 6.6)
    hall(b, c, -1.2, -0.7, 5.2, 4.8, 3.4, door=(2.8, 1.8))
    hazard(b, -1.2, 2.3, 2.8, 0.4)
    top = block(b, c, 2.9, -1.6, 2.2, 3.0, 1.9, kit=False)
    for z in (-2.3, -0.9):  # robot arms
        disc(b, 'amber', 2.9, top, z, 0.34, 0.25)
        b.tube('amber', [(2.9, top + 0.25, z), (3.1, top + 1.5, z - 0.3), (2.0, top + 1.6, z + 0.2)], 0.14, seg=8)
        b.box('metal', (0.34, 0.4, 0.34), (2.0, top + 1.2, z + 0.2), bevel=0.06)
    b.box('metal', (1.3, 0.35, 2.4), (2.9, G + 0.35, 1.4), bevel=0.03)  # conveyor
    for i in range(3):
        crate(b, 2.9, 0.6 + i * 0.8, 0.55, y=G + 0.7, mat='metal')
    boxes(b, -4.0, 2.4, 3)
    floodlight(b, 4.0, 2.9, 2.4)
    for x in (-3.9, 1.5):
        b.box('glow', (0.14, 0.14, 0.14), (x, G, 2.0), bevel=0.0)
    fence(b, 8.6, 6.4)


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
    apron(b, 10, 7.6)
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
    apron(b, 4.1, 4.1)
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
    apron(b, 9.9, 9.9)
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
    apron(b, 4.1, 4.1)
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
    apron(b, 4.1, 4.1)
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


TYPES = {f.__name__: f for f in (power, derrick, turret, howitzer, sam, airfield, dock,
                                 satellite, patriot, bunker, pillbox, autofab, railgun, trade, eiffel, silo, s300, propaganda, quad)}
NATIONAL = {'usa': ('satellite', 'patriot'), 'uk': ('bunker', 'pillbox'), 'germany': ('autofab', 'railgun'),
            'france': ('trade', 'eiffel'), 'russia': ('silo', 's300'), 'china': ('propaganda', 'quad')}


SMALL = ('turret', 'sam', 'howitzer', 'bunker', 'pillbox', 'railgun', 'quad', 'patriot', 's300', 'eiffel', 'propaganda')


def build(country, kind):
    import military  # builds on the helpers above
    reset()
    military.paint(country)
    b = Part('body')
    out = {**TYPES, **military.TYPES}[kind](country, b)
    parts, muzzle = [], None
    if isinstance(out, tuple):
        parts, muzzle = out
    elif out:
        parts = out
    export([b] + parts, muzzle=muzzle, texture=2048 if kind == 'airfield' else 512 if kind in SMALL else 1024, painted=True)
