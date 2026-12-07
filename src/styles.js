import { TEAM } from './defs.js';
import { factionId } from './factions.js';
import { box, cyl, mat } from './mats.js';

/* ---------------- national styles ----------------
   Every country gets its own architecture (wall/roof colours, roof shape, flag) and its own unit kit
   (paint, camouflage, headgear, vehicle fittings, flag marking). The team accent colour is never repainted,
   so ownership still reads. Applied on top of the base models by mkBuilding / mkUnit. */
const STYLE = {
  usa: { wall: 0xc9c6bc, wall2: 0x9fa3a6, trim: 0x4f5866, roof: 0x7e858e, body: 0xb59c6e, dark: 0x6e5d40, camo: 0x8f7a52, flag: [0xb22234, 0xffffff, 0x3c3b6e] },
  uk: { wall: 0x9c5440, wall2: 0x7d6a58, trim: 0x3c332e, roof: 0x3f4650, body: 0x4f6138, dark: 0x2c351f, camo: 0x2f3326, flag: [0x012169, 0xffffff, 0xc8102e] },
  germany: { wall: 0x70767a, wall2: 0x53585c, trim: 0x2b2e31, roof: 0x34383c, body: 0x5c6650, dark: 0x30352c, camo: 0x6b4a32, flag: [0x111111, 0xdd0000, 0xffce00], bands: true },
  france: { wall: 0xe3d6b4, wall2: 0xb9ab88, trim: 0x6e6350, roof: 0x2f4f8a, body: 0x8d9462, dark: 0x4c5236, camo: 0x7a5538, flag: [0x0055a4, 0xffffff, 0xef4135] },
  russia: { wall: 0x8d8f7c, wall2: 0x686b58, trim: 0x44352c, roof: 0x4d5a40, body: 0x45553a, dark: 0x262f20, camo: 0x8a7a4a, flag: [0xffffff, 0x0039a6, 0xd52b1e], bands: true },
  china: { wall: 0xa8382c, wall2: 0xc8b48a, trim: 0x5a2018, roof: 0x2f6b55, body: 0x6f7d3c, dark: 0x3a4220, camo: 0xa89558, flag: [0xde2910, 0xffde00, 0xde2910] },
};
const styleOf = team => STYLE[factionId(team)];

// Repaints every mesh whose colour is a key of `map` (shared materials, so nothing is cloned).
function repaint(g, map) {
  g.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.color || o.material.map || o.material.transparent) return;
    const c = map[o.material.color.getHex()];
    if (c !== undefined) o.material = mat(c, o.material.side === THREE.DoubleSide ? { side: THREE.DoubleSide } : undefined);
  });
}

// National flag. `flat` lays it on a roof / deck. Parts are given in flag coordinates (u right, v up, from the centre).
function flag(g, S, x, y, z, w, h, flat) {
  let layer = 0;
  const part = (c, u, v, pw, ph) => {
    const lift = layer++ * 0.004; // later parts sit on top
    if (flat) box(pw * w, 0.05 + lift, ph * h, c, x + u * w, y, z - v * h, g);
    else box(pw * w, ph * h, 0.08 + lift, c, x + u * w, y + (v + 0.5 - ph / 2) * h, z, g);
  };
  if (S === STYLE.usa) {
    for (let i = 0; i < 7; i++) part(i % 2 ? 0xffffff : 0xb22234, 0, (3 - i) / 7, 1, 1 / 7);
    part(0x3c3b6e, -0.28, 3 / 14, 0.44, 4 / 7);
  } else if (S === STYLE.uk) {
    part(0x012169, 0, 0, 1, 1);
    part(0xffffff, 0, 0, 0.3, 1);
    part(0xffffff, 0, 0, 1, 0.42);
    part(0xc8102e, 0, 0, 0.16, 1);
    part(0xc8102e, 0, 0, 1, 0.22);
  } else if (S === STYLE.china) {
    part(0xde2910, 0, 0, 1, 1);
    part(0xffde00, -0.27, 0.2, 0.2, 0.3);
    for (const [u, v] of [[-0.08, 0.38], [-0.02, 0.24], [-0.02, 0.06], [-0.08, -0.08]]) part(0xffde00, u, v, 0.06, 0.09);
  } else
    S.flag.forEach((c, i) => (S.bands ? part(c, 0, (1 - i) / 3, 1, 1 / 3) : part(c, (i - 1) / 3, 0, 1 / 3, 1)));
}

function mesh(geo, c, x, y, z, g) {
  const m = new THREE.Mesh(geo, mat(c, { side: THREE.DoubleSide }));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
// triangular prism with its ridge along X
function gable(w, d, h, c, x, y, z, g) {
  const s = new THREE.Shape();
  s.moveTo(-d / 2, 0);
  s.lineTo(d / 2, 0);
  s.lineTo(0, h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2);
  geo.rotateY(Math.PI / 2);
  return mesh(geo, c, x, y, z, g);
}
// four-sided frustum covering w × d; `top` is the share of the base left at the top
function hip(w, d, h, top, c, x, y, z, g) {
  const geo = new THREE.CylinderGeometry(top * Math.SQRT1_2, Math.SQRT1_2, h, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo.scale(w, 1, d);
  const m = mesh(geo.toNonIndexed(), c, x, y + h / 2, z, g);
  m.geometry.computeVertexNormals();
  return m;
}

// where the main roof of each base building is: x, z, width, depth, height
const ROOFS = {
  hq: [-1.5, 1.5, 9, 8, 6.5],
  power: [-2, 0, 3.6, 7.1, 3.5],
  barracks: [0, -0.3, 8.6, 5.8, 3.8],
  factory: [0, -0.5, 11.3, 8.4, 6.1],
  supply: [-1.8, 0, 6.3, 6.3, 4.5],
  airfield: [12.4, -4.6, 4.2, 4.2, 8.45],
  dock: [-3.6, -2.4, 5.6, 4.6, 4.5],
  tech: [3.6, -1.6, 3, 3.4, 4.1],
};
const ROOF = {
  // flat modular roof: parapet, white air-handling boxes, whip antennas
  usa(g, S, x, z, w, d, y) {
    box(w * 0.92, 0.35, d * 0.92, S.roof, x, y, z, g);
    for (const k of [-0.25, 0.2]) box(w * 0.22, 0.7, d * 0.24, 0xe8e6df, x + w * k, y + 0.35, z - d * 0.12, g);
    for (const k of [-0.4, 0.4]) cyl(0.06, 0.06, 2.4, 0x333333, x + w * k, y + 0.35, z + d * 0.35, g, 5);
  },
  // pitched slate roof with brick chimneys
  uk(g, S, x, z, w, d, y) {
    const h = Math.min(w, d) * 0.38;
    gable(w, d, h, S.roof, x, y, z, g);
    for (const k of [-0.32, 0.32]) box(0.7, h + 0.6, 0.7, S.wall, x + w * k, y, z - d * 0.18, g);
  },
  // sawtooth roof of dark solar panels
  germany(g, S, x, z, w, d, y) {
    const n = Math.max(2, Math.round(w / 3));
    for (let i = 0; i < n; i++) {
      const px = x - w / 2 + (w / n) * (i + 0.5);
      const p = box(w / n, 0.18, d * 0.94, 0x1f3350, px, y + 0.5, z, g);
      p.rotation.z = 0.42;
      box(0.2, 1.1, d * 0.94, S.trim, px + (w / n) * 0.42, y, z, g);
    }
  },
  // steep blue mansard with a flat cap and dormers
  france(g, S, x, z, w, d, y) {
    const h = Math.min(w, d) * 0.3;
    hip(w, d, h, 0.62, S.roof, x, y, z, g);
    box(w * 0.64, 0.2, d * 0.64, 0xd8c070, x, y + h, z, g);
    for (const k of [-0.24, 0.24]) box(0.8, h * 0.6, 0.5, S.wall, x + w * k, y + h * 0.15, z + d * 0.41, g);
  },
  // heavy parapet with merlons, smokestacks and a red star
  russia(g, S, x, z, w, d, y) {
    box(w, 0.4, d, S.roof, x, y, z, g);
    const n = Math.max(3, Math.round(w / 1.8));
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) box((w / n) * 0.55, 0.7, 0.5, S.wall2, x - w / 2 + (w / n) * (i + 0.5), y + 0.4, z + s * (d / 2 - 0.25), g);
    for (const k of [-0.28, -0.08]) {
      cyl(0.35, 0.45, 2.6, 0x6a3428, x + w * k, y + 0.4, z - d * 0.2, g, 8);
      cyl(0.42, 0.42, 0.3, 0x222222, x + w * k, y + 3, z - d * 0.2, g, 8);
    }
    const star = mesh(new THREE.CircleGeometry(0.75, 5, Math.PI / 2), 0xd52b1e, x, y + 1.15, z + d / 2 + 0.02, g);
    star.castShadow = false;
  },
  // two-tier pagoda roof with upturned corners
  china(g, S, x, z, w, d, y) {
    const tier = (tw, td, ty) => {
      hip(tw * 1.18, td * 1.18, 0.9, 0.55, S.roof, x, ty, z, g);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) box(0.45, 0.55, 0.45, 0xd8a830, x + a * tw * 0.57, ty + 0.15, z + b * td * 0.57, g);
    };
    tier(w, d, y);
    box(w * 0.5, 0.8, d * 0.5, S.wall, x, y + 0.9, z, g);
    tier(w * 0.62, d * 0.62, y + 1.7);
    cyl(0.12, 0.25, 0.9, 0xd8a830, x, y + 2.6, z, g, 6);
  },
};

function styleBuilding(g, type, d, team) {
  const id = factionId(team),
    S = STYLE[id];
  repaint(g, { 0xa59d86: S.wall, 0x8c8571: S.wall2, 0x5f5a4c: S.trim, 0x8e8878: S.wall2, 0x8a8466: S.wall, 0xcfc8b3: S.wall, 0x6b6b5a: S.body });
  const R = ROOFS[type];
  if (R) ROOF[id](g, S, ...R);
  if (type === 'turret' || type === 'sam') {
    // emplacements: a national wall around the base
    const h = d.w / 2 - 0.2;
    for (const [x, z] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
      if (id === 'china') hip(1.2, 1.2, 0.7, 0.3, S.roof, x, 1.4, z, g);
      else if (id === 'france') cyl(0.1, 0.5, 0.9, S.roof, x, 1.4, z, g, 8);
      else box(0.8, id === 'usa' ? 0.3 : 0.7, 0.8, id === 'germany' ? S.trim : S.roof, x, 1.4, z, g);
      box(0.9, 0.9, 0.9, S.wall, x, 0.5, z, g);
    }
    flag(g, S, -h, 2.7, h, 1.2, 0.8);
    cyl(0.06, 0.06, 3, 0xdddddd, -h - 0.65, 0.5, h, g, 5);
  } else flagpole(g, d, team);
}
// the national flag on a pole in the front-left corner of the lot, flying outwards so it hides nothing
function flagpole(g, d, team) {
  const x = -d.w / 2 + 0.4,
    z = d.d / 2 - 0.4;
  cyl(0.06, 0.06, 4.2, 0xdddddd, x, 0.5, z, g, 6);
  flag(g, styleOf(team), x - 0.75, 4.2, z, 1.4, 0.9);
}

// ground vehicle fittings: [half width, deck height, half length]
const HULL = { tank: [1.55, 1.3, 2.4], artillery: [1.6, 1.55, 2.5], humvee: [1.15, 1.25, 1.8], lrsam: [1.2, 1.3, 3], mrls: [1.2, 1.3, 2.6], avenger: [1.15, 1.25, 1.8], dozer: [1.4, 1.5, 1.9] };
function vehicleKit(g, id, S, [hw, y, hl]) {
  if (id === 'usa') {
    // bustle rack and two whip antennas
    box(hw * 1.5, 0.45, 0.6, S.dark, 0, y, -hl + 0.2, g);
    for (const x of [-hw * 0.7, hw * 0.7]) cyl(0.035, 0.035, 2.8, 0x222222, x, y, -hl + 0.2, g, 4);
  } else if (id === 'uk') {
    // rolled camouflage nets and side stowage boxes
    for (const x of [-hw, hw]) {
      box(0.35, 0.4, hl, S.dark, x, y - 0.35, -0.3, g);
      const r = cyl(0.22, 0.22, hl * 0.9, 0x7a7050, x, y + 0.05, -0.3, g, 7);
      r.rotation.x = Math.PI / 2;
      r.position.set(x, y + 0.2, -0.3);
    }
  } else if (id === 'germany') {
    // slab side armour and a wedge nose plate
    for (const x of [-hw - 0.12, hw + 0.12]) box(0.14, 0.7, hl * 1.9, S.trim, x, y - 0.8, 0, g);
    const p = box(hw * 1.7, 0.16, 1.1, S.body, 0, y - 0.25, hl - 0.35, g);
    p.rotation.x = 0.5;
  } else if (id === 'france') {
    // sensor mast and sloped rear deck
    cyl(0.07, 0.07, 1.8, 0x444444, hw * 0.6, y, -hl * 0.6, g, 5);
    box(0.55, 0.35, 0.4, 0x222a33, hw * 0.6, y + 1.8, -hl * 0.6, g);
    const p = box(hw * 1.6, 0.14, 1, S.camo, 0, y, -hl + 0.4, g);
    p.rotation.x = -0.4;
  } else if (id === 'russia') {
    // reactive armour bricks, spare fuel drums and an unditching log
    for (const x of [-hw - 0.1, hw + 0.1]) for (let i = -2; i <= 2; i++) box(0.22, 0.34, 0.5, S.camo, x, y - 0.45, i * 0.65, g);
    for (const x of [-0.6, 0.6]) {
      const dr = cyl(0.38, 0.38, 1, S.dark, 0, 0, 0, g, 8);
      dr.rotation.z = Math.PI / 2;
      dr.position.set(x, y, -hl - 0.25);
    }
  } else {
    // smoke dischargers and a tall pennant
    for (const x of [-hw, hw]) for (let i = 0; i < 3; i++) cyl(0.13, 0.13, 0.5, 0x2a2a2a, x, y, 0.2 + i * 0.32, g, 6);
    cyl(0.04, 0.04, 2.4, 0x333333, -hw * 0.7, y, -hl + 0.3, g, 4);
    box(0.9, 0.5, 0.05, 0xde2910, -hw * 0.7 + 0.45, y + 1.8, -hl + 0.3, g);
  }
}
// national headgear on top of a soldier whose head is at height h
function headgear(g, id, S, h) {
  const dome = (r, c, y, sy) => {
    const m = mesh(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, y, 0, g);
    m.scale.y = sy || 1;
  };
  if (id === 'usa') {
    dome(0.34, S.body, h);
    box(0.28, 0.14, 0.2, 0x1e2a20, 0, h + 0.1, 0.34, g); // night-vision goggles
  } else if (id === 'uk') {
    dome(0.36, 0x8a1f2a, h + 0.04, 0.6); // maroon beret
    box(0.14, 0.14, 0.06, 0xd8c070, 0.2, h + 0.06, 0.3, g);
  } else if (id === 'germany') {
    dome(0.34, 0x3c4238, h);
    cyl(0.4, 0.46, 0.14, 0x3c4238, 0, h - 0.08, 0, g, 12);
  } else if (id === 'france') {
    cyl(0.28, 0.3, 0.34, 0xf2efe6, 0, h, 0, g, 12); // white kepi
    box(0.34, 0.05, 0.24, 0x111111, 0, h, 0.34, g);
  } else if (id === 'russia') {
    cyl(0.38, 0.36, 0.34, 0x5a4636, 0, h - 0.02, 0, g, 10); // ushanka
    for (const x of [-0.36, 0.36]) box(0.12, 0.34, 0.26, 0x5a4636, x, h - 0.28, 0, g);
  } else {
    cyl(0.32, 0.34, 0.22, 0x5f6e34, 0, h, 0, g, 12); // peaked cap
    box(0.36, 0.05, 0.26, 0x5f6e34, 0, h, 0.36, g);
    box(0.12, 0.12, 0.05, 0xde2910, 0, h + 0.05, 0.34, g);
  }
}

// `height` is the model height for generated soldiers
function styleUnit(g, type, team, height) {
  const id = factionId(team),
    S = STYLE[id],
    T = TEAM[team];
  repaint(g, { [T.body]: S.body, [T.dark]: S.dark, 0x7d848c: S.wall2, 0x6f7a78: S.wall2, 0x66716f: S.wall2, 0x7b8274: S.wall, 0x4d5a3c: S.body, 0x2f3b45: S.trim, 0x3a4853: S.trim });
  if (type === 'ranger' || type === 'missile') {
    headgear(g, id, S, height ? height * 0.93 : 2.05);
    box(0.5, 0.55, 0.24, S.body, 0, height ? height * 0.52 : 1.05, -0.5, g); // national-colour pack
  } else if (HULL[type]) {
    const [hw, y, hl] = HULL[type];
    for (const [x, z] of [[-0.6, 0.9], [0.55, -0.2], [-0.35, -1.3]]) box(hw * 0.55, 0.04, 0.7, S.camo, x * hw * 0.8, y, (z * hl) / 2.4, g);
    vehicleKit(g, id, S, HULL[type]);
    flag(g, S, 0, y + 0.05, hl * 0.55, 1.1, 0.7, true);
  } else if (type === 'towed') {
    flag(g, S, 0, 1.45, 0.56, 0.9, 0.55);
  } else if (type === 'heli') {
    flag(g, S, 0, 0.62, 0.4, 0.9, 0.7, true);
    box(0.17, 0.45, 0.82, S.flag[2], 0, 0.4, -5.3, g);
    if (id === 'russia' || id === 'china') for (const x of [-2.1, 2.1]) box(0.7, 0.14, 0.7, S.dark, x, -0.45, 0, g);
    else if (id === 'france' || id === 'germany') box(2.4, 0.1, 0.5, S.body, 0, -0.1, -4.6, g);
    else box(0.5, 0.5, 0.5, 0x222222, 0, 0.9 + 0.45, 0, g);
  } else if (type === 'bomber') {
    for (const x of [-3, 3]) flag(g, S, x, 0.12, -0.9, 1.4, 1, true);
  } else if (type === 'jet' || type === 'fighter') {
    for (const x of [-1.9, 1.9]) flag(g, S, x, 0.01, -0.4, 0.9, 0.9, true);
    if (id === 'france' || id === 'china') for (const x of [-1, 1]) box(1.2, 0.08, 0.5, S.body, x, 0, 2.1, g); // canards
    else if (id === 'uk') for (const x of [-0.75, 0.75]) box(0.5, 0.55, 2.2, S.dark, x, -0.35, 0.3, g); // intakes
    else if (id === 'russia') for (const x of [-3.3, 3.3]) box(0.2, 0.2, 2.8, S.dark, x, -0.12, -0.4, g); // tip rails
    else for (const x of [-2, 2]) box(2.2, 0.1, 0.9, S.wall2, x, -0.1, -1.6, g); // wide trailing edge
  } else {
    // ships: national ensign on a stern staff
    const z = { transport: -5.2, destroyer: -5.2, cruiser: -6.7, submarine: -2.6, battleship: -9, carrier: -12 }[type];
    if (z !== undefined) {
      const y = type === 'submarine' ? 1 : 1.9;
      cyl(0.07, 0.07, 2.6, 0xdddddd, 0, y, z, g, 5);
      flag(g, S, 0.9, y + 1.5, z, 1.7, 1.1);
    }
  }
}

export { flagpole, styleBuilding, styleOf, styleUnit };
