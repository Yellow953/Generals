import { ARM, rnd } from './defs.js';
import { scene } from './scene.js';
import { boxG } from './models.js';
import { groundH } from './terrain.js';
import { sfx } from './audio.js';
import { G, ftexts, fx, scorches } from './state.js';
import { cls, rectDist } from './helpers.js';
import { damage } from './combat.js';

/* ---------------- effects ---------------- */
const sphG = new THREE.SphereGeometry(1, 12, 8);
function addFx(mesh, life, upd) {
  scene.add(mesh);
  fx.push({ mesh, t: 0, life, upd });
}
function updFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.t += dt;
    const k = f.t / f.life;
    if (k >= 1) {
      scene.remove(f.mesh);
      if (f.mesh.material) f.mesh.material.dispose();
      fx.splice(i, 1);
      continue;
    }
    f.upd(f.mesh, k, dt);
  }
}
function explosion(x, y, z, size) {
  const fb = new THREE.Mesh(
    sphG,
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, depthWrite: false }),
  );
  fb.position.set(x, y, z);
  addFx(fb, 0.45, (m, k) => {
    m.scale.setScalar(size * (0.3 + k));
    m.material.opacity = 1 - k;
    m.material.color.setHSL(0.1 - k * 0.08, 1, 0.62 - k * 0.25);
  });
  const n = Math.round(2 + size * 1.6);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(
      sphG,
      new THREE.MeshLambertMaterial({
        color: 0x58534b,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    s.position.set(x + rnd(size * 0.6), y + size * 0.3 + rnd(size * 0.3), z + rnd(size * 0.6));
    const v = 0.8 + Math.random() * 1.4,
      s0 = size * (0.3 + Math.random() * 0.3);
    addFx(s, 1.3 + Math.random(), (m, k, dt) => {
      m.position.y += v * dt * Math.max(1, size * 0.6);
      m.scale.setScalar(s0 * (1 + k * 1.7));
      m.material.opacity = 0.55 * (1 - k);
    });
  }
  if (size >= 2.5) {
    for (let i = 0; i < Math.round(size * 2); i++) {
      const d = new THREE.Mesh(
        boxG(0.4, 0.4, 0.4),
        new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true }),
      );
      d.position.set(x, y + 1, z);
      const vx = rnd(12),
        vy = 8 + Math.random() * 10,
        vz = rnd(12);
      let vyy = vy;
      addFx(d, 0.9, (m, k, dt) => {
        m.position.x += vx * dt;
        m.position.z += vz * dt;
        vyy -= 30 * dt;
        m.position.y = Math.max(y - 0.8, m.position.y + vyy * dt);
        m.material.opacity = 1 - k;
      });
    }
    scorch(x, z, size * 0.9);
  }
  G.shake = Math.max(G.shake, size * 0.12);
  sfx(size >= 3 ? 'boom' : 'pop', x, z);
}
function scorch(x, z, r) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 20),
    new THREE.MeshBasicMaterial({
      color: 0x14120e,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, groundH(x, z) + 0.06, z);
  scene.add(m);
  scorches.push(m);
  if (scorches.length > 50) scene.remove(scorches.shift());
}
function tracer(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff0a0, transparent: true }));
  addFx(l, 0.07, (m, k) => {
    m.material.opacity = 1 - k;
  });
}
function flash(p, s) {
  const m = new THREE.Mesh(
    sphG,
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthWrite: false }),
  );
  m.position.copy(p);
  m.scale.setScalar(s);
  addFx(m, 0.07, (mm, k) => {
    mm.material.opacity = 1 - k;
  });
}
function marker(x, z, col) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.0, 24),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, groundH(x, z) + 0.3, z);
  addFx(m, 0.5, (mm, k) => {
    mm.scale.setScalar(1 + k * 2);
    mm.material.opacity = 1 - k;
  });
}
function spark(x, z) {
  const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true }));
  m.position.set(x + rnd(1), groundH(x, z) + 1.5, z + rnd(1));
  m.scale.setScalar(0.18);
  const vx = rnd(3),
    vz = rnd(3);
  addFx(m, 0.35, (mm, k, dt) => {
    mm.position.x += vx * dt;
    mm.position.z += vz * dt;
    mm.position.y += (4 - k * 14) * dt;
    mm.material.opacity = 1 - k;
  });
}
function healFx(x, z) {
  const m = new THREE.Mesh(
    boxG(0.25, 0.8, 0.25),
    new THREE.MeshBasicMaterial({ color: 0x6bff6b, transparent: true }),
  );
  const m2 = new THREE.Mesh(boxG(0.8, 0.25, 0.25), m.material);
  m.add(m2);
  m.position.set(x + rnd(0.6), groundH(x, z) + 2, z + rnd(0.6));
  addFx(m, 0.7, (mm, k, dt) => {
    mm.position.y += 2.5 * dt;
    mm.material.opacity = 1 - k;
  });
}
const missileG = new THREE.CylinderGeometry(0.1, 0.1, 0.9, 6);
missileG.rotateX(Math.PI / 2);
function puff(p) {
  const m = new THREE.Mesh(
    sphG,
    new THREE.MeshLambertMaterial({ color: 0xcfcac0, transparent: true, opacity: 0.6, depthWrite: false }),
  );
  m.position.copy(p);
  m.scale.setScalar(0.25);
  addFx(m, 0.6, (mm, k) => {
    mm.scale.setScalar(0.25 + k * 0.5);
    mm.material.opacity = 0.5 * (1 - k);
  });
}
function areaDamageTeam(x, z, r, dmg, team, arm) {
  for (const e of G.ents) {
    if (e.dead || e.dropping || e.team === team || cls(e) === 'air') continue;
    const d = e.isBuilding ? rectDist(x, z, e) : Math.hypot(e.pos.x - x, e.pos.z - z);
    if (d < r) damage(e, dmg * ARM[arm][cls(e)] * (1 - (0.5 * d) / r), null);
  }
}
function floatText(x, z, txt, col) {
  ftexts.push({ x, y: groundH(x, z) + 4, z, txt, col: col || '#f5c518', t: 0 });
}

export { areaDamageTeam, explosion, flash, floatText, healFx, marker, missileG, puff, spark, sphG, tracer, updFx };
