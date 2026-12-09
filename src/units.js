import { MAP, PADS, RUNWAY, UD, angLerp, clamp, rnd } from './defs.js';
import { udef } from './factions.js';
import { scene } from './scene.js';
import { groundH } from './terrain.js';
import { BBLK, GN, SINF, bLocal, bWorld, cIdx, cPos, findPath, gridVer, navOk, nearestFree, walkable } from './pathfinding.js';
import { say, sfx } from './audio.js';
import { G, spawnFighter, spawnUnitFrom } from './state.js';
import { updHauler } from './economy.js';
import { AUTO_REPAIR_RANGE, canHit, carrierPad, spotted, entDist, findEnemy, powerFactor, rectDist } from './helpers.js';
import { floatText, spark } from './effects.js';
import { fire } from './combat.js';
import { findHQ } from './powers.js';
import { buildCmds, setSel, toast } from './ui.js';

/* ---------------- unit logic ---------------- */
function faceDir(e, dx, dz, dt) {
  const rate = e.d.cls === 'inf' ? 9 : 4;
  e.mesh.rotation.y = angLerp(e.mesh.rotation.y, Math.atan2(dx, dz), dt * rate);
}
function aim(e, t, dt) {
  if (!e.turret) return faceDir(e, t.pos.x - e.pos.x, t.pos.z - e.pos.z, dt);
  const a = Math.atan2(t.pos.x - e.pos.x, t.pos.z - e.pos.z) - e.mesh.rotation.y;
  e.turret.rotation.y = angLerp(e.turret.rotation.y, a, dt * 6);
}
function moveToward(e, tx, tz, dt, fin) {
  let dx = tx - e.pos.x,
    dz = tz - e.pos.z;
  const L = Math.hypot(dx, dz) || 1;
  dx /= L;
  dz /= L;
  let sp = e.d.speed * (fin === false ? 1 : Math.min(1, L / 2 + 0.35));
  if (e.d.cls === 'air') {
    e.pos.x += dx * sp * dt;
    e.pos.z += dz * sp * dt;
    faceDir(e, dx, dz, dt);
    e.moving = true;
    return;
  }
  const want = Math.atan2(dx, dz),
    diff = Math.abs(
      ((((want - e.mesh.rotation.y + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI,
    );
  faceDir(e, dx, dz, dt);
  let mx = dx,
    mz = dz;
  if (e.d.cls === 'veh' || e.d.naval) {
    const a = e.mesh.rotation.y;
    mx = Math.sin(a);
    mz = Math.cos(a);
    sp *= diff > 1.1 ? 0.06 : diff > 0.45 ? 0.5 : 1;
  }
  e.vel = (e.vel || 0) + (sp - (e.vel || 0)) * Math.min(1, dt * (e.d.cls === 'inf' ? 10 : 4));
  e.pos.x += mx * e.vel * dt;
  e.pos.z += mz * e.vel * dt;
  e.moving = true;
}
function followPath(e, P, dt) {
  while (P.i < P.pts.length - 1 && Math.hypot(P.pts[P.i].x - e.pos.x, P.pts[P.i].z - e.pos.z) < 2.4) P.i++;
  const w = P.pts[P.i],
    last = P.i === P.pts.length - 1;
  moveToward(e, w.x, w.z, dt, last ? undefined : false);
}
function chase(e, t, dt) {
  if (e.d.cls === 'air') {
    moveToward(e, t.pos.x, t.pos.z, dt, false);
    return;
  }
  const C = e.cP;
  if (
    !C ||
    C.t !== t ||
    C.ver !== gridVer ||
    Math.hypot(C.tx - t.pos.x, C.tz - t.pos.z) > 5 ||
    G.gameT - C.at > 3
  )
    e.cP = {
      t,
      tx: t.pos.x,
      tz: t.pos.z,
      ver: gridVer,
      at: G.gameT,
      pts: findPath(e.pos.x, e.pos.z, t.pos.x, t.pos.z, e.d.naval),
      i: 0,
    };
  followPath(e, e.cP, dt);
}
function advanceBuild(s, dt) {
  s.progress = Math.min(1, s.progress + dt / s.d.build);
  s.hp = Math.min(s.maxHp, s.hp + (s.maxHp * 0.9 * dt) / s.d.build);
  s.mesh.scale.y = 0.06 + 0.94 * s.progress;
  if (s.progress >= 1) {
    s.constructing = false;
    s.mesh.scale.y = 1;
    if (s.type === 'supply') spawnUnitFrom(s, 'truck'); // the first truck is free
    if (s.scaffold) {
      scene.remove(s.scaffold);
      s.scaffold = null;
    }
    if (s.team === 0) {
      toast(s.d.name + ' complete');
      say('Construction complete');
      sfx('build');
      if (G.sel.some(e => e === s || (e.isUnit && e.d.builder))) buildCmds();
    }
  }
}
// ---- transport ships
function boardShip(u, tr) {
  u.dead = true;
  u.order = null;
  u.target = null;
  u.cP = null;
  scene.remove(u.mesh);
  tr.cargo.push(u);
  if (G.sel.includes(u)) setSel(G.sel.filter(e => e !== u));
  if (u.team === 0) floatText(tr.pos.x, tr.pos.z, tr.cargo.length + '/' + tr.d.cap, '#6bff6b');
}
function unloadShip(tr, tx, tz) {
  if (!tr.cargo.length) return 0;
  // landing cells: walkable, free, nearest to the target and within reach of the ship
  const spots = [];
  const k0 = cIdx(tr.pos.z) * GN + cIdx(tr.pos.x),
    i0 = k0 % GN,
    j0 = (k0 / GN) | 0;
  for (let dj = -9; dj <= 9; dj++)
    for (let di = -9; di <= 9; di++) {
      const i = i0 + di,
        j = j0 + dj;
      if (i < 1 || j < 1 || i >= GN - 1 || j >= GN - 1) continue;
      const k = j * GN + i;
      if (SINF[k] || BBLK[k]) continue;
      const x = cPos(i),
        z = cPos(j);
      if (groundH(x, z) < -0.9) continue;
      spots.push({ x, z, d: Math.hypot(x - tx, z - tz) + Math.hypot(x - tr.pos.x, z - tr.pos.z) * 0.6 });
    }
  spots.sort((a, b) => a.d - b.d);
  let n = 0;
  const used = [];
  while (tr.cargo.length) {
    const sp = spots.find(q => used.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 2.6));
    if (!sp) break;
    used.push(sp);
    const u = tr.cargo.shift();
    u.dead = false;
    u.pos.set(sp.x, groundH(sp.x, sp.z), sp.z);
    u.px = sp.x;
    u.pz = sp.z;
    scene.add(u.mesh);
    if (!G.ents.includes(u)) G.ents.push(u);
    u.order = { t: 'amove', x: tx + rnd(4), z: tz + rnd(4) };
    n++;
  }
  if (n) {
    sfx('click');
    if (tr.team === 0) toast(n + ' unit' + (n > 1 ? 's' : '') + ' landed');
  } else if (tr.team === 0) toast('No landing zone nearby — move the ship to a beach', true);
  return n;
}
// A move-type order finished (or gave up). Guard orders stay: the unit just stops pathing and holds the area.
function ordDone(e, o) {
  if (o.t === 'guard') {
    o.park = true;
    o.P = null;
  } else e.order = null;
}
// nearest enemy this unit can hit inside the guarded circle
function guardFind(e, o) {
  let best = null,
    bs = 1e9;
  for (const t of G.ents) {
    if (t.dead || t.team === e.team || t.dropping || (e.team === 0 && t.fogHidden) || !canHit(e, t) || (t.d.stealth && !spotted(t, e.team))) continue;
    if (Math.hypot(t.pos.x - o.x, t.pos.z - o.z) > o.r) continue;
    const dd = entDist(e, t) + (t.isBuilding ? 10 : 0) + (t.d.dmg ? 0 : 4);
    if (dd < bs) {
      bs = dd;
      best = t;
    }
  }
  return best;
}
// walk: a soldier's legs swing opposite each other and settle when it stops
function walkLegs(e, dt) {
  if (e.d.cls !== 'inf') return;
  e.bob = (e.bob || 0) + (e.moving ? dt * 14 : 0);
  const { legL, legR } = e.mesh.userData;
  if (!legL) return;
  const swing = e.moving ? Math.sin(e.bob) * 0.6 : 0,
    k = Math.min(1, dt * 20);
  legL.rotation.x += (swing - legL.rotation.x) * k;
  legR.rotation.x += (-swing - legR.rotation.x) * k;
}
function updUnit(e, dt) {
  if (e.stun > 0) {
    e.stun -= dt; // EMP: frozen in place
    return;
  }
  if (e.d.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.d.regen * dt);
  if (e.d.jet) return updJet(e, dt);
  if (e.exit) {
    // leaving the building it was made in
    const dx = e.exit.x - e.pos.x,
      dz = e.exit.z - e.pos.z,
      left = Math.hypot(dx, dz),
      step = Math.min(left, e.d.speed * 0.7 * dt);
    e.moving = true;
    if (left > 0.05) {
      e.pos.x += (dx / left) * step;
      e.pos.z += (dz / left) * step;
      e.mesh.rotation.y = Math.atan2(dx, dz);
    }
    if (e.d.cls === 'air') e.pos.y = Math.min(e.d.alt, e.pos.y + 4 * dt);
    else e.pos.y = groundH(e.pos.x, e.pos.z);
    walkLegs(e, dt);
    if (left <= step + 0.05) e.exit = null;
    return;
  }
  if (e.reveal > 0) e.reveal -= dt;
  if (e.d.hangar) {
    // build replacement fighters
    if (e.queue.length) {
      const q = e.queue[0];
      q.t += dt;
      if (q.t >= udef(q.type, e.team).time && spawnFighter(e)) {
        e.queue.shift();
        if (e.team === 0) toast('Fighter ready on deck');
      }
    }
    // while the carrier guards an area its fighters patrol it; otherwise they come home
    e.wingT = (e.wingT || 0) - dt;
    if (e.wingT <= 0) {
      e.wingT = 1;
      const g = e.order && e.order.t === 'guard' ? e.order : null;
      for (const f of G.ents) {
        if (f.dead || f.home !== e) continue;
        if (g && (!f.order || f.order.auto) && (f.ammo >= f.d.ammo || !f.landed)) {
          if (!f.order) f.order = { t: 'guard', x: g.x, z: g.z, r: g.r, auto: true };
          else {
            f.order.r = g.r;
            f.order.x = g.x;
            f.order.z = g.z;
          }
        } else if (!g && f.resume && f.resume.auto) {
          f.resume = null;
        } else if (!g && f.order && f.order.auto) {
          f.order = null;
          f.target = null;
        }
      }
    }
  }
  if (e.d.repair) {
    // carrier: repairs friendly ships alongside
    for (const u of G.ents)
      if (u !== e && !u.dead && u.isUnit && u.team === e.team && u.d.naval && u.hp < u.maxHp && Math.hypot(u.pos.x - e.pos.x, u.pos.z - e.pos.z) < e.d.repair.range)
        u.hp = Math.min(u.maxHp, u.hp + e.d.repair.rate * dt);
  }
  if (e.d.cap && e.unloadAt && !e.order && e.cargo.length) {
    const U = e.unloadAt;
    e.unloadAt = null;
    unloadShip(e, U.x, U.z);
  }
  if (e.order && e.order.t === 'board') {
    const tr = e.order.tr;
    if (tr.dead || tr.cargo.length >= tr.d.cap) {
      if (e.team === 0 && !tr.dead) toast('Transport is full', true);
      e.order = null;
    } else if (entDist(e, tr) < 7) boardShip(e, tr);
    else {
      chase(e, tr, dt);
      e.moving = true;
    }
    return;
  }
  if (e.dropping) {
    e.pos.y -= 7 * dt;
    if (e.chute) e.chute.rotation.y += dt;
    const gh = groundH(e.pos.x, e.pos.z);
    if (e.pos.y <= gh) {
      e.pos.y = gh;
      e.dropping = false;
      if (e.chute) {
        e.mesh.remove(e.chute);
        e.chute = null;
      }
    }
    return;
  }
  const d = e.d;
  e.moving = false;
  e.cool -= dt;
  const z0 = e.turret && e.turret.userData.z0;
  if (z0 !== undefined && e.turret.position.z < z0) e.turret.position.z = Math.min(z0, e.turret.position.z + dt * 1.2);
  if (e.target && e.target.dead) {
    e.target = null;
    if (e.order && e.order.t === 'attack') e.order = null;
  }
  const o = e.order;
  if (d.hauler && !o && !e.manual) {
    updHauler(e, dt);
    if (!e.moving) e.vel = 0;
    return;
  }
  if (o && o.t === 'repair') {
    const s = o.site;
    if (s.dead || s.hp >= s.maxHp) {
      if (!s.dead && e.team === 0) floatText(s.pos.x, s.pos.z, 'Repaired', '#6bff6b');
      e.order = null;
    } else {
      const dist = rectDist(e.pos.x, e.pos.z, s) - e.r;
      if (dist > 1.4) chase(e, s, dt);
      else {
        faceDir(e, s.pos.x - e.pos.x, s.pos.z - e.pos.z, dt);
        s.hp = Math.min(s.maxHp, s.hp + Math.max(40, s.maxHp * 0.05) * dt);
        e.sp = (e.sp || 0) - dt;
        if (e.sp <= 0) {
          e.sp = 0.18;
          spark(s.pos.x + rnd(s.d.w / 2), s.pos.z + rnd(s.d.d / 2));
        }
      }
    }
    return;
  }
  if (o && o.t === 'build') {
    const s = o.site;
    if (s.dead || !s.constructing) {
      e.order = null;
    } else {
      const dist = rectDist(e.pos.x, e.pos.z, s) - e.r;
      if (dist > 1.4) chase(e, s, dt);
      else {
        faceDir(e, s.pos.x - e.pos.x, s.pos.z - e.pos.z, dt);
        advanceBuild(s, dt);
        e.sp = (e.sp || 0) - dt;
        if (e.sp <= 0) {
          e.sp = 0.18;
          spark(s.pos.x + rnd(s.d.w / 2), s.pos.z + rnd(s.d.d / 2));
        }
      }
    }
    return;
  }
  if (d.builder && !o) {
    // idle dozers look after damaged buildings of their team within AUTO_REPAIR_RANGE, nearest first
    e.scanT = (e.scanT || 0) - dt;
    if (e.scanT <= 0) {
      e.scanT = 1;
      let best = null,
        bd = AUTO_REPAIR_RANGE;
      for (const b of G.BLD) {
        if (b.team !== e.team || b.dead || b.constructing || b.hp >= b.maxHp) continue;
        const dd = rectDist(e.pos.x, e.pos.z, b);
        if (dd < bd) {
          bd = dd;
          best = b;
        }
      }
      if (best) {
        e.order = { t: 'repair', site: best, auto: true };
        return;
      }
    }
  }
  if (e.hold) {
    // hold position: shoot what comes into range, never chase; any new order cancels it
    if (o) e.hold = false;
    else {
      if (e.target && entDist(e, e.target) > d.range) e.target = null;
      if (d.dmg && !e.target) e.target = findEnemy(e, d.range);
    }
  }
  if (o && o.t === 'guard' && !d.jet) {
    // area guard (like Generals): engage anything inside the guarded circle, then go back to its centre
    if (e.target && Math.hypot(e.target.pos.x - o.x, e.target.pos.z - o.z) > o.r + 14) e.target = null;
    if (!e.target && d.dmg) {
      e.gscan = (e.gscan || 0) - dt;
      if (e.gscan <= 0) {
        e.gscan = 0.25;
        e.target = guardFind(e, o);
        if (e.target) o.park = false;
      }
    }
  }
  if (d.dmg && !e.target && (!o || o.t === 'amove') && !e.hold) e.target = findEnemy(e, d.range + (o ? 6 : 4));
  if (e.target) {
    const t = e.target,
      dist = entDist(e, t);
    if (dist > d.range) {
      if (!o && dist > d.range + 14) e.target = null;
      else chase(e, t, dt);
    } else {
      aim(e, t, dt);
      if (e.cool <= 0 && (!d.deploy || e.still >= d.deploy)) {
        e.cool = d.rof * (0.9 + Math.random() * 0.2);
        fire(e, t);
      }
    }
  } else if (o && (o.t === 'move' || o.t === 'amove' || (o.t === 'guard' && !d.jet && !o.park))) {
    if (o.t === 'guard' && Math.hypot(o.x - e.pos.x, o.z - e.pos.z) < 4) {
      o.park = true; // arrived: stand guard
      o.P = null;
    } else if (d.cls === 'air') {
      const dist = Math.hypot(o.x - e.pos.x, o.z - e.pos.z);
      if (dist < 1.0) ordDone(e, o);
      else moveToward(e, o.x, o.z, dt);
    } else {
      if (!o.P || o.ver !== gridVer) {
        o.P = { pts: findPath(e.pos.x, e.pos.z, o.x, o.z, e.d.naval), i: 0 };
        o.ver = gridVer;
      }
      const fin = o.P.pts[o.P.pts.length - 1],
        dist = Math.hypot(fin.x - e.pos.x, fin.z - e.pos.z);
      if (dist < 1.0) ordDone(e, o);
      else if (
        dist < 5 &&
        G.ents.some(
          b =>
            b !== e &&
            !b.dead &&
            b.isUnit &&
            b.team === e.team &&
            !b.moving &&
            b.d.cls !== 'air' &&
            !b.order &&
            Math.hypot(b.pos.x - e.pos.x, b.pos.z - e.pos.z) < e.r + b.r + 0.8 &&
            Math.hypot(b.pos.x - fin.x, b.pos.z - fin.z) < dist,
        )
      )
        ordDone(e, o);
      else {
        followPath(e, o.P, dt);
        if (o.best === undefined || dist < o.best - 0.4) {
          o.best = dist;
          o.tm = 0;
        } else {
          o.tm += dt;
          if (o.tm > 1.6) {
            o.tm = 0;
            o.best = undefined;
            o.rp = (o.rp || 0) + 1;
            o.P = null;
            if (o.rp > 3) ordDone(e, o);
          }
        }
      }
    }
  }
  if (!e.target && e.turret) e.turret.rotation.y = angLerp(e.turret.rotation.y, 0, dt * 2);
  walkLegs(e, dt);
  if (!e.moving) e.vel = 0;
  if (d.deploy) e.still = e.moving ? 0 : (e.still || 0) + dt; // towed guns and launchers set up before firing
  if (d.cls === 'air') {
    e.pos.y = d.alt + Math.max(0, groundH(e.pos.x, e.pos.z)) + Math.sin(G.gameT * 2 + e.id) * 0.3;
    const r = e.mesh.userData.rotor;
    if (r) r.rotation.y += dt * 28;
    const tr = e.mesh.userData.trotor;
    if (tr) tr.rotation.x += dt * 35;
    const pr = e.mesh.userData.prop; // pusher / nose propeller
    if (pr) pr.rotation.z += dt * 35;
    e.mesh.rotation.z = angLerp(e.mesh.rotation.z, e.moving ? 0 : 0, dt * 3);
    e.mesh.rotation.x = angLerp(e.mesh.rotation.x, e.moving ? 0.12 : 0, dt * 3);
  }
  if (e.d.minRange && e.target && entDist(e, e.target) < e.d.minRange) {
    e.target = null;
    if (e.order && e.order.t === 'attack') e.order = null;
  }
}
// Taxi along waypoints [[x, z], ...] like a real aircraft: it steers toward the next point at a limited turn
// rate, slowing in the bends, and never slides sideways. Returns true when the last point is reached.
function taxiAlong(e, pts, k, dt, v) {
  const [x, z] = pts[k.i];
  const want = Math.atan2(x - e.pos.x, z - e.pos.z),
    diff = Math.atan2(Math.sin(want - e.heading), Math.cos(want - e.heading));
  e.heading += clamp(diff, -2.2 * dt, 2.2 * dt);
  const speed = v * (1 - 0.65 * Math.min(1, Math.abs(diff)));
  e.pos.x += Math.sin(e.heading) * speed * dt;
  e.pos.z += Math.cos(e.heading) * speed * dt;
  if (Math.hypot(x - e.pos.x, z - e.pos.z) < 1.6 && ++k.i >= pts.length) return true;
  return false;
}
function jetPad(e) {
  let h = e.home;
  if (h && !h.dead && h.d.hangar) return carrierPad(h, e.slot);
  if (!h || h.dead || h.constructing) {
    h = null;
    for (const b of G.BLD) {
      if (b.team !== e.team || b.type !== 'airfield' || b.constructing) continue;
      const used = new Set(
        G.ents.filter(j => j !== e && !j.dead && j.d.jet && j.home === b).map(j => j.slot),
      );
      for (let s2 = 0; s2 < 4; s2++)
        if (!used.has(s2)) {
          e.home = b;
          e.slot = s2;
          h = b;
          break;
        }
      if (h) break;
    }
  }
  if (!h) return null;
  const P = PADS[e.slot];
  return { x: h.pos.x + P[0], z: h.pos.z + P[1] };
}
function jetFindNear(e, x, z, r) {
  let best = null,
    bd = 1e9;
  for (const o of G.ents) {
    if (o.dead || o.team === e.team || o.dropping || !canHit(e, o)) continue;
    const d = Math.hypot(o.pos.x - x, o.pos.z - z);
    if (d < r && d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}
// The runway holds one jet at a time: a jet waits on its pad until no other jet is taxiing, lining up,
// or still within 8 units of its roll start; then it takes the whole strip to itself.
const runwayBusy = e =>
  G.ents.some(
    o =>
      o !== e &&
      !o.dead &&
      o.home === e.home &&
      ((o.ld && (o.ld.ph === 'final' || o.ld.ph === 'roll' || o.ld.ph === 'taxi')) ||
        (o.tk &&
          (o.tk.ph === 'taxi' ||
            (o.tk.ph === 'roll' && Math.abs(o.pos.x - o.tk.sx) < 8)))),
  );
/* Landing, the takeoff in reverse. Airfield: fly to a point east of the runway, descend westwards, touch down,
   roll out, taxi down to the pad. Carrier: come in from astern and catch the deck. `e.ld` = {ph, v, home}. */
function jetLanding(e, pad, dt) {
  const d = e.d,
    h = e.home,
    cv = !!h.d.hangar;
  if (!e.ld || e.ld.home !== h) e.ld = { ph: 'goto', v: e.cruise || d.speed, home: h };
  const L = e.ld,
    py = cv ? pad.y : h.pos.y + RUNWAY.deck,
    a = cv ? pad.a : -Math.PI / 2, // landing direction
    fx = Math.sin(a),
    fz = Math.cos(a),
    tdx = cv ? pad.x : h.pos.x + RUNWAY.east, // touchdown point
    tdz = cv ? pad.z : h.pos.z + RUNWAY.z,
    run = cv ? 70 : 95, // length of the final approach
    left = (tdx - e.pos.x) * fx + (tdz - e.pos.z) * fz; // distance still to go along the approach
  const steer = (x, z, rate) => {
    const want = Math.atan2(x - e.pos.x, z - e.pos.z),
      diff = Math.atan2(Math.sin(want - e.heading), Math.cos(want - e.heading));
    e.heading += clamp(diff, -rate * dt, rate * dt);
    e.mesh.rotation.z = angLerp(e.mesh.rotation.z, clamp(-diff, -0.9, 0.9) * 0.8, dt * 4);
  };
  const advance = () => {
    e.pos.x += Math.sin(e.heading) * L.v * dt;
    e.pos.z += Math.cos(e.heading) * L.v * dt;
  };
  let pitch = 0;
  e.moving = true;
  if (L.ph === 'goto') {
    const ex = clamp(tdx - fx * run, -MAP - 15, MAP + 15), // near the map edge the approach starts closer in
      ez = clamp(tdz - fz * run, -MAP - 15, MAP + 15),
      dist = Math.hypot(ex - e.pos.x, ez - e.pos.z);
    L.v += ((dist < 50 ? 18 : d.speed) - L.v) * Math.min(1, dt * 1.5);
    e.pos.y += clamp(d.alt - e.pos.y, -6 * dt, 5 * dt);
    steer(ex, ez, 3);
    advance();
    if (dist < 12 && (cv || !runwayBusy(e))) {
      L.ph = 'final';
      L.y = e.pos.y;
    }
  } else if (L.ph === 'final') {
    L.v += (14 - L.v) * Math.min(1, dt * 1.2);
    // aim at a point on the centreline a little ahead
    const ahead = Math.max(-6, left - 14);
    steer(tdx - fx * ahead, tdz - fz * ahead, 4);
    advance();
    const k = clamp(left / (run - 12), 0, 1);
    e.pos.y = py + (L.y - py) * k * k * (3 - 2 * k);
    pitch = k > 0.15 ? 0.14 : -0.12; // nose down on the glide, flare at the end
    if (left <= 1) {
      e.pos.y = py;
      e.heading = a;
      L.ph = cv ? 'park' : 'roll';
      if (cv) e.pos.set(pad.x, py, pad.z);
    }
  } else if (L.ph === 'roll') {
    e.heading = a;
    e.mesh.rotation.z = 0;
    L.v = Math.max(4, L.v - 5.5 * dt);
    e.pos.y = py;
    e.pos.z += (tdz - e.pos.z) * Math.min(1, dt * 4);
    e.pos.x -= L.v * dt;
    if (e.pos.x <= h.pos.x + RUNWAY.westLink + 4) {
      L.ph = 'taxi';
      L.i = 0;
      L.v = 7;
    }
  } else if (L.ph === 'taxi') {
    // off the runway by the west link, east along the taxiway, then into the stand
    e.pos.y = py;
    const pts = [
      [h.pos.x + RUNWAY.westLink, h.pos.z + RUNWAY.z + 4],
      [h.pos.x + RUNWAY.westLink, h.pos.z + RUNWAY.taxi],
      [pad.x - 3, h.pos.z + RUNWAY.taxi],
      [pad.x, h.pos.z + RUNWAY.taxi + 3],
      [pad.x, pad.z],
    ];
    L.v += (8 - L.v) * Math.min(1, dt * 2);
    if (taxiAlong(e, pts, L, dt, L.v)) L.ph = 'park';
  }
  if (L.ph === 'park') {
    // turn to the parking heading
    const face = cv ? a : Math.PI,
      diff = Math.atan2(Math.sin(face - e.heading), Math.cos(face - e.heading));
    e.heading += clamp(diff, -2.4 * dt, 2.4 * dt);
    e.mesh.rotation.z = 0;
    e.pos.y = py;
    if (cv || Math.abs(diff) < 0.05) {
      e.heading = face;
      e.landed = true;
      e.ld = null;
      e.moving = false;
    }
  }
  e.mesh.rotation.x = angLerp(e.mesh.rotation.x, pitch, dt * 3);
  e.mesh.rotation.y = e.heading;
}
function jetTakeoff(e, dt) {
  const d = e.d,
    K = e.tk,
    h = e.home,
    py = (h && !h.dead ? h.pos.y : groundH(e.pos.x, e.pos.z)) + RUNWAY.deck;
  if (K.ph === 'wait') {
    e.pos.y = py;
    if (runwayBusy(e)) return;
    K.ph = 'taxi';
    K.t = 0;
  }
  K.t += dt;
  if (K.ph === 'taxi') {
    // out of the stand, east along the taxiway, up the link and onto the start of the runway
    const hx = h ? h.pos.x : e.pos.x,
      hz = h ? h.pos.z : e.pos.z,
      pts = [
        [e.pos.x, hz + RUNWAY.taxi - 1],
        [hx + RUNWAY.eastLink - 3, hz + RUNWAY.taxi],
        [hx + RUNWAY.eastLink, hz + RUNWAY.taxi - 4],
        [hx + RUNWAY.east + 1, hz + RUNWAY.z],
      ];
    if (K.i === undefined) K.i = 0;
    K.sx = hx + RUNWAY.east;
    e.pos.y = py;
    K.vt = Math.min(9, (K.vt || 0) + 5 * dt);
    if (taxiAlong(e, pts, K, dt, K.vt)) {
      K.ph = 'roll';
      K.v = 3;
    }
  } else {
    K.v = Math.min(d.speed, K.v + (K.ph === 'roll' ? 7 : 10) * dt);
    if (K.ph === 'roll' && h) {
      // line up exactly on the centreline, heading west
      e.heading += clamp(-Math.PI / 2 - e.heading, -3 * dt, 3 * dt);
      e.pos.z += (h.pos.z + RUNWAY.z - e.pos.z) * Math.min(1, dt * 5);
    }
    e.pos.x += Math.sin(e.heading) * K.v * dt;
    e.pos.z += Math.cos(e.heading) * K.v * dt;
    if (K.v > 15) {
      K.ph = 'climb';
      e.pos.y += (K.v - 15) * 0.28 * dt;
      e.mesh.rotation.x = angLerp(e.mesh.rotation.x, -0.22, dt * 2);
    } else e.pos.y = py;
    if (e.pos.y > py + 5) {
      e.tk = null;
      e.mesh.rotation.x = 0;
    }
  }
  e.mesh.rotation.y = e.heading;
  e.moving = true;
}
const JET_GUARD_R = 34; // keep in sync with GUARD_R in overlay.js
// Out of ammunition: head home, remembering a guarded area so the jet goes back to it once rearmed.
function jetSpent(e) {
  if (e.order && e.order.t === 'guard') e.resume = e.order;
  e.order = null;
  e.target = null;
}
function updJet(e, dt) {
  const d = e.d;
  e.cool -= dt;
  e.moving = false;
  if (e.target && (e.target.dead || !canHit(e, e.target))) {
    e.target = null;
    if (e.order && e.order.t === 'attack') e.order = null;
  }
  const cv = e.home && !e.home.dead && e.home.d.hangar ? e.home : null;
  if (e.order && e.order.t !== 'move') e.resume = null; // a newer order replaces the remembered area
  if (e.landed) {
    if (cv) {
      // parked on the (moving) carrier deck
      const P = carrierPad(cv, e.slot);
      e.pos.set(P.x, P.y, P.z);
      e.heading = P.a;
      e.mesh.rotation.y = P.a;
    }
    if (e.ammo < d.ammo) {
      e.reload = (e.reload || 0) + dt * (cv ? 1 : powerFactor(e.team));
      if (e.reload >= 2) {
        e.reload = 0;
        e.ammo++;
      }
    }
    if (!e.order && e.resume && e.ammo >= d.ammo) {
      e.order = e.resume;
      e.resume = null;
    }
    if (e.order && e.ammo > 0 && (e.order.t !== 'attack' || e.target)) {
      e.landed = false;
      if (cv) {
        e.cruise = d.speed * 0.6; // catapult launch: straight off the deck, no runway
      } else {
        e.heading = Math.PI;
        e.tk = { ph: 'wait', t: 0 };
        if (e.team === 0 && (e.d.stick || e.type === 'stealth')) say(e.d.stick ? 'Bomber taking off' : 'Raptor taking off');
      }
    } else {
      if (e.order && e.ammo <= 0) {
        jetSpent(e);
        if (e.team === 0) toast('Jet out of missiles — rearming');
      }
      return;
    }
  }
  if (e.tk) {
    jetTakeoff(e, dt);
    return;
  }
  if (e.ld) {
    // a new order cancels an approach; once the wheels are down the jet finishes parking first
    const down = e.ld.ph === 'roll' || e.ld.ph === 'taxi' || e.ld.ph === 'park';
    const pad = (down || !e.order) && jetPad(e);
    if (pad) {
      e.orbit = false;
      return jetLanding(e, pad, dt);
    }
    e.ld = null;
  }
  if (e.pos.y < d.alt) e.pos.y = Math.min(d.alt, e.pos.y + 5 * dt);
  e.mesh.rotation.x = angLerp(e.mesh.rotation.x, 0, dt * 2);
  let tx = e.pos.x,
    tz = e.pos.z,
    roam = false, // circling with nothing to do: fly slower
    patrol = null; // the guard order whose edge is being circled
  const o = e.order;
  if (o && o.t === 'guard') {
    if (e.ammo <= 0) {
      jetSpent(e);
      if (e.team === 0) toast('Jet out of missiles — returning to base');
    } else {
      if (e.target && Math.hypot(e.target.pos.x - o.x, e.target.pos.z - o.z) > 45) e.target = null;
      if (!e.target) e.target = jetFindNear(e, o.x, o.z, 34);
      if (e.target) {
        e.orbit = false;
        tx = e.target.pos.x;
        tz = e.target.pos.z;
      } else {
        // nothing to shoot: fly slowly round the edge of the guarded area
        patrol = o;
        tx = o.x;
        tz = o.z;
      }
    }
  } else if (o && o.t === 'attack' && e.target) {
    tx = e.target.pos.x;
    tz = e.target.pos.z;
  } else if (o && (o.t === 'move' || o.t === 'amove')) {
    e.order = { t: 'guard', x: o.x, z: o.z };
    tx = o.x;
    tz = o.z;
  }
  if (!e.order) {
    e.target = null;
    const pad = jetPad(e);
    if (pad) {
      e.orbit = false;
      return jetLanding(e, pad, dt);
    } else {
      const hq = findHQ(e.team);
      const cx = hq ? hq.pos.x : 0,
        cz = hq ? hq.pos.z : 0;
      roam = true;
      tx = cx + Math.sin(G.gameT * 0.6) * 25;
      tz = cz + Math.cos(G.gameT * 0.6) * 25;
    }
  }
  const dx = tx - e.pos.x,
    dz = tz - e.pos.z;
  let want = Math.atan2(dx, dz),
    ang = 0,
    off = 0;
  const R = patrol ? patrol.r || JET_GUARD_R : 0;
  if (patrol) {
    // head along the tangent, leaning in or out until on the circle
    ang = Math.atan2(e.pos.x - patrol.x, e.pos.z - patrol.z);
    off = Math.hypot(e.pos.x - patrol.x, e.pos.z - patrol.z) - R;
    want = ang + Math.PI / 2 + Math.atan(off / 8);
  } else e.orbit = false;
  const diff = ((((want - e.heading + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  if (e.cruise === undefined) e.cruise = d.speed;
  e.cruise += ((patrol && Math.abs(off) < 12 ? d.speed * 0.4 : roam ? d.speed * 0.65 : d.speed) - e.cruise) * Math.min(1, dt * 1.5); // eased, no sudden jumps
  const sp = e.cruise;
  e.heading += clamp(diff, -2.4 * dt, 2.4 * dt);
  // e.orbit is the order whose circle the jet is locked onto: a new area has to be flown to first
  if (patrol && (e.orbit === patrol || (Math.abs(off) < 1 && Math.abs(diff) < 0.25))) {
    // locked on: move by angle, so the path is an exact circle
    e.orbit = patrol;
    ang += (sp / R) * dt;
    off *= Math.max(0, 1 - dt * 3);
    e.pos.x = patrol.x + Math.sin(ang) * (R + off);
    e.pos.z = patrol.z + Math.cos(ang) * (R + off);
    e.heading = ang + Math.PI / 2;
    e.moving = true;
  } else {
    e.pos.x += Math.sin(e.heading) * sp * dt;
    e.pos.z += Math.cos(e.heading) * sp * dt;
    e.moving = true;
  }
  e.mesh.rotation.y = e.heading;
  e.mesh.rotation.z = angLerp(e.mesh.rotation.z, e.orbit ? -0.3 : clamp(-diff, -0.9, 0.9) * 0.8, dt * 4);
  // One pass, everything at once: the first shot that lines up starts a volley of the whole load (missiles
  // home on their own; a bomber lets go of every bomb in one long stick), so the jet is not left circling
  // the target under fire. A volley carries on even if the jet slips out of range.
  const inRange =
    e.target && Math.hypot(e.target.pos.x - e.pos.x, e.target.pos.z - e.pos.z) < d.range && Math.abs(diff) < 0.5;
  if (o && (o.t === 'attack' || o.t === 'guard') && e.target && e.ammo > 0 && e.cool <= 0 && (e.volley || inRange)) {
    if (d.arm === 'bomb') {
      fire(e, e.target);
      e.ammo = 0;
    } else {
      e.volley = true;
      e.cool = 0.12;
      fire(e, e.target);
      e.ammo--;
    }
    if (e.ammo <= 0) {
      e.volley = false;
      jetSpent(e);
    }
  }
  if (!e.target || e.ammo <= 0) e.volley = false;
  e.pos.x = clamp(e.pos.x, -MAP - 20, MAP + 20);
  e.pos.z = clamp(e.pos.z, -MAP - 20, MAP + 20);
}
function separate() {
  const us = G.ents.filter(e => e.isUnit && !e.dead && !e.dropping && !e.exit && e.d.cls !== 'air');
  const hs = G.ents.filter(e => e.isUnit && !e.dead && (e.d.model || e.type) === 'heli');
  for (let i = 0; i < hs.length; i++)
    for (let j = i + 1; j < hs.length; j++) {
      const a = hs[i],
        b = hs[j];
      const dx = b.pos.x - a.pos.x,
        dz = b.pos.z - a.pos.z,
        d = Math.hypot(dx, dz) || 0.01,
        rr = a.r + b.r;
      if (d < rr) {
        const p = ((rr - d) / 2 / d) * 0.5;
        a.pos.x -= dx * p;
        a.pos.z -= dz * p;
        b.pos.x += dx * p;
        b.pos.z += dz * p;
      }
    }
  for (let i = 0; i < us.length; i++) {
    const a = us[i];
    for (let j = i + 1; j < us.length; j++) {
      const b = us[j];
      const dx = b.pos.x - a.pos.x,
        dz = b.pos.z - a.pos.z,
        rr = a.r + b.r,
        d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        if (d2 < 1e-6) {
          b.pos.x += 0.05;
          continue;
        }
        const dd = Math.sqrt(d2),
          p = ((rr - dd) / dd) * 0.7;
        const wa = a.moving && !b.moving ? 0.15 : !a.moving && b.moving ? 0.85 : 0.5;
        a.pos.x -= dx * p * wa;
        a.pos.z -= dz * p * wa;
        b.pos.x += dx * p * (1 - wa);
        b.pos.z += dz * p * (1 - wa);
      }
    }
  }
  for (const u of us) {
    for (const b of G.BLD) {
      const hw = b.d.w / 2 + u.r,
        hd = b.d.d / 2 + u.r,
        [dx, dz] = bLocal(b, u.pos.x, u.pos.z);
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const px = hw - Math.abs(dx),
          pz = hd - Math.abs(dz);
        const [wx, wz] = px < pz ? bWorld(b, Math.sign(dx || 1) * px, 0) : bWorld(b, 0, Math.sign(dz || 1) * pz);
        u.pos.x += wx;
        u.pos.z += wz;
      }
    }
    u.pos.x = clamp(u.pos.x, -MAP + 2, MAP - 2);
    u.pos.z = clamp(u.pos.z, -MAP + 2, MAP - 2);
    const okAt = u.d.naval ? navOk : walkable;
    if (!okAt(u.pos.x, u.pos.z)) {
      if (u.px !== undefined && okAt(u.px, u.pz)) {
        u.pos.x = u.px;
        u.pos.z = u.pz;
      } else {
        const k0 = cIdx(u.pos.z) * GN + cIdx(u.pos.x),
          k = nearestFree(k0, k0, !!u.d.naval);
        u.pos.x += (cPos(k % GN) - u.pos.x) * 0.2;
        u.pos.z += (cPos((k / GN) | 0) - u.pos.z) * 0.2;
      }
    }
    u.px = u.pos.x;
    u.pz = u.pos.z;
    const gh = u.d.naval ? -0.55 + Math.sin(G.gameT * 1.6 + u.id) * 0.07 : groundH(u.pos.x, u.pos.z);
    u.pos.y = gh + (u.d.cls === 'inf' && u.moving ? Math.abs(Math.sin(u.bob || 0)) * 0.12 : 0);
    if (u.d.naval) {
      u.mesh.rotation.x = Math.sin(G.gameT * 1.3 + u.id) * 0.025;
      u.mesh.rotation.z = Math.sin(G.gameT * 1.1 + u.id * 2) * 0.035;
    } else if (u.d.cls === 'veh') {
      const a = u.mesh.rotation.y,
        fx = Math.sin(a) * 1.8,
        fz = Math.cos(a) * 1.8;
      const pitch = -Math.atan2(
        groundH(u.pos.x + fx, u.pos.z + fz) - groundH(u.pos.x - fx, u.pos.z - fz),
        3.6,
      );
      const roll = Math.atan2(
        groundH(u.pos.x + fz * 0.7, u.pos.z - fx * 0.7) - groundH(u.pos.x - fz * 0.7, u.pos.z + fx * 0.7),
        2.5,
      );
      u.mesh.rotation.x += (pitch - u.mesh.rotation.x) * 0.15;
      u.mesh.rotation.z += (roll - u.mesh.rotation.z) * 0.15;
    }
  }
}

export { advanceBuild, aim, chase, separate, unloadShip, updUnit };
