import { MAP, clamp } from './defs.js';
import { groundH, isRock } from './terrain.js';
import { G } from './state.js';

/* ---------------- pathfinding (A* on a 2-unit grid) ---------------- */
let gridVer = 0;
const CS = 2,
  GN = MAP;
const NBLK = new Uint8Array(GN * GN),
  NINF = new Uint8Array(GN * GN),
  SBLK = new Uint8Array(GN * GN),
  SINF = new Uint8Array(GN * GN),
  BBLK = new Uint8Array(GN * GN);
const cIdx = v => clamp(Math.floor((v + MAP) / CS), 0, GN - 1),
  cPos = i => -MAP + (i + 0.5) * CS;
// Static grids come from the current terrain: call initGrids() after buildTerrain().
function initGrids() {
  SBLK.fill(0);
  NBLK.fill(0);
  for (let j = 0; j < GN; j++)
    for (let i = 0; i < GN; i++) {
      const x = cPos(i),
        z = cPos(j);
      if (i < 1 || j < 1 || i >= GN - 1 || j >= GN - 1 || groundH(x, z) < -1.4 || isRock(x, z))
        SBLK[j * GN + i] = 1;
    }
  for (let j = 0; j < GN; j++)
    for (let i = 0; i < GN; i++) {
      let b = 0;
      for (let dj = -1; dj <= 1 && !b; dj++)
        for (let di = -1; di <= 1; di++) {
          const a = i + di,
            c = j + dj;
          if (a >= 0 && c >= 0 && a < GN && c < GN && SBLK[c * GN + a]) {
            b = 1;
            break;
          }
        }
      SINF[j * GN + i] = b;
    }
  // Naval grid: navigable = deep water (rivers and the ocean), not under a bridge. NINF adds 1 cell of clearance.
  for (let j = 0; j < GN; j++)
    for (let i = 0; i < GN; i++)
      NBLK[j * GN + i] = i < 1 || j < 1 || i >= GN - 1 || j >= GN - 1 || groundH(cPos(i), cPos(j)) >= -1.4 ? 1 : 0;
  for (let j = 0; j < GN; j++)
    for (let i = 0; i < GN; i++) {
      let b = 0;
      for (let dj = -1; dj <= 1 && !b; dj++)
        for (let di = -1; di <= 1; di++) {
          const a = i + di,
            c = j + dj;
          if (a < 0 || c < 0 || a >= GN || c >= GN || NBLK[c * GN + a]) {
            b = 1;
            break;
          }
        }
      NINF[j * GN + i] = b;
    }
  gridVer++;
}
const navOk = (x, z) => !NBLK[cIdx(z) * GN + cIdx(x)];
// A Naval Dock must stand on the shore: dry land under its centre, water right at one of its sides,
// and deep water just beyond that side for ships to launch into.
function touchesShore(x, z, w, d, rot) {
  if (groundH(x, z) < -0.6) return false;
  const c = Math.cos(rot || 0),
    s = Math.sin(rot || 0);
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const at = (out, along) => {
      const lx = ax * (w / 2 + out) + az * along * (w / 2),
        lz = az * (d / 2 + out) + ax * along * (d / 2);
      return [x + lx * c + lz * s, z - lx * s + lz * c];
    };
    if (![-0.5, 0, 0.5].every(k => groundH(...at(1.5, k)) < -0.6)) continue;
    for (let out = 2; out <= 14; out += 2) if (navOk(...at(out, 0))) return true;
  }
  return false;
}
let NAV = false;
// Buildings can face any direction (b.rot, radians, same as mesh.rotation.y). Local frame: z = front, x = right.
function bLocal(b, x, z) {
  const dx = x - b.pos.x,
    dz = z - b.pos.z;
  if (!b.rot) return [dx, dz];
  const c = Math.cos(b.rot),
    s2 = Math.sin(b.rot);
  return [dx * c - dz * s2, dx * s2 + dz * c];
}
function bWorld(b, lx, lz) {
  if (!b.rot) return [lx, lz];
  const c = Math.cos(b.rot),
    s2 = Math.sin(b.rot);
  return [lx * c + lz * s2, -lx * s2 + lz * c];
}
// do two oriented rectangles (centre, w, d, rot) overlap, with a margin? (separating-axis test)
function obbHit(ax, az, aw, ad, ar, bx, bz, bw, bd, br, m) {
  const A = [
    [Math.cos(ar), -Math.sin(ar), aw / 2 + m],
    [Math.sin(ar), Math.cos(ar), ad / 2 + m],
  ];
  const B = [
    [Math.cos(br), -Math.sin(br), bw / 2],
    [Math.sin(br), Math.cos(br), bd / 2],
  ];
  const dx = bx - ax,
    dz = bz - az;
  for (const [ux, uz] of [A[0], A[1], B[0], B[1]]) {
    let ra = 0,
      rb = 0;
    for (const [vx, vz, h] of A) ra += Math.abs(vx * ux + vz * uz) * h;
    for (const [vx, vz, h] of B) rb += Math.abs(vx * ux + vz * uz) * h;
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}
function rebuildBld() {
  BBLK.fill(0);
  for (const b of G.ents) {
    if (b.dead || !b.isBuilding) continue;
    const R = b.rot ? Math.hypot(b.d.w, b.d.d) / 2 + 1 : 0,
      x0 = cIdx(b.pos.x - (R || b.d.w / 2 + 1)),
      x1 = cIdx(b.pos.x + (R || b.d.w / 2 + 1)),
      z0 = cIdx(b.pos.z - (R || b.d.d / 2 + 1)),
      z1 = cIdx(b.pos.z + (R || b.d.d / 2 + 1));
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) {
        if (R) {
          const [lx, lz] = bLocal(b, cPos(i), cPos(j));
          if (Math.abs(lx) > b.d.w / 2 + 1.6 || Math.abs(lz) > b.d.d / 2 + 1.6) continue;
        }
        BBLK[j * GN + i] = 1;
      }
  }
  gridVer++;
}
const isBlk = k => (NAV ? NINF[k] : SINF[k] || BBLK[k]);
const walkable = (x, z) => !SBLK[cIdx(z) * GN + cIdx(x)];
const gS = new Float32Array(GN * GN),
  came = new Int32Array(GN * GN),
  stamp = new Int32Array(GN * GN),
  closedA = new Int32Array(GN * GN);
let gen = 0;
const DI = [1, -1, 0, 0, 1, 1, -1, -1],
  DJ = [0, 0, 1, -1, 1, -1, 1, -1];
let hk = [],
  hf = [];
function hpush(k, f) {
  hk.push(k);
  hf.push(f);
  let i = hk.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (hf[p] <= hf[i]) break;
    [hk[p], hk[i]] = [hk[i], hk[p]];
    [hf[p], hf[i]] = [hf[i], hf[p]];
    i = p;
  }
}
function hpop() {
  const top = hk[0],
    lk = hk.pop(),
    lf = hf.pop();
  if (hk.length) {
    hk[0] = lk;
    hf[0] = lf;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1,
        r = l + 1;
      let m = i;
      if (l < hk.length && hf[l] < hf[m]) m = l;
      if (r < hk.length && hf[r] < hf[m]) m = r;
      if (m === i) break;
      [hk[m], hk[i]] = [hk[i], hk[m]];
      [hf[m], hf[i]] = [hf[i], hf[m]];
      i = m;
    }
  }
  return top;
}
function nearestFree(k, fromK, nav, maxR) {
  if (nav !== undefined) NAV = nav;
  try {
    return nearestFreeI(k, fromK, maxR);
  } finally {
    NAV = false;
  }
}
function nearestFreeI(k, fromK, maxR) {
  if (!isBlk(k)) return k;
  const i0 = k % GN,
    j0 = (k / GN) | 0,
    fi = fromK % GN,
    fj = (fromK / GN) | 0;
  for (let r = 1; r < (maxR || 25); r++) {
    let best = -1,
      bd = 1e9;
    for (let dj = -r; dj <= r; dj++)
      for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = i0 + di,
          j = j0 + dj;
        if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
        const kk = j * GN + i;
        if (isBlk(kk)) continue;
        const d = di * di + dj * dj + 0.2 * ((i - fi) ** 2 + (j - fj) ** 2);
        if (d < bd) {
          bd = d;
          best = kk;
        }
      }
    if (best >= 0) return best;
  }
  return k;
}
function los(ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az),
    n = Math.ceil(L / 0.7);
  for (let k = 1; k <= n; k++) {
    const t = k / n,
      x = ax + (bx - ax) * t,
      z = az + (bz - az) * t;
    if (Math.hypot(x - ax, z - az) < 2.2) continue;
    if (isBlk(cIdx(z) * GN + cIdx(x))) return false;
  }
  return true;
}
function findPath(sx, sz, tx, tz, nav) {
  NAV = !!nav;
  try {
    return findPathI(sx, sz, tx, tz);
  } finally {
    NAV = false;
  }
}
function findPathI(sx, sz, tx, tz) {
  let s = cIdx(sz) * GN + cIdx(sx),
    g = cIdx(tz) * GN + cIdx(tx);
  const gFree = !isBlk(g);
  s = nearestFreeI(s, s);
  g = nearestFreeI(g, s);
  if (s === g || (los(sx, sz, tx, tz) && gFree)) return [{ x: tx, z: tz }];
  gen++;
  hk = [];
  hf = [];
  gS[s] = 0;
  stamp[s] = gen;
  const gi = g % GN,
    gj = (g / GN) | 0;
  const hh = k => {
    const dx = Math.abs((k % GN) - gi),
      dz = Math.abs(((k / GN) | 0) - gj);
    return dx + dz - 0.5858 * Math.min(dx, dz);
  };
  hpush(s, hh(s));
  let found = false,
    exp = 0;
  while (hk.length) {
    const c = hpop();
    if (c === g) {
      found = true;
      break;
    }
    if (closedA[c] === gen) continue;
    closedA[c] = gen;
    if (++exp > 45000) break;
    const ci = c % GN,
      cj = (c / GN) | 0;
    for (let n = 0; n < 8; n++) {
      const di = DI[n],
        dj = DJ[n],
        ni = ci + di,
        nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) continue;
      const nk = nj * GN + ni;
      if (isBlk(nk) || closedA[nk] === gen) continue;
      if (di && dj && (isBlk(cj * GN + ni) || isBlk(nj * GN + ci))) continue;
      const ng = gS[c] + (di && dj ? 1.4142 : 1);
      if (stamp[nk] !== gen || ng < gS[nk]) {
        stamp[nk] = gen;
        gS[nk] = ng;
        came[nk] = c;
        hpush(nk, ng + hh(nk));
      }
    }
  }
  if (!found) return [{ x: tx, z: tz }];
  const cells = [];
  for (let c = g; c !== s; c = came[c]) cells.push(c);
  cells.reverse();
  const pts = cells.map(c => ({ x: cPos(c % GN), z: cPos((c / GN) | 0) }));
  if (gFree) pts[pts.length - 1] = { x: tx, z: tz };
  const out = [];
  let cx = sx,
    cz = sz,
    i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !los(cx, cz, pts[j].x, pts[j].z)) j--;
    out.push(pts[j]);
    cx = pts[j].x;
    cz = pts[j].z;
    i = j + 1;
  }
  return out;
}

initGrids();
export { touchesShore, initGrids, BBLK, GN, NINF, SINF, bLocal, bWorld, cIdx, cPos, findPath, gridVer, navOk, nearestFree, obbHit, rebuildBld, walkable };
