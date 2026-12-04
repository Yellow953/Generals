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
export { box, boxG, cyl, mat };
