import { ED, LAND_R, MAP, MK, PD, clamp } from './defs.js';
import { applyFog } from './fogmat.js';
import { renderer, scene } from './scene.js';
import { box, mat } from './models.js';

/* ---------------- terrain ---------------- */
function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SR = mulberry(1337);
const VN = 64,
  VG = new Float32Array(VN * VN);
for (let i = 0; i < VG.length; i++) VG[i] = SR();
function vnoise(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    xf = x - xi,
    yf = y - yi,
    sm = t => t * t * (3 - 2 * t);
  const g = (a, b) => VG[(((a % VN) + VN) % VN) + (((b % VN) + VN) % VN) * VN];
  const u = sm(xf),
    v = sm(yf);
  return (
    (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) +
    (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v
  );
}
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax,
    vz = bz - az;
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
function polyDist(P, x, z) {
  let m = 1e9;
  for (let i = 0; i < P.length - 1; i++) {
    const d = segDist(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
    if (d < m) m = d;
  }
  return m;
}
const rivAt = t => [t * MAP, t * MAP + 18 * MK * Math.sin(t * 3.2)];
const RIV = [];
for (let t = -1.2; t <= 1.201; t += 0.008) RIV.push(rivAt(t));
const ROAD = [
  [-70 + PD[0], 70 + PD[1]],
  [-25 * MK, 55 * MK],
  [25 * MK, -55 * MK],
  [70 + ED[0], -70 + ED[1]],
];
const ROADPTS = [];
for (let i = 0; i <= 120; i++) {
  const t = i / 120,
    u = 1 - t;
  ROADPTS.push(
    [0, 1].map(
      k =>
        u * u * u * ROAD[0][k] +
        3 * u * u * t * ROAD[1][k] +
        3 * u * t * t * ROAD[2][k] +
        t * t * t * ROAD[3][k],
    ),
  );
}
const BASES = [
  [-68 + PD[0], 66 + PD[1], 50], // same size as the enemy zone, so the map can be played from either corner
  [66 + ED[0], -66 + ED[1], 50],
];
// Crossings: three bridges and four shallow fords along the river
const FORDS = [-0.8, -0.3, 0.3, 0.8].map(t => {
  const p = rivAt(t);
  return [p[0], p[1], 10];
});
const BRS = [-0.55, 0, 0.55].map(t => {
  const p = rivAt(t),
    dz = MAP + 18 * MK * 3.2 * Math.cos(3.2 * t);
  return { x: p[0], z: p[1], len: 36, w: 10, ang: Math.atan2(dz, -MAP) };
});
function onBridge(x, z) {
  for (const BR of BRS) {
    const dx = x - BR.x,
      dz = z - BR.z;
    if (dx * dx + dz * dz > 400) continue;
    const c = Math.cos(BR.ang),
      s2 = Math.sin(BR.ang);
    const lx = dx * c - dz * s2,
      lz = dx * s2 + dz * c;
    if (Math.abs(lx) < BR.w / 2 && Math.abs(lz) < BR.len / 2) return true;
  }
  return false;
}
const coastE = (x, z) =>
  LAND_R - Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(z), 4), 0.25) + 8 * (vnoise(x / 26 + 3, z / 26 + 7) - 0.5);
const ROCKS = [];
for (const [x, z] of [
  [-25, -55],
  [-84, 8],
  [8, 84],
  [55, 14],
  [-40, 26],
  [34, -22],
  [-62, -32],
  [44, 62],
  [86, 22],
  [-22, 96],
  [-95, -60],
  [62, 95],
].concat(
  Array.from({ length: 90 }, () => [(SR() * 2 - 1) * (MAP - 12), (SR() * 2 - 1) * (MAP - 12)]),
).map(([x, z], i) => (i < 12 ? [x * MK, z * MK] : [x, z]))) {
  const r = 5 + SR() * 3.5;
  if (coastE(x, z) < 22) continue;
  if (polyDist(RIV, x, z) < r + 12 || polyDist(ROADPTS, x, z) < r + 10) continue;
  if (BASES.some(b => Math.hypot(x - b[0], z - b[1]) < b[2] + r + 2)) continue;
  ROCKS.push([x, z, r]);
}
const HN = 2 * MAP + 1,
  TH = new Float32Array(HN * HN),
  WH = new Float32Array(HN * HN),
  RDG = new Float32Array(HN * HN),
  RDR = new Float32Array(HN * HN);
for (let j = 0; j < HN; j++)
  for (let i = 0; i < HN; i++) {
    const x = -MAP + i,
      z = -MAP + j,
      k = j * HN + i;
    let h =
      Math.max(0, vnoise(x / 38 + 5, z / 38 + 9) * 0.72 + vnoise(x / 15 + 2, z / 15) * 0.28 - 0.42) * 11;
    for (const b of BASES) h *= smoothstep(b[2], b[2] + 18, Math.hypot(x - b[0], z - b[1]));
    const rd = polyDist(ROADPTS, x, z);
    RDR[k] = rd;
    h *= smoothstep(5, 15, rd);
    for (const [rx, rz, r] of ROCKS) {
      const d = Math.hypot(x - rx, z - rz);
      if (d < r * 1.5) h += 3.2 * (1 - d / (r * 1.5));
    }
    const rv = polyDist(RIV, x, z);
    RDG[k] = rv;
    h *= smoothstep(5, 16, rv);
    let bed = -2.6;
    for (const [fx, fz, fr] of FORDS) {
      const fk = smoothstep(fr * 0.55, fr, Math.hypot(x - fx, z - fz));
      bed = Math.max(bed, -1.0 * (1 - fk) + bed * fk);
    }
    const kr = 1 - smoothstep(5, 10, rv);
    h = h * (1 - kr) + bed * kr;
    const cs = smoothstep(-8, 10, coastE(x, z));
    h = h * cs - 3.6 * (1 - cs);
    TH[k] = h;
    WH[k] = onBridge(x, z) ? Math.max(h, 0.35) : h;
  }
function sampleG(A, x, z) {
  const fx = clamp(x + MAP, 0, HN - 1.001),
    fz = clamp(z + MAP, 0, HN - 1.001);
  const i = Math.floor(fx),
    j = Math.floor(fz),
    u = fx - i,
    v = fz - j,
    k = j * HN + i;
  return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + HN] * (1 - u) + A[k + HN + 1] * u) * v;
}
const groundH = (x, z) => sampleG(WH, x, z);
const isRock = (x, z) => ROCKS.some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r * 0.95);

const TEX = 4096;
const w2t = v => ((v + MAP) / (2 * MAP)) * TEX;
function groundCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = TEX;
  const g = c.getContext('2d');
  g.fillStyle = '#55633a';
  g.fillRect(0, 0, TEX, TEX);
  const cols = ['#6f6c45', '#46582f', '#7c7550', '#5b6b3c', '#3e4f2b', '#837a52'];
  for (let i = 0; i < 8600; i++) {
    g.globalAlpha = 0.1 + Math.random() * 0.14;
    g.fillStyle = cols[i % cols.length];
    const r = 8 + Math.random() * 90;
    g.beginPath();
    g.ellipse(
      Math.random() * TEX,
      Math.random() * TEX,
      r,
      r * (0.5 + Math.random() * 0.6),
      Math.random() * 3,
      0,
      7,
    );
    g.fill();
  }
  const R = w2t(38) - w2t(0);
  for (const [x, z] of [
    [-68 + PD[0], 66 + PD[1]],
    [64 + ED[0], -62 + ED[1]],
  ]) {
    const gr = g.createRadialGradient(w2t(x), w2t(z), 10, w2t(x), w2t(z), R);
    gr.addColorStop(0, 'rgba(152,140,100,0.9)');
    gr.addColorStop(1, 'rgba(152,140,100,0)');
    g.globalAlpha = 1;
    g.fillStyle = gr;
    g.beginPath();
    g.arc(w2t(x), w2t(z), R, 0, 7);
    g.fill();
  }
  // terrain overlay: river bed, banks, rocks, high ground, road
  const O = 1536,
    oc = document.createElement('canvas');
  oc.width = oc.height = O;
  const og = oc.getContext('2d'),
    od = og.createImageData(O, O);
  for (let py = 0; py < O; py++)
    for (let px = 0; px < O; px++) {
      const x = -MAP + ((px + 0.5) / O) * 2 * MAP,
        z = -MAP + ((py + 0.5) / O) * 2 * MAP,
        rv = sampleG(RDG, x, z),
        rd = sampleG(RDR, x, z),
        h = sampleG(TH, x, z);
      let r = 0,
        gg = 0,
        b = 0,
        a = 0;
      if (rv < 9) {
        r = 96;
        gg = 84;
        b = 58;
        a = 0.95;
      } else if (rv < 13.5) {
        r = 170;
        gg = 156;
        b = 108;
        a = 0.75 * (1 - (rv - 9) / 4.5);
      }
      if (rd < 5.5) {
        const k = rd < 3.8 ? 0.75 : 0.75 * (1 - (rd - 3.8) / 1.7);
        if (k > a) {
          r = 143;
          gg = 130;
          b = 87;
          a = k;
        }
      }
      for (const [rx, rz, rr] of ROCKS) {
        if (Math.abs(x - rx) > rr * 1.5 || Math.abs(z - rz) > rr * 1.5) continue;
        const d = Math.hypot(x - rx, z - rz);
        if (d < rr * 1.5) {
          const k = 0.85 * (1 - smoothstep(rr * 0.7, rr * 1.5, d));
          if (k > a) {
            r = 120;
            gg = 114;
            b = 102;
            a = k;
          }
        }
      }
      const ce = coastE(x, z);
      if (ce < 13 && h > -1.5 && a < 0.8) {
        const k = Math.min(0.9, (13 - ce) / 8);
        if (k > a) {
          r = 190;
          gg = 174;
          b = 124;
          a = k;
        }
      }
      if (h > 1.2 && a < 0.3) {
        const k = Math.min(0.35, (h - 1.2) * 0.12);
        r = 104;
        gg = 110;
        b = 66;
        a = Math.max(a, k);
      }
      const q = (py * O + px) * 4;
      od.data[q] = r;
      od.data[q + 1] = gg;
      od.data[q + 2] = b;
      od.data[q + 3] = a * 255;
    }
  og.putImageData(od, 0, 0);
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = true;
  g.drawImage(oc, 0, 0, TEX, TEX);
  const id = g.getImageData(0, 0, TEX, TEX),
    a = id.data;
  for (let i = 0; i < a.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    a[i] += n;
    a[i + 1] += n;
    a[i + 2] += n * 0.8;
  }
  g.putImageData(id, 0, 0);
  return c;
}
const gc = groundCanvas();
const gtex = new THREE.CanvasTexture(gc);
gtex.anisotropy = renderer.capabilities.getMaxAnisotropy();
const gGeo = new THREE.PlaneGeometry(2 * MAP, 2 * MAP, 2 * MAP, 2 * MAP);
gGeo.rotateX(-Math.PI / 2);
{
  const gp = gGeo.attributes.position;
  for (let k = 0; k < gp.count; k++) gp.setY(k, sampleG(TH, gp.getX(k), gp.getZ(k)));
  gGeo.computeVertexNormals();
}
const ground = new THREE.Mesh(gGeo, applyFog(new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 })));
ground.receiveShadow = true;
scene.add(ground);
{
  // seabed under the open ocean
  const sb = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    applyFog(new THREE.MeshStandardMaterial({ color: 0x1b4656, roughness: 1 })),
  );
  sb.rotation.x = -Math.PI / 2;
  sb.position.set(0, -4.2, 0);
  scene.add(sb);
}
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(4000, 4000),
  applyFog(
    new THREE.MeshStandardMaterial({
      color: 0x2f6a80,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82,
    }),
  ),
);
water.rotation.x = -Math.PI / 2;
water.position.y = -0.6;
scene.add(water);
for (const BR of BRS) {
  const g = new THREE.Group();
  g.position.set(BR.x, 0, BR.z);
  g.rotation.y = BR.ang;
  box(BR.w, 0.55, BR.len, 0x8c8473, 0, -0.2, 0, g);
  box(BR.w - 2.4, 0.04, BR.len, 0x55564f, 0, 0.35, 0, g);
  for (let z = -BR.len / 2 + 2; z < BR.len / 2; z += 4) box(0.3, 0.04, 1.8, 0xe8e4d4, 0, 0.39, z, g);
  for (const x of [-BR.w / 2 + 0.2, BR.w / 2 - 0.2]) {
    box(0.35, 0.9, BR.len, 0x6d675a, x, 0.35, 0, g);
    for (let z = -BR.len / 2; z <= BR.len / 2; z += 6) box(0.55, 1.3, 0.55, 0x7d776a, x, 0.35, z, g);
  }
  for (const z of [-9, 0, 9]) for (const x of [-3, 3]) box(1.4, 3.2, 1.4, 0x7d776a, x, -3.4, z, g);
  scene.add(g);
}
(function rocks() {
  let n = 0;
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const I = new THREE.InstancedMesh(
    geo,
    applyFog(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true })),
    1400,
  );
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    p = new THREE.Vector3(),
    c = new THREE.Color(),
    eu = new THREE.Euler();
  for (const [rx, rz, r] of ROCKS) {
    const cnt = Math.round(r * 2.4);
    for (let i = 0; i < cnt && n < 1400; i++) {
      const a = SR() * 6.28,
        d = Math.sqrt(SR()) * r * 0.95,
        x = rx + Math.cos(a) * d,
        z = rz + Math.sin(a) * d;
      const s0 = 1.2 + SR() * 2.2 * (1 - (d / r) * 0.5);
      eu.set(SR() * 3, SR() * 3, SR() * 3);
      q.setFromEuler(eu);
      sc.set(s0, s0 * (0.6 + SR() * 0.6), s0 * (0.8 + SR() * 0.4));
      p.set(x, sampleG(TH, x, z) - 0.4, z);
      m4.compose(p, q, sc);
      I.setMatrixAt(n, m4);
      c.setHSL(0.09, 0.08, 0.34 + SR() * 0.14);
      I.setColorAt(n, c);
      n++;
    }
  }
  I.count = n;
  I.castShadow = I.receiveShadow = true;
  scene.add(I);
})();
const miniBg = document.createElement('canvas');
miniBg.width = miniBg.height = 152;
{
  const mg = miniBg.getContext('2d'),
    md = mg.createImageData(152, 152);
  for (let py = 0; py < 152; py++)
    for (let px = 0; px < 152; px++) {
      const x = -MAP + ((px + 0.5) / 152) * 2 * MAP,
        z = -MAP + ((py + 0.5) / 152) * 2 * MAP,
        h = sampleG(TH, x, z);
      let c;
      if (onBridge(x, z)) c = [140, 132, 115];
      else if (h < -0.75) c = [47, 106, 128];
      else if (h < -0.3) c = [86, 120, 120];
      else if (isRock(x, z)) c = [125, 119, 108];
      else if (sampleG(RDR, x, z) < 4) c = [143, 130, 87];
      else {
        const k = Math.min(1, h / 5);
        c = [79 + k * 40, 95 + k * 28, 52 + k * 20];
      }
      const q = (py * 152 + px) * 4;
      md.data[q] = c[0];
      md.data[q + 1] = c[1];
      md.data[q + 2] = c[2];
      md.data[q + 3] = 255;
    }
  mg.putImageData(md, 0, 0);
}

(function trees() {
  const N = 3000,
    trunkG = new THREE.CylinderGeometry(0.25, 0.35, 1.6, 6);
  trunkG.translate(0, 0.8, 0);
  const crownG = new THREE.ConeGeometry(1.8, 4.6, 7);
  crownG.translate(0, 3.7, 0);
  const tI = new THREE.InstancedMesh(trunkG, applyFog(new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.85 })), N),
    cI = new THREE.InstancedMesh(
      crownG,
      applyFog(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })),
      N,
    );
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    p = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    col = new THREE.Color();
  let i = 0;
  for (let c = 0; c < 650 && i < N; c++) {
    const cx = (SR() * 2 - 1) * (MAP - 8),
      cz = (SR() * 2 - 1) * (MAP - 8);
    if (BASES.some(b => Math.hypot(cx - b[0], cz - b[1]) < b[2])) continue;
    const n = 4 + Math.floor(SR() * 9);
    for (let k = 0; k < n && i < N; k++) {
      const x = cx + (SR() * 2 - 1) * 9,
        z = cz + (SR() * 2 - 1) * 9;
      if (Math.abs(x) > MAP - 3 || Math.abs(z) > MAP - 3) continue;
      if (
        sampleG(RDG, x, z) < 13 ||
        sampleG(RDR, x, z) < 7 ||
        isRock(x, z) ||
        coastE(x, z) < 14 ||
        BASES.some(b => Math.hypot(x - b[0], z - b[1]) < b[2] - 4)
      )
        continue;
      const sc = 0.7 + SR() * 0.8;
      q.setFromAxisAngle(up, SR() * 6);
      s.set(sc, sc * (0.8 + SR() * 0.5), sc);
      p.set(x, sampleG(TH, x, z) - 0.1, z);
      m4.compose(p, q, s);
      tI.setMatrixAt(i, m4);
      cI.setMatrixAt(i, m4);
      col.setHSL(0.26 + SR() * 0.05, 0.32, 0.18 + SR() * 0.08);
      cI.setColorAt(i, col);
      i++;
    }
  }
  tI.count = cI.count = i;
  tI.castShadow = cI.castShadow = true;
  scene.add(tI, cI);
})();

export { groundH, isRock, miniBg, onBridge };
