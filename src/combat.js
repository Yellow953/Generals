import { TANK_MODEL } from './models.js';
import { dropBombs } from './powers.js';
import { ARM, clamp, rnd } from './defs.js';
import { scene } from './scene.js';
import { groundH } from './terrain.js';
import { rebuildBld } from './pathfinding.js';
import { say, sfx } from './audio.js';
import { G, shells } from './state.js';
import { canHit, cls, rectDist } from './helpers.js';
import { areaDamageTeam, explosion, flash, missileG, puff, sphG, tracer } from './effects.js';
import { buildCmds, setSel, toast } from './ui.js';
import { endGame } from './loop.js';
import { AI } from './ai.js';

/* ---------------- combat ---------------- */
// kick a turret back; updUnit eases it to where it started (it need not sit at z = 0)
function recoil(turret, d) {
  if (turret.userData.z0 === undefined) turret.userData.z0 = turret.position.z;
  turret.position.z = turret.userData.z0 - d;
}
function muzzle(e) {
  const a = e.mesh.rotation.y + (e.turret ? e.turret.rotation.y : 0);
  let off, y;
  if (e.isBuilding) {
    off = (e.d.model || e.type) === 'sam' ? 1.5 : 3.5;
    y = e.pos.y + ((e.d.model || e.type) === 'sam' ? 3.0 : 2.9);
  } else if (e.d.cls === 'air') {
    off = e.r * 0.8;
    y = e.pos.y - 0.5;
  } else {
    off = { tank: TANK_MODEL ? 3.4 : 4, artillery: 5.2, towed: 4.4, mrls: 0.5, lrsam: 0.5, avenger: 1.0, humvee: 1.3, destroyer: 5, cruiser: 7.4, battleship: 10, carrier: 0.5, submarine: 3.4 }[e.d.model || e.type] || 1.2;
    y = e.pos.y + ({ tank: 1.9, artillery: 3.2, towed: 2.4, mrls: 3.6, lrsam: 4.4, avenger: 2.5, humvee: 2.4, destroyer: 2.5, cruiser: 2.6, battleship: 3.4, carrier: 4.4, submarine: 0.5 }[e.d.model || e.type] || 1.6);
  }
  const M = e.mesh.userData.muzzle; // Blender models say where their gun ends
  if (M) {
    // the gun turns around the turret pivot, which may be off-centre
    const px = e.turret ? e.turret.position.x : 0,
      pz = e.turret ? (e.turret.userData.z0 ?? e.turret.position.z) : 0,
      h = e.mesh.rotation.y,
      lx = M.x - px,
      lz = M.z - pz;
    return new THREE.Vector3(
      e.pos.x + px * Math.cos(h) + pz * Math.sin(h) + lx * Math.cos(a) + lz * Math.sin(a),
      e.pos.y + M.y,
      e.pos.z - px * Math.sin(h) + pz * Math.cos(h) - lx * Math.sin(a) + lz * Math.cos(a),
    );
  }
  return new THREE.Vector3(e.pos.x + Math.sin(a) * off, y, e.pos.z + Math.cos(a) * off);
}
function aimPt(t) {
  return new THREE.Vector3(
    t.pos.x + rnd(t.isBuilding ? 1.5 : 0.3),
    t.isBuilding ? t.pos.y + 2 : t.d.cls === 'air' ? t.pos.y : t.pos.y + (t.d.cls === 'inf' ? 1.4 : t.d.naval ? 1.6 : 1.2),
    t.pos.z + rnd(t.isBuilding ? 1.5 : 0.3),
  );
}
function fire(e, t) {
  const arm = e.d.arm,
    from = muzzle(e);
  if (arm === 'rifle' || arm === 'mg' || arm === 'heli') {
    tracer(from, aimPt(t));
    flash(from, arm === 'rifle' ? 0.25 : 0.35);
    damage(t, e.d.dmg * ARM[arm][cls(t)] * (0.8 + Math.random() * 0.4), e);
    sfx('rifle', e.pos.x, e.pos.z);
  } else if (arm === 'bomb') {
    dropBombs(e, t);
  } else if (arm === 'arty') {
    const n = e.d.salvo || 1;
    for (let i = 0; i < n; i++) {
      const ax = t.pos.x + rnd(n > 1 ? 7 : 2),
        az = t.pos.z + rnd(n > 1 ? 7 : 2);
      const tp = new THREE.Vector3(ax, Math.max(groundH(ax, az), cls(t) === 'ship' ? -0.4 : -9) + 0.3, az);
      const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: 0x2a2a2a }));
      m.scale.setScalar(0.35);
      m.position.copy(from);
      scene.add(m);
      const dist = from.distanceTo(tp);
      shells.push({
        kind: 'arty',
        m,
        sx: from.x,
        sy: from.y,
        sz: from.z,
        tp,
        prog: (-i * 0.13) / Math.max(1, dist / 38), // rockets of a salvo leave one after another
        dur: Math.max(1, dist / 38),
        arc: dist * 0.4,
        dmg: e.d.dmg,
        team: e.team,
        splash: e.d.splash,
      });
    }
    flash(from, 1.2);
    sfx('cannon', e.pos.x, e.pos.z);
    if (e.turret) recoil(e.turret, 0.95);
  } else if (arm === 'torpedo') {
    // runs just under the surface; firing gives the sub away for a few seconds
    const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: 0xcfe9f5 }));
    m.scale.set(0.22, 0.22, 1);
    m.position.set(from.x, -0.4, from.z);
    m.lookAt(t.pos.x, -0.4, t.pos.z);
    scene.add(m);
    e.reveal = 4;
    shells.push({ kind: 'shell', arm: 'torpedo', m, t, tp: new THREE.Vector3(t.pos.x, -0.4, t.pos.z), dmg: e.d.dmg, src: e });
    sfx('cannon', e.pos.x, e.pos.z);
  } else if (arm === 'missile' || arm === 'aa') {
    const m = new THREE.Mesh(missileG, new THREE.MeshBasicMaterial({ color: 0xeeeeee }));
    m.position.copy(from);
    scene.add(m);
    shells.push({ kind: 'missile', m, t, tp: aimPt(t), dmg: e.d.dmg, src: e, arm, puff: 0 });
    flash(from, 0.5);
    sfx('missile', e.pos.x, e.pos.z);
  } else {
    const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
    m.scale.setScalar(0.28);
    m.position.copy(from);
    scene.add(m);
    flash(from, 0.7);
    shells.push({ kind: 'shell', arm: 'cannon', m, t, tp: aimPt(t), dmg: e.d.dmg, src: e });
    sfx('cannon', e.pos.x, e.pos.z);
    if (e.isUnit && e.turret) {
      recoil(e.turret, 0.35);
    }
  }
}
function updShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    if (s.kind === 'arty') {
      s.prog += dt / s.dur;
      const k = clamp(s.prog, 0, 1);
      s.m.visible = s.prog >= 0;
      s.m.position.set(
        s.sx + (s.tp.x - s.sx) * k,
        s.sy + (s.tp.y - s.sy) * k + s.arc * 4 * k * (1 - k),
        s.sz + (s.tp.z - s.sz) * k,
      );
      if (k >= 1) {
        scene.remove(s.m);
        s.m.material.dispose();
        shells.splice(i, 1);
        explosion(s.tp.x, s.tp.y + 0.2, s.tp.z, 2.4);
        areaDamageTeam(s.tp.x, s.tp.z, s.splash, s.dmg, s.team, 'arty');
      }
      continue;
    }
    if (!s.t.dead) {
      s.tp.x = s.t.pos.x;
      s.tp.z = s.t.pos.z;
      if (cls(s.t) === 'air') s.tp.y = s.t.pos.y;
    }
    const d = s.tp.clone().sub(s.m.position);
    const L = d.length(),
      step = (s.kind === 'missile' ? 62 : 85) * dt;
    if (L <= step) {
      scene.remove(s.m);
      s.m.material.dispose();
      shells.splice(i, 1);
      explosion(s.tp.x, s.tp.y, s.tp.z, s.kind === 'missile' ? 1.1 : 0.9);
      if (!s.t.dead) damage(s.t, s.dmg * ARM[s.arm][cls(s.t)] * (0.85 + Math.random() * 0.3), s.src);
    } else {
      s.m.position.addScaledVector(d, step / L);
      if (s.kind === 'missile') {
        s.m.lookAt(s.tp);
        s.puff -= dt;
        if (s.puff <= 0) {
          s.puff = 0.035;
          puff(s.m.position);
        }
      }
    }
  }
}
function damage(t, amt, src) {
  if (t.dead) return;
  if (t.team === 0 && t.isUnit && G.tech.done.armor) amt *= 0.85;
  if (src && src.team === 0 && G.tech.done.munitions) amt *= 1.15;
  // difficulty: how hard the enemy's units hit and how much they shrug off
  if (src && src.team === 1) amt *= AI.diff.dmg;
  if (t.team === 1 && t.isUnit) amt /= AI.diff.armor;
  t.hp -= amt;
  if (
    src &&
    !src.dead &&
    t.isUnit &&
    t.d.dmg &&
    !t.d.jet &&
    canHit(t, src) &&
    !t.target &&
    (!t.order || t.order.t === 'amove')
  )
    t.target = src;
  if (t.team === 0 && src && G.gameT - G.lastAlert > 25) {
    G.lastAlert = G.gameT;
    if (t.isBuilding) {
      toast('Our base is under attack!', true);
      say('Our base is under attack');
    } else {
      toast('Our forces are engaging the enemy');
    }
  }
  if (t.hp <= 0) kill(t);
}
function areaDamage(x, z, r, dmg) {
  for (const e of G.ents) {
    if (e.dead || e.dropping || cls(e) === 'air') continue;
    const d = e.isBuilding ? rectDist(x, z, e) : Math.hypot(e.pos.x - x, e.pos.z - z);
    if (d < r) damage(e, dmg * (1 - (0.5 * d) / r), null);
  }
}
function kill(t) {
  t.dead = true;
  scene.remove(t.mesh);
  if (t.scaffold) scene.remove(t.scaffold);
  if (t.isBuilding) rebuildBld();
  explosion(
    t.pos.x,
    t.pos.y + (t.isBuilding ? 2 : 1),
    t.pos.z,
    t.isBuilding ? 5 : t.d.cls === 'inf' ? 0.8 : 2.6,
  );
  if (t.isBuilding) {
    setTimeout(() => explosion(t.pos.x + rnd(3), t.pos.y + 2, t.pos.z + rnd(3), 3.5), 180);
    if (t.team === 0) {
      toast(t.d.name + ' destroyed', true);
      setTimeout(() => G.sel.some(e => e.isUnit && e.d.builder) && buildCmds(), 0);
    }
  }
  if (G.sel.includes(t)) setSel(G.sel.filter(e => e !== t));
  if (t.type === 'hq') endGame(t.team === 1);
}

export { areaDamage, damage, fire, kill, updShells };
