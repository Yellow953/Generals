import { BD, PADS, TEAM } from './defs.js';

/* ---------------- materials & primitives ---------------- */
const MC = {};
function mat(c, o) {
  const k = c + '|' + (o ? JSON.stringify(o) : '');
  if (!MC[k])
    MC[k] = new THREE.MeshStandardMaterial(
      Object.assign({ color: c, roughness: 0.85, metalness: 0.06 }, o || {}),
    );
  return MC[k];
}
const GC = {};
function boxG(w, h, d) {
  const k = w + ',' + h + ',' + d;
  return GC[k] || (GC[k] = new THREE.BoxGeometry(w, h, d));
}
function box(w, h, d, c, x, y, z, p) {
  const m = new THREE.Mesh(boxG(w, h, d), mat(c));
  m.position.set(x || 0, (y || 0) + h / 2, z || 0);
  m.castShadow = m.receiveShadow = true;
  if (p) p.add(m);
  return m;
}
function cyl(rt, rb, h, c, x, y, z, p, seg) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), mat(c));
  m.position.set(x || 0, (y || 0) + h / 2, z || 0);
  m.castShadow = m.receiveShadow = true;
  if (p) p.add(m);
  return m;
}
const CONC = 0xa59d86,
  CONC2 = 0x8c8571,
  DARKC = 0x5f5a4c,
  GLASS = 0x2b3034;

function mkBuilding(type, team) {
  const T = TEAM[team],
    g = new THREE.Group(),
    d = BD[type];
  box(d.w, 3.5, d.d, CONC2, 0, -3, 0, g);
  if (type === 'hq') {
    box(9, 6, 8, CONC, -1.5, 0.5, 1.5, g);
    box(9.1, 0.7, 8.1, T.acc, -1.5, 5, 1.5, g);
    box(7, 0.6, 8.15, GLASS, -1.5, 2.2, 1.5, g);
    box(9.15, 0.6, 6, GLASS, -1.5, 3.6, 1.5, g);
    box(4.5, 10, 4.5, CONC2, 3.5, 0.5, -3.5, g);
    box(4.8, 0.6, 4.8, DARKC, 3.5, 10.5, -3.5, g);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(0xdcd7c8, { side: THREE.DoubleSide }),
    );
    dish.rotation.x = Math.PI + 0.7;
    dish.position.set(3.5, 12.6, -3.5);
    dish.castShadow = true;
    g.add(dish);
    cyl(0.07, 0.07, 5, 0x333333, 2.3, 11, -4.8, g, 6);
    cyl(0.07, 0.07, 3.5, 0x333333, 4.8, 11, -2.4, g, 6);
    box(2.6, 2.6, 0.3, 0x34373a, -1.5, 0.5, 5.6, g);
    box(3, 0.4, 0.4, T.acc, -1.5, 3.1, 5.7, g);
    cyl(0.1, 0.1, 9.5, 0xdddddd, 6, 0.5, 6, g, 6);
    box(2.6, 1.5, 0.08, T.acc, 7.35, 8.2, 6, g);
  } else if (type === 'power') {
    box(3.5, 3, 7, CONC, -2, 0.5, 0, g);
    box(3.6, 0.4, 7.1, T.acc, -2, 2.6, 0, g);
    cyl(1.5, 2.2, 6, 0xcfc8b3, 1.8, 0.5, -2, g);
    cyl(1.5, 2.2, 6, 0xcfc8b3, 1.8, 0.5, 2, g);
    const gm = mat(T.acc, { emissive: T.acc, emissiveIntensity: 0.9 });
    const g1 = cyl(1.25, 1.25, 0.15, T.acc, 1.8, 6.45, -2, g),
      g2 = cyl(1.25, 1.25, 0.15, T.acc, 1.8, 6.45, 2, g);
    g1.material = g2.material = gm;
    box(0.6, 0.6, 4, 0x777777, 0, 1.6, 0, g);
    g.userData.glow = gm;
  } else if (type === 'barracks') {
    box(8, 2.8, 5, 0x8a8466, 0, 0.5, -0.3, g);
    box(8.6, 0.5, 5.8, DARKC, 0, 3.3, -0.3, g);
    box(8.05, 0.4, 5.05, T.acc, 0, 2.3, -0.3, g);
    box(1.6, 2, 0.2, 0x2e3133, 0, 0.5, 2.25, g);
    for (let i = -3; i <= 3; i++) if (i !== 0) box(1.1, 0.6, 0.6, 0x9e916b, i * 1.15, 0.5, 3, g);
    for (let i = -3; i <= 3; i += 2) box(1.1, 0.6, 0.6, 0x9e916b, i * 1.15, 1.1, 3, g);
  } else if (type === 'factory') {
    box(11, 5, 8, CONC, 0, 0.5, -0.5, g);
    box(11.3, 0.6, 8.4, DARKC, 0, 5.5, -0.5, g);
    for (let i = -1; i <= 1; i++) {
      const r = box(3.4, 1.2, 8, 0x8e8878, i * 3.6, 5.8, -0.5, g);
      r.rotation.z = 0.25;
    }
    box(6, 4, 0.2, 0x3a3c3e, 0, 0.5, 3.55, g);
    box(6.4, 0.5, 0.3, T.acc, 0, 4.5, 3.6, g);
    for (let i = 0; i < 4; i++) box(6.02, 0.12, 0.22, 0x55585a, 0, 1.2 + i * 0.8, 3.57, g);
    cyl(0.5, 0.6, 3.5, DARKC, 4, 6, -3, g, 10);
  } else if (type === 'supply') {
    box(6, 3.5, 6, CONC, -1.8, 0.5, 0, g);
    box(6.3, 0.5, 6.3, DARKC, -1.8, 4, 0, g);
    box(6.05, 0.4, 6.05, T.acc, -1.8, 3, 0, g);
    box(2.4, 2.4, 0.2, 0x34373a, -1.8, 0.5, 3.05, g);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        box(1.2, 1.2, 1.2, (i + j) % 2 ? 0x8a6a3c : 0x6f5530, 2.6 + j * 1.35, 0.5, -2.4 + i * 1.6, g);
    box(1.2, 1.2, 1.2, T.acc, 3.2, 1.7, -0.8, g);
    box(1.2, 1.2, 1.2, 0x8a6a3c, 3.2, 1.7, 0.8, g);
  } else if (type === 'turret') {
    cyl(1.7, 2.0, 1.8, CONC2, 0, 0.5, 0, g, 12);
    const head = new THREE.Group();
    head.position.y = 2.3;
    g.add(head);
    box(2.2, 1.2, 2.4, 0x6b6b5a, 0, 0, -0.2, head);
    box(2.25, 0.25, 2.45, T.acc, 0, 1.0, -0.2, head);
    const b = cyl(0.15, 0.18, 3.2, 0x2e2f2a, 0, 0, 0, head, 8);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0.6, 2.2);
    g.userData.turret = head;
  } else if (type === 'airfield') {
    box(d.w - 0.4, 0.1, d.d - 0.4, 0x55594f, 0, 0.5, 0, g);
    box(25, 0.08, 6.4, 0x2c2f31, -1.5, 0.6, -4.2, g);
    for (let x = -12; x <= 9; x += 3) box(1.6, 0.04, 0.25, 0xe8e4d4, x, 0.69, -4.2, g);
    for (const z of [-7.15, -1.25]) box(25, 0.04, 0.18, 0xe8e4d4, -1.5, 0.69, z, g);
    for (let i = 0; i < 5; i++) box(0.25, 0.04, 1.2, 0xe8e4d4, -13.2, 0.69, -6.4 + i * 1.1, g);
    box(0.3, 0.04, 6.2, T.acc, 10.6, 0.69, -4.2, g);
    const lm = mat(T.acc, { emissive: T.acc, emissiveIntensity: 1 });
    for (let x = -13.5; x <= 10; x += 2.6)
      for (const z of [-7.6, -0.8]) {
        const l = box(0.22, 0.18, 0.22, T.acc, x, 0.6, z, g);
        l.material = lm;
      }
    g.userData.glow = lm;
    box(25, 0.06, 0.9, 0x3a3d3f, -1.5, 0.6, 1.2, g);
    for (const [px, pz] of PADS) {
      box(4.8, 0.06, 4.8, 0x3a3d3f, px, 0.6, pz, g);
      box(4.2, 0.04, 0.12, T.acc, px, 0.68, pz + 2.2, g);
      box(0.12, 0.04, 4.4, 0xe8e4d4, px, 0.68, pz, g);
    }
    box(3, 6, 3, CONC, 12.4, 0.5, -4.6, g);
    box(3.8, 1.6, 3.8, GLASS, 12.4, 6.5, -4.6, g);
    box(4.2, 0.35, 4.2, DARKC, 12.4, 8.1, -4.6, g);
    box(3.85, 0.3, 3.85, T.acc, 12.4, 6.2, -4.6, g);
    cyl(0.06, 0.06, 2.6, 0x333333, 13.4, 8.4, -5.4, g, 6);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), mat(0xdcd7c8));
    dome.position.set(11.6, 8.9, -3.9);
    dome.castShadow = true;
    g.add(dome);
    const hg = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 7, 16, 1, false, 0, Math.PI),
      mat(0x8e8878, { side: THREE.DoubleSide }),
    );
    hg.rotation.z = Math.PI / 2;
    hg.rotation.y = Math.PI / 2;
    hg.position.set(12.4, 0.6, 4.2);
    hg.castShadow = hg.receiveShadow = true;
    g.add(hg);
    box(4.2, 0.25, 0.3, T.acc, 12.4, 3.4, 4.2 - 3.5, g);
    box(5.8, 3, 0.2, 0x34373a, 12.4, 0.6, 0.8, g);
    box(1.4, 1, 1, 0x6b6b5a, -13.8, 0.6, 4.4, g);
    box(1.4, 1, 1, 0x6b6b5a, -13.8, 0.6, 6, g);
  } else if (type === 'dock') {
    box(d.w, 0.8, d.d, CONC2, 0, 0.1, 0, g);
    box(5.5, 3.2, 4.5, CONC, -3.6, 0.9, -2.4, g);
    box(5.6, 0.4, 4.6, T.acc, -3.6, 4.1, -2.4, g);
    box(4, 0.5, 3, GLASS, -3.6, 2.4, -0.1, g);
    for (const x of [-2.5, 0, 2.5]) box(0.5, 0.5, d.d - 1, DARKC, 4.6 + x * 0.2, 0.9, 0, g);
    const cr = new THREE.Group();
    cr.position.set(4.2, 0.9, 3.2);
    g.add(cr);
    box(0.6, 6.5, 0.6, 0x7b7b6c, 0, 0, 0, cr);
    box(0.5, 0.5, 6, 0x7b7b6c, 0, 6.2, 2.6, cr);
    box(0.3, 1.4, 0.3, T.acc, 0, 4.8, 5.4, cr);
    for (const x of [-5.8, 5.8]) for (const z of [-5, 5]) cyl(0.35, 0.35, 0.9, 0x44443a, x, 0.9, z, g, 8);
  } else if (type === 'sam') {
    cyl(1.6, 1.9, 1.2, CONC2, 0, 0.5, 0, g, 10);
    const head = new THREE.Group();
    head.position.y = 1.7;
    g.add(head);
    box(1.7, 0.6, 1.7, 0x6b6b5a, 0, 0, 0, head);
    box(1.75, 0.18, 1.75, T.acc, 0, 0.45, 0, head);
    const rack = new THREE.Group();
    rack.position.y = 0.9;
    rack.rotation.x = -0.5;
    head.add(rack);
    for (const i of [-0.4, 0.4])
      for (const j of [0, 0.5]) {
        const t = cyl(0.2, 0.2, 2.4, 0xd8d2bb, 0, 0, 0, rack, 8);
        t.rotation.x = Math.PI / 2;
        t.position.set(i, j, 0.3);
      }
    g.userData.turret = head;
  }
  return g;
}
function mkUnit(type, team) {
  const T = TEAM[team],
    g = new THREE.Group();
  if (type === 'tank' && TANK_MODEL) {
    const m = TANK_MODEL.clone();
    m.traverse(o => {
      if (o.isMesh) o.material = TANK_MAT[team];
    });
    g.add(m);
    box(1.9, 0.08, 0.45, T.acc, 0, TANK_TOP * 0.62, -2.0, g);
  } else if (type === 'tank') {
    box(3, 1, 4.4, T.body, 0, 0.45, 0, g);
    box(0.8, 1, 4.7, T.dark, -1.55, 0.05, 0, g);
    box(0.8, 1, 4.7, T.dark, 1.55, 0.05, 0, g);
    const tur = new THREE.Group();
    tur.position.y = 1.45;
    g.add(tur);
    box(2.1, 0.8, 2.3, T.body, 0, 0, -0.2, tur);
    box(2.15, 0.18, 2.35, T.acc, 0, 0.6, -0.2, tur);
    const b = cyl(0.14, 0.16, 3.2, T.dark, 0, 0, 0, tur, 8);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0.42, 2.4);
    g.userData.turret = tur;
  } else if (type === 'ranger') {
    box(0.5, 0.9, 0.35, T.dark, 0, 0, 0, g);
    box(0.65, 0.8, 0.45, T.body, 0, 0.9, 0, g);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mat(0xc99a70));
    h.position.y = 1.97;
    h.castShadow = true;
    g.add(h);
    const hel = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(T.acc),
    );
    hel.position.y = 2.0;
    g.add(hel);
    box(0.08, 0.12, 0.95, 0x222222, 0.3, 1.25, 0.35, g);
    g.scale.setScalar(1.25);
  } else if (type === 'humvee' || type === 'avenger') {
    box(2.2, 0.9, 3.6, T.body, 0, 0.55, 0, g);
    box(2.25, 0.15, 3.65, T.acc, 0, 1.2, 0, g);
    for (const x of [-1.1, 1.1])
      for (const z of [-1.2, 1.2]) {
        const w = cyl(0.5, 0.5, 0.45, 0x222222, 0, 0, 0, g, 10);
        w.rotation.z = Math.PI / 2;
        w.position.set(x, 0.5, z);
      }
    box(2, 0.75, 1.7, T.body, 0, 1.45, -0.3, g);
    box(2.05, 0.35, 1.2, GLASS, 0, 1.7, 0.0, g);
    const tur = new THREE.Group();
    tur.position.set(0, 2.2, -0.3);
    g.add(tur);
    if (type === 'humvee') {
      box(0.7, 0.45, 0.7, T.dark, 0, 0, 0, tur);
      box(0.14, 0.14, 1.3, 0x1e1e1e, 0, 0.2, 0.8, tur);
    } else {
      box(1.2, 0.5, 1, T.dark, 0, 0, 0, tur);
      for (const x of [-0.95, 0.95]) {
        box(0.65, 0.75, 1.3, 0xd8d2bb, x, 0.05, 0.15, tur);
        box(0.66, 0.15, 1.31, T.acc, x, 0.6, 0.15, tur);
      }
    }
    g.userData.turret = tur;
  } else if (type === 'artillery') {
    box(3.1, 1.1, 5, T.body, 0, 0.45, 0, g);
    box(0.8, 1, 5.2, T.dark, -1.6, 0.05, 0, g);
    box(0.8, 1, 5.2, T.dark, 1.6, 0.05, 0, g);
    const tur = new THREE.Group();
    tur.position.set(0, 1.55, -0.6);
    g.add(tur);
    box(2.6, 1.3, 2.8, T.body, 0, 0, 0, tur);
    box(2.65, 0.2, 2.85, T.acc, 0, 1.0, 0, tur);
    const piv = new THREE.Group();
    piv.position.set(0, 0.75, 1.3);
    piv.rotation.x = -0.35;
    tur.add(piv);
    const b = cyl(0.2, 0.24, 4.6, T.dark, 0, 0, 0, piv, 8);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0, 2.3);
    g.userData.turret = tur;
  } else if (type === 'missile') {
    box(0.5, 0.9, 0.35, T.dark, 0, 0, 0, g);
    box(0.65, 0.8, 0.45, T.body, 0, 0.9, 0, g);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mat(0xc99a70));
    h.position.y = 1.97;
    h.castShadow = true;
    g.add(h);
    const hel = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(T.acc),
    );
    hel.position.y = 2.0;
    g.add(hel);
    const tube = cyl(0.17, 0.17, 1.5, 0x4a4a3a, 0, 0, 0, g, 8);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0.38, 1.75, 0.1);
    g.scale.setScalar(1.25);
  } else if (type === 'heli') {
    box(1.4, 1.3, 3.6, T.body, 0, -0.7, 0.2, g);
    box(1.25, 0.7, 1.3, GLASS, 0, -0.2, 1.5, g);
    box(1.45, 0.2, 1.2, T.acc, 0, 0.3, -0.6, g);
    box(0.4, 0.4, 4, T.body, 0, -0.2, -3.5, g);
    box(0.15, 1.3, 0.8, T.body, 0, -0.2, -5.3, g);
    box(0.16, 0.25, 0.82, T.acc, 0, 0.85, -5.3, g);
    box(3.2, 0.15, 0.7, T.dark, 0, -0.45, 0, g);
    for (const x of [-1.5, 1.5]) {
      const pod = cyl(0.22, 0.22, 1.1, 0x2a2a2a, 0, 0, 0, g, 8);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(x, -0.55, 0.1);
    }
    cyl(0.12, 0.12, 0.6, 0x333333, 0, 0.6, 0, g, 6);
    const rotor = new THREE.Group();
    rotor.position.y = 1.25;
    g.add(rotor);
    box(8.5, 0.06, 0.35, 0x1e1e1e, 0, 0, 0, rotor);
    box(0.35, 0.06, 8.5, 0x1e1e1e, 0, 0, 0, rotor);
    const tr = new THREE.Group();
    tr.position.set(0.25, 0.4, -5.3);
    g.add(tr);
    box(0.06, 1.5, 0.22, 0x1e1e1e, 0, -0.75, 0, tr);
    g.userData.rotor = rotor;
    g.userData.trotor = tr;
  } else if (type === 'jet') {
    const c = 0x7d848c;
    const f = cyl(0.35, 0.5, 6.2, c, 0, 0, 0, g, 10);
    f.rotation.x = Math.PI / 2;
    f.position.set(0, 0, 0);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.4, 10), mat(c));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0, 3.8);
    nose.castShadow = true;
    g.add(nose);
    box(0.55, 0.35, 1.4, GLASS, 0, 0.3, 1.8, g);
    box(6.4, 0.12, 2, c, 0, -0.1, -0.4, g);
    for (const x of [-2.9, 2.9]) box(0.6, 0.14, 2, T.acc, x, -0.1, -0.4, g);
    box(2.8, 0.1, 0.9, c, 0, -0.05, -2.7, g);
    for (const x of [-0.55, 0.55]) {
      const fin = box(0.12, 1.2, 1, c, x, 0.1, -2.7, g);
      fin.rotation.z = x * 0.6;
    }
    box(0.62, 0.12, 1.2, T.acc, 0, 0.36, -0.2, g);
    g.scale.setScalar(0.82);
  } else if (type === 'destroyer' || type === 'cruiser' || type === 'transport') {
    const big = type === 'cruiser',
      tr = type === 'transport';
    const L = tr ? 11 : big ? 14 : 11,
      Wd = tr ? 4.6 : big ? 4.2 : 3.4;
    box(Wd, 1.5, L, tr ? 0x4d5a3c : 0x6f7a78, 0, -0.45, 0, g);
    box(Wd + 0.1, 0.25, L + 0.1, T.dark, 0, -0.45, 0, g);
    box(Wd - 0.6, 0.2, L - 0.4, 0x3a3f3e, 0, 1.05, 0, g);
    box(Wd * 0.7, 1.5, 3, 0x6f7a78, 0, -0.2, L / 2 + 0.6, g).rotation.x = 0;
    box(Wd, 0.2, 0.4, T.acc, 0, 1.28, L / 2 - 1, g);
    if (tr) {
      box(Wd - 1, 2.4, 2.6, 0x7b8274, 0, 1.2, -L / 2 + 2.2, g);
      box(Wd - 0.9, 0.5, 2.7, GLASS, 0, 2.7, -L / 2 + 2.2, g);
      box(Wd - 0.8, 0.3, 2.7, T.acc, 0, 3.6, -L / 2 + 2.2, g);
      for (const z of [-0.5, 1.8, 4])
        box(Wd - 1.2, 1.6, 2, [0x8a6a3b, 0x6b7a8f, 0x7a4b3b][(z * 2) & 1 ? 0 : 1], 0, 1.2, z, g);
    } else {
      box(Wd - 1, 2.2, 3.2, 0x7b8274, 0, 1.2, -1.2, g);
      box(Wd - 0.9, 0.5, 3.3, GLASS, 0, 2.5, -1.2, g);
      box(Wd - 0.8, 0.25, 3.3, T.acc, 0, 3.4, -1.2, g);
      cyl(0.12, 0.12, 3, 0x333333, 0, 3.6, -1.6, g, 6);
      const tur = new THREE.Group();
      tur.position.set(0, 1.15, big ? 4.2 : 3.4);
      g.add(tur);
      box(2, 0.9, 2.4, 0x6f7a78, 0, 0, 0, tur);
      box(2.05, 0.2, 2.45, T.acc, 0, 0.85, 0, tur);
      const n = big ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const b = cyl(0.17, 0.2, big ? 4.4 : 3.2, T.dark, (i - (n - 1) / 2) * 0.7, 0, 0, tur, 8);
        b.rotation.x = Math.PI / 2;
        b.position.set((i - (n - 1) / 2) * 0.7, 0.45, big ? 3.2 : 2.5);
      }
      g.userData.turret = tur;
      if (big) {
        const t2 = new THREE.Group();
        t2.position.set(0, 1.15, -4.8);
        g.add(t2);
        box(2, 0.8, 2.2, 0x6f7a78, 0, 0, 0, t2);
        box(2.05, 0.2, 2.25, T.acc, 0, 0.75, 0, t2);
      }
    }
  } else if (type === 'dozer') {
    box(2.6, 1.1, 3.4, T.body, 0, 0.45, -0.2, g);
    box(0.7, 0.9, 3.8, T.dark, -1.4, 0.05, -0.2, g);
    box(0.7, 0.9, 3.8, T.dark, 1.4, 0.05, -0.2, g);
    box(1.6, 1.2, 1.4, T.body, 0, 1.55, -0.8, g);
    box(1.65, 0.5, 1.0, GLASS, 0, 2.0, -0.6, g);
    box(2.65, 0.25, 3.45, T.acc, 0, 1.4, -0.2, g);
    box(3.4, 1.0, 0.35, T.dark, 0, 0.1, 2.1, g);
    box(0.25, 0.25, 1.2, 0x444444, -1, 0.6, 1.4, g);
    box(0.25, 0.25, 1.2, 0x444444, 1, 0.6, 1.4, g);
    cyl(0.12, 0.12, 1.1, 0x333333, 0.8, 1.6, -1.4, g, 6);
  }
  return g;
}
function mkPlane() {
  const g = new THREE.Group();
  const c = 0x7d8590;
  const f = cyl(0.55, 0.35, 9, c, 0, 0, 0, g, 10);
  f.rotation.x = Math.PI / 2;
  f.position.set(0, 0, 0);
  box(10, 0.2, 2.2, c, 0, -0.1, 0.3, g);
  box(3.8, 0.2, 1.2, c, 0, 0, -4, g);
  box(0.2, 1.8, 1.3, c, 0, 0, -4, g);
  box(0.5, 0.25, 1.2, 0xf5c518, 0, 0.3, -4.2, g);
  return g;
}
function ringFor(g, r, team) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(r, r + 0.28, 40),
    new THREE.MeshBasicMaterial({
      color: team === 0 ? 0x6bff6b : 0xff5040,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.18;
  m.visible = false;
  m.raycast = () => {};
  g.add(m);
  return m;
}

/* ---------------- generated 3D model (Higgsfield / Tripo) ---------------- */
let TANK_MODEL = null,
  TANK_TOP = 2.2;
const TANK_MAT = [];
function loadTank() {
  return new Promise(res => {
    if (!THREE.GLTFLoader) return res();
    (window.__TANK_GLB_B64
      ? Promise.resolve().then(() => {
          const bin = atob(window.__TANK_GLB_B64);
          const u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          return u8.buffer;
        })
      : fetch('assets/models/tank.glb').then(r => {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.arrayBuffer();
        })
    )
      .then(buf => {
        new THREE.GLTFLoader().parse(
          buf,
          '',
          gl => {
            const root = gl.scene;
            root.rotation.y = Math.PI / 2;
            const wrap = new THREE.Group();
            wrap.add(root);
            wrap.updateMatrixWorld(true);
            let b = new THREE.Box3().setFromObject(wrap),
              sz = b.getSize(new THREE.Vector3());
            const k = 5.2 / Math.max(sz.x, sz.z);
            root.scale.setScalar(k);
            wrap.updateMatrixWorld(true);
            b = new THREE.Box3().setFromObject(wrap);
            const c = b.getCenter(new THREE.Vector3());
            root.position.set(-c.x, -b.min.y, -c.z);
            wrap.updateMatrixWorld(true);
            TANK_TOP = b.max.y - b.min.y;
            let base = null;
            root.traverse(o => {
              if (o.isMesh) {
                o.castShadow = o.receiveShadow = true;
                base = base || o.material;
              }
            });
            for (const tint of [0xffffff, 0xe6b4ac]) {
              const m = base.clone();
              m.color = new THREE.Color(tint);
              m.metalness = 0.1;
              m.roughness = 0.7;
              m.emissive = new THREE.Color(0x1c1c14);
              TANK_MAT.push(m);
            }
            TANK_MODEL = wrap;
            res();
          },
          err => {
            console.warn('GLB parse failed', err);
            res();
          },
        );
      })
      .catch(e => {
        console.warn('tank.glb not loaded, using placeholder', e);
        res();
      });
  });
}

export { TANK_MODEL, box, boxG, loadTank, mat, mkBuilding, mkPlane, mkUnit, ringFor };
