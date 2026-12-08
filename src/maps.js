import { MAP, MK } from './defs.js';

/* ---------------- map definitions ----------------
   Each map has its own landmass, base positions, and terrain features; terrain.js turns a definition into
   the heightfield, textures, rocks, trees and minimap.
     land(x,z,n)  signed distance to the shore (>0 = land); n(x,y) is the map's value noise (0..1)
     starts       the two start slots {id,label,x,z,rot}. The base layout is authored for a player in the
                  south-west, facing north-east; `rot` (quarter turns) rotates it for the slot. The enemy's
                  layout is the 180° mirror, so a slot's enemy rotation is rot + 2 (see startXf).
     road         {bezier:[4 pts]} | {poly:[pts…]}
     river / bridges / fords   river centreline t→[x,z] (or null)
     lakes        [x,z,r] deep water · ridges [x1,z1,x2,z2,halfWidth,height,steep?] impassable mountains/mesas
     rocks {fixed, scaled, random} · trees {clusters, spread} · palette (colours) · naval (AI builds a navy)   */
const SQ = Math.SQRT1_2;
const norm4 = (x, z) => Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(z), 4), 0.25);
// rounded rectangle / ellipse-ish landmass, a half-wide by b half-tall
const slab = (a, b, p, wob) => (x, z, n) =>
  (1 - Math.pow(Math.pow(Math.abs(x) / a, p) + Math.pow(Math.abs(z) / b, p), 1 / p)) * Math.min(a, b) + wob * (n(x / 26 + 3, z / 26 + 7) - 0.5);
const segD = (px, pz, ax, az, bx, bz) => {
  const vx = bx - ax,
    vz = bz - az,
    t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
};
// islands joined by land bridges (isthmuses)
const isles = (islands, bridges, wob) => (x, z, n) => {
  let v = -99;
  for (const [ix, iz, r] of islands) v = Math.max(v, r - Math.hypot(x - ix, z - iz));
  for (const [ax, az, bx, bz, w] of bridges) v = Math.max(v, w / 2 - segD(x, z, ax, az, bx, bz));
  return v + wob * (n(x / 30 + 3, z / 30 + 7) - 0.5);
};

/* ---- Frozen Pass: two mountain walls across a tall strip; each wall has a gap on opposite sides, and
   a narrow flank around its far end. The route snakes: north base → west gap → chamber → east gap → south base. */
const wallz = (z, x0, x1) => [x0, z, x1, z, 14, 30, false];
const PASS_RIDGES = [
  wallz(-75, -190, -135), wallz(-75, -62, 150), // north wall: gap at x ≈ -100, flank at the east end
  wallz(75, 135, 190), wallz(75, -150, 62), // south wall (mirror)
  [60, -38, 60, -38, 26, 26, false], [-60, 38, -60, 38, 26, 26, false], // massifs in the chamber
  [-105, -165, -105, -165, 20, 22, false], [105, 165, 105, 165, 20, 22, false],
];
// sandstone mesas: flat-topped blocks that split the desert into three lanes
const mesa = (x1, z1, x2, z2, w) => [x1, z1, x2, z2, w, 15, true];
const DESERT_RIDGES = [
  mesa(-150, -78, -60, -78, 20), mesa(60, -78, 150, -78, 20), // north divider (open in the middle)
  mesa(60, 78, 150, 78, 20), mesa(-150, 78, -60, 78, 20), // south divider
  mesa(-120, -140, -120, -140, 22), mesa(120, 140, 120, 140, 22),
  mesa(40, -135, 40, -135, 18), mesa(-40, 135, -40, 135, 18),
  mesa(-20, -30, -20, -30, 16), mesa(20, 30, 20, 30, 16), // pillars next to the highway
];

const MAPS = [
  {
    id: 'crossing',
    name: 'River Crossing',
    blurb: 'Temperate hills split by a diagonal river with three bridges and four fords. Corner vs corner.',
    tag: 'RIVER',
    size: '600 × 600',
    ready: true,
    seed: 1337,
    hills: { amp: 11, bias: 0.42 },
    land: (x, z, n) => 258 - norm4(x, z) + 8 * (n(x / 26 + 3, z / 26 + 7) - 0.5),
    starts: [
      { id: 'sw', label: 'South-West', x: -180, z: 180, rot: 0 },
      { id: 'ne', label: 'North-East', x: 180, z: -180, rot: 2 },
    ],
    river: t => [t * MAP, t * MAP + 18 * MK * Math.sin(t * 3.2)],
    bridges: [-0.55, 0, 0.55],
    fords: [-0.8, -0.3, 0.3, 0.8],
    lakes: [],
    road: { bezier: [[-180, 180], [-25 * MK, 55 * MK], [25 * MK, -55 * MK], [180, -180]] },
    ridges: [],
    rocks: {
      fixed: [[-25, -55], [-84, 8], [8, 84], [55, 14], [-40, 26], [34, -22], [-62, -32], [44, 62], [86, 22], [-22, 96], [-95, -60], [62, 95]],
      scaled: 12,
      random: 90,
    },
    trees: { clusters: 650, spread: 9 },
    palette: {
      ground: '#4b5933',
      blobs: ['#66613d', '#3b4c28', '#766c47', '#506036', '#324223', '#7d7049'],
      baseDirt: '152,140,100',
      bed: [96, 84, 58], bank: [170, 156, 108], road: [143, 130, 87], rock: [120, 114, 102],
      coast: [190, 174, 124], high: [104, 110, 66], cap: null,
      water: 0x1f4f66, shallow: 0x5c9488, seabed: 0x1b4656,
      paved: { asphalt: '#4a4b4a', line: 'rgba(214,208,184,0.75)' },
      tufts: [0x92a052, 0xaaa45c, 0x7e9046], tuftClumps: 2000,
      rockHSL: [0.09, 0.08, 0.34], trunk: 0x6a5238, crown: 'mixed',
      miniLow: [79, 95, 52], miniHigh: [119, 123, 72],
    },
  },
  {
    id: 'highway',
    name: 'Desert Highway',
    blurb: 'A wide, dry battlefield. Bases at the west and east ends of one long highway, with sandstone mesas splitting the dunes into three lanes. No water, almost no cover.',
    tag: 'DESERT',
    size: 'wide strip',
    ready: true,
    seed: 4242,
    hills: { amp: 13, bias: 0.3 },
    land: slab(292, 196, 4, 10),
    starts: [
      { id: 'w', label: 'West', x: -215, z: 0, rot: 0 },
      { id: 'e', label: 'East', x: 215, z: 0, rot: 2 },
    ],
    river: null,
    bridges: [],
    fords: [],
    lakes: [[-95, -125, 13], [95, 125, 13]],
    road: { poly: [[-215, 0], [-110, 0], [0, 0], [110, 0], [215, 0]] },
    ridges: DESERT_RIDGES,
    rocks: { fixed: [[-60, 14], [60, -14], [-10, -55], [10, 55]], scaled: 0, random: 45 },
    trees: { clusters: 110, spread: 7 },
    palette: {
      ground: '#b79a64',
      blobs: ['#c8aa72', '#a98b57', '#d2b67c', '#9c7f4e', '#bfa066', '#8f7547'],
      baseDirt: '170,140,96',
      bed: [120, 140, 96], bank: [150, 160, 110], road: [84, 80, 74], rock: [172, 118, 80],
      coast: [226, 206, 150], high: [196, 166, 108], cap: [196, 140, 96],
      water: 0x216a70, shallow: 0x74b09a, seabed: 0x1f5b5f,
      paved: { asphalt: '#55504a', line: 'rgba(226,196,110,0.8)' },
      tufts: [0xb9a45c, 0x9c9150, 0x8d7f48], tuftClumps: 800,
      rockHSL: [0.06, 0.45, 0.4], trunk: 0x8a6a42, crown: 'palm',
      miniLow: [176, 150, 100], miniHigh: [212, 184, 128],
    },
  },
  {
    id: 'pass',
    name: 'Frozen Pass',
    blurb: 'A tall snowfield walled by mountains. Bases at the north and south; two ridge walls with gaps on opposite sides force a snaking route, with narrow flanks hidden in the pines.',
    tag: 'SNOW',
    size: 'tall strip',
    ready: true,
    seed: 777,
    hills: { amp: 8, bias: 0.42 },
    land: slab(178, 292, 4, 10),
    starts: [
      { id: 's', label: 'South', x: 0, z: 215, rot: 3 },
      { id: 'n', label: 'North', x: 0, z: -215, rot: 1 },
    ],
    river: null,
    bridges: [],
    fords: [],
    lakes: [[-120, 20, 14], [120, -20, 14]],
    road: { poly: [[0, -215], [-25, -150], [-100, -105], [-100, -60], [-60, -15], [0, 0], [60, 15], [100, 60], [100, 105], [25, 150], [0, 215]] },
    ridges: PASS_RIDGES,
    rocks: { fixed: [[-40, 60], [40, -60]], scaled: 0, random: 40 },
    trees: { clusters: 560, spread: 8 },
    palette: {
      ground: '#b4bfc4',
      blobs: ['#c8d2d7', '#a3b0b7', '#d6dde0', '#94a3ab', '#b6c2c8', '#85979f'],
      baseDirt: '150,150,142',
      bed: [120, 150, 170], bank: [200, 215, 222], road: [128, 128, 124], rock: [104, 110, 122],
      coast: [225, 232, 236], high: [214, 222, 227], cap: [222, 228, 232],
      water: 0x2c5a7a, shallow: 0x8fc0cf, seabed: 0x244c63,
      paved: { asphalt: '#61666b', line: 'rgba(235,238,240,0.7)' },
      tufts: [0x9a937c, 0xb3ad98, 0x7f7a66], tuftClumps: 450,
      rockHSL: [0.58, 0.08, 0.38], trunk: 0x56483a, crown: 'snow',
      miniLow: [190, 204, 210], miniHigh: [236, 240, 242],
    },
  },
  {
    id: 'archipelago',
    name: 'Archipelago',
    blurb: 'Tropical islands in open sea. Each base sits on its own island; the only land routes are narrow sand bridges through the central island. Docks, ships and aircraft decide the war, and the AI fields a navy.',
    tag: 'ISLANDS',
    size: '600 × 600',
    ready: true,
    naval: true,
    seed: 2024,
    hills: { amp: 7, bias: 0.4 },
    land: isles(
      [[-175, 175, 100], [175, -175, 100], [0, 0, 80], [-195, -30, 44], [195, 30, 44], [30, -195, 44], [-30, 195, 44]],
      [[-175, 175, 0, 0, 24], [0, 0, 175, -175, 24], [-30, 195, 0, 0, 20], [30, -195, 0, 0, 20], [175, -175, 30, -195, 22], [-175, 175, -30, 195, 22]],
      14,
    ),
    starts: [
      { id: 'sw', label: 'South-West island', x: -175, z: 175, rot: 0 },
      { id: 'ne', label: 'North-East island', x: 175, z: -175, rot: 2 },
    ],
    river: null,
    bridges: [],
    fords: [],
    lakes: [],
    road: { poly: [[-175, 175], [-90, 90], [0, 0], [90, -90], [175, -175]] },
    ridges: [],
    rocks: { fixed: [], scaled: 0, random: 40 },
    trees: { clusters: 520, spread: 8 },
    palette: {
      ground: '#6f9a4a',
      blobs: ['#7fae52', '#5d8a3c', '#8bb85c', '#4f7c34', '#97a85a', '#6a8f45'],
      baseDirt: '170,150,104',
      bed: [120, 140, 96], bank: [200, 190, 140], road: [168, 150, 108], rock: [128, 122, 110],
      coast: [236, 222, 170], high: [96, 140, 70], cap: null,
      water: 0x126a86, shallow: 0x4cc4bc, seabed: 0x0f5f6e,
      tufts: [0x84ac4c, 0x6c973e, 0x9aae58], tuftClumps: 1500,
      rockHSL: [0.1, 0.1, 0.4], trunk: 0x8a6a42, crown: 'palm',
      miniLow: [92, 140, 64], miniHigh: [120, 160, 82],
    },
  },
];

// Canonical HQ spots of the authored base layouts (player: south-west, enemy: north-east).
const CANON = [[-180, 180], [182, -182]];
// Maps a canonical layout coordinate to the world for `team` occupying `slot`: rotate around its HQ, move to the slot.
function startXf(slot, team) {
  const k = (slot.rot + (team === 1 ? 2 : 0)) % 4,
    [hx, hz] = CANON[team];
  return (x, z) => {
    let dx = x - hx,
      dz = z - hz;
    for (let i = 0; i < k; i++) [dx, dz] = [-dz, dx];
    return [slot.x + dx, slot.z + dz];
  };
}

export { CANON, MAPS, startXf };
