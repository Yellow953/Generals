import { ARM, BD, DECK_PADS } from './defs.js';
import { bdef } from './factions.js';
import { H, W, camera } from './scene.js';
import { groundH } from './terrain.js';
import { bLocal } from './pathfinding.js';
import { G, PW } from './state.js';

/* ---------------- geometry helpers ---------------- */
// Buildings still missing before `type` can be built by `team` (empty list = unlocked).
function techMissing(type, team) {
  return (bdef(type, team).req || []).filter(r => !G.BLD.some(b => b.team === team && b.type === r && !b.constructing && !b.dead));
}
// a finished, working building of this type exists for the team (used by faction buildings' effects)
const hasBuilding = (team, type) => G.BLD.some(b => b.team === team && b.type === type && !b.constructing && !b.dead && b.selling == null);
function rectDist(x, z, b) {
  const [lx, lz] = bLocal(b, x, z),
    dx = Math.max(Math.abs(lx) - b.d.w / 2, 0),
    dz = Math.max(Math.abs(lz) - b.d.d / 2, 0);
  return Math.hypot(dx, dz);
}
function entDist(a, b) {
  const d = b.isBuilding
    ? rectDist(a.pos.x, a.pos.z, b)
    : Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) - b.r;
  return d - (a.isUnit ? a.r : 1.5);
}
function cls(t) {
  return t.isBuilding ? 'bld' : t.d.cls;
}
function canHit(e, o) {
  const a = e.d.arm;
  if ((e.d.model || e.type) === 'heli' && o.d && o.d.jet) return false;
  return !!a && (ARM[a][cls(o)] || 0) > 0;
}
// World position (and heading/height) of a parking spot on a carrier's deck; follows the moving ship
function carrierPad(c, slot) {
  const a = c.mesh.rotation.y,
    P = DECK_PADS[slot % DECK_PADS.length],
    k = 0.95;
  return {
    x: c.pos.x + (P[0] * Math.cos(a) + P[1] * Math.sin(a)) * k,
    z: c.pos.z + (-P[0] * Math.sin(a) + P[1] * Math.cos(a)) * k,
    y: c.pos.y + 2.4,
    a,
  };
}
// A stealth unit (submarine) is only seen by the other team when one of their units is close, or it just fired
function spotted(o, byTeam) {
  if (!o.d.stealth || o.reveal > 0) return true;
  for (const u of G.ents) if (!u.dead && u.isUnit && u.team === byTeam && Math.hypot(u.pos.x - o.pos.x, u.pos.z - o.pos.z) < (u.d.naval ? 38 : 22)) return true;
  return false;
}
function findEnemy(e, range) {
  let best = null,
    bs = 1e9;
  for (const o of G.ents) {
    if (o.dead || o.team === e.team || o.dropping || (e.team === 0 && o.fogHidden) || !canHit(e, o)) continue;
    if (o.d.stealth && !spotted(o, e.team)) continue;
    const d = entDist(e, o);
    if (d > range || (e.d.minRange && d < e.d.minRange)) continue;
    const s = d + (o.isBuilding ? 10 : 0) + (o.d.dmg ? 0 : 4);
    if (s < bs) {
      bs = s;
      best = o;
    }
  }
  return best;
}
function powerFactor(team) {
  const p = PW[team];
  return p[0] >= p[1] ? 1 : 0;
}
const AUTO_REPAIR_RANGE = 30; // idle dozers auto-repair damaged buildings this close (distance to the footprint)
const HEAL = {
  factory: { cls: 'veh', rate: 30, range: 12, label: 'Repairs nearby vehicles' },
  barracks: { cls: 'inf', rate: 10, range: 10, label: 'Heals nearby infantry' },
  dock: { cls: 'ship', rate: 30, range: 22, label: 'Repairs nearby ships' },
  // aircraft: jets must be parked on a pad, helicopters just need to be close
  propaganda: { cls: 'inf', rate: 6, range: 24, label: 'Heals nearby infantry' },
  airfield: { cls: 'air', rate: 25, range: 8, label: 'Repairs parked aircraft' },
};
function isOffline(b) {
  return (
    !b.constructing &&
    b.type !== 'hq' &&
    (b.d.dmg || b.d.produces || b.d.pump || HEAL[b.type]) &&
    (powerFactor(b.team) === 0 || b.stun > 0)
  );
}
function powerOf(team) {
  let p = 0,
    c = 0;
  for (const b of G.BLD) {
    if (b.team !== team || b.constructing) continue;
    if (b.d.power > 0) p += b.d.power + (team === 0 && G.tech.done.turbine ? 6 : 0);
    else c -= b.d.power;
  }
  return [p, c];
}
const V = new THREE.Vector3();
function toScreen(x, y, z) {
  V.set(x, y, z).project(camera);
  if (V.z > 1) return null;
  return { x: ((V.x + 1) / 2) * W, y: ((1 - V.y) / 2) * H };
}
const ray = new THREE.Raycaster(),
  ndc = new THREE.Vector2(),
  gplane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function screenToGround(sx, sy) {
  ndc.set((sx / W) * 2 - 1, -(sy / H) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin,
    dv = ray.ray.direction,
    p = new THREE.Vector3();
  if (dv.y >= -1e-4) return null;
  const t0 = Math.max(0, (o.y - 7) / -dv.y);
  for (let t = t0; t < t0 + 600; t += 1) {
    p.copy(o).addScaledVector(dv, t);
    if (p.y <= groundH(p.x, p.z)) {
      let a = t - 1,
        b = t;
      for (let i = 0; i < 10; i++) {
        const m = (a + b) / 2;
        p.copy(o).addScaledVector(dv, m);
        if (p.y <= groundH(p.x, p.z)) b = m;
        else a = m;
      }
      p.copy(o).addScaledVector(dv, b);
      return p;
    }
  }
  return ray.ray.intersectPlane(gplane, p) ? p : null;
}
function pickEnt(sx, sy) {
  ndc.set((sx / W) * 2 - 1, -(sy / H) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(
    G.ents.filter(e => !e.dead).map(e => e.mesh),
    true,
  );
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.ent) o = o.parent;
    if (o && !o.userData.ent.dead && !o.userData.ent.fogHidden) return o.userData.ent;
  }
  const p = screenToGround(sx, sy);
  if (!p) return null;
  let best = null,
    bd = 2.2;
  for (const e of G.ents)
    if (e.isUnit && !e.dead) {
      const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - e.r;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
  return best;
}

export { hasBuilding, carrierPad, spotted, techMissing, AUTO_REPAIR_RANGE, HEAL, canHit, cls, entDist, findEnemy, isOffline, pickEnt, powerFactor, powerOf, rectDist, screenToGround, toScreen };
