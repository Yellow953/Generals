import { TEAM } from './defs.js';
import { factionId } from './factions.js';
import { styleOf } from './styles.js';

/* ---------------- Blender models ----------------
   tools/blender/<country>/<role>.py → assets/models/<country>/<role>.glb, listed in manifest.json.
   A role is a unit's base model (tank, humvee, jet, …) or a building type (power, patriot, …).
   Only the two countries in a match are loaded. Material names pick the colour (`paint` follows the
   country), a baked greyscale texture adds shading and wear, and each part is merged into at most
   three meshes (matte, gloss, glow) with the colours in the vertices, to keep draw calls low. */

// material name → [colour, bucket]
const BMAT = {
  paint: (T, S) => [S.body, 'matte'],
  camo: (T, S) => [S.camo, 'matte'],
  sand: () => [0x9e916b, 'matte'],
  wood: () => [0x8a6a3c, 'matte'],
  jet: () => [0x7f878f, 'matte'], // aircraft grey
  jetdark: () => [0x565d66, 'matte'],
  hull: () => [0x7b838a, 'matte'], // naval grey
  deck: () => [0x474b4e, 'matte'],
  antifoul: () => [0x6e2c24, 'matte'],
  sub: () => [0x252a2e, 'matte'],
  brick: () => [0x9c5440, 'matte'],
  asphalt: () => [0x303335, 'matte'],
  marking: () => [0xe8e4d4, 'matte'],
  dark: (T, S) => [S.dark, 'matte'],
  accent: T => [T.acc, 'matte'],
  tyre: () => [0x262626, 'matte'],
  glass: () => [0x2c3a44, 'gloss'],
  metal: () => [0x4a4c49, 'gloss'],
  lamp: () => [0xdfe6ea, 'gloss'],
  amber: () => [0xd9861f, 'gloss'],
  painted: () => [0xffffff, 'matte'], // colours are in the texture itself
  // buildings
  blue: () => [0x2a4a9a, 'matte'],
  grass: () => [0x6b8a3e, 'matte'],
  leaf: () => [0x3f6630, 'matte'],
  concrete: () => [0xbcb6a6, 'matte'],
  wall: (T, S) => [S.wall, 'matte'],
  roof: (T, S) => [new THREE.Color(S.roof).lerp(new THREE.Color(0xffffff), 0.12).getHex(), 'matte'], // metal would go black
  trim: (T, S) => [S.trim, 'matte'],
  red: () => [0xa83a2c, 'matte'],
  white: () => [0xdedbd0, 'matte'],
  glow: T => [T.acc, 'glow'],
};
const SURFACE = { matte: { roughness: 0.82, metalness: 0.06 }, gloss: { roughness: 0.35, metalness: 0.4 }, glow: { roughness: 0.5, metalness: 0 } };

const SRC = {}; // key → parsed GLB scene
const BUILT = {}; // key|team|country → { parts, muzzle }
const MATS = {};
let manifest = null;

function glbBuffer(name) {
  const b64 = window.__GLB_B64 && window.__GLB_B64[name];
  if (b64) return Promise.resolve(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
  return fetch('assets/models/' + name + '.glb').then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.arrayBuffer();
  });
}
function modelList() {
  if (window.__MODELS) return Promise.resolve(window.__MODELS);
  return fetch('assets/models/manifest.json').then(r => (r.ok ? r.json() : [])).catch(() => []);
}
// Fetches and parses every model of the given countries. A failed model leaves the box placeholder.
async function loadCountries(ids) {
  if (!THREE.GLTFLoader) return;
  manifest = manifest || (await modelList());
  await window.MeshoptDecoder.ready;
  const loader = new THREE.GLTFLoader();
  loader.setMeshoptDecoder(window.MeshoptDecoder);
  await Promise.all(
    manifest
      .filter(key => !SRC[key] && ids.includes(key.split('/')[0]))
      .map(key =>
        glbBuffer(key)
          .then(buf => new Promise((ok, fail) => loader.parse(buf, '', gl => ok((SRC[key] = gl.scene)), fail)))
          .catch(e => console.warn(key + '.glb not loaded, using placeholder', e)),
      ),
  );
}

// an attribute value as float (quantized attributes come through unscaled in r128)
function reader(A) {
  const arr = A.isInterleavedBufferAttribute ? A.data.array : A.array,
    k = !A.normalized ? 1 : arr instanceof Int8Array ? 1 / 127 : arr instanceof Uint8Array ? 1 / 255 : arr instanceof Int16Array ? 1 / 32767 : 1 / 65535;
  return [i => A.getX(i) * k, i => A.getY(i) * k, i => A.getZ(i) * k];
}
function mergeMeshes(meshes, team) {
  const T = TEAM[team],
    S = styleOf(team),
    verts = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0),
    pos = new Float32Array(verts * 3),
    nor = new Float32Array(verts * 3),
    col = new Float32Array(verts * 3),
    uv = new Float32Array(verts * 2),
    index = [],
    colour = new THREE.Color();
  let at = 0;
  for (const mesh of meshes) {
    const G = mesh.geometry,
      n = G.attributes.position.count,
      P = reader(G.attributes.position),
      N = reader(G.attributes.normal),
      U = G.attributes.uv && reader(G.attributes.uv);
    colour.setHex(BMAT[mesh.material.name](T, S)[0]);
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) {
        pos[(at + i) * 3 + a] = P[a](i);
        nor[(at + i) * 3 + a] = N[a](i);
      }
      col.set([colour.r, colour.g, colour.b], (at + i) * 3);
      if (U) uv.set([U[0](i), U[1](i)], (at + i) * 2);
    }
    for (let i = 0; i < G.index.count; i++) index.push(at + G.index.getX(i));
    at += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}
function material(bucket, map, team) {
  const k = bucket + (bucket === 'glow' ? team : '') + (map ? map.uuid : '');
  if (!MATS[k]) {
    if (map) {
      map.encoding = THREE.LinearEncoding; // the texture is a multiplier, not a colour
      map.anisotropy = 4;
    }
    const m = new THREE.MeshStandardMaterial(Object.assign({ map, vertexColors: true }, SURFACE[bucket]));
    if (bucket === 'glow') m.emissive.setHex(TEAM[team].acc);
    MATS[k] = m;
  }
  return MATS[k];
}
function build(key, team) {
  const scene = SRC[key],
    parts = [];
  let muzzle = null;
  for (const node of scene.children) {
    if (node.name === 'muzzle') {
      muzzle = { x: node.position.x, y: node.position.y, z: node.position.z };
      continue;
    }
    const buckets = {};
    node.traverse(o => {
      if (!o.isMesh) return;
      const b = BMAT[o.material.name](TEAM[team], styleOf(team))[1];
      (buckets[b] = buckets[b] || []).push(o);
    });
    parts.push({
      name: node.name,
      position: node.position,
      meshes: Object.entries(buckets).map(([b, list]) => ({ bucket: b, geo: mergeMeshes(list, team), mat: material(b, list[0].material.map, team) })),
    });
  }
  return { parts, muzzle };
}
// The model of `role` for a team's country, added into g. Returns false if that country has none.
function addModel(g, role, team) {
  const key = factionId(team) + '/' + role;
  if (!SRC[key]) return false;
  const k = key + '|' + team,
    model = BUILT[k] || (BUILT[k] = build(key, team));
  for (const part of model.parts) {
    let parent = g;
    if (part.name !== 'body') {
      parent = new THREE.Group(); // an animated part such as the turret
      parent.name = part.name;
      parent.position.copy(part.position);
      g.add(parent);
      g.userData[part.name] = parent;
      if (part.name === 'crate' || part.name === 'barrels') parent.visible = false; // a truck's cargo
    }
    for (const { bucket, geo, mat } of part.meshes) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      if (bucket === 'glow') g.userData.glow = mat; // pulsed by updBuilding
      parent.add(mesh);
    }
  }
  if (model.muzzle) g.userData.muzzle = { ...model.muzzle };
  return true;
}

export { addModel, glbBuffer, loadCountries };
