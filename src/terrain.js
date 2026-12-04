import { MAP, MK, clamp } from './defs.js';
import { applyFog } from './fogmat.js';
import { renderer, scene } from './scene.js';
import { box, mat } from './models.js';
import { MAPS } from './maps.js';

/* ---------------- terrain ----------------
   buildTerrain(mapDef) (re)generates everything a map needs: heightfields, ground texture, water, bridges,
   rocks, trees, mountain ridges and the minimap background. Other modules read the live bindings below
   (groundH, isRock, onBridge, miniBg) so a rebuild is picked up immediately; pathfinding.initGrids() must
   run after it. */
function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
// Distance to a polyline for every height-grid point. Only the neighbourhood of each segment is visited;
// farther points read DCAP, which is beyond every threshold that uses these grids.
const DCAP = 24;
function polyDistGrid(out, P) {
  out.fill(DCAP);
  for (let s = 0; s < P.length - 1; s++) {
    const [ax, az] = P[s],
      [bx, bz] = P[s + 1];
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - DCAP + MAP)),
      i1 = Math.min(HN - 1, Math.ceil(Math.max(ax, bx) + DCAP + MAP)),
      j0 = Math.max(0, Math.floor(Math.min(az, bz) - DCAP + MAP)),
      j1 = Math.min(HN - 1, Math.ceil(Math.max(az, bz) + DCAP + MAP));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = segDist(i - MAP, j - MAP, ax, az, bx, bz),
          k = j * HN + i;
        if (d < out[k]) out[k] = d;
      }
  }
}
// rocks bucketed by area (each bucket lists, in order, the rocks reaching within 1.5 r of it)
const BK = 20,
  BKN = Math.ceil((2 * MAP) / BK) + 1,
  NONE = [];
let rockB = [];
const bkI = v => clamp(Math.floor((v + MAP) / BK), 0, BKN - 1);
const rocksAt = (x, z) => rockB[bkI(z) * BKN + bkI(x)] || NONE;
function bucketRocks() {
  rockB = [];
  for (const rk of ROCKS) {
    const [x, z, r] = rk,
      R = r * 1.5;
    for (let j = bkI(z - R); j <= bkI(z + R); j++) for (let i = bkI(x - R); i <= bkI(x + R); i++) (rockB[j * BKN + i] || (rockB[j * BKN + i] = [])).push(rk);
  }
}
function polyDist(P, x, z) {
  let m = 1e9;
  for (let i = 0; i < P.length - 1; i++) {
    const d = segDist(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
    if (d < m) m = d;
  }
  return m;
}
const HN = 2 * MAP + 1;
const TH = new Float32Array(HN * HN), // visual height
  WH = new Float32Array(HN * HN), // walkable height (bridge deck raised)
  RDG = new Float32Array(HN * HN), // distance to water (river centreline / lake)
  RDR = new Float32Array(HN * HN), // distance to the road
  RGH = new Float32Array(HN * HN), // mountain ridge height
  CE = new Float32Array(HN * HN); // distance to the shore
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

// live state of the current map
let ROCKS = [],
  BRS = [],
  VG = new Float32Array(1),
  VN = 64,
  curMap = null,
  tGroup = null,
  coastE = () => 99;
const miniBg = document.createElement('canvas');
miniBg.width = miniBg.height = 152;
const groundH = (x, z) => sampleG(WH, x, z);
// rocks and mountain ridges block movement
const isRock = (x, z) => sampleG(RGH, x, z) > 6 || rocksAt(x, z).some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r * 0.95);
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

const TEX = 4096;
const w2t = v => ((v + MAP) / (2 * MAP)) * TEX;

let grain = null;
function grainTile() {
  if (grain) return grain;
  grain = document.createElement('canvas');
  grain.width = grain.height = 512;
  const g = grain.getContext('2d'),
    d = g.createImageData(512, 512);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = n > 0 ? 255 : 0;
    d.data[i + 3] = Math.abs(n) * 2; // black/white at low alpha ≈ ±11 levels on mid tones
  }
  g.putImageData(d, 0, 0);
  return grain;
}
// The ground is split into tiles so the camera and the shadow pass only draw what they can see.
const TILE = 60;
function groundTiles(material) {
  const group = new THREE.Group(),
    V = TILE + 1,
    index = [];
  for (let j = 0; j < TILE; j++)
    for (let i = 0; i < TILE; i++) {
      const a = j * V + i,
        b = a + V;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const IA = new THREE.BufferAttribute(new Uint16Array(index), 1);
  const H = (i, j) => TH[clamp(j, 0, HN - 1) * HN + clamp(i, 0, HN - 1)];
  for (let tj = 0; tj < HN - 1; tj += TILE)
    for (let ti = 0; ti < HN - 1; ti += TILE) {
      const pos = new Float32Array(V * V * 3),
        nor = new Float32Array(V * V * 3),
        uv = new Float32Array(V * V * 2);
      for (let j = 0; j < V; j++)
        for (let i = 0; i < V; i++) {
          const gi = ti + i,
            gj = tj + j,
            k = j * V + i,
            nx = H(gi - 1, gj) - H(gi + 1, gj),
            nz = H(gi, gj - 1) - H(gi, gj + 1),
            l = Math.hypot(nx, 2, nz);
          pos.set([gi - MAP, H(gi, gj), gj - MAP], k * 3);
          nor.set([nx / l, 2 / l, nz / l], k * 3);
          uv.set([gi / (HN - 1), 1 - gj / (HN - 1)], k * 2);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(IA);
      const m = new THREE.Mesh(geo, material);
      m.receiveShadow = true;
      group.add(m);
    }
  return group;
}

function buildTerrain(def) {
  def = def || MAPS[0];
  curMap = def;
  const P = def.palette;
  if (tGroup) {
    scene.remove(tGroup);
    tGroup.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material.map) o.material.map.dispose();
    });
  }
  tGroup = new THREE.Group();
  const SR = mulberry(def.seed);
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
      (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v
    );
  }
  coastE = (x, z) => def.land(x, z, vnoise);

  // river, road, bases, crossings
  const RIV = [];
  if (def.river) for (let t = -1.2; t <= 1.201; t += 0.008) RIV.push(def.river(t));
  const ROADPTS = [];
  if (def.road.bezier) {
    const R = def.road.bezier;
    for (let i = 0; i <= 120; i++) {
      const t = i / 120,
        u = 1 - t;
      ROADPTS.push([0, 1].map(k => u * u * u * R[0][k] + 3 * u * u * t * R[1][k] + 3 * u * t * t * R[2][k] + t * t * t * R[3][k]));
    }
  } else {
    // polyline, rounded with two Chaikin passes
    let pts = def.road.poly;
    for (let it = 0; it < 2; it++) {
      const q = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i],
          b = pts[i + 1];
        q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      q.push(pts[pts.length - 1]);
      pts = q;
    }
    for (const p of pts) ROADPTS.push(p);
  }
  const BASES = def.starts.map(st => [st.x, st.z, 60]); // flat, buildable ground around each start
  const FORDS = (def.fords || []).map(t => {
    const p = def.river(t);
    return [p[0], p[1], 10];
  });
  BRS = (def.bridges || []).map(t => {
    const p = def.river(t),
      q = def.river(t + 0.001),
      p0 = def.river(t - 0.001);
    return { x: p[0], z: p[1], len: 36, w: 10, ang: Math.atan2(q[1] - p0[1], -(q[0] - p0[0])) };
  });
  const LAKES = def.lakes || [];
  const RIDGES = def.ridges || [];
  const ridgeD = (x, z) => {
    let m = 1e9;
    for (const [ax, az, bx, bz] of RIDGES) m = Math.min(m, segDist(x, z, ax, az, bx, bz));
    return m;
  };
  const waterD = (x, z, m = RIV.length ? polyDist(RIV, x, z) : 1e9) => {
    for (const [lx, lz, r] of LAKES) m = Math.min(m, Math.hypot(x - lx, z - lz) - r);
    return m;
  };

  // rocks (same RNG order as the original map so River Crossing is unchanged)
  ROCKS = [];
  const R = def.rocks;
  for (const [x, z] of []
    .concat(R.fixed)
    .concat(Array.from({ length: R.random }, () => [(SR() * 2 - 1) * (MAP - 12), (SR() * 2 - 1) * (MAP - 12)]))
    .map(([x, z], i) => (i < R.scaled ? [x * MK, z * MK] : [x, z]))) {
    const r = 5 + SR() * 3.5;
    if (coastE(x, z) < 22) continue;
    if (RIV.length && polyDist(RIV, x, z) < r + 12) continue;
    if (waterD(x, z) < r + 12 || polyDist(ROADPTS, x, z) < r + 10) continue;
    if (ridgeD(x, z) < 30) continue;
    if (BASES.some(b => Math.hypot(x - b[0], z - b[1]) < b[2] + r + 2)) continue;
    ROCKS.push([x, z, r]);
  }

  bucketRocks();

  // heightfields
  polyDistGrid(RDR, ROADPTS);
  polyDistGrid(RDG, RIV); // river only; lakes are added below
  for (let j = 0; j < HN; j++)
    for (let i = 0; i < HN; i++) {
      const x = -MAP + i,
        z = -MAP + j,
        k = j * HN + i;
      let h =
        Math.max(0, vnoise(x / 38 + 5, z / 38 + 9) * 0.72 + vnoise(x / 15 + 2, z / 15) * 0.28 - def.hills.bias) *
        def.hills.amp;
      for (const b of BASES) h *= smoothstep(b[2], b[2] + 18, Math.hypot(x - b[0], z - b[1]));
      const rd = RDR[k];
      h *= smoothstep(5, 15, rd);
      for (const [rx, rz, r] of rocksAt(x, z)) {
        const d = Math.hypot(x - rx, z - rz);
        if (d < r * 1.5) h += 3.2 * (1 - d / (r * 1.5));
      }
      // mountain ridges: tall, noisy walls (never over the road or the bases)
      let rh = 0;
      if (RIDGES.length) {
        for (const [ax, az, bx, bz, w, hh, steep] of RIDGES) {
          if (x < Math.min(ax, bx) - w || x > Math.max(ax, bx) + w || z < Math.min(az, bz) - w || z > Math.max(az, bz) + w) continue;
          const d = segDist(x, z, ax, az, bx, bz);
          if (d < w)
            rh = Math.max(
              rh,
              steep
                ? hh * (1 - smoothstep(w * 0.75, w, d)) * (0.92 + 0.16 * vnoise(x / 7 + 11, z / 7 + 3)) // mesa: flat top, steep sides
                : hh * (1 - smoothstep(w * 0.35, w, d)) * (0.7 + 0.6 * vnoise(x / 9 + 11, z / 9 + 3)),
            );
        }
        rh *= smoothstep(6, 14, rd); // the road always stays open
        for (const b of BASES) rh *= smoothstep(b[2] - 10, b[2] + 8, Math.hypot(x - b[0], z - b[1]));
        h = Math.max(h, rh);
      }
      RGH[k] = rh;
      const rv = waterD(x, z, RDG[k]);
      RDG[k] = rv;
      h *= smoothstep(5, 16, rv);
      let bed = -2.6;
      for (const [fx, fz, fr] of FORDS) {
        const fk = smoothstep(fr * 0.55, fr, Math.hypot(x - fx, z - fz));
        bed = Math.max(bed, -1.0 * (1 - fk) + bed * fk);
      }
      const kr = 1 - smoothstep(5, 10, rv);
      h = h * (1 - kr) + bed * kr;
      CE[k] = coastE(x, z);
      const cs = smoothstep(-8, 10, CE[k]);
      h = h * cs - 3.6 * (1 - cs);
      TH[k] = h;
      WH[k] = onBridge(x, z) ? Math.max(h, 0.35) : h;
    }

  // ground texture
  const c = document.createElement('canvas');
  c.width = c.height = TEX;
  const g = c.getContext('2d');
  g.fillStyle = P.ground;
  g.fillRect(0, 0, TEX, TEX);
  for (let i = 0; i < 8600; i++) {
    g.globalAlpha = 0.1 + Math.random() * 0.14;
    g.fillStyle = P.blobs[i % P.blobs.length];
    const r = 8 + Math.random() * 90;
    g.beginPath();
    g.ellipse(Math.random() * TEX, Math.random() * TEX, r, r * (0.5 + Math.random() * 0.6), Math.random() * 3, 0, 7);
    g.fill();
  }
  const RB = w2t(38) - w2t(0);
  for (const { x, z } of def.starts) {
    const gr = g.createRadialGradient(w2t(x), w2t(z), 10, w2t(x), w2t(z), RB);
    gr.addColorStop(0, `rgba(${P.baseDirt},0.9)`);
    gr.addColorStop(1, `rgba(${P.baseDirt},0)`);
    g.globalAlpha = 1;
    g.fillStyle = gr;
    g.beginPath();
    g.arc(w2t(x), w2t(z), RB, 0, 7);
    g.fill();
  }
  const O = 1024,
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
        h = sampleG(TH, x, z),
        rg = sampleG(RGH, x, z);
      let r = 0,
        gg = 0,
        b = 0,
        a = 0;
      if (rv < 9) {
        [r, gg, b] = P.bed;
        a = 0.95;
      } else if (rv < 13.5) {
        [r, gg, b] = P.bank;
        a = 0.75 * (1 - (rv - 9) / 4.5);
      }
      if (rd < 5.5) {
        const k = rd < 3.8 ? 0.75 : 0.75 * (1 - (rd - 3.8) / 1.7);
        if (k > a) {
          [r, gg, b] = P.road;
          a = k;
        }
      }
      for (const [rx, rz, rr] of rocksAt(x, z)) {
        if (Math.abs(x - rx) > rr * 1.5 || Math.abs(z - rz) > rr * 1.5) continue;
        const d = Math.hypot(x - rx, z - rz);
        if (d < rr * 1.5) {
          const k = 0.85 * (1 - smoothstep(rr * 0.7, rr * 1.5, d));
          if (k > a) {
            [r, gg, b] = P.rock;
            a = k;
          }
        }
      }
      if (rg > 1) {
        // mountain: bare rock on the slopes, snow-white caps
        if (P.cap && rg > 15) [r, gg, b] = P.cap;
        else [r, gg, b] = P.rock;
        a = Math.max(a, Math.min(0.95, rg * 0.2));
      }
      const ce = sampleG(CE, x, z);
      if (ce < 13 && h > -1.5 && a < 0.8) {
        const k = Math.min(0.9, (13 - ce) / 8);
        if (k > a) {
          [r, gg, b] = P.coast;
          a = k;
        }
      }
      if (h > 1.2 && a < 0.3) {
        const k = Math.min(0.35, (h - 1.2) * 0.12);
        [r, gg, b] = P.high;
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
  g.fillStyle = g.createPattern(grainTile(), 'repeat');
  g.fillRect(0, 0, TEX, TEX);
  const gtex = new THREE.CanvasTexture(c);
  gtex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tGroup.add(groundTiles(applyFog(new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 }))));
  const sb = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    applyFog(new THREE.MeshStandardMaterial({ color: P.seabed, roughness: 1 })),
  );
  sb.rotation.x = -Math.PI / 2;
  sb.position.set(0, -4.2, 0);
  tGroup.add(sb);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    applyFog(
      new THREE.MeshStandardMaterial({ color: P.water, roughness: 0.15, metalness: 0.25, transparent: true, opacity: 0.82 }),
    ),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.6;
  tGroup.add(water);

  for (const BR of BRS) {
    const bg = new THREE.Group();
    bg.position.set(BR.x, 0, BR.z);
    bg.rotation.y = BR.ang;
    box(BR.w, 0.55, BR.len, 0x8c8473, 0, -0.2, 0, bg);
    box(BR.w - 2.4, 0.04, BR.len, 0x55564f, 0, 0.35, 0, bg);
    for (let z = -BR.len / 2 + 2; z < BR.len / 2; z += 4) box(0.3, 0.04, 1.8, 0xe8e4d4, 0, 0.39, z, bg);
    for (const x of [-BR.w / 2 + 0.2, BR.w / 2 - 0.2]) {
      box(0.35, 0.9, BR.len, 0x6d675a, x, 0.35, 0, bg);
      for (let z = -BR.len / 2; z <= BR.len / 2; z += 6) box(0.55, 1.3, 0.55, 0x7d776a, x, 0.35, z, bg);
    }
    for (const z of [-9, 0, 9]) for (const x of [-3, 3]) box(1.4, 3.2, 1.4, 0x7d776a, x, -3.4, z, bg);
    tGroup.add(bg);
  }

  // rocks
  {
    let n = 0;
    const I = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 0),
      applyFog(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true })),
      1400,
    );
    const m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      sc = new THREE.Vector3(),
      p = new THREE.Vector3(),
      col = new THREE.Color(),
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
        col.setHSL(P.rockHSL[0], P.rockHSL[1], P.rockHSL[2] + SR() * 0.14);
        I.setColorAt(n, col);
        n++;
      }
    }
    I.count = n;
    I.castShadow = I.receiveShadow = true;
    tGroup.add(I);
  }

  // minimap background
  {
    const mg = miniBg.getContext('2d'),
      md = mg.createImageData(152, 152);
    for (let py = 0; py < 152; py++)
      for (let px = 0; px < 152; px++) {
        const x = -MAP + ((px + 0.5) / 152) * 2 * MAP,
          z = -MAP + ((py + 0.5) / 152) * 2 * MAP,
          h = sampleG(TH, x, z);
        let cc;
        if (onBridge(x, z)) cc = [140, 132, 115];
        else if (h < -0.75) cc = [47, 106, 128];
        else if (h < -0.3) cc = [86, 120, 120];
        else if (sampleG(RGH, x, z) > 6) cc = P.cap && sampleG(RGH, x, z) > 15 ? P.cap : P.rock.map(v => v * 0.9);
        else if (isRock(x, z)) cc = [125, 119, 108];
        else if (sampleG(RDR, x, z) < 4) cc = [143, 130, 87];
        else {
          const k = Math.min(1, h / 5);
          cc = P.miniLow.map((v, i) => v + k * (P.miniHigh[i] - v));
        }
        const q = (py * 152 + px) * 4;
        md.data[q] = cc[0];
        md.data[q + 1] = cc[1];
        md.data[q + 2] = cc[2];
        md.data[q + 3] = 255;
      }
    mg.putImageData(md, 0, 0);
  }

  // trees (pines, or palms on the desert map)
  {
    const N = 3000,
      palm = P.crown === 'palm',
      trunkG = new THREE.CylinderGeometry(0.25, 0.35, palm ? 3.4 : 1.6, 6);
    trunkG.translate(0, palm ? 1.7 : 0.8, 0);
    const crownG = palm ? new THREE.SphereGeometry(1.9, 7, 4) : new THREE.ConeGeometry(1.8, 4.6, 7);
    crownG.translate(0, palm ? 4 : 3.7, 0);
    if (palm) crownG.scale(1, 0.4, 1);
    const tI = new THREE.InstancedMesh(trunkG, applyFog(new THREE.MeshStandardMaterial({ color: P.trunk, roughness: 0.85 })), N),
      cI = new THREE.InstancedMesh(crownG, applyFog(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })), N);
    const m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      s = new THREE.Vector3(),
      p = new THREE.Vector3(),
      up = new THREE.Vector3(0, 1, 0),
      col = new THREE.Color();
    let i = 0;
    for (let cl = 0; cl < def.trees.clusters && i < N; cl++) {
      const cx = (SR() * 2 - 1) * (MAP - 8),
        cz = (SR() * 2 - 1) * (MAP - 8);
      if (BASES.some(b => Math.hypot(cx - b[0], cz - b[1]) < b[2])) continue;
      const n = 4 + Math.floor(SR() * 9),
        sp = def.trees.spread;
      for (let k = 0; k < n && i < N; k++) {
        const x = cx + (SR() * 2 - 1) * sp,
          z = cz + (SR() * 2 - 1) * sp;
        if (Math.abs(x) > MAP - 3 || Math.abs(z) > MAP - 3) continue;
        if (
          sampleG(RDG, x, z) < 13 ||
          sampleG(RDR, x, z) < 7 ||
          isRock(x, z) ||
          sampleG(RGH, x, z) > 0.5 ||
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
        col.setHSL(P.treeHSL[0] + SR() * 0.05, P.treeHSL[1], P.treeHSL[2] + SR() * 0.08);
        cI.setColorAt(i, col);
        i++;
      }
    }
    tI.count = cI.count = i;
    tI.castShadow = cI.castShadow = true;
    tGroup.add(tI, cI);
  }
  scene.add(tGroup);
}

export { buildTerrain, groundH, isRock, miniBg, onBridge };
