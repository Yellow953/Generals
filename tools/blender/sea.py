"""Warships of Russia, China, the UK, Germany and France (the US ones have their own scripts).
Game units, bow = +z; the water is at about y = 0. Carriers keep the flight deck at y = 2.05 and the
port side (+x) clear for parked aircraft."""
import math

from lib import Part, export, reset
from parts import *  # noqa: F403


def hull_lines(length, beam, deck=0.85, bow=0.5, stern=0.85, blunt=0.0):
    """Standard warship lines: stations from stern to bow."""
    h = length / 2
    return [(-h, beam * stern, deck), (-h * 0.7, beam * 0.98, deck), (-h * 0.1, beam, deck + 0.03), (h * 0.4, beam * 0.92, deck + 0.08),
            (h * 0.7, beam * 0.62, deck + 0.2), (h * 0.88, beam * 0.3 + blunt, deck + bow * 0.8), (h, 0.04 + blunt, deck + bow)]


def main_gun(x, y, z, round_=False, length=1.5, calibre=0.075):
    t = Part('turret', origin=(x, y, z))
    if round_:
        t.lathe('hull', [(y, 0.02), (y, 0.6), (y + 0.35, 0.52), (y + 0.65, 0.2), (y + 0.65, 0.02)], (x, 0, z), seg=14, axis='y')
    else:
        t.loft('hull', [(x - 0.55, z - 0.6), (x + 0.55, z - 0.6), (x + 0.5, z + 0.55), (x - 0.5, z + 0.55)], y,
               [(x - 0.35, z - 0.45), (x + 0.35, z - 0.45), (x + 0.28, z + 0.2), (x - 0.28, z + 0.2)], y + 0.62, bevel=0.04)
    gun(t, y + 0.34, z + 0.4, z + 0.4 + length, calibre, mat='hull', x=x, sleeves=1)
    return t, (x, y + 0.34, z + 0.5 + length)


def ciws(b, x, y, z, round_=True):
    b.cyl('hull', 0.22, 0.24, (x, y + 0.12, z), seg=10)
    if round_:
        b.cyl('white', 0.18, 0.36, (x, y + 0.42, z), seg=10, bevel=0.06)
    else:
        b.box('hull', (0.45, 0.35, 0.45), (x, y + 0.24, z), bevel=0.08)
        b.cyl('tyre', 0.07, 0.5, (x, y + 0.42, z + 0.35), axis='z', seg=8)


def radome(b, x, y, z, r):
    prof = [(y, 0.02), (y, r * 0.7)] + [(y + r * (0.75 + math.sin(a)), r * math.cos(a)) for a in (-0.7, -0.3, 0.1, 0.5, 0.9, 1.3)] + [(y + r * 1.75, 0.02)]
    b.lathe('white', prof, (x, 0, z), seg=16, axis='y')


def pyramid(b, x, y, z, w0, w1, h, d=1.0, mat='hull'):
    b.loft(mat, [(x - w0, z - w0 * d), (x + w0, z - w0 * d), (x + w0, z + w0 * d), (x - w0, z + w0 * d)], y,
           [(x - w1, z - w1 * d), (x + w1, z - w1 * d), (x + w1, z + w1 * d), (x - w1, z + w1 * d)], y + h, bevel=0.0)


def helipad(b, y, z, r=0.75):
    b.cyl('marking', r, 0.015, (0, y, z), seg=20)
    b.cyl('deck', r - 0.1, 0.02, (0, y + 0.005, z), seg=20)
    b.box('marking', (0.08, 0.02, r * 1.4), (0, y + 0.012, z), bevel=0.0)


def funnel(b, x, y, z, w, d, h, rake=0.2, pipes=2):
    b.loft('hull', [(x - w, z - d), (x + w, z - d), (x + w, z + d), (x - w, z + d)], y,
           [(x - w * 0.7, z - d - rake), (x + w * 0.7, z - d - rake), (x + w * 0.7, z + d * 0.4 - rake), (x - w * 0.7, z + d * 0.4 - rake)], y + h, bevel=0.0)
    for i in range(pipes):
        b.cyl('tyre', 0.11, 0.16, (x + (i - (pipes - 1) / 2) * 0.28, y + h + 0.04, z - rake - d * 0.3), seg=8)


def marks(b, beam, y, top_y, top_z):
    sides(b, 'accent', (0.04, 0.2, 1.8), beam - 0.01, y, -1.0)
    b.box('accent', (0.8, 0.03, 0.7), (0, top_y, top_z), bevel=0.0)


# ---- destroyers (and Germany's air-defence frigate) --------------------------------


def destroyer(c):
    b = Part('body')
    if c == 'russia':  # Udaloy: two 100 mm guns, quad missile bins beside the bridge, paired funnels
        H = hull_lines(14.2, 1.5, bow=0.65)
        ship_hull(b, H, keel=-0.7, waterline=0.05)
        rails(b, H)
        block(b, 0, 0.87, 2.0, 2.2, 1.2, 2.4, slope=0.1, windows=6)
        block(b, 0, 2.07, 2.2, 1.6, 0.65, 1.4, slope=0.06, windows=5)
        for s in (-1, 1):
            with b.rot((s * 1.3, 1.5, 2.1), pitch=10):
                for i in range(2):
                    for j in range(2):
                        b.cyl('hull', 0.19, 2.2, (s * (1.2 + i * 0.3), 1.3 + j * 0.38, 2.0), axis='z', seg=10, bevel=0.03)
        lattice(b, 0, 1.4, 2.7, 4.8, 0.45, 0.14, levels=4, mat='hull', r=0.045)
        b.box('white', (1.6, 0.5, 0.12), (0, 4.8, 1.4), bevel=0.05)
        for z in (-0.4, -3.0):
            block(b, 0, 0.87, z, 1.9, 0.8, 1.5, slope=0.08)
            for x in (-0.45, 0.45):
                funnel(b, x, 1.67, z, 0.32, 0.45, 1.0, pipes=1)
        mast(b, 0, 1.7, -1.7, 2.6)
        radome(b, 0, 2.73, 3.0, 0.28)
        for z in (-4.4, 3.8):
            ciws(b, -0.8, 0.9, z, round_=False)
            ciws(b, 0.8, 0.9, z, round_=False)
        helipad(b, 0.87, -5.8)
        # second 100 mm gun
        b.lathe('hull', [(1.0, 0.02), (1.0, 0.55), (1.35, 0.48), (1.62, 0.18), (1.62, 0.02)], (0, 0, 4.0), seg=14, axis='y')
        gun(b, 1.34, 4.35, 5.4, 0.06, mat='hull', sleeves=1)
        marks(b, 1.5, 0.45, 2.73, 1.6)
        t, m = main_gun(0, 1.0, 5.4, round_=True)
    elif c == 'china':  # Type 052D: flat phased arrays on a faceted block, single big mast, VLS
        H = hull_lines(13.8, 1.55, bow=0.55)
        ship_hull(b, H, keel=-0.7, waterline=0.05)
        rails(b, H)
        block(b, 0, 0.87, 1.0, 2.7, 1.5, 3.0, slope=0.3, windows=6)
        block(b, 0, 2.37, 1.2, 1.9, 0.6, 1.8, slope=0.12, windows=5)
        for s in (-1, 1):
            for z, yaw in ((2.25, 45), (-0.25, 135)):
                with b.rot((s * 1.12, 1.62, z), yaw=s * yaw):
                    b.box('deck', (0.9, 0.9, 0.07), (s * 1.12, 1.17, z + 0.03), bevel=0.0)
        pyramid(b, 0, 2.97, 0.8, 0.55, 0.25, 1.6)
        radome(b, 0, 4.57, 0.8, 0.36)
        b.box('hull', (1.7, 0.06, 0.12), (0, 4.0, 0.8), bevel=0.0)
        block(b, 0, 0.87, -1.5, 1.8, 0.9, 1.2, slope=0.12)
        funnel(b, 0, 1.77, -1.5, 0.65, 0.5, 0.9)
        block(b, 0, 0.87, -3.4, 2.3, 1.1, 2.0, slope=0.22)
        radar = (0, 2.65, -3.0)
        b.box('metal', (0.14, 0.7, 0.14), (0, 1.97, -3.0), bevel=0.0)
        b.box('white', (2.2, 0.7, 0.16), radar, bevel=0.04)
        vls(b, 0, 0.98, 3.6, 4, 6, 0.26)
        ciws(b, 0, 1.97, -4.0, round_=False)
        ciws(b, 0, 2.37, 2.5)
        helipad(b, 0.87, -5.7)
        marks(b, 1.55, 0.45, 2.98, 1.7)
        t, m = main_gun(0, 1.06, 5.1)
    elif c == 'uk':  # Type 45: tall clean pyramid mast crowned by the SAMPSON ball, aft S1850M slab
        H = hull_lines(14.0, 1.6, bow=0.55)
        ship_hull(b, H, keel=-0.7, waterline=0.05)
        rails(b, H)
        block(b, 0, 0.87, 0.9, 3.0, 1.4, 3.4, slope=0.32, windows=7)
        block(b, 0, 2.27, 1.5, 2.0, 0.65, 1.6, slope=0.14, windows=6)
        pyramid(b, 0, 2.27, 0.1, 0.8, 0.28, 2.9)
        radome(b, 0, 5.17, 0.1, 0.55)
        funnel(b, 0, 2.27, -0.9, 0.55, 0.45, 1.1, pipes=2)
        block(b, 0, 0.87, -2.6, 2.6, 1.0, 2.6, slope=0.22)
        b.box('metal', (0.3, 0.7, 0.3), (0, 1.87, -2.3), bevel=0.02)
        b.box('white', (2.4, 0.55, 0.45), (0, 2.57, -2.3), bevel=0.08)
        vls(b, 0, 0.98, 3.7, 4, 6, 0.26)
        for s in (-1, 1):
            ciws(b, s * 1.15, 1.87, -2.9)
        helipad(b, 0.87, -5.7)
        marks(b, 1.6, 0.45, 2.93, 1.8)
        t, m = main_gun(0, 1.07, 5.3)
    elif c == 'germany':  # F124 Sachsen: faceted APAR tower forward, rotating SMART-L aft, twin funnels
        H = hull_lines(13.4, 1.55, bow=0.55)
        ship_hull(b, H, keel=-0.7, waterline=0.05)
        rails(b, H)
        block(b, 0, 0.87, 1.2, 2.8, 1.3, 2.8, slope=0.26, windows=6)
        block(b, 0, 2.17, 1.5, 2.0, 0.6, 1.5, slope=0.12, windows=5)
        pyramid(b, 0, 2.77, 1.2, 0.55, 0.38, 1.3)
        for k in range(4):
            with b.rot((0, 3.5, 1.2), yaw=k * 90):
                b.box('deck', (0.55, 0.65, 0.06), (0, 3.2, 1.67), bevel=0.0)
        mast(b, 0, 4.07, 1.2, 1.0, yards=1)
        for s in (-1, 1):
            funnel(b, s * 0.6, 1.0, -1.2, 0.35, 0.55, 1.5, rake=0.15, pipes=1)
        block(b, 0, 0.87, -3.3, 2.4, 1.1, 2.4, slope=0.18)
        pyramid(b, 0, 1.97, -2.8, 0.4, 0.2, 0.8)
        with b.rot((0, 3.1, -2.8), pitch=-18):
            b.box('white', (2.5, 0.75, 0.25), (0, 2.8, -2.8), bevel=0.06)
        vls(b, 0, 0.97, 3.3, 4, 4, 0.28)
        ciws(b, 0, 1.97, -4.1)
        ciws(b, 0, 2.17, 2.7, round_=False)
        helipad(b, 0.87, -5.5)
        marks(b, 1.55, 0.45, 2.78, 1.9)
        t, m = main_gun(0, 1.04, 4.9, length=1.2)
    else:  # france, Horizon: two white radomes on slender towers, soft stealth superstructure
        H = hull_lines(14.2, 1.6, bow=0.6)
        ship_hull(b, H, keel=-0.7, waterline=0.05)
        rails(b, H)
        block(b, 0, 0.87, 1.1, 2.9, 1.35, 3.2, slope=0.34, windows=7)
        block(b, 0, 2.22, 1.4, 1.9, 0.6, 1.7, slope=0.14, windows=5)
        pyramid(b, 0, 2.82, 1.0, 0.5, 0.24, 1.5)
        radome(b, 0, 4.32, 1.0, 0.5)
        funnel(b, 0, 0.9, -1.5, 0.7, 0.55, 1.9, pipes=2)
        block(b, 0, 0.87, -3.2, 2.6, 1.15, 2.4, slope=0.22)
        pyramid(b, 0, 2.02, -2.9, 0.45, 0.22, 1.1)
        b.box('white', (2.0, 0.6, 0.2), (0, 3.15, -2.9), bevel=0.06)
        radome(b, 0, 2.02, -4.0, 0.28)
        vls(b, 0, 0.99, 3.6, 4, 6, 0.26)
        helipad(b, 0.87, -5.8)
        for s in (-1, 1):
            ciws(b, s * 1.0, 2.2, 0.0, round_=False)
        marks(b, 1.6, 0.45, 2.83, 2.0)
        t, m = main_gun(0, 1.06, 5.2)
        gun(b, 1.35, 4.3, 5.0, 0.04, mat='hull', x=0.9, sleeves=0)
    return [b, t], m


# ---- cruisers (Russia and China only; the US one has its own script) ----------------


def cruiser(c):
    b = Part('body')
    if c == 'russia':  # Slava: sixteen huge angled missile tubes along the forward deck
        H = hull_lines(17.0, 1.8, bow=0.75)
        ship_hull(b, H, keel=-0.75, waterline=0.05)
        rails(b, H)
        block(b, 0, 0.9, 0.6, 2.2, 1.7, 2.6, slope=0.1, windows=6)
        block(b, 0, 2.6, 0.9, 1.7, 0.7, 1.5, slope=0.08, windows=5)
        for s in (-1, 1):
            for i in range(4):
                for j in range(2):
                    z = 4.6 - i * 1.25
                    x = s * (1.05 + j * 0.42)
                    with b.rot((x, 1.2, z - 0.7), pitch=15):
                        b.cyl('hull', 0.2, 1.9, (x, 1.2, z), axis='z', seg=10, bevel=0.03)
                        b.cyl('deck', 0.16, 0.05, (x, 1.2, z + 0.97), axis='z', seg=10)
        pyramid(b, 0, 3.3, 0.2, 0.55, 0.22, 1.8)
        b.box('white', (1.9, 0.9, 0.14), (0, 5.1, 0.2), bevel=0.05)
        block(b, 0, 0.9, -1.6, 2.0, 1.3, 1.3, slope=0.1)
        for x in (-0.55, 0.55):
            funnel(b, x, 2.2, -1.6, 0.42, 0.6, 1.2, pipes=1)
        lattice(b, 0, -3.2, 0.9, 4.2, 0.55, 0.18, levels=4, mat='hull', r=0.045)
        dish(b, 0, 4.8, -3.2, 0.7, pitch=25, yaw=180)
        radome(b, 0, 2.6, -0.2, 0.3)
        radome(b, 0, 3.3, 1.2, 0.26)
        for x in (-0.8, 0.8):
            for z in (-4.6, -5.3):
                b.cyl('deck', 0.34, 0.1, (x, 0.95, z), seg=14)  # revolver launchers
        for s in (-1, 1):
            ciws(b, s * 1.2, 0.92, -2.6, round_=False)
            ciws(b, s * 0.9, 2.2, -0.6, round_=False)
        helipad(b, 0.9, -7.0, 0.9)
        marks(b, 1.8, 0.48, 3.31, 1.2)
        t, m = main_gun(0, 1.12, 6.3, round_=True, length=1.8, calibre=0.09)
    else:  # China, Type 055: big, smooth integrated mast, two VLS farms
        H = hull_lines(16.8, 1.9, bow=0.65)
        ship_hull(b, H, keel=-0.75, waterline=0.05)
        rails(b, H)
        block(b, 0, 0.9, 0.7, 3.4, 1.65, 3.8, slope=0.38, windows=8)
        pyramid(b, 0, 2.55, 0.9, 1.0, 0.5, 2.0, d=1.1)
        for s in (-1, 1):
            for z, yaw in ((2.35, 45), (-0.6, 135)):
                with b.rot((s * 1.35, 1.75, z), yaw=s * yaw):
                    b.box('deck', (1.05, 1.0, 0.08), (s * 1.35, 1.25, z), bevel=0.0)
        for k in range(4):
            with b.rot((0, 3.6, 0.9), yaw=k * 90 + 45):
                b.box('deck', (0.55, 0.55, 0.06), (0, 3.35, 1.62), bevel=0.0)
        mast(b, 0, 4.55, 0.9, 1.4, yards=2)
        funnel(b, 0, 0.9, -2.0, 0.85, 0.7, 2.2, pipes=3)
        block(b, 0, 0.9, -4.2, 3.0, 1.3, 2.8, slope=0.28)
        pyramid(b, 0, 2.2, -3.6, 0.4, 0.22, 1.2)
        b.box('white', (1.8, 0.6, 0.18), (0, 3.4, -3.6), bevel=0.05)
        vls(b, 0, 1.02, 4.5, 6, 8, 0.27)
        vls(b, 0, 2.22, -4.8, 6, 4, 0.27)
        ciws(b, 0, 1.0, 3.1, round_=False)
        ciws(b, 0, 2.2, -2.9)
        helipad(b, 0.9, -6.9, 0.9)
        marks(b, 1.9, 0.48, 2.56, 2.1)
        t, m = main_gun(0, 1.15, 6.6, length=1.7, calibre=0.09)
    return [b, t], m


# ---- transports -------------------------------------------------------------------


def transport(c):
    b = Part('body')
    if c == 'russia':  # Ivan Gren: blunt-bowed tank landing ship, tall bridge block amidships aft
        H = hull_lines(13.0, 2.1, deck=1.3, bow=0.5, stern=0.95, blunt=0.55)
        ship_hull(b, H, keel=-0.7, waterline=0.05)
        rails(b, H)
        b.box('deck', (1.6, 1.3, 0.1), (0, 0.1, 6.5), bevel=0.0)  # bow doors
        b.box('hull', (0.08, 1.3, 0.12), (0, 0.1, 6.54), bevel=0.0)
        block(b, 0, 1.35, -0.6, 3.3, 1.6, 2.6, slope=0.1, windows=8)
        block(b, 0, 2.95, -0.4, 2.2, 0.7, 1.5, slope=0.08, windows=6)
        lattice(b, 0, -1.0, 3.65, 5.8, 0.4, 0.12, levels=3, mat='hull', r=0.04)
        b.box('white', (1.2, 0.4, 0.1), (0, 5.8, -1.0), bevel=0.03)
        funnel(b, 0, 2.95, -1.8, 0.5, 0.35, 0.9)
        block(b, 0, 1.35, -2.8, 2.8, 1.1, 1.6, slope=0.08)
        for z in (1.8, 3.2):
            b.box('deck', (1.8, 0.06, 1.1), (0, 1.38, z), bevel=0.02)  # cargo hatches
        b.tube('hull', [(1.5, 1.35, 1.0), (1.5, 2.7, 1.0), (0.2, 2.9, 2.8)], 0.09, seg=6)
        ciws(b, -1.2, 1.4, 4.3, round_=False)
        ciws(b, 1.2, 1.4, 4.3, round_=False)
        helipad(b, 1.37, -5.1)
        marks(b, 2.1, 0.7, 3.66, 0.0)
    elif c == 'china':  # Type 071: long enclosed superstructure, offset twin funnels, aft flight deck
        H = hull_lines(13.4, 2.1, deck=1.4, bow=0.7, stern=0.95)
        ship_hull(b, H, keel=-0.75, waterline=0.05)
        rails(b, H)
        b.box('deck', (2.4, 1.0, 0.06), (0, 0.15, -6.72), bevel=0.0)
        block(b, 0, 1.45, 0.4, 3.9, 1.35, 5.2, slope=0.28, windows=8)
        block(b, 0, 2.8, 2.0, 2.5, 0.7, 1.4, slope=0.1, windows=7)
        mast(b, 0, 3.5, 1.7, 2.2)
        funnel(b, -0.9, 2.8, 0.2, 0.42, 0.4, 1.2, pipes=1)
        funnel(b, 0.9, 2.8, -1.4, 0.42, 0.4, 1.2, pipes=1)
        mast(b, 0, 2.8, -0.7, 1.5, yards=1)
        b.box('deck', (3.9, 0.06, 4.2), (0, 1.43, -4.5), bevel=0.0)
        for z in (-3.5, -5.5):
            helipad(b, 1.49, z, 0.8)
        for s in (-1, 1):
            b.box('antifoul', (0.35, 0.35, 1.2), (s * 1.95, 1.5, -0.8), bevel=0.15)
            ciws(b, s * 1.3, 2.8, -2.0, round_=False)
        b.lathe('hull', [(1.75, 0.02), (1.75, 0.4), (2.1, 0.15), (2.1, 0.02)], (0, 0, 4.6), seg=12, axis='y')
        gun(b, 1.98, 4.8, 5.6, 0.05, mat='hull', sleeves=0)
        marks(b, 2.1, 0.75, 2.81, 0.9)
    elif c == 'uk':  # Bay class: tall slab bridge well forward, long open vehicle deck with cranes
        H = hull_lines(13.2, 2.15, deck=1.3, bow=0.65, stern=0.96)
        ship_hull(b, H, keel=-0.75, waterline=0.05)
        rails(b, H)
        block(b, 0, 1.35, 3.0, 3.7, 1.9, 2.2, slope=0.08, windows=8)
        block(b, 0, 3.25, 3.2, 2.6, 0.7, 1.2, slope=0.06, windows=7)
        mast(b, 0, 3.95, 2.8, 1.8)
        funnel(b, -1.2, 3.25, 2.3, 0.35, 0.4, 1.1, pipes=1)
        radome(b, 1.2, 3.25, 2.4, 0.32)
        b.box('deck', (3.9, 0.06, 7.6), (0, 1.34, -2.4), bevel=0.0)
        for s in (-1, 1):  # deck cranes
            b.cyl('amber', 0.28, 0.9, (s * 1.7, 1.85, 0.6), seg=10)
            b.tube('amber', [(s * 1.7, 2.3, 0.6), (s * 1.7, 2.7, -2.0)], 0.12, seg=8)
        for i, mt in enumerate(('paint', 'camo', 'paint', 'camo')):
            b.box(mt, (0.85, 0.6, 1.5), ((i % 2 - 0.5) * 1.5, 1.4, -0.4 - (i // 2) * 1.8), bevel=0.1)
        helipad(b, 1.4, -5.0)
        b.box('deck', (2.4, 1.0, 0.06), (0, 0.15, -6.62), bevel=0.0)
        marks(b, 2.15, 0.7, 3.96, 3.5)
    elif c == 'germany':  # Type 520 landing craft: bow ramp, open cargo well, small bridge aft
        H = [(-5.6, 1.8, 0.85), (-3.0, 2.0, 0.85), (2.5, 2.0, 0.85), (4.4, 1.85, 0.95), (5.4, 1.35, 1.05)]
        ship_hull(b, H, keel=-0.55, waterline=0.05)
        with b.rot((0, 1.05, 5.4), pitch=28):
            b.box('deck', (2.5, 0.12, 1.6), (0, 0.99, 6.15), bevel=0.02)
        for s in (-1, 1):
            b.box('hull', (0.22, 0.75, 7.0), (s * 1.8, 0.87, 0.9), bevel=0.05)
            b.tube('metal', [(s * 1.7, 1.6, 4.2), (s * 1.3, 1.6, 5.8)], 0.05, seg=5)
        for i, mt in enumerate(('paint', 'camo', 'paint')):
            b.box(mt, (1.4, 0.7, 1.6), (0, 0.9, 2.8 - i * 2.0), bevel=0.15)
            b.box('tyre', (1.5, 0.28, 1.4), (0, 0.9, 2.8 - i * 2.0), bevel=0.05)
        block(b, 0, 0.87, -3.9, 3.5, 1.1, 2.4, slope=0.08)
        block(b, 0, 1.97, -3.7, 2.4, 0.85, 1.4, slope=0.06, windows=7)
        mast(b, 0, 2.82, -4.1, 1.9)
        for s in (-1, 1):
            funnel(b, s * 1.2, 1.97, -4.7, 0.25, 0.28, 0.9, pipes=1)
            gun(b, 2.25, -3.2, -2.4, 0.045, mat='hull', x=s * 1.35, sleeves=0)
        sides(b, 'accent', (0.04, 0.18, 1.6), 1.99, 0.45, -1.0)
        b.box('accent', (0.9, 0.03, 0.6), (0, 2.83, -3.4), bevel=0.0)
    else:  # france, Mistral: assault carrier with a full flight deck and starboard island
        H = hull_lines(13.6, 2.1, deck=1.7, bow=0.25, stern=0.95, blunt=0.5)
        ship_hull(b, H, keel=-0.75, waterline=0.05)
        outline = [(-2.35, -6.9), (-2.45, 3.0), (-1.7, 6.9), (1.7, 6.9), (2.45, 3.0), (2.35, -6.9)]
        b.loft('hull', [(x * 0.92, z) for x, z in outline], 1.75, outline, 2.1, bevel=0.0)
        b.loft('asphalt', outline, 2.1, outline, 2.16, bevel=0.0)
        for z in (4.8, 2.4, 0.0, -2.4, -4.8):
            b.cyl('marking', 0.8, 0.015, (0.55, 2.16, z), seg=20)
            b.cyl('asphalt', 0.68, 0.02, (0.55, 2.165, z), seg=20)
        block(b, -1.75, 2.16, 0.4, 1.1, 1.4, 3.4, slope=0.08)
        block(b, -1.75, 3.56, 0.8, 1.15, 0.55, 1.8, slope=0.05, windows=4)
        mast(b, -1.75, 4.11, 0.8, 1.7)
        radome(b, -1.75, 3.56, -0.8, 0.35)
        funnel(b, -1.75, 3.56, -0.1, 0.28, 0.3, 0.7, pipes=1)
        b.box('deck', (2.4, 1.0, 0.06), (0, 0.15, -6.82), bevel=0.0)
        sides(b, 'accent', (0.04, 0.28, 2.2), 2.08, 0.8, 0.0)
        b.box('accent', (1.0, 0.02, 0.35), (0.55, 2.17, 6.3), bevel=0.0)
    return [b], None


# ---- submarines --------------------------------------------------------------------


def sub_hull(b, stations):
    fuselage(b, 'sub', [(z, r, r * 0.92, -0.05) for z, r in stations], n=16)


def sail(b, rows, y=0.8):
    """rows = [(z, half_width, height), ...] from back to front."""
    b.skin('sub', [(z, [(-w, y), (w, y), (w * 0.82, y + h), (-w * 0.82, y + h)]) for z, w, h in rows])


def periscopes(b, z, y, heights=(0.8, 1.15, 0.55)):
    for i, h in enumerate(heights):
        b.cyl('metal', 0.045, h, (0, y + h / 2, z + i * 0.32 - 0.3), seg=6)


def screw(b, z, r=0.7, shroud=False):
    if shroud:
        b.skin('metal', [(z + 0.55, oval(0.55, 0.55, -0.05, 14)), (z, oval(0.44, 0.44, -0.05, 14))])
        b.cyl('tyre', 0.38, 0.03, (0, -0.05, z - 0.02), axis='z', seg=14)
    else:
        b.cyl('metal', 0.14, 0.4, (0, -0.05, z + 0.1), axis='z', seg=10)
        for k in range(7):
            with b.rot((0, -0.05, z), roll=k * 360 / 7):
                b.box('amber', (0.2, r, 0.05), (0, 0.05, z), bevel=0.0)


def tail(b, z, span, rolls):
    for roll in rolls:
        with b.rot((0, -0.05, z), roll=roll):
            fin(b, 'sub', 0, 0.2, (z + 0.8, z - 0.4), (z + 0.2, z - 0.4), span, t=0.12)


def submarine(c):
    b = Part('body')
    if c == 'russia':  # Yasen: very long, low sail with a rounded front, cross tail with a pod
        sub_hull(b, [(-7.4, 0.2), (-5.6, 0.7), (-3.0, 1.08), (3.5, 1.12), (5.8, 0.98), (7.0, 0.66), (7.6, 0.18)])
        sail(b, [(0.2, 0.05, 0.5), (1.0, 0.38, 0.95), (3.4, 0.45, 1.05), (4.2, 0.1, 0.75)])
        periscopes(b, 2.3, 1.85)
        tail(b, -6.4, 1.2, (0, 90, 180, 270))
        fuselage(b, 'sub', [(-7.3, 0.05, 0.05, 1.4), (-6.7, 0.24, 0.24, 1.4), (-5.6, 0.05, 0.05, 1.4)])
        screw(b, -7.55)
        b.box('deck', (0.85, 0.05, 6.0), (0, 0.94, -1.8), bevel=0.0)
        for i in range(8):
            b.box('sub', (0.34, 0.05, 0.34), ((i % 2 - 0.5) * 0.42, 0.99, -0.4 - (i // 2) * 0.55), bevel=0.0)
        wing(b, 'sub', (0.85, -0.1, 5.4, 4.6), (1.9, -0.1, 5.0, 4.6), t=0.1)
        marks_y, beam, top = 0.05, 1.11, 1.86
    elif c == 'china':  # Type 093: dorsal hump behind a sail carrying fairwater planes
        sub_hull(b, [(-6.6, 0.18), (-4.8, 0.66), (-2.6, 1.0), (3.2, 1.05), (5.2, 0.9), (6.4, 0.58), (6.9, 0.16)])
        sail(b, [(1.0, 0.1, 1.35), (1.5, 0.34, 1.45), (2.7, 0.36, 1.45), (3.3, 0.08, 1.35)])
        wing(b, 'sub', (0.3, 1.8, 2.7, 1.9), (1.45, 1.8, 2.4, 1.9), t=0.09)
        periscopes(b, 2.2, 2.25)
        fuselage(b, 'sub', [(-3.2, 0.2, 0.1, 0.85), (-1.8, 0.6, 0.4, 0.85), (0.6, 0.55, 0.35, 0.85), (1.2, 0.2, 0.1, 0.85)])
        tail(b, -5.6, 1.15, (0, 90, 180, 270))
        screw(b, -6.75)
        marks_y, beam, top = 0.05, 1.04, 2.26
    elif c == 'uk':  # Astute: big bulbous bow sonar, tall sail set well forward
        sub_hull(b, [(-6.8, 0.22), (-5.0, 0.7), (-2.6, 1.05), (2.8, 1.14), (5.0, 1.2), (6.4, 0.94), (7.1, 0.4)])
        sail(b, [(1.4, 0.06, 1.55), (1.9, 0.32, 1.65), (3.4, 0.38, 1.65), (3.9, 0.12, 1.55)])
        periscopes(b, 2.7, 2.45, (0.7, 1.0, 0.7))
        tail(b, -5.8, 1.15, (90, 270, 0))
        screw(b, -7.2, shroud=True)
        b.box('deck', (0.8, 0.05, 5.5), (0, 0.98, -1.6), bevel=0.0)
        fuselage(b, 'sub', [(-2.4, 0.1, 0.1, 1.0), (-1.4, 0.42, 0.3, 1.0), (0.4, 0.42, 0.3, 1.0), (1.2, 0.1, 0.1, 1.0)])
        marks_y, beam, top = 0.05, 1.14, 2.46
    elif c == 'germany':  # Type 212A: short, humped forward section, X rudders
        sub_hull(b, [(-5.4, 0.14), (-3.6, 0.55), (-1.4, 0.9), (2.6, 1.0), (4.4, 0.88), (5.4, 0.55), (5.8, 0.14)])
        sail(b, [(0.4, 0.06, 1.1), (1.1, 0.34, 1.25), (2.2, 0.36, 1.25), (2.8, 0.1, 1.1)], y=0.75)
        wing(b, 'sub', (0.3, 1.55, 2.1, 1.5), (1.2, 1.55, 1.9, 1.5), t=0.08)
        periscopes(b, 1.7, 2.0)
        tail(b, -4.4, 1.0, (45, 135, 225, 315))
        screw(b, -5.55)
        b.box('deck', (0.7, 0.05, 4.0), (0, 0.84, 2.0 - 3.2), bevel=0.0)
        marks_y, beam, top = 0.05, 0.99, 2.01
    else:  # france, Suffren: compact with a streamlined sail, dry-deck shelter, pump-jet
        sub_hull(b, [(-6.0, 0.3), (-4.4, 0.72), (-2.4, 1.0), (2.8, 1.06), (4.6, 0.94), (5.8, 0.6), (6.4, 0.18)])
        sail(b, [(0.6, 0.05, 0.9), (1.4, 0.3, 1.35), (2.7, 0.33, 1.35), (3.5, 0.06, 1.0)])
        periscopes(b, 2.2, 2.15)
        fuselage(b, 'sub', [(-1.9, 0.15, 0.15, 1.15), (-1.3, 0.45, 0.42, 1.15), (-0.1, 0.45, 0.42, 1.15), (0.5, 0.15, 0.15, 1.15)])
        tail(b, -5.0, 1.15, (45, 135, 225, 315))
        screw(b, -6.4, shroud=True)
        wing(b, 'sub', (0.8, -0.2, 4.4, 3.7), (1.85, -0.2, 4.0, 3.7), t=0.1)
        marks_y, beam, top = 0.05, 1.05, 2.16
    sides(b, 'accent', (0.04, 0.12, 1.4), beam, marks_y, 1.5)
    b.box('accent', (0.4, 0.03, 0.6), (0, top, 2.0), bevel=0.0)
    return [b], None


# ---- aircraft carriers ----------------------------------------------------------------


def flight_deck(b, outline, hull_stations, angle=9.0, angled=True):
    ship_hull(b, hull_stations, keel=-0.85, waterline=0.05)
    b.loft('hull', [(x * 0.8, z) for x, z in outline], 1.4, outline, 1.95, bevel=0.0)
    b.loft('asphalt', outline, 1.95, outline, 2.05, bevel=0.0)
    yaw = angle if angled else 0
    with b.rot((1.0, 2.05, -5.0), yaw=yaw):
        for s in (-1.9, 1.9):
            b.box('marking', (0.14, 0.015, 18.0), (1.0 + s, 2.05, -5.0), bevel=0.0)
        for i in range(12):
            b.box('marking', (0.14, 0.016, 0.8), (1.0, 2.05, -13.0 + i * 1.5), bevel=0.0)
        if angled:
            for i in range(3):
                b.box('metal', (3.8, 0.03, 0.05), (1.0, 2.06, -11.6 + i * 1.0), bevel=0.0)


def island(b, z, w=1.7, d=2.8, h=1.9, x=-4.1):
    block(b, x, 2.05, z, w, h, d, slope=0.12)
    block(b, x, 2.05 + h, z + 0.1, w + 0.2, 0.7, d * 0.75, slope=0.04, windows=5)
    return 2.05 + h + 0.7


def deck_launcher(x=4.8, z=5.0):
    t = Part('turret', origin=(x, 2.05, z))
    t.box('hull', (0.8, 0.45, 0.9), (x, 2.05, z), bevel=0.08)
    t.box('deck', (0.6, 0.45, 0.8), (x, 2.5, z), bevel=0.1)
    for dx in (-0.14, 0.14):
        for y in (2.65, 2.85):
            t.cyl('tyre', 0.08, 0.05, (x + dx, y, z + 0.42), axis='z', seg=8)
    return t, (x, 2.8, z + 0.5)


def carrier(c):
    b = Part('body')
    H = [(-14.0, 2.7, 1.3), (-10.0, 3.2, 1.3), (0.0, 3.3, 1.3), (9.0, 2.9, 1.3), (12.5, 1.7, 1.35), (15.2, 0.1, 1.45)]
    if c == 'uk':  # Queen Elizabeth: two separate islands and a ski-jump on the bow
        outline = [(-4.4, -14.4), (-5.6, -9.0), (-5.6, 9.0), (-3.6, 15.4), (3.4, 15.4), (5.4, 9.0), (5.8, -9.0), (4.6, -14.4)]
        flight_deck(b, outline, H, angled=False)
        for z, y in ((3.2, 0), (-7.0, 0)):
            top = island(b, z, 1.6, 2.6, 1.9, x=-4.35)
            funnel(b, -4.35, top - 0.1, z - 0.5, 0.5, 0.45, 1.1, pipes=1)
        mast(b, -4.35, 4.65, 3.9, 2.0)
        b.box('white', (1.9, 0.6, 0.18), (-4.35, 5.7, 3.4), bevel=0.04)
        radome(b, -4.35, 4.65, -6.4, 0.5)
        ski = [(2.2, 9.0, 2.06), (2.2, 11.0, 2.2), (2.2, 13.0, 2.55), (2.2, 15.3, 3.15)]
        for (x0, z0, y0), (x1, z1, y1) in zip(ski, ski[1:]):
            b.hexa('asphalt', [(0.2, 1.95, z0), (4.0, 1.95, z0), (3.4, 1.95, z1), (0.2, 1.95, z1)],
                   [(0.2, y0, z0), (4.0, y0, z0), (3.4, y1, z1), (0.2, y1, z1)])
            b.hexa('marking', [(2.0, y0, z0), (2.15, y0, z0), (2.15, y1, z1), (2.0, y1, z1)],
                   [(2.0, y0 + 0.03, z0), (2.15, y0 + 0.03, z0), (2.15, y1 + 0.03, z1), (2.0, y1 + 0.03, z1)])
        isl = -4.35
    elif c == 'france':  # Charles de Gaulle: compact, angled deck, island forward of midships with a radome
        outline = [(-4.2, -14.4), (-5.2, -8.0), (-5.2, 9.0), (-2.8, 15.0), (2.4, 15.0), (3.6, 8.0), (6.2, 1.0), (6.2, -9.0), (4.4, -14.4)]
        flight_deck(b, outline, H, angle=8.5)
        top = island(b, 2.6, 1.7, 3.6, 1.8)
        radome(b, -4.1, top, 1.6, 0.75)
        mast(b, -4.1, top, 3.4, 2.4)
        funnel(b, -4.1, 2.05, 0.2, 0.55, 0.5, 2.8, pipes=2)
        for x in (-1.6,):
            b.box('metal', (0.12, 0.015, 8.0), (x, 2.055, 10.0), bevel=0.0)
            b.box('dark', (1.3, 0.35, 0.08), (x, 2.06, 5.8), bevel=0.0)
        isl = -4.1
    else:  # china, Fujian: flat deck, three electromagnetic catapults, rectangular island aft of midships
        outline = [(-4.4, -14.6), (-5.5, -9.0), (-5.5, 8.0), (-3.4, 15.4), (2.8, 15.4), (4.2, 9.0), (6.5, 2.0), (6.5, -8.0), (4.8, -14.6)]
        flight_deck(b, outline, H, angle=8.0)
        top = island(b, -3.6, 1.8, 3.8, 2.2)
        for s in (-1, 1):
            b.box('deck', (0.06, 1.0, 1.2), (-4.1 + s * 0.9, 2.7, -3.0), bevel=0.0)
        pyramid(b, -4.1, top, -3.9, 0.65, 0.35, 1.0)
        mast(b, -4.1, top + 1.0, -3.9, 1.7)
        radome(b, -4.1, top, -2.5, 0.35)
        for x, z0 in ((-2.2, 10.5), (0.6, 10.5), (3.2, 1.0)):
            b.box('metal', (0.12, 0.015, 8.0), (x, 2.055, z0), bevel=0.0)
            b.box('dark', (1.3, 0.3, 0.08), (x, 2.06, z0 - 4.3), bevel=0.0)
        isl = -4.1
    b.box('accent', (1.3, 0.04, 0.9), (isl, 4.66 if c != 'china' else 4.96, {'uk': 2.2, 'france': 3.8, 'china': -2.4}[c]), bevel=0.0) if c != 'france' else \
        b.box('accent', (1.2, 0.04, 0.6), (isl, 4.56, 4.1), bevel=0.0)
    for s, z in ((-1, 11.0), (1, -12.6), (-1, -12.6)):
        x = s * (5.0 if z < 0 else 4.4)
        b.box('hull', (0.7, 0.4, 0.9), (x, 1.5, z), bevel=0.05)
        b.cyl('white', 0.18, 0.4, (x, 2.1, z), seg=8)
    sides(b, 'accent', (0.05, 0.3, 3.0), 3.3, 0.7, -1.0)
    b.box('marking', (0.35, 0.02, 1.6), (-0.6, 2.05, -13.0), bevel=0.0)
    t, m = deck_launcher(-4.8 if c == 'uk' else 4.9, 9.0 if c == 'uk' else 5.0)
    return [b, t], m


TYPES = {f.__name__: f for f in (transport, destroyer, cruiser, submarine, carrier)}


def build(country, role):
    reset()
    parts, muzzle = TYPES[role](country)
    export(parts, muzzle=muzzle)
