import { BD, PADS, RUNWAY, TEAM, UD, rnd } from './defs.js';
import { bdef, udef } from './factions.js';
import { scene } from './scene.js';
import { mkBuilding, mkScaffold, mkUnit, ringFor } from './models.js';
import { groundH } from './terrain.js';
import { clearScenery } from './scenery.js';
import { GN, bLocal, bWorld, cIdx, cPos, nearestFree, rebuildBld, walkable } from './pathfinding.js';
import { HEAL, carrierPad, rectDist } from './helpers.js';

// Mutable game state shared between modules (imports are read-only bindings, so anything
// that several modules assign lives on G).
export const G = {
  tech: { done: {}, cur: null, t: 0, queue: [] }, // Tech Center research (player)
  shake: 0,
  muted: false,
  ents: [],
  nodes: [], // supply areas and oil fields (economy.js)
  BLD: [],
  sel: [],
  money: 10000,
  shownMoney: 10000,
  gameT: 0,
  over: false,
  started: false,
  lastAlert: -99,
  targeting: null,
  placing: null,
  toastT: 0,
  amoveMode: false,
  guardMode: false,
  hover: null,
  hovT: 0,
  bgOn: false,
  aiCash: 0, // the AI's money (the player's is G.money)
  aiIncome: 1, // multiplier on the AI's income (difficulty)
};

/* ---------------- state ---------------- */
let nextId = 1;
const PW = [
  [0, 0],
  [0, 0],
];
const fx = [],
  shells = [],
  planes = [],
  bombs = [],
  ftexts = [],
  scorches = [];
const powers = { air: { cd: 45, max: 80, name: 'Airstrike' }, para: { cd: 25, max: 90, name: 'Paradrop' } };

const targetRing = new THREE.Mesh(
  new THREE.RingGeometry(8, 8.5, 48),
  new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.85, depthWrite: false }),
);
targetRing.rotation.x = -Math.PI / 2;
targetRing.position.y = 0.2;
targetRing.visible = false;
scene.add(targetRing);

function spawnUnit(type, team, x, z) {
  const d = udef(type, team),
    g = mkUnit(type, team);
  g.rotation.order = 'YXZ';
  g.position.set(x, d.naval ? -0.55 : (d.alt || 0) + Math.max(d.alt ? 0 : -9, groundH(x, z)), z);
  g.rotation.y = team === 0 ? Math.PI * 0.75 : -Math.PI * 0.25;
  scene.add(g);
  const e = {
    id: nextId++,
    isUnit: true,
    type,
    team,
    d,
    mesh: g,
    pos: g.position,
    hp: d.hp,
    maxHp: d.hp,
    r: d.r,
    order: null,
    target: null,
    cool: Math.random() * 0.5,
    turret: g.userData.turret,
  };
  g.userData.ent = e;
  e.ring = ringFor(g, d.r * (type === 'ranger' ? 0.9 : d.naval ? 1.5 : 1.25), team);
  if (d.cap) e.cargo = [];
  if (d.hangar) e.queue = [];
  G.ents.push(e);
  if (d.hangar) for (let i = 0; i < 2; i++) spawnFighter(e);
  return e;
}
// puts a new fighter on a free deck pad of the carrier
function spawnFighter(c) {
  const used = new Set(G.ents.filter(j => !j.dead && j.home === c).map(j => j.slot));
  let slot = 0;
  while (used.has(slot)) slot++;
  if (slot >= c.d.hangar) return null;
  const P = carrierPad(c, slot),
    j = spawnUnit('fighter', c.team, P.x, P.z);
  j.home = c;
  j.slot = slot;
  j.landed = true;
  j.ammo = j.d.ammo;
  j.pos.y = P.y;
  j.heading = P.a;
  j.mesh.rotation.y = P.a;
  return j;
}
function footY(x, z, w, d, rot) {
  let m = -9;
  for (const [a, b] of [
    [0, 0],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ]) {
    const lx = (a * w) / 2,
      lz = (b * d) / 2,
      c = Math.cos(rot || 0),
      s2 = Math.sin(rot || 0);
    m = Math.max(m, groundH(x + lx * c + lz * s2, z - lx * s2 + lz * c));
  }
  return Math.max(m, 0);
}
// how tall the scaffolding around a building is (roughly the model's height)
const scaffoldH = type => ({ tech: 8, airfield: 9.5, hq: 9, factory: 8, dock: 7, supply: 7.5, power: 8.5, barracks: 6.5, turret: 6, sam: 5.5, howitzer: 5, derrick: 7 }[type] || 7) * (BD[type] ? BD[type].size : 1);
function spawnBuilding(type, team, x, z, built, rot) {
  const d = bdef(type, team),
    g = mkBuilding(type, team);
  g.rotation.y = rot || 0;
  g.position.set(x, footY(x, z, d.w, d.d, rot), z);
  scene.add(g);
  clearScenery(x, z, d.w, d.d, rot, G.gameT > 1); // trees on the site are felled
  const e = {
    id: nextId++,
    isBuilding: true,
    type,
    team,
    d,
    mesh: g,
    pos: g.position,
    hp: built ? d.hp : d.hp * 0.1,
    maxHp: d.hp,
    r: Math.max(d.w, d.d) / 2,
    rot: rot || 0,
    constructing: !built,
    progress: built ? 1 : 0,
    queue: [],
    cool: 0,
    turret: g.userData.turret,
    incT: 0,
    rally: null,
  };
  g.userData.ent = e;
  e.ring = ringFor(g, Math.max(d.w, d.d) * 0.68, team);
  if (HEAL[type]) {
    const hr = ringFor(g, Math.max(d.w, d.d) / 2 + HEAL[type].range, team);
    hr.material.color.set(0x6bff6b);
    hr.material.opacity = 0.3;
    e.healRing = hr;
  }
  if (!built) {
    g.scale.y = 0.06;
    const sc = mkScaffold(d.w, d.d, scaffoldH(type), team);
    sc.position.set(x, g.position.y, z);
    sc.rotation.y = rot || 0;
    scene.add(sc);
    e.scaffold = sc;
  }
  G.ents.push(e);
  rebuildBld();
  return e;
}
// Where a building sends its units: the rally point if set, otherwise just outside its exit
function dropPoint(b) {
  if (b.rally) return b.rally;
  let cx = -b.pos.x,
    cz = -b.pos.z;
  const L = Math.hypot(cx, cz) || 1;
  cx /= L;
  cz /= L;
  const k = (b.rot ? Math.hypot(b.d.w, b.d.d) / 2 : b.d.w / 2) + 11.6;
  return { x: b.pos.x + cx * k, z: b.pos.z + cz * k };
}
function spawnUnitFrom(b, type) {
  let cx = -b.pos.x,
    cz = -b.pos.z;
  const L = Math.hypot(cx, cz) || 1;
  cx /= L;
  cz /= L;
  const ex = b.pos.x + cx * ((b.rot ? Math.hypot(b.d.w, b.d.d) / 2 : b.d.w / 2) + 2.6),
    ez = b.pos.z + cz * ((b.rot ? Math.hypot(b.d.w, b.d.d) / 2 : b.d.d / 2) + 2.6);
  if (UD[type].jet) {
    const used = new Set(G.ents.filter(j => !j.dead && j.d.jet && j.home === b).map(j => j.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const P = PADS[slot % 4];
    const j = spawnUnit(type, b.team, b.pos.x + P[0], b.pos.z + P[1]);
    j.home = b;
    j.slot = slot;
    j.landed = true;
    j.ammo = j.d.ammo;
    j.pos.y = b.pos.y + RUNWAY.deck;
    j.heading = Math.PI;
    j.mesh.rotation.y = j.heading;
    return j;
  }
  if (UD[type].naval) {
    const k = nearestFree(cIdx(b.pos.z) * GN + cIdx(b.pos.x), cIdx(b.pos.z) * GN + cIdx(b.pos.x), true, 40);
    const nx = cPos(k % GN),
      nz = cPos((k / GN) | 0);
    const u = spawnUnit(type, b.team, nx, nz);
    u.mesh.rotation.y = Math.atan2(nx - b.pos.x, nz - b.pos.z);
    const r = b.rally;
    if (r) u.order = { t: 'move', x: r.x, z: r.z };
    else u.order = { t: 'move', x: nx + (nx - b.pos.x) * 0.5, z: nz + (nz - b.pos.z) * 0.5 };
    return u;
  }
  const out = doorway(b);
  const u = spawnUnit(type, b.team, out ? out.sx : ex, out ? out.sz : ez);
  if (out) {
    [cx, cz] = [out.dx, out.dz];
    u.exit = { x: out.x, z: out.z }; // drives straight out of the door before taking orders
    b.doorHold = 2.5;
  }
  u.mesh.rotation.y = Math.atan2(cx, cz);
  const r = b.rally || { x: (out ? out.x : ex) + cx * 9, z: (out ? out.z : ez) + cz * 9 };
  u.order = { t: 'move', x: r.x + rnd(2.5), z: r.z + rnd(2.5) };
  return u;
}
// Where a unit starts inside the building's door and where it comes out; null if there is no door, or the
// ground in front of it is blocked.
function doorway(b) {
  const door = b.mesh.userData.door;
  if (!door) return null;
  b.mesh.updateMatrixWorld(true);
  const p = door.getWorldPosition(new THREE.Vector3()),
    [lx, lz] = bLocal(b, p.x, p.z),
    at = d => {
      const [ox, oz] = bWorld(b, lx, d); // bWorld gives the offset from the building
      return [b.pos.x + ox, b.pos.z + oz];
    },
    [sx, sz] = at(lz - 2.5),
    [x, z] = at(Math.max(lz + 3, b.d.d / 2 + 2.6));
  if (!walkable(x, z) || G.BLD.some(o => o !== b && !o.dead && rectDist(x, z, o) < 1)) return null;
  const L = Math.hypot(x - sx, z - sz) || 1;
  return { sx, sz, x, z, dx: (x - sx) / L, dz: (z - sz) / L };
}

export { spawnFighter, scaffoldH, dropPoint, PW, bombs, footY, ftexts, fx, planes, powers, scorches, shells, spawnBuilding, spawnUnit, spawnUnitFrom, targetRing };
