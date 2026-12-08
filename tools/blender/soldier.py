"""Infantry of the six countries: each has its own camouflage, helmet and weapons.
Game coordinates, 2.7 units tall, facing +z. The legs are separate parts (legL, legR) pivoting at the
hip so the game can swing them. build(country, role): role is 'ranger' (rifleman) or 'missile'."""
import math

import bmesh
from mathutils import Matrix

import lib
from lib import Part, export, pt, reset

# camouflage: base colour, three patch colours, patch scale, square (digital) pattern
CAMO = {
    'usa': (0xa2956f, (0x7d7a52, 0xbfb28c, 0x62543a), 5.0, False),  # OCP
    'uk': (0x958d64, (0x66703f, 0xb0a378, 0x5c4c31), 4.0, False),  # MTP
    'germany': (0x66704a, (0x34462c, 0x76583a, 0x24261c), 9.5, False),  # Flecktarn
    'france': (0x74814f, (0x394a2c, 0x8a663e, 0xb3a374), 3.6, False),  # Centre-Europe
    'russia': (0x66763f, (0x3a4b2b, 0x8f8c56, 0x2c2c1e), 7.0, True),  # EMR digital
    'china': (0x6c9263, (0x365b4b, 0xaab07c, 0x57482f), 6.0, True),  # Type 07 digital
}
VEST = {'usa': 0x8b7d58, 'uk': 0x77714c, 'germany': 0x555c3c, 'france': 0x5d6340, 'russia': 0x4d5833, 'china': 0x4f6246}
BOOT = {'usa': 0x8a6f4c, 'uk': 0x6b5438, 'germany': 0x2f2a24, 'france': 0x2c2822, 'russia': 0x2b2722, 'china': 0x33291f}


def paint(c, dark=False):
    base, patches, scale, square = CAMO[c]
    vest, helmet = VEST[c], None
    if dark:  # special forces: night kit
        base, patches = 0x4c5148, (0x353a35, 0x5d6154, 0x2a2c29)
        vest = 0x2e302c
    lib.PAINT.update({
        'camo': (base, 'camo', (patches, scale, square)),
        'vest': (vest, 'noise', None), 'boot': (BOOT[c], 'noise', None), 'skin': (0xc9956f, 'noise', None),
        'gun': (0x34363a, 'noise', None), 'steel': (0x5d6064, 'noise', None), 'furniture': (0x8a5a30, 'noise', None),
        'glove': (0x3b362c, 'noise', None), 'visor': (0x22303a, 'noise', None), 'tube': (0x5c6444, 'noise', None),
        'warhead': (0x4a5236, 'noise', None), 'sandc': (0xa99a74, 'noise', None),
    })


def limb(p, mat, a, b, r0, r1, seg=9):
    """Tapered round bar from a to b."""
    va, vb = pt(*a), pt(*b)
    d = vb - va
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=d.length)
    m = Matrix.Translation((va + vb) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    p._add(bm, mat)


def ball(p, mat, at, r, sx=1.0, sy=1.0, sz=1.0, cut=None):
    """Squashed sphere; `cut` removes everything below that height (helmets)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sz  # Blender y is game depth
        v.co.z *= sy
        v.co += pt(*at)
        if cut is not None and v.co.z < cut:
            v.co.z = cut
    p._add(bm, mat)


def oct_(w, d, z=0.0):
    """Chamfered rectangle outline for lofted torso sections."""
    x, y, k = w / 2, d / 2, 0.32
    return [(-x, z - y * (1 - k)), (-x * (1 - k), z - y), (x * (1 - k), z - y), (x, z - y * (1 - k)),
            (x, z + y * (1 - k)), (x * (1 - k), z + y), (-x * (1 - k), z + y), (-x, z + y * (1 - k))]


def leg(s):
    p = Part('legL' if s < 0 else 'legR', origin=(s * 0.19, 1.3, 0))
    x = s * 0.2
    limb(p, 'camo', (s * 0.18, 1.34, 0), (x, 0.76, 0.03), 0.185, 0.135)
    ball(p, 'camo', (x, 0.76, 0.03), 0.135)
    limb(p, 'camo', (x, 0.76, 0.03), (x * 1.04, 0.3, -0.02), 0.14, 0.11)
    p.box('vest', (0.2, 0.2, 0.09), (x, 0.66, 0.14), bevel=0.03)  # knee pad
    p.box('camo', (0.1, 0.24, 0.2), (x + s * 0.15, 0.88, 0.0), bevel=0.03)  # cargo pocket
    p.cyl('boot', 0.125, 0.2, (x * 1.04, 0.24, -0.02), seg=10)
    p.box('boot', (0.24, 0.16, 0.42), (x * 1.04, 0.0, 0.07), bevel=0.06)
    p.box('gun', (0.25, 0.04, 0.43), (x * 1.04, 0.0, 0.07), bevel=0.0)  # sole
    return p


def arm(p, shoulder, elbow, hand):
    ball(p, 'camo', shoulder, 0.155)
    limb(p, 'camo', shoulder, elbow, 0.13, 0.105)
    ball(p, 'camo', elbow, 0.105)
    limb(p, 'camo', elbow, hand, 0.105, 0.075)
    ball(p, 'glove', hand, 0.095)


def torso(p, c, at_role):
    p.loft('camo', oct_(0.46, 0.34), 1.2, oct_(0.46, 0.32), 1.46, bevel=0.03)  # hips
    p.loft('gun', oct_(0.5, 0.37), 1.4, oct_(0.5, 0.37), 1.48, bevel=0.0)  # belt
    p.loft('camo', oct_(0.46, 0.32), 1.46, oct_(0.66, 0.38), 1.95, bevel=0.03)
    p.loft('camo', oct_(0.66, 0.38), 1.95, oct_(0.46, 0.28), 2.12, bevel=0.03)
    # plate carrier with magazine pouches
    p.loft('vest', oct_(0.5, 0.44), 1.52, oct_(0.6, 0.46), 1.98, bevel=0.04)
    for k in (-1, 0, 1):
        p.box('vest', (0.15, 0.2, 0.09), (k * 0.17, 1.52, 0.25), bevel=0.02)
        p.box('gun', (0.12, 0.04, 0.07), (k * 0.17, 1.72, 0.25), bevel=0.0)
    for s in (-1, 1):
        p.box('vest', (0.13, 0.12, 0.34), (s * 0.2, 1.98, 0.0), bevel=0.03)  # shoulder strap
        p.box('vest', (0.12, 0.2, 0.2), (s * 0.3, 1.46, 0.05), bevel=0.03)  # side pouch
    p.box('gun', (0.1, 0.16, 0.07), (-0.16, 1.8, 0.24), bevel=0.02)  # radio
    p.tube('gun', [(-0.2, 1.95, 0.22), (-0.28, 2.2, 0.0), (-0.3, 2.55, -0.18)], 0.015)
    # neck and head
    p.cyl('skin', 0.1, 0.16, (0, 2.16, 0.01), seg=9)
    ball(p, 'skin', (0, 2.34, 0.02), 0.185, sx=0.92, sy=1.05)
    p.box('skin', (0.05, 0.08, 0.06), (0, 2.28, 0.19), bevel=0.02)  # nose


def helmet(p, c, dark):
    shell = 'vest' if dark else 'camo'
    shape = {'usa': (1.0, 0.92, 1.08), 'uk': (1.06, 0.92, 1.12), 'germany': (1.08, 0.96, 1.14),
             'france': (1.03, 1.0, 1.1), 'russia': (1.05, 0.95, 1.1), 'china': (1.07, 0.98, 1.1)}[c]
    ball(p, shell, (0, 2.42, 0.0), 0.235, *shape, cut=2.38)
    p.cyl(shell, 0.245 * shape[0], 0.045, (0, 2.395, 0.0), seg=14)  # rim
    if c in ('germany', 'china', 'russia'):  # deeper over the ears and neck
        for s in (-1, 1):
            p.box(shell, (0.07, 0.13, 0.24), (s * 0.215, 2.28, -0.03), bevel=0.03)
        p.box(shell, (0.34, 0.13, 0.08), (0, 2.28, -0.21), bevel=0.03)
    for s in (-1, 1):
        p.tube('gun', [(s * 0.2, 2.38, 0.02), (s * 0.12, 2.2, 0.1)], 0.012)  # chin strap
    if c in ('usa', 'uk', 'france'):
        p.box('gun', (0.09, 0.07, 0.05), (0, 2.45, 0.255), bevel=0.01)  # night-vision mount
    if c in ('usa', 'russia', 'china'):
        p.box('visor', (0.36, 0.09, 0.08), (0, 2.5, 0.2), bevel=0.03)  # goggles up on the helmet
    else:
        p.box('visor', (0.3, 0.07, 0.05), (0, 2.31, 0.17), bevel=0.02)  # ballistic glasses
    if dark:
        p.box('vest', (0.3, 0.13, 0.1), (0, 2.18, 0.12), bevel=0.04)  # face wrap
    for s in (-1, 1):
        if c in ('usa', 'uk') or dark:
            p.cyl('gun', 0.085, 0.09, (s * 0.23, 2.34, 0.0), axis='x', seg=10)  # headset


def rifle(p, c, quiet=False):
    """Held ready across the chest; returns the muzzle position."""
    x, y = 0.13, 1.7
    with p.rot((x, y, 0.3), yaw=-13, pitch=-3):
        if c in ('uk', 'france', 'china'):  # bullpups: magazine behind the grip
            p.box('gun', (0.11, 0.17, 0.72), (x, y - 0.08, 0.22), bevel=0.03)
            p.box('furniture' if c == 'france' else 'gun', (0.09, 0.2, 0.16), (x, y - 0.1, -0.12), bevel=0.04)
            with p.rot((x, y - 0.08, 0.02), pitch=8):
                p.box('steel', (0.075, 0.24, 0.12), (x, y - 0.3, 0.02), bevel=0.02)
            p.box('gun', (0.07, 0.14, 0.08), (x, y - 0.2, 0.22), bevel=0.02)  # grip
            p.cyl('steel', 0.028, 0.42, (x, y + 0.0, 0.78), axis='z', seg=8)
            if c in ('france', 'china'):  # long carry handle
                p.tube('gun', [(x, y + 0.08, 0.02), (x, y + 0.2, 0.14), (x, y + 0.2, 0.46), (x, y + 0.08, 0.56)], 0.025)
            else:
                p.cyl('gun', 0.05, 0.24, (x, y + 0.15, 0.3), axis='z', seg=10)  # SUSAT sight
            end = 1.0
        else:
            p.box('gun', (0.1, 0.15, 0.4), (x, y - 0.07, 0.26), bevel=0.025)  # receiver
            p.box('furniture' if c == 'russia' else 'gun', (0.085, 0.13, 0.3), (x, y - 0.08, -0.08), bevel=0.04)  # stock
            p.box('gun', (0.095, 0.11, 0.34), (x, y - 0.05, 0.63), bevel=0.02)  # handguard
            p.box('gun', (0.065, 0.14, 0.08), (x, y - 0.2, 0.14), bevel=0.02)
            if c == 'russia':  # curved magazine
                for k, (dy, dz, a) in enumerate(((-0.17, 0.34, 12), (-0.29, 0.39, 30))):
                    with p.rot((x, y + dy, dz), pitch=a):
                        p.box('steel', (0.07, 0.16, 0.12), (x, y + dy - 0.07, dz), bevel=0.015)
            else:
                with p.rot((x, y - 0.1, 0.34), pitch=10):
                    p.box('steel', (0.07, 0.26, 0.12), (x, y - 0.32, 0.34), bevel=0.02)
            p.cyl('steel', 0.026, 0.28, (x, y, 0.93), axis='z', seg=8)
            if c == 'germany':
                p.box('gun', (0.05, 0.05, 0.4), (x, y + 0.16, 0.34), bevel=0.01)  # G36 carry rail
                for z in (0.18, 0.5):
                    p.box('gun', (0.04, 0.1, 0.05), (x, y + 0.07, z), bevel=0.0)
            else:
                p.box('gun', (0.07, 0.09, 0.14), (x, y + 0.08, 0.24), bevel=0.02)  # optic
            end = 1.07
        if quiet:
            p.cyl('gun', 0.055, 0.34, (x, y, end + 0.14), axis='z', seg=10)  # suppressor
            end += 0.3
        else:
            p.cyl('gun', 0.036, 0.08, (x, y, end + 0.02), axis='z', seg=8)
    a = math.radians(13)
    return (x - math.sin(a) * (end - 0.3), y - 0.05, 0.3 + math.cos(a) * (end - 0.3))


def launcher(p, c):
    """On the right shoulder; returns the muzzle position."""
    x, y = 0.36, 2.24
    if c == 'russia':  # RPG-7: thin tube, wooden heat guard, fat pointed warhead
        p.cyl('steel', 0.07, 1.5, (x, y, 0.1), axis='z', seg=10)
        p.cyl('furniture', 0.095, 0.46, (x, y, 0.05), axis='z', seg=10)
        limb(p, 'steel', (x, y, -0.62), (x, y, -0.88), 0.07, 0.17)
        limb(p, 'warhead', (x, y, 0.82), (x, y, 1.08), 0.08, 0.16)
        limb(p, 'warhead', (x, y, 1.08), (x, y, 1.46), 0.16, 0.02)
        end = 1.46
    elif c == 'germany':  # Panzerfaust 3: tube with an oversized warhead and a spike
        p.cyl('tube', 0.11, 1.3, (x, y, 0.05), axis='z', seg=12)
        p.cyl('gun', 0.13, 0.14, (x, y, -0.6), axis='z', seg=12)
        limb(p, 'warhead', (x, y, 0.68), (x, y, 0.98), 0.11, 0.2)
        limb(p, 'warhead', (x, y, 0.98), (x, y, 1.18), 0.2, 0.05)
        p.cyl('steel', 0.025, 0.24, (x, y, 1.28), axis='z', seg=8)
        p.box('gun', (0.1, 0.14, 0.2), (x - 0.16, y - 0.02, 0.2), bevel=0.02)
        end = 1.4
    else:  # guided missile tubes with a sight unit
        r = 0.145 if c == 'usa' else 0.13
        mat = 'sandc' if c in ('usa', 'france') else 'tube'
        p.cyl(mat, r, 1.4, (x + 0.03, y + 0.04, 0.06), axis='z', seg=14)
        for z in (-0.68, 0.8):
            p.cyl('tube' if mat == 'sandc' else 'warhead', r + 0.055, 0.18, (x + 0.03, y + 0.04, z), axis='z', seg=14)
        p.box('gun', (0.2, 0.26, 0.34), (x - 0.22, y - 0.12, 0.2), bevel=0.04)  # command launch unit
        p.cyl('visor', 0.07, 0.04, (x - 0.22, y + 0.02, 0.39), axis='z', seg=10)
        end = 0.9
    p.box('gun', (0.07, 0.18, 0.09), (x, y - 0.28, 0.3), bevel=0.02)  # grip
    return (x, y, end)


def build(country, role):
    reset()
    dark = country == 'uk' and role == 'missile'  # the SAS Commando carries a rifle, not a launcher
    heavy = role == 'missile' and not dark
    paint(country, dark)
    p = Part('body')
    torso(p, country, role)
    helmet(p, country, dark)
    if heavy:
        muzzle = launcher(p, country)
        arm(p, (0.4, 2.0, 0.0), (0.54, 1.7, 0.14), (0.37, 1.98, 0.31))
        arm(p, (-0.4, 2.0, 0.0), (-0.22, 1.66, 0.34), (0.2, 2.08, 0.48))
    else:
        muzzle = rifle(p, country, quiet=dark)
        arm(p, (0.4, 2.0, 0.0), (0.5, 1.6, 0.02), (0.2, 1.6, 0.22))
        arm(p, (-0.4, 2.0, 0.0), (-0.38, 1.6, 0.34), (0.04, 1.65, 0.66))
    # pack: bigger for the specialist, with spare rounds
    h = 0.6 if heavy else 0.46
    p.box('vest', (0.46, h, 0.24), (0, 1.5, -0.33), bevel=0.07)
    p.box('camo', (0.34, 0.2, 0.08), (0, 1.58, -0.47), bevel=0.03)
    p.cyl('camo', 0.09, 0.52, (0, 1.5 + h + 0.06, -0.32), axis='x', seg=10)  # bed roll
    if heavy:
        for s in (-1, 1):
            p.cyl('tube', 0.07, 0.55, (s * 0.15, 1.82, -0.5), seg=10)
    # team colour: shoulder patches and a marker panel on the pack, readable from above
    for s in (-1, 1):
        p.box('accent', (0.045, 0.14, 0.18), (s * 0.545, 1.9, 0.0), bevel=0.0)
    p.box('accent', (0.38, 0.05, 0.2), (0, 1.5 + h, -0.36), bevel=0.0)
    lib.AO_DISTANCE = 0.22
    export([p, leg(-1), leg(1)], texture=512, muzzle=muzzle, painted=True)
