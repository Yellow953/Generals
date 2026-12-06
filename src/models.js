import { BD, PADS, TEAM, UD } from './defs.js';
import { box, boxG, cyl, mat } from './mats.js';
import { factionId } from './factions.js';
import { bake } from './bake.js';
import { addDetails } from './details.js';
import { flagpole, styleBuilding, styleOf, styleUnit } from './styles.js';

const CONC = 0xa59d86,
  CONC2 = 0x8c8571,
  DARKC = 0x5f5a4c,
  GLASS = 0x2b3034;

/* Construction / demolition scaffolding: corner + edge poles, three rail levels, a walkway ring,
   cross braces and translucent netting. w/d are the building footprint, h the height to cover. */
function mkScaffold(w, d, h, team) {
  const g = new THREE.Group(),
    acc = TEAM[team].acc,
    PIPE = 0x9aa0a6,
    W = w + 1.6,
    D = d + 1.6,
    t = 0.14;
  const xs = [],
    zs = [];
  const nx = Math.max(1, Math.round(W / 4)),
    nz = Math.max(1, Math.round(D / 4));
  for (let i = 0; i <= nx; i++) xs.push(-W / 2 + (W * i) / nx);
  for (let i = 0; i <= nz; i++) zs.push(-D / 2 + (D * i) / nz);
  const posts = [];
  for (const x of xs) posts.push([x, -D / 2], [x, D / 2]);
  for (const z of zs.slice(1, -1)) posts.push([-W / 2, z], [W / 2, z]);
  for (const [x, z] of posts) cyl(t, t, h, PIPE, x, 0, z, g, 6);
  for (const f of [0.34, 0.67, 1]) {
    const y = h * f - t;
    box(W + t, t, t, f === 1 ? acc : PIPE, 0, y, -D / 2, g);
    box(W + t, t, t, f === 1 ? acc : PIPE, 0, y, D / 2, g);
    box(t, t, D + t, f === 1 ? acc : PIPE, -W / 2, y, 0, g);
    box(t, t, D + t, f === 1 ? acc : PIPE, W / 2, y, 0, g);
  }
  // walkway planks around the middle level
  const py = h * 0.5;
  box(W + 0.9, 0.16, 0.9, 0x8a6a3b, 0, py, -D / 2, g);
  box(W + 0.9, 0.16, 0.9, 0x8a6a3b, 0, py, D / 2, g);
  box(0.9, 0.16, D, 0x8a6a3b, -W / 2, py, 0, g);
  box(0.9, 0.16, D, 0x8a6a3b, W / 2, py, 0, g);
  // diagonal cross braces on each face
  const brace = (len, x, z, ry, rz) => {
    const b = box(len, t * 0.8, t * 0.8, PIPE, 0, 0, 0, g);
    b.position.set(x, h / 2, z);
    b.rotation.order = 'YZX';
    b.rotation.y = ry;
    b.rotation.z = rz;
  };
  const bl = (span, hh) => Math.hypot(span, hh);
  for (let i = 0; i < nx; i++) {
    const sp = W / nx,
      cx = xs[i] + sp / 2,
      a = Math.atan2(h, sp);
    brace(bl(sp, h), cx, -D / 2, 0, a * (i % 2 ? -1 : 1));
    brace(bl(sp, h), cx, D / 2, 0, a * (i % 2 ? 1 : -1));
  }
  for (let i = 0; i < nz; i++) {
    const sp = D / nz,
      cz = zs[i] + sp / 2,
      a = Math.atan2(h, sp);
    brace(bl(sp, h), -W / 2, cz, Math.PI / 2, a * (i % 2 ? -1 : 1));
    brace(bl(sp, h), W / 2, cz, Math.PI / 2, a * (i % 2 ? 1 : -1));
  }
  // netting (see-through so you can watch the building go up)
  const netM = new THREE.MeshBasicMaterial({ color: 0x3f6b46, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const net = (pw, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, h * 0.66), netM);
    m.position.set(x, h * 0.34 + h * 0.33, z);
    m.rotation.y = ry;
    g.add(m);
  };
  net(W, 0, -D / 2, 0);
  net(W, 0, D / 2, 0);
  net(D, -W / 2, 0, Math.PI / 2);
  net(D, W / 2, 0, Math.PI / 2);
  g.traverse(o => {
    if (o.isMesh) o.castShadow = false;
  });
  return g;
}

// The generated (textured) models take the country's paint as a tint on the texture.
const NMAT = {};
function nationMat(base, team) {
  const k = base.uuid + factionId(team);
  if (!NMAT[k]) {
    NMAT[k] = base.clone();
    NMAT[k].color.lerp(new THREE.Color(styleOf(team).body).multiplyScalar(1.5), 0.55);
  }
  return NMAT[k];
}
// Scale / tint for faction units (the team accent colour is left alone so ownership still reads).
function variant(g, d, team) {
  if (d.scale) g.scale.setScalar(d.scale);
  if (d.tint == null) return;
  const tc = new THREE.Color(d.tint);
  g.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.color) return;
    if (o.material.color.getHex() === TEAM[team].acc) return;
    o.material = o.material.clone();
    o.material.color.lerp(tc, 0.5);
  });
}
// Extra geometry that makes each faction building recognisable.
function decorate(type, g, T, d) {
  if (type === 'satellite') {
    cyl(0.25, 0.25, 4.5, 0x555a60, 0, 8, 0, g, 8);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe8e4d6, { side: THREE.DoubleSide }));
    dish.rotation.x = Math.PI + 0.9;
    dish.position.set(0, 13, 0);
    dish.castShadow = true;
    g.add(dish);
    box(0.5, 0.5, 2.4, T.acc, 0, 13.3, 1.2, g);
  } else if (type === 'bunker') {
    for (const [x, z, w, dd] of [[0, 2.6, 5.4, 0.8], [0, -2.6, 5.4, 0.8], [2.6, 0, 0.8, 4.4], [-2.6, 0, 0.8, 4.4]]) box(w, 1.1, dd, 0x8a7f5a, x, 0, z, g);
    box(5.6, 0.3, 5.6, 0x555b50, 0, 1.1, 0, g);
  } else if (type === 'autofab') {
    box(d.w - 1, 0.5, 1.1, 0xe0a020, 0, 8, 0, g);
    for (const x of [-d.w / 2 + 1, d.w / 2 - 1]) box(0.8, 4, 0.8, 0xe0a020, x, 5, 0, g);
    box(1.4, 1.2, 1.4, 0x333639, 1.5, 6.4, 0, g);
    box(d.w, 0.4, 0.5, T.acc, 0, 5.2, d.d / 2 + 0.05, g);
  } else if (type === 'trade') {
    box(3, 1.4, 3, 0xd0a53a, 0, 7.5, 0, g);
    box(2.2, 0.8, 2.2, 0xe6c35a, 0, 8.9, 0, g);
    cyl(0.1, 0.1, 5, 0xdddddd, d.w / 2 - 0.6, 7.5, d.d / 2 - 0.6, g, 6);
    box(2.2, 1.4, 0.08, 0x0055a4, d.w / 2 + 0.5, 11, d.d / 2 - 0.6, g);
    box(2.2, 1.4, 0.08, 0xffffff, d.w / 2 + 0.5, 11, d.d / 2 - 0.65, g);
  } else if (type === 'patriot') {
    for (const x of [-1.1, 1.1]) box(0.9, 0.9, 3, 0xd8d2bb, x, 3.4, 0, g);
    box(3, 0.4, 3.4, T.acc, 0, 2.9, 0, g);
  } else if (type === 'pillbox') {
    for (const [x, z, w, dd] of [[0, 2.5, 5, 0.7], [0, -2.5, 5, 0.7], [2.5, 0, 0.7, 4.2], [-2.5, 0, 0.7, 4.2]]) box(w, 0.9, dd, 0x8a7f5a, x, 0, z, g);
  } else if (type === 'railgun') {
    box(0.6, 0.6, 6, 0x3a4a5a, 0, 4.2, 2.2, g);
    box(1.4, 0.3, 6, 0x5a6a7a, 0, 3.8, 2.2, g);
    box(2.4, 0.3, 0.3, 0x40a0ff, 0, 4.9, 4.6, g);
  } else if (type === 'eiffel') {
    for (const [w, y, h] of [[2.8, 3.5, 3], [1.9, 6.4, 3], [1.1, 9.2, 3], [0.5, 12, 3]]) box(w, h, w, 0x4a4f58, 0, y, 0, g);
    box(1.6, 0.5, 1.6, T.acc, 0, 11.4, 0, g);
    cyl(0.08, 0.08, 3, 0xdddddd, 0, 15, 0, g, 6);
  } else if (type === 's300') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x6c7a5c));
    dome.position.set(0, 3.3, 0);
    g.add(dome);
    box(0.4, 2.6, 0.4, 0x333639, 1.9, 3.3, 1.9, g);
  } else if (type === 'quad') {
    for (const x of [-0.5, 0.5]) box(0.28, 0.28, 3, 0x2a2a2a, x, 4.2, 2.2, g);
    box(1.8, 0.4, 1.8, T.acc, 0, 3.6, 0, g);
  } else if (type === 'propaganda') {
    cyl(0.18, 0.18, 7, 0x444444, 0, 5, 0, g, 6);
    for (const a of [0, 1.57, 3.14, 4.71]) box(0.9, 0.7, 0.9, 0x2a2a2a, Math.cos(a) * 1.3, 10.3, Math.sin(a) * 1.3, g);
    box(3.2, 1.8, 0.08, 0xc82a1e, 1.7, 9.6, 0, g);
    box(0.5, 0.5, 0.1, 0xffde00, 0.8, 10.2, 0.06, g);
  }
}
function mkBuilding(type0, team) {
  const def = BD[type0],
    size = def.size,
    d = { ...def, w: def.w / size, d: def.d / size }, // the model is laid out unscaled, then enlarged
    type = d.model || type0, // faction buildings are drawn from a base model + decorations
    T = TEAM[team],
    g = new THREE.Group();
  box(d.w, 3.5, d.d, CONC2, 0, -3, 0, g);
  if (BLEND[type]) {
    addBlend(g, BLEND[type], team);
  } else if (type === 'hq') {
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
  } else if (type === 'derrick') {
    box(6.4, 0.5, 6.4, DARKC, 0, 0.5, 0, g);
    for (const x of [-1, 1])
      for (const z of [-0.9, 0.9]) {
        const leg = box(0.28, 4.4, 0.28, 0x4a4d50, x * 0.65, 0.9, z, g);
        leg.rotation.x = -z * 0.18;
      }
    const beam = new THREE.Group();
    beam.position.y = 5.2;
    g.add(beam);
    box(0.5, 0.5, 5.4, T.acc, 0, 0, 0, beam);
    box(0.8, 1.5, 0.8, 0x2e3133, 0, -0.8, 2.7, beam);
    box(1.1, 1.1, 0.9, 0x2e3133, 0, -0.5, -2.6, beam);
    cyl(0.12, 0.12, 3.4, 0x222222, 0, 1, 2.7, g, 6);
    cyl(1.1, 1.1, 2.6, 0x7d7466, -2.1, 0.9, -1.8, g, 14);
    cyl(1.15, 1.15, 0.3, T.acc, -2.1, 2.7, -1.8, g, 14);
    g.userData.beam = beam;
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
  } else if (type === 'howitzer') {
    cyl(2.5, 2.8, 0.7, CONC2, 0, 0.5, 0, g, 16);
    for (let a = 0; a < 6.28; a += 0.52) if (Math.abs(a - 1.57) > 0.6) box(0.9, 0.8, 0.5, 0x9e916b, Math.cos(a) * 2.6, 0.5, Math.sin(a) * 2.6, g).rotation.y = -a + Math.PI / 2;
    const head = new THREE.Group();
    head.position.y = 1.2;
    g.add(head);
    box(2.2, 1.1, 2, 0x6b6b5a, 0, 0, -0.4, head);
    box(2.25, 0.2, 2.05, T.acc, 0, 1.1, -0.4, head);
    const piv = new THREE.Group();
    piv.position.set(0, 0.8, 0.5);
    piv.rotation.x = -0.55;
    head.add(piv);
    const b = cyl(0.22, 0.3, 5, 0x2e2f2a, 0, 0, 0, piv, 10);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0, 2.5);
    for (let i = 0; i < 4; i++) cyl(0.18, 0.18, 0.9, 0xc9a23a, -2 + i * 0.45, 0.5, -1.9, g, 8);
    g.userData.turret = head;
  } else if (type === 'silo') {
    // hardened launch pad: blast ring, opened hatch, missile and control bunker
    box(9.4, 0.5, 9.4, CONC, 0, 0.5, 0, g);
    cyl(2.6, 2.9, 1.4, CONC2, 0.8, 1, -0.8, g, 20);
    cyl(2.1, 2.1, 0.12, 0x151515, 0.8, 2.4, -0.8, g, 20);
    for (let a = 0; a < 6.28; a += 0.785) box(0.5, 0.2, 0.5, 0xf0c020, 0.8 + Math.cos(a) * 2.4, 2.4, -0.8 + Math.sin(a) * 2.4, g);
    cyl(0.85, 0.85, 5, 0xdad7cc, 0.8, 1.6, -0.8, g, 16);
    cyl(0, 0.85, 1.8, 0xc0281e, 0.8, 6.6, -0.8, g, 16);
    cyl(0.87, 0.87, 0.35, T.acc, 0.8, 5.4, -0.8, g, 16);
    for (const x of [-3.9, -3.4]) box(0.18, 6.5, 0.18, 0x7b7b6c, x, 1, -3, g);
    for (let y = 2; y < 7.5; y += 1.1) box(0.7, 0.12, 0.12, 0x7b7b6c, -3.65, y, -3, g);
    box(2.6, 0.14, 0.3, 0x7b7b6c, -2.4, 6.2, -2.8, g);
    box(3.6, 2, 2.6, CONC, -2.4, 1, 2.7, g);
    box(3.8, 0.35, 2.8, DARKC, -2.4, 3, 2.7, g);
    box(2.4, 0.5, 0.1, GLASS, -2.4, 2.1, 4.05, g);
    box(3.65, 0.25, 2.65, T.acc, -2.4, 2.65, 2.7, g);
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
  } else if (type === 'tech') {
    // research lab: glass-fronted block, rooftop dome + antenna array
    box(8, 5, 6.5, CONC, -0.8, 0.5, 0.3, g);
    box(8.1, 0.5, 6.6, T.acc, -0.8, 4.4, 0.3, g);
    box(6.2, 0.7, 0.2, GLASS, -0.8, 1.6, 3.65, g);
    box(6.2, 0.7, 0.2, GLASS, -0.8, 3.0, 3.65, g);
    box(3, 3.6, 3.4, CONC2, 3.6, 0.5, -1.6, g);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x9fc8d8, { transparent: true, opacity: 0.85, emissive: 0x16323d }));
    dome.position.set(-0.8, 5.0, 0.3);
    dome.castShadow = true;
    g.add(dome);
    cyl(0.15, 0.15, 2.4, 0x333333, 3.6, 4.1, -1.6, g, 6);
    box(2.2, 0.14, 0.14, 0x333333, 3.6, 6.2, -1.6, g);
    box(0.14, 0.14, 2.2, 0x333333, 3.6, 5.8, -1.6, g);
    const gm = mat(T.acc, { emissive: T.acc, emissiveIntensity: 0.9 });
    const ring = cyl(2.1, 2.1, 0.12, T.acc, -0.8, 4.95, 0.3, g, 24);
    ring.material = gm;
    g.userData.glow = gm;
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
  if (BLEND[type]) flagpole(g, d, team);
  else {
    addDetails(g, type, d);
    styleBuilding(g, type, d, team);
  }
  if (d.model) decorate(type0, g, T, d);
  const body = new THREE.Group();
  body.add(...g.children);
  body.scale.setScalar(size);
  g.add(body);
  return bake(g);
}function mkUnit(type0, team) {
  const ud = UD[type0],
    type = ud.model || type0, // faction units reuse a base model, scaled and tinted
    T = TEAM[team],
    g = new THREE.Group();
  if (BLEND[type]) {
    addBlend(g, BLEND[type], team);
  } else if (UMODEL[type]) {
    // generated infantry model (Tripo): per-team tint + a team-coloured pack so ownership reads from above
    const U = UMODEL[type],
      m = U.model.clone();
    m.traverse(o => {
      if (o.isMesh) o.material = nationMat(U.mats[team], team);
    });
    g.add(m);
    box(0.62, 0.5, 0.26, T.acc, 0, U.h * 0.42, -0.36, g);
    cyl(0.6, 0.6, 0.06, T.acc, 0, 0, 0, g, 16); // team-coloured disc under the feet: readable from the RTS camera
  } else if (type === 'tank' && TANK_MODEL) {
    const m = TANK_MODEL.clone();
    m.traverse(o => {
      if (o.isMesh) o.material = nationMat(TANK_MAT[team], team);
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
  } else if (type === 'towed') {
    // field gun: two wheels, split trails, gun shield, long barrel and a crewman
    for (const x of [-1.25, 1.25]) {
      const w = cyl(0.65, 0.65, 0.4, 0x222222, 0, 0, 0, g, 14);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.65, 0);
    }
    box(2.2, 0.3, 0.4, T.dark, 0, 0.55, 0, g);
    for (const s of [-1, 1]) {
      const leg = box(0.25, 0.25, 3.4, T.body, s * 0.85, 0.3, -1.7, g);
      leg.rotation.y = -s * 0.3;
      box(0.5, 0.35, 0.25, T.dark, s * 1.35, 0.1, -3.3, g);
    }
    box(2.1, 1.1, 0.14, T.body, 0, 0.8, 0.45, g);
    box(2.15, 0.16, 0.18, T.acc, 0, 1.85, 0.45, g);
    const piv = new THREE.Group();
    piv.position.set(0, 1.25, 0);
    piv.rotation.x = -0.28;
    g.add(piv);
    const b = cyl(0.15, 0.22, 4.4, T.dark, 0, 0, 0, piv, 10);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0, 1.9);
    box(0.4, 0.4, 0.45, T.dark, 0, -0.2, 4.1, piv);
    box(0.45, 0.8, 0.35, T.body, -0.9, 0.5, -0.9, g);
    cyl(0.22, 0.22, 0.35, T.dark, -0.9, 1.3, -0.9, g, 8);
  } else if (type === 'lrsam') {
    // 8-wheel launcher truck with national missile canisters
    box(2.3, 0.6, 6.4, T.body, 0, 0.7, 0, g);
    for (const x of [-1.2, 1.2])
      for (const z of [-2.4, -1.1, 1, 2.3]) {
        const w = cyl(0.55, 0.55, 0.45, 0x222222, 0, 0, 0, g, 12);
        w.rotation.z = Math.PI / 2;
        w.position.set(x, 0.55, z);
      }
    box(2.3, 1.3, 1.5, T.body, 0, 1.3, 2.4, g);
    box(2.35, 0.5, 0.9, GLASS, 0, 1.85, 2.75, g);
    for (const x of [-1.17, 1.17]) box(0.06, 0.18, 6.45, T.acc, x, 1.1, 0, g);
    const tur = new THREE.Group();
    tur.position.set(0, 1.35, -1.2);
    g.add(tur);
    box(2, 0.35, 2.2, T.dark, 0, 0, 0, tur);
    const rack = new THREE.Group();
    rack.position.y = 0.35;
    tur.add(rack);
    const nat = factionId(team);
    if (nat === 'russia' || nat === 'china') {
      // S-400 / HQ-9: four big upright tubes
      for (const x of [-0.5, 0.5])
        for (const z of [-0.5, 0.5]) {
          cyl(0.45, 0.45, 4.2, 0x6d7458, x, 0, z, rack, 12);
          cyl(0.47, 0.47, 0.25, T.acc, x, 3.9, z, rack, 12);
        }
      rack.rotation.x = -0.08;
    } else {
      // box canisters raised at an angle (2 × 2 or 4 × 2)
      const n = nat === 'usa' ? 2 : 4;
      for (let i = 0; i < n; i++)
        for (const y of [0, 0.7]) {
          const x = (i - (n - 1) / 2) * (2 / n);
          box(1.8 / n, 0.6, 3.4, 0xb9b39a, x, y, 0, rack);
          box(1.8 / n + 0.02, 0.62, 0.2, T.acc, x, y - 0.01, 1.5, rack);
        }
      rack.rotation.x = -0.75;
      rack.position.y = 1.3;
    }
    g.userData.turret = tur;
  } else if (type === 'mrls') {
    // truck with a raised box of rocket tubes
    box(2.3, 0.6, 5.6, T.body, 0, 0.7, 0, g);
    for (const x of [-1.2, 1.2])
      for (const z of [-1.9, -0.6, 1.9]) {
        const w = cyl(0.55, 0.55, 0.45, 0x222222, 0, 0, 0, g, 12);
        w.rotation.z = Math.PI / 2;
        w.position.set(x, 0.55, z);
      }
    box(2.3, 1.3, 1.5, T.body, 0, 1.3, 2, g);
    box(2.35, 0.5, 0.9, GLASS, 0, 1.85, 2.35, g);
    for (const x of [-1.17, 1.17]) box(0.06, 0.18, 5.65, T.acc, x, 1.1, 0, g);
    const tur = new THREE.Group();
    tur.position.set(0, 1.35, -1.2);
    g.add(tur);
    box(1.6, 0.4, 1.6, T.dark, 0, 0, 0, tur);
    const rack = new THREE.Group();
    rack.position.y = 0.9;
    rack.rotation.x = -0.4;
    tur.add(rack);
    box(2.3, 1.1, 3, T.body, 0, 0, 0, rack);
    box(2.35, 0.14, 3.05, T.acc, 0, 1.1, 0, rack);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const t = cyl(0.2, 0.2, 0.12, 0x151515, 0, 0, 0, rack, 8);
        t.rotation.x = Math.PI / 2;
        t.position.set(-0.78 + i * 0.52, 0.3 + j * 0.5, 1.52);
      }
    g.userData.turret = tur;
  } else if (type === 'bomber') {
    // four-engined heavy bomber with swept wings
    const c = 0x6f767d;
    const f = cyl(0.8, 0.8, 9, c, 0, 0, 0, g, 12);
    f.rotation.x = Math.PI / 2;
    f.position.set(0, 0, 0);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), mat(c));
    nose.position.z = 4.5;
    nose.scale.z = 1.6;
    nose.castShadow = true;
    g.add(nose);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.4, 12), mat(c));
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -5.7;
    g.add(tail);
    box(1, 0.4, 0.9, GLASS, 0, 0.45, 4.2, g);
    for (const s of [-1, 1]) {
      const w = box(6.5, 0.18, 2.2, c, s * 3.4, 0, -0.3, g);
      w.rotation.y = s * 0.35;
      for (const x of [2.2, 4.2]) {
        const eng = cyl(0.36, 0.36, 1.8, 0x3a3f44, 0, 0, 0, g, 10);
        eng.rotation.x = Math.PI / 2;
        eng.position.set(s * x, -0.45, 0.8 - x * 0.36);
      }
      box(1, 0.2, 1.3, T.acc, s * 6.3, 0.02, -1.5, g);
      box(2.6, 0.12, 1, c, s * 1.6, 0.05, -5, g);
    }
    box(0.16, 2.4, 1.5, c, 0, 0.4, -5.1, g);
    box(0.18, 0.6, 1.52, T.acc, 0, 2.2, -5.1, g);
    g.scale.setScalar(0.85);
  } else if (type === 'drone') {
    box(0.6, 0.5, 3.4, 0x9aa0a8, 0, -0.2, 0, g);
    box(7, 0.1, 0.8, 0x9aa0a8, 0, 0, 0.1, g);
    for (const x of [-3.2, 3.2]) box(0.6, 0.12, 0.82, T.acc, x, 0, 0.1, g);
    for (const x of [-0.7, 0.7]) {
      const fin = box(0.1, 0.9, 0.6, 0x9aa0a8, x * 0.6, 0.1, -1.7, g);
      fin.rotation.z = -x;
    }
    cyl(0.28, 0.28, 0.4, GLASS, 0, -0.6, 1.3, g, 10);
    for (const x of [-1.6, 1.6]) box(0.18, 0.18, 1, 0x2a2a2a, x, -0.28, 0.2, g);
    const tr = new THREE.Group();
    tr.position.set(0, 0.05, -1.8);
    g.add(tr);
    box(0.08, 1.2, 0.14, 0x1e1e1e, 0, -0.6, 0, tr);
    g.userData.trotor = tr;
  } else if (type === 'jet' || type === 'fighter') {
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
  } else if (type === 'battleship') {
    const L = 19,
      Wd = 5;
    box(Wd, 1.8, L, 0x66716f, 0, -0.5, 0, g);
    box(Wd + 0.1, 0.3, L + 0.1, T.dark, 0, -0.5, 0, g);
    box(Wd - 0.5, 0.2, L - 0.4, 0x3a3f3e, 0, 1.3, 0, g);
    box(Wd * 0.75, 1.8, 4, 0x66716f, 0, -0.3, L / 2 + 1.1, g);
    box(Wd, 0.2, 0.4, T.acc, 0, 1.52, L / 2 - 1, g);
    // superstructure
    box(2.6, 2.6, 3.4, 0x7b8274, 0, 1.4, -1.5, g);
    box(2.7, 0.55, 3.5, GLASS, 0, 3.0, -1.5, g);
    box(2.2, 1.2, 2.4, 0x7b8274, 0, 3.55, -1.5, g);
    box(2.3, 0.25, 2.5, T.acc, 0, 4.7, -1.5, g);
    cyl(0.12, 0.12, 3.6, 0x333333, 0, 4.9, -1.8, g, 6);
    cyl(0.7, 0.8, 2.2, 0x55595a, 0, 1.4, -4.4, g, 10);
    // forward turrets: two superfiring mounts rotate together around their midpoint
    const tur = new THREE.Group();
    tur.position.set(0, 1.4, 5.2);
    g.add(tur);
    for (const [z, y] of [[1.7, 0], [-1.7, 0.5]]) {
      box(2.5, 1, 2.8, 0x66716f, 0, y, z, tur);
      box(2.55, 0.2, 2.85, T.acc, 0, y + 0.95, z, tur);
      for (const x of [-0.6, 0, 0.6]) {
        const b = cyl(0.17, 0.2, 4.6, T.dark, 0, 0, 0, tur, 8);
        b.rotation.x = Math.PI / 2;
        b.position.set(x, y + 0.5, z + 3.4);
      }
    }
    g.userData.turret = tur;
    // rear turret (fixed)
    box(2.5, 1, 2.8, 0x66716f, 0, 1.4, -7.2, g);
    box(2.55, 0.2, 2.85, T.acc, 0, 2.35, -7.2, g);
    for (const x of [-0.6, 0.6]) {
      const b = cyl(0.17, 0.2, 4.2, T.dark, x, 0, 0, g, 8);
      b.rotation.x = -Math.PI / 2;
      b.position.set(x, 1.9, -9.2);
    }
    g.scale.setScalar(0.95);
  } else if (type === 'carrier') {
    const L = 28,
      Wd = 6.4;
    box(Wd, 2.2, L, 0x66716f, 0, -0.7, 0, g);
    box(Wd + 0.1, 0.3, L + 0.1, T.dark, 0, -0.7, 0, g);
    box(Wd * 0.7, 2.2, 3.6, 0x66716f, 0, -0.5, L / 2 + 1, g);
    // flight deck (overhangs the hull)
    box(10.2, 0.4, L + 2, 0x3a3f3e, 0, 1.5, 1, g);
    box(0.3, 0.05, L - 4, 0xe8e2c8, 0, 1.92, 1, g);
    for (let z = -10; z <= 12; z += 4) box(0.3, 0.05, 1.6, T.acc, -2.2, 1.92, z, g);
    box(10.3, 0.15, 0.4, T.acc, 0, 1.95, L / 2 + 1.6, g);
    // island
    box(2.2, 4.4, 4.2, 0x7b8274, 4.2, 1.9, -3.5, g);
    box(2.3, 0.6, 4.3, GLASS, 4.2, 5.2, -3.5, g);
    box(2.2, 0.3, 4.2, T.acc, 4.2, 6.2, -3.5, g);
    cyl(0.1, 0.1, 3.2, 0x333333, 4.2, 6.4, -2.5, g, 6);
    box(2.4, 0.15, 0.15, 0x333333, 4.2, 8.6, -2.5, g);
    // flak battery (rotates, anti-air)
    const tur = new THREE.Group();
    tur.position.set(-4.4, 1.4, 9);
    g.add(tur);
    box(1.4, 0.7, 1.4, 0x66716f, 0, 0, 0, tur);
    box(1.45, 0.15, 1.45, T.acc, 0, 0.65, 0, tur);
    for (const x of [-0.35, 0.35]) {
      const b = cyl(0.12, 0.14, 2, T.dark, 0, 0, 0, tur, 6);
      b.rotation.x = Math.PI / 2 - 0.5;
      b.position.set(x, 0.9, 0.9);
    }
    g.userData.turret = tur;
    g.scale.setScalar(0.95);
  } else if (type === 'submarine') {
    const hull = cyl(1.05, 1.05, 11, 0x2f3b45, 0, 0, 0, g, 12);
    hull.rotation.x = Math.PI / 2;
    hull.position.set(0, 0, 0);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 8), mat(0x2f3b45));
    nose.position.set(0, 0, 5.5);
    nose.scale.z = 1.4;
    nose.castShadow = true;
    g.add(nose);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.4, 12), mat(0x2f3b45));
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0, -6.6);
    tail.castShadow = true;
    g.add(tail);
    box(0.9, 1.5, 2.6, 0x3a4853, 0, 0.5, 0.8, g);
    box(0.95, 0.2, 2.7, T.acc, 0, 1.85, 0.8, g);
    cyl(0.06, 0.06, 1.4, 0x222222, 0, 1.9, 1.2, g, 6);
    box(0.1, 1.9, 1.1, 0x3a4853, 0, -0.9, -6.3, g);
    box(3.4, 0.1, 0.9, 0x3a4853, 0, 0, -6.2, g);
    box(2.2, 0.1, 0.7, 0x3a4853, 0, 0, 3.6, g);
    box(2.1, 0.12, 0.35, T.acc, 0, 1.0, -2.6, g);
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
  } else if (type === 'truck') {
    box(1.7, 0.4, 4.8, T.dark, 0, 0.55, 0, g);
    box(2.1, 1.5, 1.5, T.body, 0, 0.8, 1.7, g);
    box(2.15, 0.5, 0.9, GLASS, 0, 1.6, 2.02, g);
    box(2.15, 0.16, 1.55, T.acc, 0, 2.3, 1.7, g);
    box(2.2, 0.18, 3, T.body, 0, 0.95, -0.9, g);
    for (const x of [-1.05, 1.05])
      for (const z of [-1.8, -0.5, 1.7]) {
        const w = cyl(0.52, 0.52, 0.45, 0x222222, 0, 0, 0, g, 10);
        w.rotation.z = Math.PI / 2;
        w.position.set(x, 0.52, z);
      }
    const crate = new THREE.Group(),
      barrels = new THREE.Group();
    box(2, 1.45, 2.7, 0x8a6a3c, 0, 1.13, -0.9, crate);
    box(2.05, 0.2, 2.75, T.acc, 0, 1.9, -0.9, crate);
    for (const x of [-0.5, 0.5]) for (const z of [-1.8, -0.9, 0]) cyl(0.42, 0.42, 1.2, 0x1d1f22, x, 1.13, z, barrels, 10);
    crate.visible = barrels.visible = false;
    g.add(crate, barrels);
    g.userData.crate = crate;
    g.userData.barrels = barrels;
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
  if (!BLEND[type]) styleUnit(g, type, team, UMODEL[type] && UMODEL[type].h);
  variant(g, ud, team);
  return bake(g);
}function mkPlane() {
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

/* ---- Blender models (tools/blender/<type>.py → assets/models/<type>.glb) ----
   Material names pick the colour (paint follows the country), and a baked greyscale texture adds
   shading, dust and wear. A node called like an animated part (turret, …) is wired to userData.
   They are modelled after the real vehicle, so the box-model national kit (styleUnit) is not added. */
const BLEND = {};
const BLEND_FILES = { humvee: 'humvee', tank: 'abrams', power: 'power' }; // model → GLB name (tank.glb is the tank fallback)
const BMAT = {
  paint: (T, S) => [S.body, 0.78, 0.08],
  dark: (T, S) => [S.dark, 0.8, 0.1],
  accent: T => [T.acc, 0.7, 0.05],
  glass: () => [0x2c3a44, 0.12, 0.55],
  tyre: () => [0x262626, 0.95, 0],
  metal: () => [0x4a4c49, 0.5, 0.45],
  lamp: () => [0xdfe6ea, 0.2, 0.3],
  amber: () => [0xd9861f, 0.35, 0.1],
  // buildings
  concrete: () => [0xbcb6a6, 0.92, 0],
  wall: (T, S) => [S.wall, 0.85, 0.04],
  roof: (T, S) => [S.roof, 0.6, 0.3],
  trim: (T, S) => [S.trim, 0.7, 0.2],
  red: () => [0xa83a2c, 0.8, 0.05],
  white: () => [0xdedbd0, 0.8, 0.05],
  glow: T => [T.acc, 0.5, 0],
};
const BCACHE = {};
function blendMat(name, map, team) {
  const [color, roughness, metalness] = BMAT[name](TEAM[team], styleOf(team)),
    k = name + color + (map ? map.uuid : '');
  if (!BCACHE[k]) {
    BCACHE[k] = new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
    if (name === 'glow') BCACHE[k].emissive.setHex(color);
  }
  return BCACHE[k];
}
function addBlend(g, src, team) {
  const m = src.clone();
  m.traverse(o => {
    if (!o.isMesh) return;
    const name = o.material.name;
    o.material = blendMat(name, o.material.map, team);
    if (name === 'glow') g.userData.glow = o.material; // pulsed by updBuilding
    o.castShadow = o.receiveShadow = true;
  });
  g.add(...m.children);
  const tur = g.getObjectByName('turret');
  if (tur) g.userData.turret = tur;
}
function prepBlend(scene) {
  scene.traverse(o => {
    const map = o.isMesh && o.material.map;
    if (map) {
      map.encoding = THREE.LinearEncoding; // the texture is a multiplier, not a colour
      map.anisotropy = 4;
    }
  });
  return scene;
}
function glbBuffer(type) {
  const b64 = window.__GLB_B64 && window.__GLB_B64[type];
  if (b64) return Promise.resolve(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
  return fetch('assets/models/' + type + '.glb').then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.arrayBuffer();
  });
}
function loadBlenderModels() {
  if (!THREE.GLTFLoader) return Promise.resolve();
  return Promise.all(
    Object.entries(BLEND_FILES).map(([type, file]) =>
      glbBuffer(file)
        .then(buf => new Promise((ok, fail) => new THREE.GLTFLoader().parse(buf, '', gl => ok((BLEND[type] = prepBlend(gl.scene))), fail)))
        .catch(e => console.warn(type + '.glb not loaded, using placeholder', e)),
    ),
  );
}

/* ---- generated infantry (assets/models/<type>.glb), same pipeline as the tank ---- */
const UMODEL = {};
const UMODEL_SPEC = {
  ranger: { height: 2.7, rotY: -Math.PI / 2 }, // the Tripo soldiers face +X, the game's forward is +Z
  missile: { height: 2.7, rotY: -Math.PI / 2 },
};
function loadUnitModels() {
  if (!THREE.GLTFLoader) return Promise.resolve();
  return Promise.all(
    Object.entries(UMODEL_SPEC).map(([type, s]) => {
      return glbBuffer(type)
        .then(
          buf =>
            new Promise(ok =>
              new THREE.GLTFLoader().parse(
                buf,
                '',
                gl => {
                  const root = gl.scene,
                    wrap = new THREE.Group();
                  root.rotation.y = s.rotY;
                  wrap.add(root);
                  wrap.updateMatrixWorld(true);
                  let bb = new THREE.Box3().setFromObject(wrap);
                  root.scale.setScalar(s.height / (bb.max.y - bb.min.y));
                  wrap.updateMatrixWorld(true);
                  bb = new THREE.Box3().setFromObject(wrap);
                  const c = bb.getCenter(new THREE.Vector3());
                  root.position.set(-c.x, -bb.min.y, -c.z);
                  let base = null;
                  root.traverse(o => {
                    if (o.isMesh) {
                      o.castShadow = o.receiveShadow = true;
                      base = base || o.material;
                    }
                  });
                  const mats = [0xffffff, 0xe09a90].map(tint => {
                    const m = base.clone();
                    m.color = new THREE.Color(tint);
                    m.metalness = 0.05;
                    m.roughness = 0.8;
                    m.emissive = new THREE.Color(0x1c1c14);
                    return m;
                  });
                  UMODEL[type] = { model: wrap, mats, h: s.height };
                  ok();
                },
                err => {
                  console.warn(type + '.glb parse failed', err);
                  ok();
                },
              ),
            ),
        )
        .catch(e => console.warn(type + '.glb not loaded, using placeholder', e));
    }),
  );
}
export { mkScaffold, loadBlenderModels, loadUnitModels, TANK_MODEL, box, boxG, loadTank, mat, mkBuilding, mkPlane, mkUnit, ringFor };
