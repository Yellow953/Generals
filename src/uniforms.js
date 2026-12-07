/* ---------------- national uniforms ----------------
   Soldiers keep the generated models; the fabric in their texture is repainted in each country's own
   camouflage (shading kept), while skin, boots and weapons stay as they are. */

// colours, blotch size in texels, square = digital pattern
const CAMO = {
  usa: { c: [0x9a8d6b, 0x7d7a52, 0xb5a883, 0x5f5236], size: 14 }, // OCP
  uk: { c: [0x8f8760, 0x66703f, 0xa89b72, 0x5a4a30], size: 20 }, // MTP
  germany: { c: [0x5a6440, 0x34462c, 0x6e5232, 0x24261c], size: 6 }, // Flecktarn
  france: { c: [0x6d7a4a, 0x394a2c, 0x82603a, 0xb3a374], size: 28 }, // Centre-Europe
  russia: { c: [0x55663a, 0x37482a, 0x84824e, 0x2a2a1c], size: 6, square: true }, // EMR digital
  china: { c: [0x5f8458, 0x35594a, 0xaab07c, 0x54462e], size: 9, square: true }, // Type 07 digital
};
const MATS = new Map(); // base material → { country: material }

const hash = (x, y, s) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
function noise(x, y, s) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    a = hash(xi, yi, s),
    b = hash(xi + 1, yi, s),
    c = hash(xi, yi + 1, s),
    d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function paint(image, { c, size, square }) {
  const cv = document.createElement('canvas');
  cv.width = image.width;
  cv.height = image.height;
  const ctx = cv.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const img = ctx.getImageData(0, 0, cv.width, cv.height),
    P = img.data;
  for (let y = 0; y < cv.height; y++)
    for (let x = 0; x < cv.width; x++) {
      const i = (y * cv.width + x) * 4,
        r = P[i],
        g = P[i + 1],
        b = P[i + 2],
        lum = 0.3 * r + 0.59 * g + 0.11 * b;
      if (!(g > b * 1.12 && r < g * 1.18 && lum > 42)) continue; // not fabric
      const px = (square ? Math.floor(x / 3) * 3 : x) / size,
        py = (square ? Math.floor(y / 3) * 3 : y) / size;
      let k = 0;
      for (let n = 1; n < c.length; n++) if (noise(px + n * 7.3, py + n * 3.1, n) > 0.64) k = n;
      const shade = Math.min(1.4, Math.max(0.4, lum / 112)),
        col = c[k];
      P[i] = Math.min(255, (col >> 16) * shade);
      P[i + 1] = Math.min(255, ((col >> 8) & 255) * shade);
      P[i + 2] = Math.min(255, (col & 255) * shade);
    }
  ctx.putImageData(img, 0, 0);
  return cv;
}
// the soldier material in a country's uniform
function uniformMat(base, country) {
  if (!base.map || !base.map.image || !CAMO[country]) return base;
  let byCountry = MATS.get(base);
  if (!byCountry) MATS.set(base, (byCountry = {}));
  if (!byCountry[country]) {
    const map = new THREE.CanvasTexture(paint(base.map.image, CAMO[country]));
    map.flipY = base.map.flipY;
    map.encoding = base.map.encoding;
    map.wrapS = base.map.wrapS;
    map.wrapT = base.map.wrapT;
    const m = base.clone();
    m.map = map;
    byCountry[country] = m;
  }
  return byCountry[country];
}

export { uniformMat };
