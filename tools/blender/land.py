"""Land vehicles of Russia, China, the UK, Germany and France (the US ones have their own scripts).
Metres in; export() applies the same game scale per role as the US models. Front = +z."""
import math

from lib import Part, export, reset
from parts import *  # noqa: F403

SCALE = {'tank': 0.75, 'humvee': 1.0, 'avenger': 0.8, 'artillery': 0.72, 'towed': 0.6, 'mrls': 0.66, 'lrsam': 0.62, 'truck': 0.6, 'dozer': 0.78}

# ---- shared layouts -----------------------------------------------------------


def hull(b, half_l, half_w, deck, wheels, road_r=0.36, skirt='plates', nose=0.75, track_w=0.58, plates=6):
    """Tracked hull with running gear and side skirts. Front at +half_l."""
    x = half_w - track_w / 2
    zs = [half_l - 1.05 - i * (2 * half_l - 2.0) / (wheels - 1) for i in range(wheels)]
    tracks(b, x, track_w, zs, road_r, (half_l - 0.4, 0.72, 0.32), (-half_l + 0.4, 0.74, 0.34))
    b.prism('paint', [(half_l, 0.95), (half_l - nose * 2, deck), (-half_l, deck), (-half_l, 0.75), (-half_l + 0.5, 0.45), (half_l - 0.55, 0.45)], (x - track_w / 2) * 2 + 0.06)
    for s in (-1, 1):
        b.prism('paint', [(half_l, 1.06), (half_l - 0.7, deck - 0.02), (-half_l, deck - 0.02), (-half_l, 1.06)], track_w + 0.08, x=s * x, bevel=0.02)
        if skirt:
            ln = (2 * half_l - 0.5) / plates
            for i in range(plates):
                z = half_l - 0.3 - ln * (i + 0.5)
                low = 0.6 if skirt == 'deep' or i < 2 else 0.74
                b.box('paint', (0.07, 1.1 - low, ln - 0.04), (s * (half_w + 0.05), low, z), bevel=0.02)
                if skirt == 'blocks' and i < 4:
                    b.box('paint', (0.14, 0.34, ln * 0.7), (s * (half_w + 0.1), 0.72, z), bevel=0.03)
        headlight(b, s * (x + 0.05), deck - 0.1, half_l - 0.55, 0.08)
        b.box('accent', (0.02, 0.14, 0.6), (s * (half_w + (0.18 if skirt == 'blocks' else 0.09)), 0.9, -half_l * 0.35), bevel=0.0)
        b.box('tyre', (track_w, 0.3, 0.05), (s * x, 0.65, -half_l - 0.06), bevel=0.0)


def engine_deck(b, deck, z, w=1.9, d=1.5):
    louvres(b, -w * 0.26, deck, z, w * 0.45, d, 9)
    louvres(b, w * 0.26, deck, z, w * 0.45, d, 9)


def turret_shell(t, low, top, y0, y1, bevel=0.05):
    """Mirrored outline: give the right half front to back as (x, z)."""
    full = lambda half: half + [(-x, z) for x, z in reversed(half)]
    t.loft('paint', full(low), y0, full(top), y1, bevel=bevel)


def hatch(t, x, y, z, r=0.36):
    t.cyl('paint', r, 0.14, (x, y + 0.06, z), seg=16, bevel=0.02)
    for k in range(5):
        a = k * math.tau / 5
        t.box('glass', (0.12, 0.08, 0.08), (x + r * 0.9 * math.sin(a), y + 0.08, z + r * 0.9 * math.cos(a)), bevel=0.0)


def sight(t, x, y, z, w=0.4, h=0.34):
    t.box('paint', (w, h, 0.4), (x, y, z), bevel=0.05)
    t.box('glass', (w * 0.7, h * 0.55, 0.02), (x, y + h * 0.25, z + 0.21), bevel=0.0)


def pods(t, kind, cols, rows, size, length, pivot, pitch, mat='paint', gap=0.05):
    """Bank of launch tubes or canisters, elevated about its rear end. pivot = (x, y, z)."""
    x0, y0, z0 = pivot
    step = size + gap
    with t.rot(pivot, pitch=pitch):
        for i in range(cols):
            for j in range(rows):
                x = x0 + (i - (cols - 1) / 2) * step
                y = y0 + j * step
                zc = z0 + length / 2 - 0.25
                if kind == 'tube':
                    t.cyl(mat, size / 2, length, (x, y, zc), axis='z', seg=10)
                    for dz in (-length * 0.3, length * 0.2, length * 0.46):
                        t.cyl('dark', size / 2 + 0.02, 0.07, (x, y, zc + dz), axis='z', seg=10)
                    t.cyl('tyre', size * 0.34, 0.03, (x, y, zc + length / 2 + 0.01), axis='z', seg=10)
                else:
                    t.box(mat, (size, size, length), (x, y - size / 2, zc), bevel=size * 0.1)
                    for dz in (-length * 0.3, length * 0.05, length * 0.4):
                        t.box('dark', (size + 0.03, size + 0.03, 0.07), (x, y - size / 2 - 0.015, zc + dz), bevel=0.0)
                    t.box('marking', (size * 0.65, size * 0.65, 0.03), (x, y - size * 0.325, zc + length / 2 + 0.005), bevel=0.0)
        t.box('accent', (step * cols * 0.5, 0.02, 0.5), (x0, y0 + (rows - 1) * step + size / 2 + 0.005, z0 + length * 0.3), bevel=0.0)


def truck_base(b, front, rear, axle_z, cab_len=1.9, cab_h=1.9, w=1.22, r=0.62, style='flat', deck=True):
    """Wheeled chassis with a cab at the front. style: flat, slope, bonnet, low."""
    axles(b, w - 0.2, axle_z, r, 0.44)
    y = r * 1.9
    chassis(b, 0.5, rear, front - 0.4, y)
    z0 = front - cab_len
    if style == 'bonnet':
        b.prism('paint', [(front, y - 0.1), (front, y + 0.75), (front - 1.3, y + 0.85), (front - 1.3, y - 0.1)], w * 1.6, bevel=0.1)
        cab(b, w, z0 - 0.6, front - 1.25, y - 0.1, y - 0.1 + cab_h, rake=0.15, glass_from=0.55)
        louvres(b, 0, y + 0.86, front - 0.65, w * 0.9, 0.7, 6)
    else:
        rake = {'flat': 0.12, 'slope': 0.5, 'low': 0.35}[style]
        cab(b, w, z0, front, y - 0.15, y - 0.15 + cab_h, rake=rake, glass_from=0.52 if style != 'slope' else 0.48)
    bumper(b, y - 0.55, front + 0.12, w * 1.9)
    for s in (-1, 1):
        headlight(b, s * (w - 0.3), y - 0.05, front + 0.03, 0.11)
        for z in axle_z:
            b.box('paint', (0.5, 0.1, r * 2.2), (s * (w - 0.2), 2 * r + 0.08, z), bevel=0.02)
        b.box('accent', (0.02, 0.18, 0.55), (s * (w + 0.015), y + 0.15, front - cab_len * 0.6), bevel=0.0)
    if deck:
        b.box('paint', (w * 1.9, 0.16, z0 - rear - (0.7 if style == 'bonnet' else 0.2)), (0, y, (z0 - (0.7 if style == 'bonnet' else 0.2) + rear) / 2), bevel=0.03)
    return y + 0.16


def jacks(b, w, zs, y):
    for s in (-1, 1):
        for z in zs:
            b.box('metal', (0.35, 0.14, 0.14), (s * (w - 0.05), y - 0.3, z), bevel=0.0)
            b.box('metal', (0.18, y - 0.25, 0.18), (s * (w + 0.12), 0.1, z), bevel=0.02)
            b.box('metal', (0.5, 0.08, 0.5), (s * (w + 0.14), 0.04, z), bevel=0.0)


def radar_face(t, x, y, z, w, h, lean=-12, round_=False):
    with t.rot((x, y, z), pitch=-lean):
        if round_:
            t.cyl('paint', w / 2, 0.22, (x, y + h / 2, z), axis='z', seg=18, bevel=0.03)
            t.cyl('white', w * 0.42, 0.03, (x, y + h / 2, z + 0.12), axis='z', seg=18)
        else:
            t.box('paint', (w, h, 0.22), (x, y, z), bevel=0.04)
            t.box('white', (w * 0.84, h * 0.84, 0.03), (x, y + h * 0.08, z + 0.12), bevel=0.0)


def cargo(front_z, bed_z, y, w, kind='crate'):
    """The two loads a supply truck can carry: containers and oil drums."""
    c = Part('crate', origin=(0, y, bed_z))
    ln = (front_z - bed_z) * 2
    for i, mat in enumerate(('paint', 'wood')):
        z = bed_z + (0.5 - i) * ln / 2
        c.box(mat, (w, 1.25, ln / 2 - 0.12), (0, y, z), bevel=0.04)
        for k in range(5):
            c.box('dark', (w + 0.04, 1.1, 0.05), (0, y + 0.08, z - ln * 0.18 + k * ln * 0.09), bevel=0.0)
    c.box('accent', (w + 0.06, 0.14, ln * 0.3), (0, y + 0.85, bed_z), bevel=0.0)
    d = Part('barrels', origin=(0, y, bed_z))
    n = int(ln / 1.1)
    for x in (-0.55, 0.55):
        for i in range(n):
            z = bed_z + (i - (n - 1) / 2) * 1.1
            drum(d, x, z, y=y, mat='tyre', r=0.5, h=1.2)
            d.cyl('accent', 0.52, 0.12, (x, y + 0.9, z), seg=12)
    return [c, d]


def bed_sides(b, z0, z1, y, w, h=0.45, tilt_frame=False):
    for s in (-1, 1):
        b.box('paint', (0.09, h, z1 - z0), (s * w, y, (z0 + z1) / 2), bevel=0.02)
        for i in range(int((z1 - z0) / 0.8) + 1):
            b.box('dark', (0.03, h, 0.07), (s * (w + 0.055), y, z0 + 0.1 + i * 0.8), bevel=0.0)
    b.box('paint', (w * 2, h, 0.09), (0, y, z0), bevel=0.02)
    b.box('paint', (w * 2, h + 0.5, 0.09), (0, y, z1), bevel=0.02)
    if tilt_frame:
        for z in (z0 + 0.2, (z0 + z1) / 2, z1 - 0.2):
            b.tube('metal', [(-w, y, z), (-w, y + 1.5, z), (-w * 0.7, y + 1.75, z), (w * 0.7, y + 1.75, z), (w, y + 1.5, z), (w, y, z)], 0.04, seg=4)


def blade(b, z, w, y=0.1, v=0.0, teeth=True):
    for s in (-1, 1):
        with b.rot((0, y, z), yaw=-s * v):
            for dz, yy, p_ in ((0.0, y, -18), (0.1, y + 0.36, 0), (0.0, y + 0.72, 20)):
                with b.rot((s * w / 4, yy + 0.2, z + dz), pitch=p_):
                    b.box('paint', (w / 2, 0.42, 0.14), (s * w / 4, yy, z + dz), bevel=0.02)
            b.box('metal', (w / 2, 0.12, 0.2), (s * w / 4, y - 0.06, z - 0.04), bevel=0.0)
            if teeth:
                for i in range(3):
                    b.box('metal', (0.14, 0.12, 0.28), (s * (0.2 + i * w / 6), y - 0.08, z + 0.08), bevel=0.0)


def arm(b, base, elbow, tip, tool='bucket'):
    b.cyl('metal', 0.34, 0.25, (base[0], base[1], base[2]), seg=14)
    b.tube('paint', [base, elbow], 0.17, seg=8)
    b.tube('paint', [elbow, tip], 0.12, seg=8)
    b.tube('metal', [(base[0], base[1] + 0.1, base[2] + 0.4), (elbow[0], elbow[1] - 0.25, (base[2] + elbow[2]) / 2)], 0.06, seg=6)
    x, y, z = tip
    if tool == 'bucket':
        b.prism('metal', [(z - 0.1, y + 0.15), (z + 0.55, y), (z + 0.4, y - 0.45), (z - 0.1, y - 0.3)], 0.8, x=x, bevel=0.03)
    else:
        for s in (-0.22, 0.22):
            b.tube('metal', [(x, y, z), (x + s, y - 0.15, z + 0.25), (x + s * 0.5, y - 0.45, z + 0.35)], 0.05, seg=5)


# ---- tanks ---------------------------------------------------------------------


def tank(c):
    b = Part('body')
    t = Part('turret', origin=(0, 1.5, 0))
    if c == 'russia':  # T-90M: low, six wheels, angular welded turret, reactive armour, cage
        hull(b, 3.45, 1.78, 1.38, 6, 0.39, skirt='blocks')
        engine_deck(b, 1.38, -2.4)
        for i in range(5):
            b.box('paint', (0.42, 0.09, 0.5), ((i - 2) * 0.45, 1.33, 2.2), bevel=0.02)
        turret_shell(t, [(0.45, 1.75), (1.5, 0.55), (1.4, -1.0), (0.9, -2.0)], [(0.35, 1.2), (1.15, 0.35), (1.15, -0.9), (0.8, -1.9)], 1.42, 2.15)
        for s in (-1, 1):  # wedge reactive armour
            for i in range(3):
                with t.rot((s * (0.6 + i * 0.35), 1.8, 1.45 - i * 0.4), yaw=s * 48):
                    t.box('paint', (0.5, 0.5, 0.2), (s * (0.6 + i * 0.35), 1.5, 1.45 - i * 0.4), bevel=0.06)
            smoke_pots(t, s, 1.3, 1.85, -0.8, n=4)
        for i in range(9):  # bustle cage
            t.box('metal', (0.04, 0.55, 0.04), (-1.0 + i * 0.25, 1.5, -2.45), bevel=0.0)
        t.box('metal', (2.1, 0.05, 0.05), (0, 2.05, -2.45), bevel=0.0)
        stowage(t, 0, 1.55, -2.15, 1.7, 0.5, 0.35)
        hatch(t, -0.55, 2.15, -0.5)
        sight(t, 0.6, 2.15, 0.1)
        mg(t, -0.55, 2.28, -0.2, 1.0)
        gun(t, 1.8, 1.5, 6.1, 0.115, evac=3.6, sleeves=4)
        for x in (-0.8, 0.8):
            b.cyl('paint', 0.3, 1.2, (x, 1.35, -3.65), axis='x', seg=12)
        L, gy = 6.2, 1.8
    elif c == 'china':  # Type 99A: long, arrow-shaped frontal armour, tall sights
        hull(b, 3.8, 1.85, 1.45, 6, 0.37, skirt='deep', plates=7)
        engine_deck(b, 1.45, -2.7, 2.0, 1.7)
        turret_shell(t, [(0.25, 2.35), (1.65, 0.5), (1.55, -1.6), (1.2, -2.4)], [(0.2, 1.5), (1.25, 0.2), (1.3, -1.5), (1.05, -2.3)], 1.5, 2.3)
        for s in (-1, 1):
            smoke_pots(t, s, 1.5, 2.0, -1.1, n=3)
            t.box('paint', (0.1, 0.45, 1.5), (s * 1.62, 1.6, -1.1), bevel=0.02)
            antenna(t, s * 0.9, 2.3, -2.1, 1.7)
        stowage(t, 0, 1.6, -2.65, 2.4, 0.5, 0.4)
        sight(t, 0.7, 2.3, 0.0, 0.45, 0.5)
        t.cyl('paint', 0.24, 0.45, (-0.7, 2.5, 0.2), seg=12, bevel=0.05)
        hatch(t, -0.5, 2.3, -0.8)
        hatch(t, 0.55, 2.3, -0.9, 0.3)
        mg(t, 0.55, 2.42, -0.7, 1.0)
        gun(t, 1.85, 1.8, 6.5, 0.12, evac=4.0, sleeves=4)
        L, gy = 6.6, 1.85
    elif c == 'uk':  # Challenger 2: long rounded-wedge turret, thermal sleeve, no-evacuator look
        hull(b, 3.9, 1.76, 1.48, 6, 0.4, skirt='deep', nose=0.6)
        engine_deck(b, 1.48, -2.8, 2.0, 1.7)
        turret_shell(t, [(0.55, 1.7), (1.5, 0.6), (1.55, -1.5), (1.4, -2.6)], [(0.5, 0.9), (1.05, 0.3), (1.3, -1.4), (1.2, -2.5)], 1.52, 2.42, 0.1)
        t.box('paint', (1.1, 0.5, 0.5), (0, 1.65, 1.6), bevel=0.15)
        for s in (-1, 1):
            smoke_pots(t, s, 1.25, 2.1, 0.5, n=3)
            stowage(t, s * 1.55, 1.65, -1.9, 0.3, 0.5, 1.2)
            antenna(t, s * 1.1, 2.42, -2.2, 2.0)
        stowage(t, 0, 1.65, -2.9, 2.6, 0.45, 0.55)
        t.box('paint', (0.55, 0.4, 0.6), (0.65, 2.4, -0.1), bevel=0.08)  # thermal imager box
        sight(t, -0.55, 2.42, 0.0, 0.35, 0.42)
        hatch(t, -0.6, 2.42, -0.9, 0.42)
        mg(t, -0.6, 2.55, -0.6, 1.0, shield=True)
        gun(t, 1.9, 1.7, 6.7, 0.12, evac=4.3, sleeves=5)
        L, gy = 6.8, 1.9
    elif c == 'germany':  # Leopard 2A7: sharp arrowhead add-on armour, long L/55 gun
        hull(b, 3.8, 1.87, 1.45, 7, 0.34, skirt='deep', plates=7)
        engine_deck(b, 1.45, -2.7, 2.1, 1.8)
        for s in (-1, 1):
            b.cyl('dark', 0.34, 0.08, (s * 0.55, 1.1, -3.82), axis='z', seg=14)
        turret_shell(t, [(0.32, 2.3), (1.7, 0.65), (1.65, -1.9), (1.45, -2.6)], [(0.3, 1.75), (1.45, 0.45), (1.5, -1.8), (1.35, -2.5)], 1.52, 2.32, 0.02)
        for s in (-1, 1):
            t.box('tyre', (0.03, 0.7, 0.05), (s * 0.42, 1.56, 2.0), bevel=0.0)
            smoke_pots(t, s, 1.68, 1.95, -1.7, n=4)
            antenna(t, s * 1.2, 2.32, -2.3, 1.8)
        sight(t, 0.75, 2.3, 0.35, 0.42, 0.4)
        t.cyl('paint', 0.22, 0.5, (-0.35, 2.55, -0.7), seg=12, bevel=0.04)  # PERI
        t.box('glass', (0.2, 0.16, 0.04), (-0.35, 2.55, -0.47), bevel=0.0)
        hatch(t, 0.65, 2.32, -0.85)
        hatch(t, -0.8, 2.32, -0.1, 0.32)
        mg(t, -0.8, 2.45, 0.1, 1.0)
        stowage(t, 0, 1.6, -2.85, 2.8, 0.5, 0.45)
        gun(t, 1.88, 1.9, 7.2, 0.115, evac=4.5, sleeves=3)
        L, gy = 7.3, 1.88
    else:  # france, Leclerc: compact, flat-topped turret with modular side blocks
        hull(b, 3.45, 1.8, 1.4, 6, 0.36, skirt='plates', plates=6)
        engine_deck(b, 1.4, -2.4, 2.0, 1.6)
        turret_shell(t, [(0.4, 1.55), (1.45, 0.9), (1.5, -1.9), (1.25, -2.5)], [(0.38, 1.35), (1.3, 0.8), (1.35, -1.85), (1.1, -2.4)], 1.45, 2.35, 0.03)
        for s in (-1, 1):
            for i in range(4):
                t.box('paint', (0.16, 0.66, 0.6), (s * 1.52, 1.55, 0.5 - i * 0.64), bevel=0.03)
            t.cyl('paint', 0.28, 0.5, (s * 1.1, 2.1, -2.6), axis='z', seg=10)  # Galix pods
            antenna(t, s * 0.9, 2.35, -2.2, 1.7)
        t.cyl('paint', 0.28, 0.55, (-0.55, 2.62, -0.4), seg=14, bevel=0.06)  # HL-70 sight
        t.box('glass', (0.24, 0.2, 0.04), (-0.55, 2.62, -0.11), bevel=0.0)
        sight(t, 0.65, 2.35, 0.55, 0.45, 0.3)
        hatch(t, 0.6, 2.35, -0.8)
        mg(t, 0.6, 2.48, -0.5, 1.0)
        stowage(t, 0, 1.55, -2.75, 2.1, 0.55, 0.45)
        gun(t, 1.88, 1.4, 6.4, 0.115, evac=3.9, sleeves=6)
        L, gy = 6.5, 1.88
    t.box('accent', (0.9, 0.025, 0.55), (0, {'russia': 2.15, 'china': 2.3, 'uk': 2.42, 'germany': 2.32, 'france': 2.35}[c], -1.55), bevel=0.0)
    return [b, t], (0, gy, L)


# ---- light vehicles -------------------------------------------------------------


def humvee(c):
    b = Part('body')
    if c == 'russia':  # BTR-80: boat-hulled 8x8 with a small conical turret
        axles(b, 1.15, (2.3, 0.95, -0.75, -2.1), 0.55, 0.4)
        b.prism('paint', [(3.55, 1.35), (2.7, 2.05), (-3.2, 2.05), (-3.5, 1.7), (-3.2, 1.0), (2.9, 1.0)], 2.35, bevel=0.1)
        b.box('paint', (1.5, 0.45, 6.0), (0, 0.62, -0.1), bevel=0.15)
        for s in (-1, 1):
            b.prism('paint', [(3.1, 1.25), (2.7, 1.5), (-3.2, 1.5), (-3.3, 1.25)], 0.55, x=s * 1.25, bevel=0.04)
            b.prism('glass', [(3.08, 1.74), (3.12, 1.74), (2.82, 1.99), (2.78, 1.99)], 0.75, x=s * 0.55, bevel=0.0)
            b.box('dark', (0.04, 0.55, 0.8), (s * 1.19, 1.4, 0.15), bevel=0.0)
            for z in (1.5, -0.9, -1.6):
                b.box('tyre', (0.03, 0.12, 0.16), (s * 1.19, 1.8, z), bevel=0.0)
            headlight(b, s * 0.8, 1.35, 3.5, 0.1)
            b.box('accent', (0.02, 0.18, 0.7), (s * 1.195, 1.6, -0.3), bevel=0.0)
        louvres(b, 0, 2.05, -2.5, 1.7, 1.0, 8)
        hatch(b, -0.55, 2.05, 2.0, 0.32)
        hatch(b, 0.55, 2.05, 2.0, 0.32)
        t = Part('turret', origin=(0, 2.05, 0.7))
        t.lathe('paint', [(2.05, 0.02), (2.05, 0.78), (2.55, 0.5), (2.55, 0.02)], (0, 0, 0.7), seg=14, axis='y')
        gun(t, 2.34, 1.2, 2.9, 0.055, mat='tyre', x=0.08, sleeves=1)
        t.cyl('tyre', 0.03, 0.9, (-0.18, 2.34, 1.6), axis='z', seg=6)
        t.box('accent', (0.4, 0.02, 0.3), (0, 2.555, 0.6), bevel=0.0)
        antenna(b, 1.0, 2.05, 1.0, 1.9)
        return [b, t], (0.08, 2.34, 3.0)
    if c == 'china':  # Dongfeng Mengshi: wide angular 4x4
        axles(b, 0.95, (1.55, -1.55), 0.5, 0.38)
        chassis(b, 0.5, -2.2, 1.9, 0.8)
        b.prism('paint', [(2.35, 0.75), (2.3, 1.22), (0.95, 1.38), (0.95, 0.65), (1.15, 0.65), (1.3, 1.08), (2.1, 1.08)], 2.2, bevel=0.04)
        b.box('paint', (1.35, 0.5, 1.3), (0, 0.72, 1.55))
        cab(b, 1.08, -1.35, 0.98, 0.65, 2.05, rake=0.32, glass_from=0.55)
        b.prism('paint', [(-1.35, 0.75), (-1.35, 1.5), (-2.4, 1.35), (-2.4, 0.75)], 2.16, bevel=0.05)
        for i in range(5):
            b.box('tyre', (0.14, 0.2, 0.03), ((i - 2) * 0.2, 0.92, 2.34), bevel=0.0)
        top = 2.05
    elif c == 'uk':  # Jackal: open, high-sided patrol vehicle with a roll cage
        axles(b, 1.0, (1.75, -0.6, -1.9), 0.55, 0.4)
        chassis(b, 0.5, -2.6, 2.2, 0.85)
        b.prism('paint', [(2.5, 0.8), (2.4, 1.3), (1.5, 1.45), (1.2, 0.8)], 1.9, bevel=0.08)
        for s in (-1, 1):
            b.prism('paint', [(1.5, 0.75), (1.35, 1.65), (-0.2, 1.5), (-2.5, 1.55), (-2.5, 0.95)], 0.16, x=s * 1.0, bevel=0.03)
            b.box('paint', (0.4, 0.08, 1.2), (s * 1.05, 1.18, 1.75), bevel=0.02)
            stowage(b, s * 1.18, 1.1, -1.25, 0.25, 0.45, 0.8)
            b.tube('metal', [(s * 0.95, 1.5, 0.9), (s * 0.85, 2.35, 0.2), (s * 0.85, 2.35, -1.0), (s * 0.95, 1.5, -1.6)], 0.05, seg=6)
            b.box('dark', (0.55, 0.6, 0.15), (s * 0.5, 1.0, 0.2), bevel=0.08)  # seats
            jerry = (s * 0.6, 1.55, -2.55)
            b.box('camo', (0.35, 0.5, 0.2), jerry, bevel=0.06)
        b.box('paint', (1.9, 0.12, 4.0), (0, 0.85, -0.6), bevel=0.0)
        b.box('paint', (1.9, 0.4, 0.12), (0, 1.0, 1.3), bevel=0.02)
        b.box('glass', (1.5, 0.28, 0.05), (0, 1.45, 1.32), bevel=0.0)
        for z in (0.2, -1.0):
            b.tube('metal', [(-0.85, 2.35, z), (0.85, 2.35, z)], 0.05, seg=6)
        stowage(b, 0, 1.0, -1.9, 1.4, 0.55, 0.9, mat='camo')
        top = 2.35
    elif c == 'germany':  # Fennek: low wedge nose, huge faceted glazing, mast sight
        axles(b, 1.05, (1.8, -1.6), 0.55, 0.42)
        b.prism('paint', [(2.9, 0.85), (2.6, 1.15), (1.3, 1.45), (-2.6, 1.6), (-2.7, 0.9), (-2.2, 0.55), (2.2, 0.55)], 1.7, bevel=0.1)
        for s in (-1, 1):
            b.prism('paint', [(2.5, 1.15), (-2.55, 1.35), (-2.55, 1.15), (2.55, 1.05)], 0.55, x=s * 1.05, bevel=0.05)
        b.loft('paint', [(-1.15, -1.3), (1.15, -1.3), (1.05, 1.3), (-1.05, 1.3)], 1.4, [(-0.85, -1.2), (0.85, -1.2), (0.65, 0.35), (-0.65, 0.35)], 2.25, bevel=0.05)
        b.hexa('glass', [(-0.85, 1.55, 1.2), (0.85, 1.55, 1.2), (0.7, 2.15, 0.52), (-0.7, 2.15, 0.52)], [(-0.85, 1.58, 1.22), (0.85, 1.58, 1.22), (0.7, 2.18, 0.54), (-0.7, 2.18, 0.54)])
        for s in (-1, 1):
            b.hexa('glass', [(s * 1.09, 1.55, 0.9), (s * 1.09, 1.55, -0.2), (s * 0.92, 2.1, -0.2), (s * 0.92, 2.1, 0.45)],
                   [(s * 1.11, 1.55, 0.9), (s * 1.11, 1.55, -0.2), (s * 0.94, 2.1, -0.2), (s * 0.94, 2.1, 0.45)])
            headlight(b, s * 0.6, 1.0, 2.75, 0.1)
        b.box('paint', (0.2, 0.9, 0.2), (0.5, 2.2, -1.0), bevel=0.02)
        b.box('paint', (0.55, 0.4, 0.4), (0.5, 3.05, -1.0), bevel=0.08)
        b.cyl('glass', 0.13, 0.04, (0.5, 3.25, -0.79), axis='z', seg=10)
        top = 2.25
    else:  # france, VBL: tiny pointed scout car with a spare wheel at the back
        axles(b, 0.85, (1.25, -1.15), 0.48, 0.34)
        b.prism('paint', [(2.15, 0.9), (1.1, 1.4), (0.55, 2.0), (-1.55, 2.0), (-1.85, 1.2), (-1.6, 0.6), (1.7, 0.6)], 1.65, bevel=0.1)
        b.prism('glass', [(1.04, 1.5), (1.08, 1.5), (0.66, 1.93), (0.62, 1.93)], 1.35, bevel=0.0)
        for s in (-1, 1):
            b.box('glass', (0.03, 0.4, 0.8), (s * 0.835, 1.5, -0.05), bevel=0.0)
            b.box('dark', (0.02, 1.2, 0.03), (s * 0.835, 0.75, 0.55), bevel=0.0)
            b.box('paint', (0.35, 0.1, 1.15), (s * 0.95, 1.05, 1.25), bevel=0.03)
            b.box('paint', (0.35, 0.1, 1.15), (s * 0.95, 1.05, -1.15), bevel=0.03)
            headlight(b, s * 0.55, 1.05, 2.08, 0.09)
        b.cyl('tyre', 0.45, 0.28, (0.2, 1.4, -1.98), axis='z', seg=18)
        b.cyl('metal', 0.22, 0.3, (0.2, 1.4, -2.0), axis='z', seg=12)
        top = 2.0
    for s in (-1, 1):
        b.box('accent', (0.02, 0.14, 0.55), (s * {'china': 1.095, 'uk': 1.09, 'germany': 1.34, 'france': 0.84}[c], 1.1 if c != 'germany' else 1.22, -0.6), bevel=0.0)
        if c in ('china', 'uk'):
            headlight(b, s * 0.68, 1.05, 2.36 if c == 'china' else 2.45, 0.1)
    antenna(b, 0.75, top - 0.2, -1.5, 1.8)
    tz = -0.3
    t = Part('turret', origin=(0, top, tz))
    t.cyl('dark', 0.42, 0.14, (0, top + 0.07, tz), seg=18)
    mg(t, 0, top + 0.08, tz + 0.1, 1.25, shield=c != 'germany')
    t.box('accent', (0.3, 0.03, 0.25), (-0.25, top + 0.14, tz - 0.2), bevel=0.0)
    return [b, t], (0, top + 0.39, tz + 1.2)


# ---- anti-aircraft vehicles ------------------------------------------------------


def avenger(c):
    b = Part('body')
    if c == 'russia':  # Pantsir-S1: 8x8 truck, turret with twin guns and 12 tubes
        y = truck_base(b, 4.4, -4.2, (3.3, 1.8, -1.7, -3.1), cab_len=2.0, cab_h=1.8)
        jacks(b, 1.2, (0.4, -3.8), y)
        tz = -1.9
        t = Part('turret', origin=(0, y, tz))
        turret_shell(t, [(0.6, tz + 1.0), (1.0, tz + 0.4), (1.0, tz - 1.2)], [(0.45, tz + 0.7), (0.8, tz + 0.3), (0.8, tz - 1.1)], y, y + 1.1)
        for s in (-1, 1):
            pods(t, 'tube', 2, 3, 0.28, 2.6, (s * 1.35, y + 0.55, tz - 0.9), 20)
            with t.rot((s * 1.0, y + 0.35, tz), pitch=20):
                gun(t, y + 0.35, tz - 0.2, tz + 2.6, 0.06, mat='tyre', x=s * 0.85, sleeves=2)
        radar_face(t, 0, y + 1.15, tz - 0.9, 1.6, 1.3, -8)
        radar_face(t, 0, y + 1.15, tz + 0.55, 0.9, 0.9, 6, round_=True)
        sight(t, 0, y + 1.1, tz - 0.1)
        return [b, t], (1.35, y + 1.3, tz + 1.6)
    if c == 'china':  # PGZ-09: tracked, big turret with twin 35 mm and radars
        hull(b, 3.2, 1.7, 1.4, 6, 0.34, skirt='plates')
        engine_deck(b, 1.4, -2.3)
        tz = -0.3
        t = Part('turret', origin=(0, 1.45, tz))
        turret_shell(t, [(0.75, 1.0), (1.2, 0.2), (1.25, -1.9)], [(0.6, 0.7), (1.0, 0.1), (1.05, -1.8)], 1.45, 2.55)
        for s in (-1, 1):
            t.box('paint', (0.55, 0.65, 1.5), (s * 1.5, 1.65, -0.4), bevel=0.15)
            gun(t, 2.0, 0.3, 3.7, 0.075, x=s * 1.5, sleeves=2, brake=True)
        radar_face(t, 0, 2.6, -1.5, 1.7, 0.8, 5)
        radar_face(t, 0, 2.55, 0.3, 0.75, 0.75, 0, round_=True)
        t.box('metal', (0.14, 0.7, 0.14), (0, 2.5, -1.55), bevel=0.0)
        sight(t, -0.6, 2.55, -0.3)
        return [b, t], (1.5, 2.0, 3.8)
    if c == 'uk':  # Stormer HVM: small tracked carrier with two four-round Starstreak boxes
        hull(b, 2.75, 1.4, 1.35, 6, 0.31, skirt=None, nose=0.8, track_w=0.45)
        b.prism('paint', [(1.6, 1.35), (0.9, 2.0), (-2.7, 2.0), (-2.7, 1.35)], 2.2, bevel=0.08)
        b.prism('glass', [(1.38, 1.58), (1.42, 1.58), (1.06, 1.9), (1.02, 1.9)], 0.6, x=-0.55, bevel=0.0)
        sides(b, 'accent', (0.02, 0.16, 0.6), 1.11, 1.55, -0.6)
        tz = -1.2
        t = Part('turret', origin=(0, 2.0, tz))
        t.cyl('metal', 0.6, 0.2, (0, 2.1, tz), seg=18)
        t.box('paint', (0.7, 0.9, 0.8), (0, 2.1, tz), bevel=0.15)
        for s in (-1, 1):
            pods(t, 'tube', 2, 2, 0.34, 2.0, (s * 0.8, 2.5, tz - 0.6), 14)
        sight(t, 0, 3.0, tz + 0.1, 0.45, 0.4)
        return [b, t], (0.8, 3.0, tz + 1.4)
    if c == 'germany':  # Skyranger 30 on a Boxer 8x8
        axles(b, 1.2, (2.5, 1.1, -0.75, -2.15), 0.58, 0.42)
        b.prism('paint', [(3.7, 1.35), (2.4, 2.15), (-3.4, 2.15), (-3.5, 1.1), (-3.0, 0.9), (3.0, 0.9)], 2.5, bevel=0.1)
        for s in (-1, 1):
            b.box('paint', (0.18, 0.7, 4.4), (s * 1.3, 1.35, -1.1), bevel=0.05)
            for z in (0.4, -0.9, -2.2):
                b.box('dark', (0.03, 0.6, 0.04), (s * 1.4, 1.4, z), bevel=0.0)
            headlight(b, s * 0.8, 1.4, 3.6, 0.1)
            b.box('accent', (0.02, 0.18, 0.8), (s * 1.4, 1.75, -0.3), bevel=0.0)
        louvres(b, 0.6, 2.15, 1.5, 0.9, 1.1, 7)
        hatch(b, -0.6, 2.15, 1.6)
        tz = -1.2
        t = Part('turret', origin=(0, 2.15, tz))
        turret_shell(t, [(0.55, tz + 1.2), (1.1, tz + 0.3), (1.05, tz - 1.3)], [(0.4, tz + 0.7), (0.8, tz + 0.2), (0.85, tz - 1.2)], 2.15, 3.1, 0.02)
        gun(t, 2.7, tz + 0.8, tz + 3.3, 0.085, brake=True, sleeves=2)
        for s in (-1, 1):
            radar_face(t, s * 1.05, 2.45, tz - 0.4, 0.55, 0.55, -4)
        pods(t, 'tube', 1, 2, 0.24, 1.4, (-0.85, 3.2, tz - 0.7), 8)
        sight(t, 0.45, 3.1, tz - 0.2)
        t.cyl('paint', 0.2, 0.3, (0, 3.25, tz - 0.9), seg=10)
        return [b, t], (0, 2.7, tz + 3.4)
    # france: Crotale NG, eight canisters flanking a radar on a 4x4
    y = truck_base(b, 3.2, -3.0, (2.2, -1.9), cab_len=2.0, cab_h=1.7, style='slope')
    tz = -1.4
    t = Part('turret', origin=(0, y, tz))
    t.cyl('metal', 0.75, 0.2, (0, y + 0.1, tz), seg=18)
    t.box('paint', (1.0, 1.3, 1.1), (0, y + 0.2, tz), bevel=0.2)
    for s in (-1, 1):
        pods(t, 'tube', 2, 2, 0.34, 2.4, (s * 1.0, y + 0.85, tz - 0.8), 18)
    radar_face(t, 0, y + 1.55, tz - 0.5, 1.3, 1.0, -6, round_=True)
    radar_face(t, 0, y + 0.8, tz + 0.7, 0.6, 0.6, 4, round_=True)
    return [b, t], (1.0, y + 1.6, tz + 1.4)


# ---- self-propelled guns -----------------------------------------------------------


def artillery(c):
    b = Part('body')
    if c == 'uk':  # Archer: articulated 6x6 hauler with an automated gun module
        axles(b, 1.15, (3.4, -1.6, -3.2), 0.72, 0.55)
        chassis(b, 0.55, -4.2, 4.0, 1.35)
        cab(b, 1.25, 2.1, 4.4, 1.2, 3.0, rake=0.55, glass_from=0.55)
        bumper(b, 0.9, 4.55, 2.3)
        b.cyl('metal', 0.4, 0.8, (0, 1.2, 1.5), seg=12)  # articulation joint
        for s in (-1, 1):
            headlight(b, s * 0.85, 1.4, 4.45, 0.11)
            for z in (3.4, -1.6, -3.2):
                b.box('paint', (0.6, 0.12, 1.55), (s * 1.15, 1.52, z), bevel=0.04)
            b.box('accent', (0.02, 0.18, 0.7), (s * 1.27, 1.7, 3.0), bevel=0.0)
        b.box('paint', (2.5, 0.4, 5.0), (0, 1.55, -1.9), bevel=0.08)
        t = Part('turret', origin=(0, 1.95, -2.4))
        turret_shell(t, [(0.7, -0.9), (1.2, -1.5), (1.2, -4.1)], [(0.55, -1.1), (1.0, -1.6), (1.0, -3.9)], 1.95, 3.35)
        t.box('accent', (0.8, 0.02, 0.6), (0, 3.35, -3.0), bevel=0.0)
        with t.rot((0, 2.9, -1.6), pitch=6):
            gun(t, 2.9, -1.5, 5.6, 0.12, evac=3.6, brake=True)
            t.box('paint', (0.5, 0.5, 1.4), (0, 2.65, -1.0), bevel=0.1)
        mg(t, 0.55, 3.3, -1.8, 0.9, shield=True)
        return [b, t], (0, 3.65, 5.5)
    if c == 'france':  # CAESAR: long gun on an open 6x6 truck, spade at the back
        y = truck_base(b, 4.2, -3.6, (3.2, -1.3, -2.7), cab_len=2.1, cab_h=1.75, style='flat')
        stowage(b, 0, y, 1.5, 2.2, 0.8, 0.8)
        b.box('metal', (2.4, 0.5, 0.2), (0, 0.15, -4.5), bevel=0.04)
        for s in (-1, 1):
            b.tube('metal', [(s * 0.7, y, -3.5), (s * 0.9, 0.4, -4.45)], 0.14, seg=8)
            stowage(b, s * 0.95, y, -0.7, 0.45, 0.55, 1.6)
        t = Part('turret', origin=(0, y, -2.6))
        t.cyl('metal', 0.7, 0.3, (0, y + 0.15, -2.6), seg=18)
        for s in (-1, 1):
            t.box('paint', (0.22, 1.1, 1.3), (s * 0.45, y + 0.3, -2.4), bevel=0.06)
        with t.rot((0, y + 1.2, -2.4), pitch=8):
            gun(t, y + 1.2, -2.4, 5.0, 0.12, brake=True, sleeves=2)
            t.box('paint', (0.5, 0.45, 2.2), (0, y + 0.9, -1.8), bevel=0.1)
            t.box('metal', (0.45, 0.45, 0.6), (0, y + 0.98, -3.4), bevel=0.06)
            for s in (-1, 1):
                t.cyl('metal', 0.09, 2.0, (s * 0.32, y + 1.05, -1.1), axis='z', seg=8)
        t.box('accent', (0.02, 0.2, 0.6), (0.57, y + 0.9, -2.4), bevel=0.0)
        return [b, t], (0, y + 2.25, 5.0)
    spec = {'russia': (3.45, 1.72, 1.4, 6), 'china': (3.75, 1.7, 1.5, 6), 'germany': (3.9, 1.75, 1.55, 7)}[c]
    half_l, half_w, deck, n = spec
    hull(b, half_l, half_w, deck, n, 0.36 if n == 6 else 0.32, skirt='plates', nose=0.55)
    engine_deck(b, deck, half_l - 1.5, 1.8, 1.0)
    t = Part('turret', origin=(0, deck, -0.6))
    top = deck + 1.35
    if c == 'russia':  # 2S19 Msta-S: huge rounded turret
        turret_shell(t, [(0.8, 1.0), (1.65, 0.2), (1.7, -2.7), (1.3, -3.2)], [(0.6, 0.6), (1.3, 0.0), (1.4, -2.6), (1.1, -3.0)], deck, top, 0.2)
        t.box('paint', (0.9, 0.75, 0.6), (0, deck + 0.35, 0.95), bevel=0.25)
        gun(t, deck + 0.75, 1.0, 6.2, 0.14, evac=3.9, brake=True)
        hatch(t, -0.7, top, -0.8, 0.44)
        mg(t, -0.7, top + 0.12, -0.55, 1.1)
        L = 6.35
    elif c == 'china':  # PLZ-05: long angular turret, very long L/52 gun with travel lock
        turret_shell(t, [(0.6, 0.9), (1.62, 0.4), (1.65, -3.1), (1.45, -3.5)], [(0.55, 0.65), (1.4, 0.25), (1.45, -3.0), (1.3, -3.4)], deck, top + 0.1, 0.04)
        t.box('paint', (0.8, 0.7, 0.55), (0, deck + 0.35, 0.95), bevel=0.15)
        gun(t, deck + 0.75, 1.1, 7.0, 0.135, evac=4.6, brake=True)
        for s in (-1, 1):
            smoke_pots(t, s, 1.6, deck + 0.9, -0.3, n=4)
        hatch(t, 0.65, top + 0.1, -0.9)
        mg(t, 0.65, top + 0.2, -0.65, 1.1)
        b.box('metal', (0.12, 0.7, 0.12), (0, deck, half_l - 0.7), bevel=0.0)
        L = 7.15
    else:  # PzH 2000: enormous slab-sided turret, roof mine protection
        turret_shell(t, [(0.9, 0.7), (1.75, 0.35), (1.75, -3.5)], [(0.8, 0.5), (1.65, 0.2), (1.65, -3.4)], deck, top + 0.15, 0.03)
        t.box('paint', (0.95, 0.8, 0.6), (0, deck + 0.35, 0.75), bevel=0.12)
        gun(t, deck + 0.78, 0.9, 6.9, 0.14, evac=4.4, brake=True)
        for i in range(5):  # roof armour tiles
            for x in (-0.8, 0.8):
                t.box('paint', (1.3, 0.08, 0.6), (x, top + 0.15, 0.0 - i * 0.68), bevel=0.02)
        for s in (-1, 1):
            smoke_pots(t, s, 1.7, deck + 1.0, -0.2, n=4)
        hatch(t, 0.7, top + 0.22, -1.3)
        mg(t, 0.7, top + 0.32, -1.05, 1.1, shield=True)
        L = 7.05
    for s in (-1, 1):
        stowage(t, s * (half_w - 0.02), deck + 0.25, -2.2, 0.2, 0.55, 1.1)
        antenna(t, s * 1.15, top, -2.9, 1.7)
        t.box('accent', (0.02, 0.18, 0.6), (s * (half_w - 0.0), deck + 0.9, -1.0), bevel=0.0)
    t.box('accent', (0.9, 0.02, 0.5), (0, top + 0.26 if c == 'germany' else top + 0.11, -2.5), bevel=0.0)
    return [b, t], (0, deck + 0.76, L)


# ---- towed guns -------------------------------------------------------------------


def towed(c):
    b = Part('body')
    pitch, length, r = 16, 4.4, 0.11
    if c == 'russia':  # D-30: three trails spread at 120 degrees, small shield
        for yaw in (60, 180, 300):
            with b.rot((0, 0, 0), yaw=yaw):
                b.tube('paint', [(0, 0.55, 0.3), (0, 0.2, 3.0)], 0.13, seg=8)
                b.box('dark', (0.6, 0.22, 0.3), (0, 0.02, 3.1), bevel=0.04)
        b.cyl('paint', 0.5, 0.4, (0, 0.55, 0), seg=14)
        for s in (-1, 1):
            wheel(b, s, 1.05, 0.3, 0.5, 0.28)
            b.box('paint', (0.7, 0.9, 0.08), (s * 0.65, 0.8, 0.55), bevel=0.02)
        pitch, length, r = 14, 4.1, 0.11
        py = 1.15
    elif c == 'uk':  # L118 Light Gun: curved bow trail and firing platform
        b.tube('paint', [(-0.9, 0.7, 0.2), (-0.65, 0.65, -1.8), (0, 0.3, -3.2), (0.65, 0.65, -1.8), (0.9, 0.7, 0.2)], 0.12, seg=8)
        b.lathe('dark', [(0.02, 1.35), (0.02, 1.5), (0.14, 1.5), (0.14, 1.35)], (0, 0, 0), seg=28, axis='y')
        for s in (-1, 1):
            wheel(b, s, 1.2, 0.1, 0.55, 0.3)
        b.box('dark', (0.5, 0.25, 0.3), (0, 0.05, -3.25), bevel=0.04)
        pitch, length, r = 20, 3.4, 0.1
        py = 1.1
    elif c == 'china':  # AH4: lightweight 155 with split trails and a rear spade plate
        for s in (-1, 1):
            wheel(b, s, 1.2, 0.2, 0.5, 0.3)
            b.tube('paint', [(s * 0.35, 0.65, -0.1), (s * 1.5, 0.18, -3.4)], 0.13, seg=8)
            b.box('dark', (0.7, 0.3, 0.2), (s * 1.55, 0.02, -3.55), bevel=0.03)
            b.tube('paint', [(s * 0.35, 0.65, 0.4), (s * 1.0, 0.12, 1.5)], 0.1, seg=8)
            b.box('dark', (0.4, 0.1, 0.4), (s * 1.02, 0.02, 1.55), bevel=0.02)
        b.box('paint', (0.8, 0.35, 1.2), (0, 0.45, 0.1), bevel=0.08)
        pitch, length, r = 17, 4.8, 0.12
        py = 1.15
    else:  # france, TRF1: auxiliary power unit up front, wheels on the trails
        for s in (-1, 1):
            b.tube('paint', [(s * 0.35, 0.7, -0.1), (s * 1.3, 0.45, -3.2)], 0.15, seg=8)
            wheel(b, s, 1.2, 0.3, 0.58, 0.34)
            wheel(b, s, 1.55, -2.5, 0.3, 0.18, tread=8)
            b.box('dark', (0.6, 0.3, 0.2), (s * 1.35, 0.02, -3.4), bevel=0.03)
        stowage(b, 0, 0.4, 1.3, 1.1, 0.65, 0.7)
        b.box('paint', (1.0, 0.4, 1.0), (0, 0.45, 0.2), bevel=0.08)
        pitch, length, r = 15, 4.9, 0.12
        py = 1.25
    for s in (-1, 1):
        b.box('metal', (0.18, 0.6, 0.9), (s * 0.32, py - 0.45, -0.1), bevel=0.03)
        b.box('accent', (0.02, 0.12, 0.5), (s * 0.42, py - 0.15, -0.1), bevel=0.0)
    with b.rot((0, py, -0.1), pitch=pitch):
        b.box('paint', (0.42, 0.3, 2.1), (0, py - 0.27, 0.5), bevel=0.05)
        for s in (-1, 1):
            b.cyl('metal', 0.07, 1.8, (s * 0.2, py - 0.1, 0.85), axis='z', seg=8)
        gun(b, py + 0.14, -0.8, length, r, brake=c != 'uk', sleeves=2)
        if c == 'uk':
            b.cyl('paint', 0.16, 0.45, (0, py + 0.14, length), axis='z', seg=10)
        b.box('paint', (0.42, 0.45, 0.55), (0, py - 0.08, -0.95), bevel=0.06)
        b.box('dark', (0.2, 0.25, 0.4), (-0.38, py + 0.25, -0.1), bevel=0.03)
    for x, z in ((2.1, -1.3), (2.35, -1.3)):
        b.cyl('paint', 0.09, 0.6, (x, 0.3, z), seg=8)
        b.cyl('amber', 0.095, 0.08, (x, 0.5, z), seg=8)
    crate(b, -2.1, -1.2, 0.55, y=0.0)
    a = math.radians(pitch)
    return [b], (0, py + math.sin(a) * length, math.cos(a) * length)


# ---- rocket launchers ----------------------------------------------------------------


def mrls(c):
    b = Part('body')
    if c == 'uk':  # M270: tracked carrier, armoured cab, twin six-rocket pods
        tracks(b, 1.2, 0.5, [2.2, 1.3, 0.4, -0.5, -1.4, -2.3], 0.34, (-3.1, 0.72, 0.32), (2.85, 0.72, 0.33))
        b.box('paint', (1.85, 0.75, 6.4), (0, 0.6, -0.1), bevel=0.08)
        for s in (-1, 1):
            b.box('paint', (0.6, 0.18, 6.4), (s * 1.22, 1.15, -0.1), bevel=0.03)
            b.box('accent', (0.02, 0.2, 0.6), (s * 1.47, 1.5, 2.3), bevel=0.0)
        cab(b, 1.45, 1.55, 3.35, 1.3, 2.55, rake=0.45, glass_from=0.55, doors=True)
        y = 1.35
        pz, kind = -1.4, 'pods'
    else:
        spec = {'russia': (5.4, -5.0, (4.3, 2.8, -2.3, -3.8), 'flat'), 'china': (5.2, -5.0, (4.1, 2.6, -2.2, -3.7), 'flat'),
                'germany': (4.4, -4.0, (3.3, 1.9, -2.4), 'low')}[c]
        front, rear, ax, style = spec
        y = truck_base(b, front, rear, ax, cab_len=2.1, cab_h=1.8 if c != 'germany' else 1.65, style=style)
        stowage(b, 0, y, front - 3.0, 2.3, 0.9 if c == 'russia' else 0.7, 1.0)
        jacks(b, 1.2, (rear + 0.4, ax[-2] + 0.9), y)
        pz = rear + 1.9
    t = Part('turret', origin=(0, y, pz))
    t.cyl('metal', 0.95, 0.25, (0, y + 0.12, pz), seg=20)
    t.box('paint', (2.0, 0.35, 1.7), (0, y + 0.15, pz), bevel=0.07)
    for s in (-1, 1):
        t.tube('metal', [(s * 0.85, y + 0.4, pz + 0.6), (s * 0.85, y + 1.15, pz + 0.9)], 0.09, seg=8)
    if c == 'russia':  # Smerch: twelve long tubes
        pods(t, 'tube', 4, 3, 0.46, 7.4, (0, y + 0.8, pz - 1.6), 15, gap=0.03)
        ln, h = 7.4, 1.3
    elif c == 'china':  # PHL-03: twelve tubes in a framed pack
        pods(t, 'tube', 4, 3, 0.5, 6.8, (0, y + 0.85, pz - 1.5), 17, gap=0.08)
        with t.rot((0, y + 0.85, pz - 1.5), pitch=17):
            for dz in (-0.8, 1.2, 3.2):
                t.box('paint', (2.55, 0.1, 0.18), (0, y + 2.28, pz + dz), bevel=0.0)
                for s in (-1, 1):
                    t.box('paint', (0.1, 1.75, 0.18), (s * 1.25, y + 0.55, pz + dz), bevel=0.0)
        ln, h = 6.8, 1.4
    elif c == 'uk':
        for s in (-1, 1):
            pods(t, 'box', 1, 1, 1.15, 4.0, (s * 0.62, y + 1.2, pz - 1.5), 20)
            with t.rot((s * 0.62, y + 1.2, pz - 1.5), pitch=20):
                for i in range(3):
                    for j in range(2):
                        t.cyl('tyre', 0.14, 0.04, (s * 0.62 + (i - 1) * 0.35, y + 1.0 + j * 0.4, pz - 1.5 + 3.78), axis='z', seg=10)
        ln, h = 4.0, 1.3
    else:  # germany, PULS: two sealed pods side by side
        for s in (-1, 1):
            pods(t, 'box', 1, 1, 1.12, 4.5, (s * 0.6, y + 1.15, pz - 1.5), 22, mat='paint')
        ln, h = 4.5, 1.3
    a = math.radians(18)
    return [b, t], (0, y + h + math.sin(a) * ln * 0.8, pz - 1.5 + ln * 0.9)


# ---- long-range SAM launchers ------------------------------------------------------------


def lrsam(c):
    b = Part('body')
    if c == 'russia':  # S-400 5P85: four very tall canisters standing upright
        y = truck_base(b, 5.6, -5.2, (4.4, 2.9, -2.2, -3.7), cab_len=2.2, cab_h=1.9, style='flat')
        stowage(b, 0, y, 1.7, 2.3, 1.1, 1.8)
        jacks(b, 1.2, (0.3, -5.0), y)
        pz = -3.6
        t = Part('turret', origin=(0, y, pz))
        t.box('paint', (2.4, 0.4, 1.8), (0, y, pz), bevel=0.08)
        for x in (-0.55, 0.55):
            for z in (-0.5, 0.55):
                t.cyl('paint', 0.5, 6.6, (x, y + 3.6, pz + z), seg=14, bevel=0.05)
                for h in (1.2, 3.4, 5.6):
                    t.cyl('dark', 0.54, 0.14, (x, y + h, pz + z), seg=14)
                t.cyl('red', 0.3, 0.08, (x, y + 6.94, pz + z), seg=14)
        for s in (-1, 1):
            t.tube('metal', [(s * 1.1, y + 0.2, pz + 1.6), (s * 1.1, y + 3.0, pz + 0.8)], 0.11, seg=8)
        t.box('accent', (0.06, 1.0, 0.8), (1.07, y + 2.4, pz + 0.55), bevel=0.0)
        return [b, t], (0, y + 7.0, pz)
    spec = {'china': (5.4, -5.0, (4.2, 2.7, -2.2, -3.7), 'flat'), 'uk': (4.4, -4.2, (3.3, -2.0, -3.4), 'flat'),
            'germany': (4.6, -4.2, (3.5, 2.1, -2.1, -3.4), 'slope'), 'france': (4.6, -4.2, (3.5, 2.1, -2.1, -3.4), 'flat')}[c]
    front, rear, ax, style = spec
    y = truck_base(b, front, rear, ax, cab_len=2.0, cab_h=1.8, style=style)
    stowage(b, 0, y, front - 2.9, 2.2, 0.85, 1.1)
    jacks(b, 1.2, (rear + 0.3, rear + 3.2), y)
    antenna(b, 0.95, y + 0.85, front - 3.2, 2.4, 0.1)
    pz = rear + 1.6
    t = Part('turret', origin=(0, y, pz))
    t.box('paint', (2.3, 0.35, 1.7), (0, y, pz), bevel=0.06)
    if c == 'china':  # HQ-9: four fat cylinders
        pods(t, 'tube', 2, 2, 0.95, 6.4, (0, y + 0.95, pz - 0.6), 60, gap=0.06)
        top = y + 6.0
    elif c == 'uk':  # Sky Sabre: eight slim CAMM canisters in a tall frame
        pods(t, 'box', 4, 2, 0.45, 4.0, (0, y + 0.8, pz - 0.5), 68, gap=0.08)
        top = y + 4.4
    elif c == 'germany':  # IRIS-T SLM: eight square canisters in a 4x2 block
        pods(t, 'box', 4, 2, 0.52, 4.2, (0, y + 0.8, pz - 0.5), 55)
        top = y + 4.0
    else:  # SAMP/T: two rows of tall Aster canisters, near vertical
        pods(t, 'box', 4, 2, 0.5, 5.2, (0, y + 0.75, pz - 0.4), 78, gap=0.03)
        top = y + 5.4
    for s in (-1, 1):
        t.tube('metal', [(s * 1.12, y + 0.2, pz + 1.0), (s * 1.12, y + 1.9, pz + 0.3)], 0.1, seg=8)
    return [b, t], (0, top, pz + 1.0)


# ---- supply trucks ------------------------------------------------------------------------


def truck(c):
    b = Part('body')
    spec = {'russia': (4.6, -4.2, (3.5, -1.6, -3.0), 'flat', 2.0, 1.85), 'china': (4.4, -4.1, (3.3, -1.6, -3.0), 'flat', 1.9, 1.95),
            'uk': (4.4, -4.1, (3.4, 1.9, -1.9, -3.2), 'flat', 2.1, 1.85), 'germany': (3.9, -3.5, (2.7, -2.1), 'bonnet', 1.8, 1.8),
            'france': (4.0, -3.7, (2.9, -1.4, -2.7), 'bonnet', 1.8, 1.7)}[c]
    front, rear, ax, style, cab_len, cab_h = spec
    y = truck_base(b, front, rear, ax, cab_len=cab_len, cab_h=cab_h, style=style, r=0.62 if c != 'germany' else 0.66)
    bed_front = front - cab_len - (1.0 if style == 'bonnet' else 0.5)
    mid = (bed_front + rear) / 2
    bed_sides(b, rear + 0.1, bed_front, y, 1.15, tilt_frame=c in ('russia', 'france', 'china'))
    roof = y - 0.31 + cab_h
    if c == 'russia':  # KamAZ: flat face with a black grille band and roof spare
        b.box('tyre', (1.9, 0.38, 0.04), (0, y + 0.1, front + 0.03), bevel=0.0)
        b.cyl('tyre', 0.55, 0.35, (0, y + 0.9, front - cab_len - 0.2), axis='z', seg=16)
    elif c == 'china':  # SX2190: tall cab with a roof deflector
        b.prism('paint', [(front - cab_len, roof), (front - 0.3, roof), (front - 0.9, roof + 0.4), (front - cab_len, roof + 0.4)], 2.1, bevel=0.05)
    elif c == 'uk':  # MAN SV: armoured flat cab with roof hatch and mirrors guard
        hatch(b, -0.5, roof, front - 1.2, 0.4)
        for s in (-1, 1):
            b.tube('metal', [(s * 1.25, y - 0.2, front + 0.1), (s * 1.3, roof - 0.2, front + 0.1)], 0.04, seg=5)
        stowage(b, 0, y, front - cab_len - 0.35, 2.2, 1.2, 0.45)
        bed_front -= 0.5
        mid = (bed_front + rear) / 2
    elif c == 'germany':  # Unimog: high ground clearance and a roof rack
        for s in (-1, 1):
            b.tube('metal', [(s * 1.0, roof + 0.1, front - 1.4), (s * 1.0, roof + 0.1, front - 2.3)], 0.04, seg=5)
        b.cyl('metal', 0.16, 1.9, (1.0, y + 0.9, front - cab_len - 0.45), seg=10)
    else:  # GBC 180: soft-edged bonnet with brush guard
        for s in (-0.6, 0, 0.6):
            b.tube('metal', [(s, y - 0.5, front + 0.28), (s, y + 0.85, front + 0.2)], 0.04, seg=5)
        b.tube('metal', [(-0.8, y + 0.7, front + 0.2), (0.8, y + 0.7, front + 0.2)], 0.04, seg=5)
    b.box('accent', (0.9, 0.015, 0.5), (0, roof + (0.41 if c == 'china' else 0.0), front - cab_len * 0.75), bevel=0.0)
    return [b] + cargo(bed_front - 0.15, mid, y + 0.02, 2.1), None


# ---- combat engineers (dozers) -------------------------------------------------------------


def dozer(c):
    b = Part('body')
    if c == 'russia':  # IMR-3: tank chassis, armoured cab, telescopic grab arm, V blade
        hull(b, 3.2, 1.72, 1.35, 6, 0.38, skirt='plates')
        b.loft('paint', [(-1.2, -0.7), (1.2, -0.7), (1.2, 1.4), (-1.2, 1.4)], 1.35, [(-0.95, -0.6), (0.95, -0.6), (0.95, 0.9), (-0.95, 0.9)], 2.2, bevel=0.08)
        b.box('glass', (1.4, 0.28, 0.04), (0, 1.75, 1.2), bevel=0.0)
        hatch(b, -0.4, 2.2, 0.2)
        arm(b, (0.2, 2.3, -1.4), (0.2, 3.6, 0.2), (0.2, 2.4, 3.0), tool='claw')
        blade(b, 3.55, 3.6, y=0.15, v=22)
        engine_deck(b, 1.35, -2.4)
    elif c == 'china':  # GCZ-110: engineer vehicle with excavator arm and a straight blade
        hull(b, 3.1, 1.65, 1.35, 6, 0.34, skirt='plates')
        cab(b, 0.8, -0.2, 1.3, 1.35, 2.5, rake=0.25, glass_from=0.45, doors=False)
        arm(b, (-0.95, 1.55, -1.2), (-0.95, 3.0, 0.6), (-0.95, 1.9, 2.7))
        blade(b, 3.45, 3.5, y=0.15)
        engine_deck(b, 1.35, -2.2)
        stowage(b, 0.95, 1.35, -0.8, 0.8, 0.55, 1.4)
    elif c == 'uk':  # Terrier: wedge hull, front bucket and side-mounted slender arm
        hull(b, 2.9, 1.6, 1.45, 5, 0.4, skirt='deep', nose=0.9, plates=5)
        b.prism('paint', [(1.2, 1.45), (0.4, 2.15), (-1.6, 2.15), (-1.8, 1.45)], 2.0, bevel=0.1)
        for s in (-0.55, 0.55):
            hatch(b, s, 2.15, -0.5, 0.34)
        arm(b, (1.25, 1.6, -1.6), (1.25, 2.9, 0.0), (1.25, 2.1, 2.2))
        for s in (-1, 1):
            b.tube('paint', [(s * 1.45, 1.1, 1.8), (s * 1.5, 0.55, 3.35)], 0.13, seg=8)
        b.prism('paint', [(3.2, 0.15), (3.9, 0.1), (3.6, 0.9), (3.2, 1.0)], 3.2, bevel=0.04)
        b.box('metal', (3.24, 0.1, 0.2), (0, 0.04, 3.88), bevel=0.0)
        engine_deck(b, 1.45, -2.3, 1.6, 0.9)
    elif c == 'germany':  # Dachs: Leopard 1 chassis with a big excavator arm
        hull(b, 3.35, 1.7, 1.45, 7, 0.32, skirt=None)
        b.box('paint', (1.5, 0.8, 1.8), (-0.75, 1.45, 0.4), bevel=0.15)
        b.box('glass', (1.1, 0.25, 0.04), (-0.75, 1.9, 1.31), bevel=0.0)
        hatch(b, -0.75, 2.25, 0.1)
        arm(b, (0.85, 1.7, 0.2), (0.85, 3.7, 1.0), (0.85, 2.0, 3.5))
        blade(b, 3.7, 3.3, y=0.12, teeth=False)
        engine_deck(b, 1.45, -2.4)
        stowage(b, -0.8, 1.45, -1.5, 1.4, 0.45, 1.0)
    else:  # EBG: tall armoured cab, front clamshell blade, rear-mounted arm
        hull(b, 3.2, 1.75, 1.4, 6, 0.36, skirt='plates')
        turret_shell(b, [(0.9, 1.2), (1.35, 0.4), (1.35, -1.3)], [(0.7, 0.8), (1.1, 0.2), (1.1, -1.2)], 1.4, 2.4)
        b.box('glass', (1.1, 0.24, 0.05), (0, 1.95, 1.0), bevel=0.0)
        hatch(b, 0.45, 2.4, -0.2)
        arm(b, (-0.7, 2.5, -1.1), (-0.7, 3.5, 0.8), (-0.7, 2.2, 3.0), tool='claw')
        blade(b, 3.55, 3.4, y=0.15, v=-8)
        engine_deck(b, 1.4, -2.3)
        for s in (-1, 1):
            smoke_pots(b, s, 1.35, 2.0, -0.7, n=4)
    for s in (-1, 1):
        b.tube('paint', [(s * 1.55, 0.95, 2.0), (s * 1.55, 0.55, 3.4)], 0.12, seg=8)
    b.box('accent', (0.8, 0.02, 0.5), (0, {'russia': 2.2, 'china': 2.5, 'uk': 2.15, 'germany': 1.9, 'france': 2.4}[c], -0.9 if c != 'china' else 0.4), bevel=0.0) if c != 'germany' else \
        b.box('accent', (0.9, 0.02, 0.5), (-0.8, 1.905, -1.5), bevel=0.0)
    antenna(b, -1.1, 1.4, -2.6, 1.9)
    return [b], None


TYPES = {f.__name__: f for f in (tank, humvee, avenger, artillery, towed, mrls, lrsam, truck, dozer)}


def build(country, role):
    reset()
    parts, muzzle = TYPES[role](country)
    export(parts, scale=SCALE[role], muzzle=muzzle)
