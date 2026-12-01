import { PD, rnd } from './defs.js';
import { cls, rectDist } from './helpers.js';
import { powerDef } from './factions.js';
import { scene } from './scene.js';
import { mat, mkPlane } from './models.js';
import { groundH } from './terrain.js';
import { say, sfx } from './audio.js';
import { G, bombs, planes, powers, spawnUnit, spawnUnitFrom, targetRing } from './state.js';
import { areaDamageTeam, explosion, floatText, healFx } from './effects.js';
import { areaDamage } from './combat.js';
import { toast, updPowersUI } from './ui.js';

/* ---------------- planes & powers ---------------- */
function findHQ(team) {
  return G.ents.find(e => e.type === 'hq' && e.team === team && !e.dead);
}
function flyover(tx, tz, onDrop, team = 0) {
  const hq = findHQ(team);
  const ox = hq ? hq.pos.x : team === 0 ? -70 + PD[0] : 0,
    oz = hq ? hq.pos.z : team === 0 ? 70 + PD[1] : 0;
  let dx = tx - ox,
    dz = tz - oz;
  const L = Math.hypot(dx, dz) || 1;
  dx /= L;
  dz /= L;
  const m = mkPlane();
  m.position.set(tx - dx * 190, 30, tz - dz * 190);
  m.rotation.y = Math.atan2(dx, dz);
  scene.add(m);
  planes.push({ m, dx, dz, tx, tz, dropped: false, onDrop });
  sfx('jet');
}
function updPlanes(dt) {
  for (let i = planes.length - 1; i >= 0; i--) {
    const p = planes[i];
    p.m.position.x += p.dx * 85 * dt;
    p.m.position.z += p.dz * 85 * dt;
    const along = (p.tx - p.m.position.x) * p.dx + (p.tz - p.m.position.z) * p.dz;
    if (!p.dropped && along < 14) {
      p.dropped = true;
      try {
        p.onDrop(p);
      } catch (err) {
        console.error(err);
      }
    }
    if (along < -200) {
      scene.remove(p.m);
      planes.splice(i, 1);
    }
  }
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i];
    b.t += dt;
    const k = Math.min(1, b.t / b.dur);
    b.m.position.set(
      b.sx + (b.ex - b.sx) * k,
      30 * (1 - k * k) + groundH(b.ex, b.ez) * k * k + 0.5,
      b.sz + (b.ez - b.sz) * k,
    );
    b.m.rotation.x = k * 1.2;
    if (k >= 1) {
      scene.remove(b.m);
      bombs.splice(i, 1);
      explosion(b.ex, groundH(b.ex, b.ez) + 1, b.ez, 3.8 * Math.max(1, b.rad / 10));
      areaDamage(b.ex, b.ez, b.rad || 10, b.dmg || 420);
    }
  }
}
const bombG = new THREE.CylinderGeometry(0.3, 0.3, 1.6, 8);
bombG.rotateX(Math.PI / 2);
// A bomber run along the plane's path, hitting both teams. `o` = {n bombs, dmg, rad}. Used by powers and the AI.
function airstrikeAt(x, z, team, o) {
  o = o || powerDef(team, 'air');
  const nb = o.n || 6;
  flyover(
    x,
    z,
    p => {
      for (let i = 0; i < nb; i++) {
        const m = new THREE.Mesh(bombG, mat(0x2f3230));
        m.rotation.order = 'YXZ';
        m.rotation.y = Math.atan2(p.dx, p.dz);
        if (nb === 1) m.scale.setScalar(3);
        scene.add(m);
        const off = (i - (nb - 1) / 2) * 2.6;
        bombs.push({
          m,
          t: -i * 0.07,
          dur: nb === 1 ? 1.6 : 1.1,
          sx: p.m.position.x,
          sz: p.m.position.z,
          ex: x + p.dx * off + rnd(2),
          ez: z + p.dz * off + rnd(2),
          dmg: o.dmg || 420,
          rad: o.rad || 10,
        });
      }
    },
    team,
  );
}
// Powers that need a target click; the others fire immediately.
const TARGETED = new Set(['bombs', 'barrage', 'emp', 'drop']);
function castPower(team, key, x, z) {
  const pd = powerDef(team, key);
  const hq = findHQ(team);
  switch (pd.kind) {
    case 'bombs':
      airstrikeAt(x, z, team, pd);
      break;
    case 'barrage':
      (G.barrages = G.barrages || []).push({ x, z, team, left: pd.shells, next: 0, gap: 9 / pd.shells, rad: pd.rad, dmg: pd.dmg });
      break;
    case 'emp': {
      for (const e of G.ents) {
        if (e.dead || e.team === team || e.dropping || cls(e) === 'inf' || cls(e) === 'air') continue;
        const d = e.isBuilding ? rectDist(x, z, e) : Math.hypot(e.pos.x - x, e.pos.z - z);
        if (d < pd.rad) {
          e.stun = pd.secs;
          floatText(e.pos.x, e.pos.z, 'EMP', '#7fd0ff');
        }
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 48), new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, groundH(x, z) + 0.5, z);
      scene.add(ring);
      (G.rings = G.rings || []).push({ m: ring, t: 0, rad: pd.rad });
      break;
    }
    case 'drop':
      flyover(
        x,
        z,
        () => {
          for (let i = 0; i < pd.count; i++) {
            const u = spawnUnit(pd.unit, team, x + rnd(5), z + rnd(5));
            u.dropping = true;
            u.pos.y = 26 + i * 1.5;
            const ch = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd8d2b8, { side: THREE.DoubleSide }));
            ch.position.y = 3;
            u.mesh.add(ch);
            u.chute = ch;
          }
        },
        team,
      );
      break;
    case 'repair':
      for (const e of G.ents) {
        if (e.dead || e.team !== team || e.constructing || e.hp >= e.maxHp) continue;
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * pd.frac);
        healFx(e.pos.x, e.pos.z);
      }
      break;
    case 'cash':
      if (team === 0) G.money += pd.amount;
      else G.aiCash += pd.amount;
      if (hq) floatText(hq.pos.x, hq.pos.z, '+$' + pd.amount.toLocaleString());
      break;
    case 'reinforce':
      if (hq) for (let i = 0; i < pd.count; i++) spawnUnitFrom(hq, pd.unit);
      break;
  }
}
function launchPower(key, x, z) {
  const P = powers[key],
    pd = powerDef(0, key);
  P.cd = P.max;
  G.targeting = null;
  targetRing.visible = false;
  toast(pd.name + ' — ' + pd.desc);
  if (pd.kind === 'bombs') say('Airstrike inbound');
  else if (pd.kind === 'drop') say('Paratroopers inbound');
  castPower(0, key, x, z);
  updPowersUI(true);
}
// per-frame: barrages and EMP rings
function updPowerFx(dt) {
  for (const b of G.barrages || []) {
    b.next -= dt;
    while (b.next <= 0 && b.left > 0) {
      b.next += b.gap;
      b.left--;
      const a = Math.random() * 6.28,
        r = Math.sqrt(Math.random()) * b.rad,
        x = b.x + Math.cos(a) * r,
        z = b.z + Math.sin(a) * r;
      explosion(x, groundH(x, z) + 1, z, 2.6);
      sfx('cannon', x, z);
      areaDamageTeam(x, z, 7, b.dmg, b.team, 'arty');
    }
  }
  if (G.barrages) G.barrages = G.barrages.filter(b => b.left > 0);
  for (const r of G.rings || []) {
    r.t += dt;
    const k = Math.min(1, r.t / 0.9);
    r.m.scale.setScalar(1 + k * r.rad);
    r.m.material.opacity = 0.9 * (1 - k);
    if (k >= 1) scene.remove(r.m);
  }
  if (G.rings) G.rings = G.rings.filter(r => r.t < 0.9);
}

export { TARGETED, airstrikeAt, castPower, findHQ, launchPower, updPlanes, updPowerFx };
