import { MAP, clamp } from './defs.js';
import { factionOf } from './factions.js';
import { scene } from './scene.js';
import { groundH, onBridge } from './terrain.js';
import { walkable } from './pathfinding.js';
import { box, cyl } from './mats.js';
import { G } from './state.js';
import { rectDist } from './helpers.js';
import { floatText } from './effects.js';
import { toast } from './ui.js';
import { chase } from './units.js';

/* ---------------- economy: supply areas, oil fields and supply trucks ----------------
   G.nodes holds the map features. They are not entities (nothing can attack them):
     {kind:'supply', pos:{x,z}, r, amount, max, mesh, crates}  a finite pile of containers
     {kind:'oil', pos:{x,z}, r, mesh}                          ground an Oil Derrick can be built on
   Trucks (UD.truck, `hauler`) load at a supply area or at their team's derrick and sell the load at a
   Supply Center. */
const SUPPLY_HOME = 20000, // containers' value in the area next to each base
  SUPPLY_MID = 30000; // each of the two contested areas
const LOAD_TIME = 3,
  UNLOAD_TIME = 2;
// positions relative to a Command Center, for a south-west base facing north-east (rotated per start slot)
const HOME_SUPPLY = [8, -62],
  HOME_OIL = [
    [64, 22],
    [80, -18],
  ];

// flat, dry ground of radius r that doesn't collide with another node
function spotOk(x, z, r) {
  if (Math.abs(x) > MAP - r - 4 || Math.abs(z) > MAP - r - 4) return false;
  let lo = 99,
    hi = -99;
  for (let a = -1; a <= 1; a += 0.5)
    for (let b = -1; b <= 1; b += 0.5) {
      const px = x + a * r,
        pz = z + b * r;
      if (!walkable(px, pz) || onBridge(px, pz)) return false;
      const h = groundH(px, pz);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
  if (hi - lo > 1.6 || lo < -0.3) return false;
  return !G.nodes.some(n => Math.hypot(n.pos.x - x, n.pos.z - z) < n.r + r + 4);
}
function findSpot(x, z, r) {
  if (spotOk(x, z, r)) return [x, z];
  for (let d = 4; d <= 90; d += 4)
    for (let k = 0; k < 24; k++) {
      const px = x + Math.cos((k * Math.PI) / 12) * d,
        pz = z + Math.sin((k * Math.PI) / 12) * d;
      if (spotOk(px, pz, r)) return [px, pz];
    }
  return null;
}
const CRATE_COL = [0x8a6a3c, 0x4f6b4a, 0x9a4a32, 0x3f5a74];
function pileMesh() {
  const g = new THREE.Group(),
    crates = [];
  box(15, 0.4, 15, 0x6d6658, 0, -0.2, 0, g);
  for (let y = 0; y < 2; y++)
    for (let i = -1; i <= 1; i++)
      for (let j = -2; j <= 2; j++)
        crates.push(box(3.4, 1.7, 2.2, CRATE_COL[(i + j + y + 8) % 4], i * 4.2, 0.2 + y * 1.75, j * 2.55, g));
  return { g, crates };
}
function oilMesh() {
  const g = new THREE.Group();
  cyl(5, 5.4, 0.3, 0x2a251d, 0, -0.1, 0, g, 18);
  cyl(2.6, 2.6, 0.1, 0x0c0b0a, -0.6, 0.22, 0.5, g, 14);
  cyl(1.2, 1.2, 0.1, 0x0c0b0a, 2.4, 0.23, -2, g, 10);
  return { g };
}
function addNode(kind, x, z, amount) {
  const m = kind === 'supply' ? pileMesh() : oilMesh();
  m.g.position.set(x, groundH(x, z), z);
  scene.add(m.g);
  const n = { kind, pos: { x, z }, r: kind === 'supply' ? 8 : 5, mesh: m.g, crates: m.crates, amount, max: amount };
  G.nodes.push(n);
  return n;
}
/* Lays out the nodes for a match. `at`/`at1` map canonical base coordinates to the two starts (maps.js). */
function initNodes(at, at1) {
  for (const n of G.nodes) scene.remove(n.mesh);
  G.nodes = [];
  const place = (kind, x, z, r, amount, team) => {
    const s = findSpot(x, z, r);
    if (s) addNode(kind, s[0], s[1], amount).team = team;
  };
  for (const [dx, dz] of [HOME_SUPPLY]) {
    place('supply', ...at(-180 + dx, 180 + dz), 8, SUPPLY_HOME, 0);
    place('supply', ...at1(182 - dx, -182 - dz), 8, SUPPLY_HOME, 1);
  }
  for (const [dx, dz] of HOME_OIL) {
    place('oil', ...at(-180 + dx, 180 + dz), 5, 0, 0);
    place('oil', ...at1(182 - dx, -182 - dz), 5, 0, 1);
  }
  // two contested piles, off to either side of the line between the bases
  const [ax, az] = at(-180, 180),
    [bx, bz] = at1(182, -182),
    L = Math.hypot(bx - ax, bz - az) || 1,
    px = (-(bz - az) / L) * 70,
    pz = ((bx - ax) / L) * 70;
  place('supply', px, pz, 8, SUPPLY_MID);
  place('supply', -px, -pz, 8, SUPPLY_MID);
}
// does a w × d footprint at (x,z) cover a supply area or oil field?
const nodeBlocks = (x, z, w, d) => G.nodes.some(n => Math.abs(x - n.pos.x) < w / 2 + n.r && Math.abs(z - n.pos.z) < d / 2 + n.r);
// the oil field a derrick centred here would stand on, if it is free
const freeOil = (x, z, reach) =>
  G.nodes.find(
    n =>
      n.kind === 'oil' &&
      Math.hypot(n.pos.x - x, n.pos.z - z) < reach &&
      !G.ents.some(b => !b.dead && b.type === 'derrick' && Math.hypot(b.pos.x - n.pos.x, b.pos.z - n.pos.z) < 3),
  );
const nodeAt = (x, z) => G.nodes.find(n => Math.hypot(n.pos.x - x, n.pos.z - z) < n.r + 2);
const homeNodes = (kind, team) => G.nodes.filter(n => n.kind === kind && n.team === team);

// what a load sells for, after the team's income bonuses
function saleValue(team, v) {
  for (const m of factionOf(team).mods) if (m.income) v *= m.income;
  if (team === 0 && G.tech.done.loaders) v *= 1.5;
  return Math.round(v);
}
const isDerrick = s => !!s && s.isBuilding && s.type === 'derrick';
function usable(s, team) {
  if (!s) return false;
  if (isDerrick(s)) return !s.dead && s.team === team && !s.constructing && s.selling == null;
  return s.kind === 'supply' && s.amount > 0;
}
const nearest = (list, from) => {
  let best = null,
    bd = 1e9;
  for (const o of list) {
    const d = Math.hypot(o.pos.x - from.x, o.pos.z - from.z);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
};
// Where an unassigned truck should go: a derrick with a full load waiting, or the closest supply area on
// its own half of the map. (Trucks only cross to the enemy side if you send them.)
function pickSource(e) {
  const own = G.BLD.find(b => b.team === e.team && b.type === 'hq' && !b.dead),
    foe = G.BLD.find(b => b.team !== e.team && b.type === 'hq' && !b.dead);
  let best = null,
    bs = 1e9;
  const consider = (s, bonus) => {
    const d = Math.hypot(s.pos.x - e.pos.x, s.pos.z - e.pos.z) - bonus;
    if (d < bs) {
      bs = d;
      best = s;
    }
  };
  for (const n of G.nodes) {
    if (n.kind !== 'supply' || n.amount <= 0) continue;
    if (own && foe && Math.hypot(n.pos.x - own.pos.x, n.pos.z - own.pos.z) > 1.1 * Math.hypot(n.pos.x - foe.pos.x, n.pos.z - foe.pos.z)) continue;
    consider(n, 0);
  }
  for (const b of G.BLD) if (b.type === 'derrick' && usable(b, e.team) && b.oil >= e.d.load) consider(b, 50);
  return best;
}
/* Called for a truck that has no order and isn't being steered by hand.
   e.src: where to load (null = pick one) · e.pinned: the player chose it · e.cash: value on board · e.work: loading/unloading timer */
function updHauler(e, dt) {
  e.moving = false;
  e.haulState = 'Waiting';
  if (!e.cash) {
    if (e.src && !usable(e.src, e.team)) {
      e.src = null;
      e.pinned = false;
    }
    if (!e.src) {
      e.think = (e.think || 0) - dt;
      if (e.think > 0) return;
      e.think = 1;
      e.src = pickSource(e);
      if (!e.src) return void (e.haulState = 'No supplies in reach');
    }
    const s = e.src,
      derrick = isDerrick(s),
      dist = derrick ? rectDist(e.pos.x, e.pos.z, s) - e.r : Math.hypot(s.pos.x - e.pos.x, s.pos.z - e.pos.z) - s.r;
    if (dist > 2) {
      e.haulState = derrick ? 'Driving to the derrick' : 'Driving to the supply area';
      e.work = 0;
      chase(e, s, dt);
    } else if (derrick && s.oil < e.d.load) {
      e.haulState = 'Waiting for oil';
      if (!e.pinned) e.src = null; // an unassigned truck looks for other work
    } else {
      e.haulState = 'Loading';
      e.work = (e.work || 0) + dt;
      if (e.work >= LOAD_TIME) {
        e.work = 0;
        const v = derrick ? e.d.load * 1.6 : Math.min(e.d.load, s.amount); // oil loads sell for more
        if (derrick) s.oil -= e.d.load;
        else takeSupplies(s, v, e.team);
        e.cash = v;
        e.cargoKind = derrick ? 'oil' : 'supply';
        showLoad(e);
      }
    }
    return;
  }
  const drop = nearest(
    G.BLD.filter(b => b.team === e.team && b.type === 'supply' && !b.constructing && !b.dead && b.selling == null),
    e.pos,
  );
  if (!drop) return void (e.haulState = 'No Supply Center');
  if (rectDist(e.pos.x, e.pos.z, drop) - e.r > 2) {
    e.haulState = 'Delivering';
    e.work = 0;
    chase(e, drop, dt);
    return;
  }
  e.haulState = 'Unloading';
  e.work = (e.work || 0) + dt;
  if (e.work < UNLOAD_TIME) return;
  e.work = 0;
  const v = saleValue(e.team, e.cash);
  e.cash = 0;
  if (!e.pinned) e.src = null; // choose again: oil may be ready now
  showLoad(e);
  if (e.team === 0) {
    G.money += v;
    floatText(drop.pos.x, drop.pos.z, '+$' + v);
  } else G.aiCash += v * G.aiIncome;
}
function takeSupplies(n, v, team) {
  n.amount -= v;
  const left = Math.ceil((n.amount / n.max) * n.crates.length);
  n.crates.forEach((c, i) => (c.visible = i < left));
  if (n.amount <= 0 && team === 0) {
    toast('A supply area is exhausted', true);
  }
}
function showLoad(e) {
  const u = e.mesh.userData;
  if (!u.crate) return;
  u.crate.visible = e.cash > 0 && e.cargoKind === 'supply';
  u.barrels.visible = e.cash > 0 && e.cargoKind === 'oil';
}
// Player (or AI) points a truck at a supply area, a derrick or a Supply Center: it resumes hauling.
function assignHauler(e, s) {
  e.order = null;
  e.target = null;
  e.manual = false;
  e.work = 0;
  if (s.kind === 'supply' || isDerrick(s)) {
    e.src = s;
    e.pinned = true; // keeps working this source until it is gone
  }
}
const nodeLabel = n => (n.kind === 'oil' ? 'OIL FIELD' : n.amount > 0 ? 'SUPPLIES $' + clamp(Math.round(n.amount), 0, n.max).toLocaleString() : 'EXHAUSTED');

export { assignHauler, freeOil, homeNodes, initNodes, nodeAt, nodeBlocks, nodeLabel, saleValue, updHauler };
