/* ---------------- model baking ----------------
   Box models are built from dozens (buildings: ~200) of small meshes, each one a draw call, twice with
   shadows. bake() merges the static ones that share a material, separately inside the root and inside
   each animated part (turret, rotor, …), so those keep moving. Merged geometry is cached and shared
   by identical models. */
const ANIMATED = ['turret', 'rotor', 'trotor', 'prop', 'beam', 'crate', 'barrels', 'legL', 'legR', 'door', 'crane', 'trolley', 'fan0', 'fan1', 'fan2', 'spin0', 'spin1'];
const cache = new Map();

function merge(parts, withUv) {
  const geos = parts.map(([mesh, m4]) => (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(m4)),
    out = new THREE.BufferGeometry();
  for (const name of withUv ? ['position', 'normal', 'uv'] : ['position', 'normal']) {
    const size = name === 'uv' ? 2 : 3,
      all = new Float32Array(geos.reduce((n, g) => n + g.attributes.position.count * size, 0));
    let at = 0;
    for (const g of geos) {
      const A = g.attributes[name];
      for (let i = 0; i < A.count; i++) {
        all[at++] = A.getX(i);
        all[at++] = A.getY(i);
        if (size === 3) all[at++] = A.getZ(i);
      }
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  for (const g of geos) g.dispose();
  return out;
}

function bake(root) {
  const keep = new Set(ANIMATED.map(k => root.userData[k]).filter(Boolean));
  root.updateMatrixWorld(true);
  for (const box of [root, ...keep]) {
    const inv = new THREE.Matrix4().copy(box.matrixWorld).invert(),
      groups = new Map();
    const walk = o => {
      for (const c of o.children) {
        if (keep.has(c) || !c.visible) continue;
        if (c.isMesh && !c.children.length && !Array.isArray(c.material)) {
          const m4 = new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld),
            A = c.geometry.attributes,
            withUv = !!c.material.map;
          if (m4.determinant() > 0 && A.position && A.normal && (!withUv || A.uv)) {
            const k = c.material.uuid + +c.castShadow + +c.receiveShadow;
            if (!groups.has(k)) groups.set(k, []);
            groups.get(k).push([c, m4, withUv]);
          }
        } else walk(c);
      }
    };
    walk(box);
    for (const parts of groups.values()) {
      if (parts.length < 2) continue;
      const key = parts.map(([c, m]) => c.geometry.uuid + m.elements.map(v => Math.round(v * 1000)).join()).join('|') + parts[0][2];
      let geo = cache.get(key);
      if (!geo) cache.set(key, (geo = merge(parts, parts[0][2])));
      const first = parts[0][0],
        mesh = new THREE.Mesh(geo, first.material);
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      for (const [c] of parts) c.parent.remove(c);
      box.add(mesh);
    }
  }
  return root;
}

export { bake };
