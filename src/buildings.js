import { UD } from './defs.js';
import { say, sfx } from './audio.js';
import { G, spawnUnitFrom } from './state.js';
import { HEAL, entDist, findEnemy, powerFactor, rectDist } from './helpers.js';
import { floatText, healFx } from './effects.js';
import { fire } from './combat.js';
import { aim } from './units.js';

/* ---------------- buildings ---------------- */
function updBuilding(b, dt) {
  if (b.constructing) return;
  const pf = b.type === 'hq' ? 1 : powerFactor(b.team);
  if (b.mesh.userData.glow) b.mesh.userData.glow.emissiveIntensity = 0.6 + Math.sin(G.gameT * 3 + b.id) * 0.3;
  if (b.queue.length) {
    const q = b.queue[0];
    q.t += dt * pf;
    if (q.t >= UD[q.type].time) {
      b.queue.shift();
      spawnUnitFrom(b, q.type);
      if (b.team === 0) {
        say('Unit ready');
        sfx('build');
      }
    }
  }
  if (b.d.income) {
    b.incT += dt;
    if (b.incT >= b.d.income[1]) {
      b.incT = 0;
      if (b.team === 0) {
        G.money += b.d.income[0];
        floatText(b.pos.x, b.pos.z, '+$' + b.d.income[0]);
      } else G.aiCash += b.d.income[0] * G.aiIncome;
    }
  }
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
      if (fxOn) healFx(u.pos.x, u.pos.z);
    }
  }
  if (b.d.dmg && !pf) {
    b.target = null;
  } else if (b.d.dmg) {
    b.cool -= dt * pf;
    if (b.target && (b.target.dead || b.target.dropping || entDist(b, b.target) > b.d.range))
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

export { updBuilding };
