import { MAP, clamp } from './defs.js';
import { FOG, applyFog } from './fogmat.js';
import { renderer } from './scene.js';
import { bake } from './bake.js';
import { box, cyl } from './mats.js';

/* ---------------- scenery ----------------
   Everything that dresses the map, generated in code: leaf and needle trees, palms, rocks, grass tufts,
   the ground detail texture, water and bridges. terrain.js decides where things go.
   Plants are instanced in square chunks so only the ones on screen are drawn; clearScenery() removes
   the ones a building is placed on. */

// repeatable randomness for the shapes and textures
let seed = 7;
const rand = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (b - a) * (seed / 2147483647);
};

/* ---- painted textures ---- */
const TEXTURES = {};
function canvasTex(key, w, h, draw, repeat) {
  if (TEXTURES[key]) return TEXTURES[key];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return (TEXTURES[key] = t);
}
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
function stroke(g, x0, y0, x1, y1, width, colour) {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}
// a spray of needles along a twig that runs from the bottom (trunk end) to the top
const needleTex = snow =>
  canvasTex('needle' + snow, 256, 256, (g, w, h) => {
    g.lineCap = 'round';
    stroke(g, w / 2, h, w / 2, 20, 8, '#3b2b1c');
    for (let i = 0; i < 520; i++) {
      const t = rand(),
        y = h - 10 - t * (h - 30),
        reach = (1 - t * 0.75) * w * 0.46 * rand(0.55, 1),
        s = rand() < 0.5 ? -1 : 1;
      stroke(g, w / 2 + s * rand(0, 6), y, w / 2 + s * reach, y - rand(6, 34), rand(3, 5.5), hsl(rand(96, 128), rand(28, 44), rand(15, 31)));
    }
    if (snow)
      for (let i = 0; i < 46; i++) {
        const t = rand(),
          x = w / 2 + rand(-1, 1) * (1 - t * 0.75) * w * 0.28;
        g.fillStyle = `rgba(214,228,238,${rand(0.5, 0.85)})`;
        g.beginPath();
        g.ellipse(x, h - 18 - t * (h - 40), rand(8, 20), rand(4, 9), 0, 0, 7);
        g.fill();
      }
  });
const leafTex = () =>
  canvasTex('leaf', 256, 256, (g, w, h) => {
    for (let i = 0; i < 430; i++) {
      const a = rand(0, 6.28),
        r = Math.sqrt(rand()) * w * 0.44,
        x = w / 2 + Math.cos(a) * r,
        y = h / 2 + Math.sin(a) * r;
      g.fillStyle = hsl(rand(68, 108), rand(30, 48), rand(17, 36));
      g.beginPath();
      g.ellipse(x, y, rand(9, 15), rand(4, 8), rand(0, 3.14), 0, 7);
      g.fill();
    }
  });
// one palm frond, rib along the x axis
const frondTex = () =>
  canvasTex('frond', 512, 192, (g, w, h) => {
    g.lineCap = 'round';
    for (let i = 0; i < 80; i++) {
      const x = 12 + (i / 80) * (w - 70),
        len = Math.sin((x / w) * 2.6 + 0.35) * h * 0.52;
      for (const s of [-1, 1]) stroke(g, x, h / 2, x + rand(40, 70), h / 2 + s * len * rand(0.75, 1), rand(5, 9), hsl(rand(72, 100), rand(36, 52), rand(20, 36)));
    }
    stroke(g, 0, h / 2, w - 30, h / 2, 9, '#7d7a3a');
  });
const tuftTex = () =>
  canvasTex('tuft', 128, 128, (g, w, h) => {
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = w / 2 + rand(-34, 34),
        l = rand(40, 105);
      // pale blades: the instance colour gives them the map's own tone
      stroke(g, x, h, x + rand(-28, 28), h - l, rand(3, 6), hsl(70, rand(6, 20), rand(62, 92)));
    }
  });
const speckle = (g, w, h, n, size, light, alpha) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `hsla(40,8%,${rand(light[0], light[1])}%,${alpha})`;
    const x = rand(0, w),
      y = rand(0, h),
      r = rand(size[0], size[1]);
    // wrapped, so the tile repeats without a seam
    for (const dx of [-w, 0, w])
      for (const dy of [-h, 0, h]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, r, r * 0.7, x, 0, 7);
        g.fill();
      }
  }
};
const rockTex = () =>
  canvasTex(
    'rock',
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#c4c4c4';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 90, [10, 34], [55, 96], 0.35);
      speckle(g, w, h, 900, [1, 4], [35, 100], 0.5);
      for (let i = 0; i < 26; i++) {
        let x = rand(0, w),
          y = rand(0, h);
        for (let k = 0; k < 6; k++) {
          const nx = x + rand(-18, 18),
            ny = y + rand(-6, 20);
          stroke(g, x, y, nx, ny, rand(0.8, 2), 'rgba(40,36,30,0.6)');
          x = nx;
          y = ny;
        }
      }
    },
    true,
  );
// ground grain around mid grey: the shader multiplies it by two
const detailTex = () =>
  canvasTex(
    'detail',
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 260, [10, 30], [36, 66], 0.18);
      speckle(g, w, h, 2600, [1.5, 4], [24, 80], 0.45);
      g.lineCap = 'round';
      for (let i = 0; i < 3200; i++) {
        const x = rand(4, w - 4),
          y = rand(10, h - 4);
        stroke(g, x, y, x + rand(-4, 4), y - rand(3, 10), 1.6, `hsla(0,0%,${rand(30, 74)}%,0.55)`);
      }
    },
    true,
  );
const concreteTex = () =>
  canvasTex(
    'concrete',
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#cfcbc0';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 70, [12, 30], [55, 90], 0.25);
      speckle(g, w, h, 900, [0.8, 2.4], [35, 95], 0.5);
      g.fillStyle = 'rgba(30,28,24,0.45)';
      g.fillRect(0, 0, w, 3);
      g.fillRect(0, 0, 3, h);
    },
    true,
  );

/* ---- geometry helpers ---- */
// collects quads with their own normals, uvs and shade; two-sided quads are emitted twice, lit the same
function Builder() {
  const pos = [],
    nor = [],
    uv = [],
    col = [];
  const vert = (p, n, t, c) => {
    pos.push(p[0], p[1], p[2]);
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    nor.push(n[0] / l, n[1] / l, n[2] / l);
    uv.push(t[0], t[1]);
    col.push(c, c, c);
  };
  return {
    quad(p, n, t, c, both = true) {
      for (const [a, b, d] of both ? [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]] : [[0, 1, 2], [0, 2, 3]])
        for (const i of [a, b, d]) vert(p[i], Array.isArray(n[0]) ? n[i] : n, t[i], Array.isArray(c) ? c[i] : c);
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    },
  };
}
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
// a tapered, possibly bent trunk through [x, y, z, radius] rings
function trunk(rings, sides = 6) {
  const B = Builder();
  for (let i = 0; i < rings.length - 1; i++) {
    const [x0, y0, z0, r0] = rings[i],
      [x1, y1, z1, r1] = rings[i + 1];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * 6.2832,
        b = ((k + 1) / sides) * 6.2832,
        P = (x, y, z, r, t) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r],
        N = t => [Math.cos(t), 0.15, Math.sin(t)];
      B.quad([P(x0, y0, z0, r0, b), P(x0, y0, z0, r0, a), P(x1, y1, z1, r1, a), P(x1, y1, z1, r1, b)], [N(b), N(a), N(a), N(b)], UV, [0.8, 0.8, 1, 1], false);
    }
  }
  return B.geometry();
}
function pine() {
  seed = 11;
  const B = Builder();
  const tiers = 9;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1),
      y = 1.5 + f * 4.1,
      R = 2.25 * (1 - f * 0.82),
      cards = 8 - (i > 6 ? 2 : 0),
      turn = rand(0, 6);
    for (let k = 0; k < cards; k++) {
      const a = turn + (k / cards) * 6.2832 + rand(-0.2, 0.2),
        c = Math.cos(a),
        s = Math.sin(a),
        r = R * rand(0.85, 1.12),
        half = r * 0.52,
        droop = y - rand(0.25, 0.55),
        p = (d, w, h) => [c * d - s * w, h, s * d + c * w];
      B.quad(
        [p(0.05, -half * 0.45, y + 0.5), p(0.05, half * 0.45, y + 0.5), p(r, half, droop), p(r, -half, droop)],
        [c * 0.55, 0.9, s * 0.55],
        UV,
        [0.55 + f * 0.25, 0.55 + f * 0.25, 0.9 + f * 0.2, 0.9 + f * 0.2],
      );
    }
  }
  for (const a of [0, 1.57]) {
    const c = Math.cos(a) * 0.45,
      s = Math.sin(a) * 0.45;
    B.quad([[-c, 5.2, -s], [c, 5.2, s], [c * 0.3, 6.5, s * 0.3], [-c * 0.3, 6.5, -s * 0.3]], [0.2, 1, 0.3], UV, 1.05);
  }
  return B.geometry();
}
function oak() {
  seed = 23;
  const B = Builder();
  for (let i = 0; i < 46; i++) {
    const a = rand(0, 6.2832),
      v = rand(-1, 1),
      r = Math.sqrt(1 - v * v) * rand(0.55, 1),
      c = [Math.cos(a) * r * 2.1, 3.9 + v * 1.55, Math.sin(a) * r * 2.1],
      n = [c[0] * 0.5, v + 0.9, c[2] * 0.5],
      s = rand(0.75, 1.1),
      t = rand(0, 6.28),
      tilt = rand(-0.6, 0.6),
      ax = [Math.cos(t) * s, tilt * s * 0.5, Math.sin(t) * s],
      bx = [-Math.sin(t) * s * 0.75, s * 0.75, Math.cos(t) * s * 0.75],
      at = (i1, i2) => [c[0] + ax[0] * i1 + bx[0] * i2, c[1] + ax[1] * i1 + bx[1] * i2, c[2] + ax[2] * i1 + bx[2] * i2],
      shade = 0.78 + v * 0.3 + rand(-0.08, 0.08);
    B.quad([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n, UV, shade);
  }
  return B.geometry();
}
function palmCrown() {
  seed = 37;
  const B = Builder();
  const top = [0.55, 5.1, 0];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * 6.2832 + rand(-0.2, 0.2),
      c = Math.cos(a),
      s = Math.sin(a),
      len = rand(2.7, 3.5),
      lift = k % 2 ? rand(0.9, 1.4) : rand(0.2, 0.7),
      N = 5,
      at = (i, w) => {
        const t = i / N,
          d = t * len,
          y = top[1] + Math.sin(t * 2.4) * lift - t * t * 1.5;
        return [top[0] + c * d - s * w, y, top[2] + s * d + c * w];
      };
    for (let i = 0; i < N; i++)
      B.quad(
        [at(i, -0.62), at(i + 1, -0.62), at(i + 1, 0.62), at(i, 0.62)],
        [c * 0.3, 1, s * 0.3],
        [[i / N, 0], [(i + 1) / N, 0], [(i + 1) / N, 1], [i / N, 1]],
        0.8 + (i / N) * 0.35,
      );
  }
  return B.geometry();
}
function tuftGeo() {
  const B = Builder();
  for (const a of [0, 1.05, 2.1]) {
    const c = Math.cos(a) * 0.75,
      s = Math.sin(a) * 0.75;
    B.quad([[-c, 0, -s], [c, 0, s], [c, 0.8, s], [-c, 0.8, -s]], [0, 1, 0], UV, [0.7, 0.7, 1.1, 1.1]);
  }
  return B.geometry();
}

/* ---- materials ---- */
const MATS = {};
const plantMat = (key, map) =>
  MATS[key] || (MATS[key] = applyFog(new THREE.MeshStandardMaterial({ map, color: 0xffffff, alphaTest: 0.35, vertexColors: true, roughness: 0.92 })));
const barkMat = color => MATS['bark' + color] || (MATS['bark' + color] = applyFog(new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.95 })));
// shadows must follow the cut-out leaf shapes
const depths = new Map();
function depthFor(map) {
  if (!depths.has(map)) depths.set(map, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.35 }));
  return depths.get(map);
}

/* ---- chunked instancing ---- */
let chunks = [];
const CHUNK = 80;
// items: {x, y, z, s, sy, rot, color}. Every layer is [geometry, material, castShadow].
function scatter(group, items, layers) {
  const cells = new Map();
  for (const it of items) {
    const k = Math.floor((it.x + MAP) / CHUNK) + ',' + Math.floor((it.z + MAP) / CHUNK);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(it);
  }
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    p = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  for (const list of cells.values()) {
    const centre = new THREE.Vector3();
    for (const it of list) centre.add(p.set(it.x, it.y, it.z));
    centre.divideScalar(list.length);
    const radius = Math.max(...list.map(it => centre.distanceTo(p.set(it.x, it.y, it.z)))) + 12;
    const meshes = layers.map(([geo, material, shadow]) => {
      const g = new THREE.BufferGeometry(); // shares the shape, with this chunk's own bounds for culling
      for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
      g.boundingSphere = new THREE.Sphere(centre, radius);
      const I = new THREE.InstancedMesh(g, material, list.length);
      list.forEach((it, i) => {
        q.setFromAxisAngle(up, it.rot);
        m4.compose(p.set(it.x, it.y, it.z), q, s.set(it.s, it.sy, it.s));
        I.setMatrixAt(i, m4);
        I.setColorAt(i, it.color);
      });
      I.frustumCulled = true;
      I.castShadow = shadow;
      I.receiveShadow = true;
      if (shadow && material.map) I.customDepthMaterial = depthFor(material.map);
      group.add(I);
      return I;
    });
    chunks.push({ list, meshes, centre, radius });
  }
}
// Removes plants and pebbles under a building. Trees go if their crown would poke into the walls, and
// with `fell` they topple away from the site before disappearing.
let falling = [];
function clearScenery(x, z, w, d, rot = 0, fell = false) {
  const c = Math.cos(rot),
    s = Math.sin(rot);
  for (const chunk of chunks) {
    if (Math.hypot(chunk.centre.x - x, chunk.centre.z - z) > chunk.radius + w + d) continue;
    chunk.list.forEach((it, i) => {
      if (it.gone) return;
      const dx = it.x - x,
        dz = it.z - z,
        margin = it.tree ? 2.6 * it.s + 0.5 : 1.2;
      if (Math.abs(dx * c - dz * s) > w / 2 + margin || Math.abs(dx * s + dz * c) > d / 2 + margin) return;
      it.gone = true;
      if (fell && it.tree) falling.push({ it, i, meshes: chunk.meshes, t: -Math.random() * 0.7, away: Math.atan2(dx, dz) });
      else place(chunk.meshes, i, it, 0, 0, 0);
    });
  }
}
// writes one instance: tipped `tilt` radians towards `away`, at `size` times its own scale
const M4 = new THREE.Matrix4(),
  QY = new THREE.Quaternion(),
  QT = new THREE.Quaternion(),
  AXIS = new THREE.Vector3(),
  POS = new THREE.Vector3(),
  SCL = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
function place(meshes, i, it, tilt, away, size) {
  QY.setFromAxisAngle(UP, it.rot);
  QT.setFromAxisAngle(AXIS.set(Math.cos(away), 0, -Math.sin(away)), tilt).multiply(QY);
  M4.compose(POS.set(it.x, it.y, it.z), QT, SCL.set(it.s * size, it.sy * size, it.s * size));
  for (const I of meshes) {
    I.setMatrixAt(i, M4);
    I.instanceMatrix.needsUpdate = true;
  }
}
function updScenery(dt) {
  for (let k = falling.length - 1; k >= 0; k--) {
    const f = falling[k];
    f.t += dt;
    if (f.t < 0) continue;
    // fall (accelerating) for 1.1 s, lie there, then shrink away
    const done = f.t > 3;
    place(f.meshes, f.i, f.it, Math.min(1, (f.t / 1.1) ** 2) * 1.5, f.away, done ? 0 : Math.min(1, (3 - f.t) / 0.6));
    if (done) falling.splice(k, 1);
  }
}
const resetScenery = () => ((falling = []), (chunks = []));

/* ---- trees ---- */
let shapes = null;
function getShapes() {
  if (!shapes)
    shapes = {
      pine: pine(),
      pineTrunk: trunk([[0, 0, 0, 0.34], [0, 2.4, 0, 0.22], [0, 5.4, 0, 0.06]]),
      oak: oak(),
      oakTrunk: trunk([[0, 0, 0, 0.42], [0.08, 1.4, 0, 0.27], [0, 2.8, 0.05, 0.2], [0.1, 4.2, 0, 0.05]]),
      palm: palmCrown(),
      palmTrunk: trunk([[0, 0, 0, 0.36], [0.05, 1.3, 0, 0.27], [0.18, 2.6, 0, 0.23], [0.35, 3.9, 0, 0.2], [0.55, 5.1, 0, 0.19]], 7),
      tuft: tuftGeo(),
    };
  return shapes;
}
// spots: {x, y, z, s, sy, rot}. kind: 'pine' | 'snow' | 'mixed' | 'palm'
function addTrees(group, spots, kind, barkColour) {
  const S = getShapes(),
    bark = barkMat(barkColour),
    colour = () => new THREE.Color().setHSL(0.18 + rand(0, 0.14), 0.25, rand(0.78, 0.98));
  seed = 5;
  for (const it of spots) {
    it.tree = true;
    it.color = kind === 'snow' ? new THREE.Color().setScalar(rand(0.85, 1.05)) : colour();
  }
  const put = (list, crown, stem, map, key) => list.length && scatter(group, list, [[S[crown], plantMat(key, map), true], [S[stem], bark, true]]);
  if (kind === 'palm') put(spots, 'palm', 'palmTrunk', frondTex(), 'palm');
  else if (kind === 'snow') put(spots, 'pine', 'pineTrunk', needleTex(true), 'snow');
  else {
    // temperate woods: stands of pine with broadleaf trees between them
    const isOak = it => kind === 'mixed' && Math.sin(it.x * 0.07) + Math.sin(it.z * 0.093) > 0.5;
    put(spots.filter(it => !isOak(it)), 'pine', 'pineTrunk', needleTex(false), 'pine');
    put(spots.filter(isOak), 'oak', 'oakTrunk', leafTex(), 'oak');
  }
}
function addTufts(group, spots) {
  scatter(group, spots, [[getShapes().tuft, plantMat('tuft', tuftTex()), false]]);
}

/* ---- rocks ---- */
let rockShapes = null;
function boulder(n) {
  const g = new THREE.IcosahedronGeometry(1, 2),
    P = g.attributes.position,
    v = new THREE.Vector3(),
    col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const a = Math.sin(v.x * 2.3 + n) + Math.sin(v.y * 3.1 + n * 2) + Math.sin(v.z * 2.7 + n * 3),
      b = Math.sin((v.x + v.y) * 6.1 + n) * Math.sin((v.z - v.y) * 5.3);
    v.multiplyScalar(1 + a * 0.14 + b * 0.12);
    // flattened facets read as broken stone
    v.y = clamp(v.y, -0.7, 0.78 + a * 0.05);
    v.x = clamp(v.x, -0.95, 1.02);
    P.setXYZ(i, v.x, v.y, v.z);
    const shade = 0.68 + (v.y + 0.7) * 0.3 + Math.sin(v.y * 11 + n) * 0.05;
    col.set([shade, shade, shade], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// rocks: {x, y, z, s, sy, rot, color}
function addRocks(group, rocks) {
  rockShapes = rockShapes || [boulder(1), boulder(2.7), boulder(4.9)];
  const material = MATS.rock || (MATS.rock = applyFog(new THREE.MeshStandardMaterial({ map: rockTex(), vertexColors: true, roughness: 0.96, flatShading: true })));
  rockShapes.forEach((geo, k) => {
    const list = rocks.filter((_, i) => i % 3 === k);
    if (list.length) scatter(group, list, [[geo, material, true]]);
  });
}

/* ---- ground ---- */
// the painted map is soft up close: multiply in a fine tiling grain at two scales
function groundMaterial(map) {
  const m = applyFog(new THREE.MeshStandardMaterial({ map, roughness: 1 })),
    fogged = m.onBeforeCompile,
    detail = detailTex(),
    stone = rockTex();
  m.onBeforeCompile = sh => {
    fogged(sh);
    sh.uniforms.detailTex = { value: detail };
    sh.uniforms.stoneTex = { value: stone };
    // the ground meshes are never moved, so object space is world space
    sh.vertexShader = sh.vertexShader
      .replace('varying vec2 vFogW;', 'varying vec2 vFogW;\nvarying float vHigh;\nvarying vec3 vSlope;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHigh = position.y;\nvSlope = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('uniform sampler2D fogTex;', 'uniform sampler2D fogTex;\nuniform sampler2D detailTex, stoneTex;\nvarying float vHigh;\nvarying vec3 vSlope;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb *= (0.45 + 1.1 * texture2D(detailTex, vFogW / 13.0).r) * (0.64 + 0.72 * texture2D(detailTex, vFogW / 71.0 + 0.37).r);
        float cliff = smoothstep(0.16, 0.5, 1.0 - normalize(vSlope).y) * step(0.8, vHigh);
        if (cliff > 0.0) {
          // layered stone: bands by height, cracks from the rock texture on the two vertical planes
          vec2 side = abs(vSlope.x) > abs(vSlope.z) ? vec2(vFogW.y, vHigh) : vec2(vFogW.x, vHigh);
          float broken = texture2D(detailTex, side / 29.0).r - 0.5;
          float band = 0.94 + 0.09 * sin(vHigh * 1.7 + broken * 14.0) + 0.05 * sin(vHigh * 4.3 + broken * 23.0);
          float cracks = texture2D(stoneTex, side / 17.0).r * texture2D(stoneTex, side.yx / 6.3).r;
          diffuseColor.rgb *= mix(1.0, band * (0.45 + 0.95 * cracks), cliff);
        }`,
      );
  };
  return m;
}

/* ---- water ---- */
function waveNormals() {
  return canvasTex(
    'waves',
    256,
    256,
    (g, w, h) => {
      const img = g.createImageData(w, h),
        // whole numbers of waves across the tile, so it repeats
        W = [[1, 3, 1], [3, -2, 0.8], [5, 4, 0.45], [-7, 6, 0.3], [11, -3, 0.2], [4, 13, 0.14]],
        k = 6.2832 / w;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let dx = 0,
            dy = 0;
          W.forEach(([a, b, amp], i) => {
            const d = Math.cos((a * x + b * y) * k + i * 1.7) * amp;
            dx += (d * a) / Math.hypot(a, b);
            dy += (d * b) / Math.hypot(a, b);
          });
          img.data.set([128 + dx * 55, 128 + dy * 55, 255, 255], (y * w + x) * 4);
        }
      g.putImageData(img, 0, 0);
    },
    true,
  );
}
// heightAt(x, z) is the terrain height; it gives the water its depth colour and the foam line
function makeWater(heightAt, level, shallow, deep) {
  const N = 512,
    data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const h = heightAt(-MAP + ((i + 0.5) / N) * 2 * MAP, -MAP + ((j + 0.5) / N) * 2 * MAP);
      data.set([clamp((level - h) / 3, 0, 1) * 255, 0, 0, 255], (j * N + i) * 4);
    }
  const depth = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  depth.magFilter = depth.minFilter = THREE.LinearFilter;
  depth.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    fog: true,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {
      time: { value: 0 },
      waves: { value: waveNormals() },
      depthMap: { value: depth },
      shallow: { value: new THREE.Color(shallow) },
      deep: { value: new THREE.Color(deep) },
    }),
    vertexShader: `
      varying vec3 vW;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float time;
      uniform sampler2D waves, depthMap, fogTex;
      uniform vec3 shallow, deep;
      varying vec3 vW;
      #include <fog_pars_fragment>
      void main() {
        vec2 uv = (vW.xz + ${MAP.toFixed(1)}) / ${(2 * MAP).toFixed(1)};
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float d = mix(1.0, texture2D(depthMap, uv).r, inside);
        vec2 a = texture2D(waves, vW.xz / 23.0 + vec2(time * 0.018, time * 0.011)).xy - 0.5;
        vec2 b = texture2D(waves, vW.xz / 9.0 - vec2(time * 0.026, -time * 0.019)).xy - 0.5;
        vec3 n = normalize(vec3((a.x + b.x) * 0.55, 1.0, (a.y + b.y) * 0.55));
        vec3 view = normalize(cameraPosition - vW);
        vec3 sun = normalize(vec3(-70.0, 130.0, 50.0));
        vec3 col = mix(shallow, deep, smoothstep(0.05, 0.75, d));
        col *= 0.78 + 0.34 * max(dot(n, sun), 0.0);
        float fresnel = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        col = mix(col, vec3(0.62, 0.74, 0.8), fresnel * 0.55);
        col += vec3(1.0, 0.95, 0.82) * pow(max(dot(reflect(-sun, n), view), 0.0), 90.0) * 0.65;
        float surf = 0.5 + 0.5 * sin(d * 70.0 - time * 1.7 + (a.x + b.y) * 9.0);
        float foam = (1.0 - smoothstep(0.02, 0.2, d)) * smoothstep(0.45, 0.95, surf) * inside;
        col = mix(col, vec3(0.92, 0.95, 0.94), foam * 0.8);
        float alpha = clamp(0.42 + d * 0.9 + foam * 0.4, 0.0, 0.94);
        col *= texture2D(fogTex, uv).r;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }`,
  });
  material.uniforms.fogTex = FOG.uniform;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = level;
  mesh.onBeforeRender = () => (material.uniforms.time.value = performance.now() / 1000);
  return mesh;
}

/* ---- bridges ---- */
// deck top at 0.39, along z; the walkable area is len × (w − rails)
function makeBridge(len, w) {
  const g = new THREE.Group();
  if (!MATS.concrete) {
    const t = concreteTex();
    MATS.concrete = applyFog(new THREE.MeshStandardMaterial({ map: t, color: 0xb9b3a4, roughness: 0.95 }));
    MATS.concreteDark = applyFog(new THREE.MeshStandardMaterial({ map: t, color: 0x7d786c, roughness: 0.95 }));
  }
  const stone = (bw, h, d, x, y, z, dark) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, h, d), dark ? MATS.concreteDark : MATS.concrete);
    const uv = m.geometry.attributes.uv,
      n = m.geometry.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      // texture at a constant size on every face
      const [u, v] = Math.abs(n.getY(i)) > 0.5 ? [bw, d] : Math.abs(n.getX(i)) > 0.5 ? [d, h] : [bw, h];
      uv.setXY(i, (uv.getX(i) * u) / 3, (uv.getY(i) * v) / 3);
    }
    m.position.set(x, y + h / 2, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  stone(w, 0.55, len, 0, -0.2, 0);
  box(w - 2.4, 0.04, len, 0x45464a, 0, 0.35, 0, g);
  for (let z = -len / 2 + 2; z < len / 2; z += 4) box(0.22, 0.045, 1.8, 0xd9b23c, 0, 0.35, z, g);
  for (const s of [-1, 1]) {
    box(0.18, 0.045, len, 0xdcd8ca, s * (w / 2 - 1.4), 0.35, 0, g);
    stone(1.0, 0.28, len, s * (w / 2 - 0.55), 0.35, 0, true); // kerb walk
    // girder under the deck edge
    stone(0.5, 0.9, len - 2, s * (w / 2 - 0.35), -1.05, 0, true);
    for (let z = -len / 2 + 0.6; z <= len / 2 - 0.6; z += 2.4) box(0.18, 1.0, 0.18, 0x4e545a, s * (w / 2 - 0.2), 0.6, z, g);
    for (const y of [1.15, 1.55]) box(0.14, 0.12, len - 1, 0x5d646b, s * (w / 2 - 0.2), y, 0, g);
    for (const e of [-1, 1]) {
      stone(0.8, 1.7, 1.2, s * (w / 2 - 0.35), 0.35, e * (len / 2 - 0.5));
      stone(1.0, 0.22, 1.4, s * (w / 2 - 0.35), 2.05, e * (len / 2 - 0.5), true);
      box(0.3, 0.3, 0.3, 0xe6c25a, s * (w / 2 - 0.35), 2.27, e * (len / 2 - 0.5), g);
    }
  }
  for (const z of [-11, 0, 11]) {
    stone(w - 1.4, 0.5, 1.9, 0, -0.75, z, true);
    for (const s of [-1, 1]) {
      const pier = cyl(0.75, 0.95, 3.4, 0x8f897b, s * (w / 2 - 2.2), -4.1, z, g, 10);
      pier.material = MATS.concrete;
    }
  }
  return bake(g);
}

/* ---- supply areas and oil seeps ---- */
const containerTex = () =>
  canvasTex('container', 256, 128, (g, w, h) => {
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, w, h);
    for (let x = 12; x < w - 12; x += 18) {
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(x, 8, 6, h - 16);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(x + 6, 8, 4, h - 16);
    }
    speckle(g, w, h, 60, [3, 12], [20, 55], 0.22);
    g.strokeStyle = '#4a4a4a';
    g.lineWidth = 9;
    g.strokeRect(4, 4, w - 8, h - 8);
  });
function containerMesh(colour) {
  const key = 'container' + colour;
  if (!MATS[key]) MATS[key] = new THREE.MeshStandardMaterial({ map: containerTex(), color: colour, roughness: 0.7, metalness: 0.15 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1.7, 2.1), MATS[key]);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function supplyPad() {
  const g = new THREE.Group();
  if (!MATS.pad) MATS.pad = new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0x9d978a, roughness: 0.95 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(15, 0.4, 15), MATS.pad);
  slab.receiveShadow = true;
  g.add(slab);
  for (const s of [-1, 1])
    for (let i = -7; i < 7; i++) {
      box(1, 0.06, 0.45, i & 1 ? 0xd7a91f : 0x26251f, i + 0.5, 0.18, s * 7.2, g);
      box(0.45, 0.06, 1, i & 1 ? 0xd7a91f : 0x26251f, s * 7.2, 0.18, i + 0.5, g);
    }
  for (const x of [-6.6, 6.6]) {
    for (const z of [-6.6, 6.6]) {
      cyl(0.12, 0.16, 3.4, 0x4b4f52, x, 0.2, z, g, 6);
      box(0.6, 0.3, 0.6, 0xe9e2b8, x, 3.6, z, g);
    }
    for (let i = 0; i < 3; i++) cyl(0.5, 0.5, 1.1, [0x53663d, 0x9a4a32, 0x4d5358][i], x * 0.98, 0.2, -2 + i * 1.15, g, 12);
  }
  return bake(g);
}
function oilSeep() {
  seed = 91;
  const g = new THREE.Group();
  const blob = (r, y, colour, x, z, rough) => {
    const shape = new THREE.Shape();
    for (let k = 0; k <= 18; k++) {
      const a = (k / 18) * 6.2832,
        d = r * (k === 18 ? 1 : rand(0.72, 1.15)),
        px = Math.cos(a) * d,
        py = Math.sin(a) * d;
      if (k) shape.lineTo(px, py);
      else shape.moveTo(px, py);
    }
    const key = 'seep' + colour;
    if (!MATS[key]) MATS[key] = applyFog(new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: rough < 0.5 ? 0.5 : 0 }));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), MATS[key]);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
  };
  blob(5.4, 0.12, 0x3a2f22, 0, 0, 1);
  blob(4.1, 0.16, 0x1f1a14, 0.3, -0.2, 0.8);
  blob(2.4, 0.2, 0x0a0a0b, -0.8, 0.6, 0.16);
  blob(1.2, 0.22, 0x0a0a0b, 2.3, -1.9, 0.16);
  blob(0.7, 0.22, 0x0a0a0b, 1.2, 2.6, 0.16);
  return g;
}

export { containerMesh, oilSeep, supplyPad, addRocks, addTrees, addTufts, clearScenery, groundMaterial, makeBridge, makeWater, resetScenery, updScenery };
