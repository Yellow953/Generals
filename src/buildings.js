import { launchSilo } from './powers.js';
import { RESEARCH, SELL_RATE, SELL_TIME, UD, rnd } from './defs.js';
import { udef } from './factions.js';
import { say, sfx } from './audio.js';
import { scene } from './scene.js';
import { rebuildBld } from './pathfinding.js';
import { G, dropPoint, scaffoldH, spawnUnitFrom } from './state.js';
import { mkScaffold } from './models.js';
import { HEAL, hasBuilding, entDist, findEnemy, powerFactor, rectDist } from './helpers.js';
import { floatText, healFx } from './effects.js';
import { fire } from './combat.js';
import { aim } from './units.js';
import { buildCmds, setSel, toast } from './ui.js';

/* ---- selling ---- */
const sellValue = b => Math.round(b.d.cost * SELL_RATE * (b.constructing ? 0.5 : 1));
function startSell(b) {
  if (b.dead || b.type === 'hq' || b.selling != null) return false;
  b.selling = SELL_TIME;
  if (!b.scaffold) {
    // demolition scaffolding, same as construction
    const sc = mkScaffold(b.d.w, b.d.d, scaffoldH(b.type), b.team);
    sc.position.set(b.pos.x, b.pos.y, b.pos.z);
    sc.rotation.y = b.rot || 0;
    scene.add(sc);
    b.scaffold = sc;
  }
  b.queue.forEach(q => (G.money += udef(q.type, b.team).cost)); // cancel production: full refund
  b.queue.length = 0;
  b.target = null;
  return true;
}
function finishSell(b) {
  const v = sellValue(b);
  b.dead = true;
  scene.remove(b.mesh);
  if (b.scaffold) scene.remove(b.scaffold);
  rebuildBld();
  G.money += v;
  floatText(b.pos.x, b.pos.z, '+$' + v);
  sfx('build');
  toast(b.d.name + ' sold for $' + v.toLocaleString());
  if (G.sel.includes(b)) setSel(G.sel.filter(e => e !== b));
  else if (G.sel.some(e => e.isUnit && e.d.builder)) buildCmds();
}

/* ---------------- buildings ---------------- */
// Moving parts of the Blender buildings: fans and radar turn, cranes work, and the door rolls up as a
// unit is about to leave. Everything stands still while the building has no power.
function animate(b, dt) {
  const U = b.mesh.userData,
    t = G.gameT + b.id;
  for (const k of ['fan0', 'fan1', 'fan2']) if (U[k]) U[k].rotation.y += dt * 8;
  if (U.spin0) U.spin0.rotation.y += dt * 0.9;
  if (U.spin1) U.spin1.rotation.y -= dt * 0.7;
  // the supply yard always works; a factory crane only while something is being built
  const busy = b.type === 'supply' || b.queue.length > 0;
  if (U.crane && busy) U.crane.rotation.y = Math.sin(t * 0.7) * 0.75;
  if (U.trolley) {
    if (U.trolley.userData.x0 === undefined) U.trolley.userData.x0 = U.trolley.position.x;
    if (busy) U.trolley.position.x = U.trolley.userData.x0 + Math.sin(t * 0.8) * 0.55 + 0.3;
  }
  if (U.door) {
    b.doorHold = Math.max(0, (b.doorHold || 0) - dt);
    const q = b.queue[0],
      open = b.doorHold > 0 || (q && udef(q.type, b.team).time - q.t < 1.2);
    U.door.scale.y += ((open ? 0.08 : 1) - U.door.scale.y) * Math.min(1, dt * 5);
  }
}
function updBuilding(b, dt) {
  if (b.selling != null) {
    // being sold: offline, sinking into its foundation, then refunded
    b.selling -= dt;
    b.mesh.position.y -= dt * 0.8;
    if (b.selling <= 0) finishSell(b);
    return;
  }
  if (b.constructing) return;
  if (b.stun > 0) {
    b.stun -= dt; // EMP: offline
    return;
  }
  if (b.d.regen && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * b.d.regen * dt);
  const pf = b.type === 'hq' ? 1 : powerFactor(b.team);
  if (b.mesh.userData.glow) b.mesh.userData.glow.emissiveIntensity = 0.6 + Math.sin(G.gameT * 3 + b.id) * 0.3;
  if (b.d.charge) {
    b.charge = Math.min(b.d.charge, (b.charge || 0) + dt * pf);
    if (b.charge >= b.d.charge) {
      if (b.team === 0) {
        if (!b.told) toast('Missile Silo ready — select it to launch');
        b.told = true;
      } else {
        // the AI aims at the thickest cluster of your buildings
        const mine = G.BLD.filter(o => o.team === 0 && !o.dead);
        const near = o => mine.filter(p => Math.hypot(p.pos.x - o.pos.x, p.pos.z - o.pos.z) < 26).length;
        const t = mine.sort((p, q) => near(q) - near(p))[0];
        if (t) launchSilo(b, t.pos.x, t.pos.z);
      }
    } else b.told = false;
  }
  if (b.queue.length) {
    const q = b.queue[0];
    q.t += dt * pf * (b.team === 0 && G.tech.done.rapid ? 1.4 : 1) * (hasBuilding(b.team, 'autofab') ? 1.25 : 1);
    if (q.t >= udef(q.type, b.team).time) {
      b.queue.shift();
      const qd = udef(q.type, b.team);
      for (let i = 0; i < (qd.batch || 1); i++) spawnUnitFrom(b, q.type); // squads come in pairs
      if (b.team === 0) {
        say('Unit ready');
        sfx('build');
      }
    }
  }
  if (b.type === 'tech' && b.team === 0 && G.tech.cur) {
    // research advances only while a powered Tech Center is standing
    const R = RESEARCH[G.tech.cur];
    G.tech.t += dt * pf;
    if (G.tech.t >= R.time) {
      G.tech.done[G.tech.cur] = true;
      toast('Research complete: ' + R.name + ' — ' + R.desc);
      say('Upgrade complete');
      sfx('build');
      G.tech.cur = G.tech.queue.shift() || null; // next queued research starts right away
      G.tech.t = 0;
      buildCmds();
    }
  }
  if (b.d.income) {
    b.incT += dt;
    if (b.incT >= b.d.income[1]) {
      b.incT = 0;
      if (b.team === 0) {
        const inc = b.d.income[0];
        G.money += inc;
        floatText(b.pos.x, b.pos.z, '+$' + inc);
      } else G.aiCash += b.d.income[0] * G.aiIncome;
    }
  }
  if (b.d.pump) {
    b.oil = Math.min(b.d.store, (b.oil || 0) + b.d.pump * dt * pf);
    const beam = b.mesh.userData.beam;
    if (beam && pf && b.oil < b.d.store) beam.rotation.x = Math.sin(G.gameT * 2.4 + b.id) * 0.22;
  }
  if (pf) animate(b, dt);
  const h = HEAL[b.type];
  if (h && pf) {
    b.healT = (b.healT || 0) + dt;
    const fxOn = b.healT > 0.5;
    if (fxOn) b.healT = 0;
    for (const u of G.ents) {
      if (u.dead || !u.isUnit || u.team !== b.team || u.dropping || u.d.cls !== h.cls || u.hp >= u.maxHp)
        continue;
      if (u.d.jet && !u.landed) continue;
      if (rectDist(u.pos.x, u.pos.z, b) > h.range) continue;
      u.hp = Math.min(u.maxHp, u.hp + h.rate * dt);
      u.healedBy = b;
      if (fxOn) healFx(u.pos.x, u.pos.z);
      if (u.hp >= u.maxHp && !u.d.jet && !u.hold && !u.order && b.team === 0) {
        // fully repaired: head for the building's drop point
        const r = dropPoint(b);
        u.order = { t: 'move', x: r.x + rnd(2.5), z: r.z + rnd(2.5) };
        u.healedBy = null;
        floatText(u.pos.x, u.pos.z, 'Repaired');
      }
    }
  }
  if (b.d.dmg && !pf) {
    b.target = null;
  } else if (b.d.dmg) {
    b.cool -= dt * pf;
    if (b.target && (b.target.dead || b.target.dropping || entDist(b, b.target) > b.d.range || entDist(b, b.target) < (b.d.minRange || 0)))
      b.target = null;
    if (!b.target) b.target = findEnemy(b, b.d.range);
    if (b.target) {
      aim(b, b.target, dt);
      if (b.cool <= 0) {
        b.cool = b.d.rof;
        fire(b, b.target);
      }
    }
  }
}

export { sellValue, startSell, updBuilding };
