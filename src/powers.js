import { PD, rnd } from './defs.js';
import { scene } from './scene.js';
import { mat, mkPlane } from './models.js';
import { groundH } from './terrain.js';
import { say, sfx } from './audio.js';
import { G, bombs, planes, powers, spawnUnit, targetRing } from './state.js';
import { explosion } from './effects.js';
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
      explosion(b.ex, groundH(b.ex, b.ez) + 1, b.ez, 3.8);
      areaDamage(b.ex, b.ez, 10, 420);
    }
  }
}
const bombG = new THREE.CylinderGeometry(0.3, 0.3, 1.6, 8);
bombG.rotateX(Math.PI / 2);
// Six bombs along the plane's path, hitting both teams. Used by the player's power and by the AI.
function airstrikeAt(x, z, team) {
  flyover(
    x,
    z,
    p => {
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(bombG, mat(0x2f3230));
        m.rotation.order = 'YXZ';
        m.rotation.y = Math.atan2(p.dx, p.dz);
        scene.add(m);
        const off = (i - 2.5) * 2.6;
        bombs.push({
          m,
          t: -i * 0.07,
          dur: 1.1,
          sx: p.m.position.x,
          sz: p.m.position.z,
          ex: x + p.dx * off + rnd(2),
          ez: z + p.dz * off + rnd(2),
        });
      }
    },
    team,
  );
}
function launchPower(key, x, z) {
  const P = powers[key];
  P.cd = P.max;
  G.targeting = null;
  targetRing.visible = false;
  if (key === 'air') {
    toast('Airstrike inbound');
    say('Airstrike inbound');
    airstrikeAt(x, z, 0);
  } else {
    toast('Paratroopers inbound');
    say('Paratroopers inbound');
    flyover(x, z, () => {
      for (let i = 0; i < 5; i++) {
        const u = spawnUnit('ranger', 0, x + rnd(5), z + rnd(5));
        u.dropping = true;
        u.pos.y = 26 + i * 1.5;
        const ch = new THREE.Mesh(
          new THREE.SphereGeometry(1.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
          mat(0xd8d2b8, { side: THREE.DoubleSide }),
        );
        ch.position.y = 3;
        u.mesh.add(ch);
        u.chute = ch;
      }
    });
  }
  updPowersUI(true);
}

export { airstrikeAt, findHQ, launchPower, updPlanes };
