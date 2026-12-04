import { box, cyl } from './mats.js';

/* ---------------- architectural detail ----------------
   Windows, doors, fences, plant and clutter added to the base building shapes. Coordinates are in the model's
   own (unscaled) space; `d.w`/`d.d` passed in are the unscaled footprint. Colours that styles.js repaints
   (concrete / trim) follow each country's palette. */
const FRAME = 0x5f5a4c,
  PANE = 0x35566b,
  LIT = 0xf2d58a,
  METAL = 0x8b9096,
  DARK = 0x2e3133,
  PAVE = 0x6f6c62,
  LINE = 0xe8e4d4,
  WOOD = 0x8a6a3b;

// A row of n framed windows centred on (x,y,z). side: 'z' faces ±Z, 'x' faces ±X; dir = which way out.
function windows(g, side, x, y, z, n, gap, dir = 1, w = 0.7, h = 0.8) {
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * gap,
      lit = (i * 7 + n) % 5 === 0 ? LIT : PANE;
    const part = (pw, ph, c, dy, out) =>
      side === 'z' ? box(pw, ph, 0.07, c, x + o, y + dy, z + out * dir, g) : box(0.07, ph, pw, c, x + out * dir, y + dy, z + o, g);
    part(w + 0.16, h + 0.16, FRAME, -0.08, 0.02);
    part(w, h, lit, 0, 0.06);
    part(0.06, h, FRAME, 0, 0.1);
    part(w + 0.28, 0.1, LINE, -0.18, 0.1);
  }
}
function door(g, x, z, w = 1.2, h = 1.9) {
  box(w + 0.3, h + 0.2, 0.1, FRAME, x, 0.5, z + 0.03, g);
  box(w, h, 0.12, DARK, x, 0.5, z + 0.06, g);
  box(w + 0.9, 0.14, 0.9, METAL, x, 0.5 + h + 0.3, z + 0.45, g); // canopy
  box(w + 0.6, 0.12, 0.5, PAVE, x, 0.5, z + 0.35, g); // step
}
function acUnit(g, x, y, z) {
  box(0.9, 0.55, 0.7, METAL, x, y, z, g);
  cyl(0.22, 0.22, 0.08, DARK, x, y + 0.55, z, g, 8);
}
function lamp(g, x, z) {
  cyl(0.06, 0.08, 2.4, DARK, x, 0.5, z, g, 5);
  box(0.35, 0.18, 0.35, LIT, x, 2.9, z, g);
}
// chain-link style fence along the back and sides of the lot (the front stays open for units)
function fence(g, d) {
  const hw = d.w / 2 - 0.15,
    hd = d.d / 2 - 0.15;
  const run = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.round(len / 1.8));
    for (let i = 0; i <= n; i++) box(0.12, 0.9, 0.12, METAL, x0 + ((x1 - x0) * i) / n, 0.5, z0 + ((z1 - z0) * i) / n, g);
    for (const y of [0.9, 1.3]) box(x0 === x1 ? 0.05 : len, 0.05, x0 === x1 ? len : 0.05, METAL, (x0 + x1) / 2, y, (z0 + z1) / 2, g);
  };
  run(-hw, -hd, hw, -hd);
  run(-hw, -hd, -hw, hd);
  run(hw, -hd, hw, hd);
}
const crate = (g, x, z, s = 0.8, y = 0.5) => {
  box(s, s, s, WOOD, x, y, z, g);
  box(s + 0.04, 0.08, s + 0.04, DARK, x, y + s / 2, z, g);
};

const DETAIL = {
  hq(g) {
    for (const y of [1.2, 4]) windows(g, 'z', -4.3, y, 5.5, 2, 1.1);
    for (const y of [1.2, 4]) windows(g, 'z', 1.4, y, 5.5, 2, 1.1);
    for (const y of [1.2, 3]) windows(g, 'x', -6, y, 1.5, 5, 1.4, -1);
    for (const y of [7.2, 8.8]) {
      windows(g, 'z', 3.5, y, -1.25, 3, 1.3);
      windows(g, 'x', 5.75, y, -3.5, 3, 1.3);
    }
    door(g, -1.5, 5.75, 2.2, 2.4);
    acUnit(g, -4.5, 6.5, -1);
    acUnit(g, -3, 6.5, -1);
    lamp(g, -4.6, 6.4);
    lamp(g, 1.6, 6.4);
  },
  power(g) {
    windows(g, 'x', -3.75, 1.6, 0, 4, 1.5, -1);
    door(g, -2, 3.5, 1, 1.7);
    // transformer yard and pipework to the cooling towers
    for (const z of [-1, 0, 1]) {
      box(0.7, 0.8, 0.6, METAL, 0, 0.5, z * 0.9, g);
      cyl(0.08, 0.12, 0.7, 0xd8d2bb, 0, 1.3, z * 0.9, g, 6);
    }
    for (const z of [-2, 2]) box(2, 0.3, 0.3, METAL, 0, 2.6, z, g);
    for (const z of [-2, 2]) for (const y of [2, 4.5]) cyl(1.9 - y * 0.09, 1.95 - y * 0.09, 0.18, FRAME, 1.8, y, z, g, 16);
  },
  barracks(g) {
    windows(g, 'z', -2.4, 1.2, 2.2, 3, 0.9, 1, 0.55, 0.7);
    windows(g, 'z', 2.4, 1.2, 2.2, 3, 0.9, 1, 0.55, 0.7);
    for (const s of [-1, 1]) windows(g, 'x', 4 * s, 1.2, -0.3, 3, 1.4, s);
    windows(g, 'z', 0, 1.2, -2.8, 6, 1.2, -1);
    door(g, 0, 2.2, 1.4, 1.9);
    acUnit(g, -3, 0.5, -3.1);
    crate(g, 4.1, 2.7, 0.6);
    lamp(g, -4.2, 2.8);
  },
  factory(g) {
    for (const s of [-1, 1]) {
      windows(g, 'x', 5.5 * s, 3.2, -0.5, 5, 1.45, s, 0.9, 1);
      windows(g, 'x', 5.5 * s, 1.2, -2.5, 2, 1.45, s);
      windows(g, 'z', 4.2 * s, 2.8, 3.5, 2, 1.1);
      box(0.18, 5, 0.18, METAL, 5.55 * s, 0.5, 3.4, g); // downpipes
    }
    for (let i = -2; i <= 2; i++) box(0.6, 0.06, 1.3, i % 2 ? DARK : 0xf0c020, i * 0.6, 0.52, 4.3, g); // hazard apron
    door(g, -4.2, 3.5, 0.9, 1.7);
    crate(g, 4.6, 4.2);
    crate(g, 3.7, 4.4, 0.6);
    acUnit(g, -3.5, 0.5, -4.7);
  },
  supply(g) {
    windows(g, 'x', -4.8, 1.4, 0, 4, 1.3, -1);
    windows(g, 'z', -4, 1.4, 3, 1, 1);
    windows(g, 'z', 0.4, 1.4, 3, 1, 1);
    for (let i = 0; i < 5; i++) box(2.42, 0.08, 0.1, METAL, -1.8, 0.8 + i * 0.4, 3.18, g); // roller door
    // silo, pallets and a forklift
    cyl(0.9, 0.9, 4, METAL, 3.8, 0.5, 2.6, g, 14);
    cyl(0.15, 0.95, 0.6, FRAME, 3.8, 4.5, 2.6, g, 14);
    for (const x of [1.9, 2.8]) box(0.75, 0.2, 0.75, WOOD, x, 0.5, 3.4, g);
    box(0.7, 0.5, 1, 0xe0a020, 2, 0.5, 1.9, g);
    box(0.08, 1.2, 0.08, DARK, 2, 0.9, 2.4, g);
  },
  tech(g) {
    for (const s of [-1, 1]) windows(g, 'x', -0.8 + 4 * s, 2, 0.3, 4, 1.4, s, 0.8, 1.4);
    windows(g, 'z', -0.8, 2, -2.95, 5, 1.4, -1);
    door(g, -0.8, 3.65, 1.4, 1.8);
    for (const x of [-4.2, 2.6]) box(0.35, 4.5, 0.35, LINE, x, 0.5, 3.7, g); // entrance columns
    acUnit(g, 3.6, 4.1, -0.6);
    cyl(0.5, 0.5, 1.8, METAL, 3.8, 0.5, 2.4, g, 10);
    lamp(g, 2.4, 4.1);
  },
  dock(g) {
    windows(g, 'z', -3.6, 1.7, -0.15, 3, 1.5);
    windows(g, 'x', -6.35, 1.7, -2.4, 3, 1.3, -1);
    for (let z = -4; z <= 4; z += 2) box(1.6, 0.06, 0.12, LINE, 4.6, 1.42, z, g);
    crate(g, -3.5, 2.6, 0.9, 0.9);
    crate(g, -2.4, 2.9, 0.7, 0.9);
    for (const z of [-3, 0]) box(2.4, 1.1, 1.2, z ? 0x7a4b3b : 0x4b647a, 0.6, 0.9, z, g); // containers
    lamp(g, -6, 4.6);
  },
  airfield(g) {
    for (const y of [1.6, 3.6]) {
      windows(g, 'z', 12.4, y, -3.1, 2, 1.2);
      windows(g, 'x', 10.9, y, -4.6, 2, 1.2, -1);
    }
    // fuel tanks and a windsock
    for (const x of [-11.5, -9.4]) cyl(0.9, 0.9, 1.5, METAL, x, 0.5, 6.6, g, 12);
    cyl(0.06, 0.06, 3, DARK, -14, 0.5, -1.5, g, 5);
    box(1.1, 0.35, 0.35, 0xff7a20, -13.4, 3.2, -1.5, g);
  },
  silo() {},
  turret(g) {
    for (let a = 0; a < 6.28; a += 0.785) box(0.7, 0.5, 0.45, 0x9e916b, Math.cos(a) * 1.75, 0.5, Math.sin(a) * 1.75, g).rotation.y = -a + Math.PI / 2;
  },
  sam(g) {
    box(0.8, 0.7, 0.9, METAL, 1.4, 0.5, -1.4, g);
    cyl(0.04, 0.04, 1.8, DARK, 1.4, 1.2, -1.4, g, 4);
  },
};

function addDetails(g, type, d) {
  if (!DETAIL[type]) return;
  if (type !== 'turret' && type !== 'sam' && type !== 'dock') {
    box(d.w - 0.3, 0.04, d.d - 0.3, PAVE, 0, 0.5, 0, g);
    if (type !== 'airfield') fence(g, d);
  }
  DETAIL[type](g);
}

export { addDetails };
