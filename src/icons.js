import { BD, BUILD_ORDER, UD } from './defs.js';
import { mkBuilding, mkUnit } from './models.js';

/* ---------------- icons ---------------- */
// Unit/building icons are rendered from the 3D models (fitted to the frame, soft shadow, rim light);
// command icons are small hand-drawn SVGs in one consistent style.
const ICON = {};
const Y = '#f5c518',
  BLU = '#6bc1ff',
  GRN = '#5fd35f',
  ORG = '#ff9a30',
  PUR = '#b48cff',
  RED = '#e0483a';
// art is drawn on a 64x64 grid, scaled into a 4:3 tile (same ratio as the 3D icons) and kept in the upper part (the label covers the bottom third)
const svgIcon = body =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48">
<defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#3b4149"/><stop offset="1" stop-color="#17191c"/></radialGradient></defs>
<rect width="64" height="48" fill="url(#g)"/>
<rect x=".5" y=".5" width="63" height="47" fill="none" stroke="#ffffff14"/>
<g transform="translate(32 17) scale(.52) translate(-32 -32)" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`,
  );
const stroke = (c, w = 4) => `fill="none" stroke="${c}" stroke-width="${w}"`;
const SHIELD = 'M32 6l20 7v15c0 14-9 23-20 28C21 51 12 42 12 28V13z';
ICON.amove = svgIcon(`<circle cx="32" cy="32" r="15" ${stroke(Y)}/><circle cx="32" cy="32" r="3.5" fill="${Y}"/><path d="M32 4v13M32 47v13M4 32h13M47 32h13" ${stroke(Y)}/>`);
ICON.guard = svgIcon(`<circle cx="32" cy="32" r="27" ${stroke(Y, 3)} stroke-dasharray="6 6"/><path d="M32 15l13 5v10c0 9-6 14-13 17-7-3-13-8-13-17V20z" fill="${Y}"/><path d="M32 22v19M24 29l8 5 8-5" ${stroke('#1b1e22', 3)}/>`);
ICON.hold = svgIcon(`<path d="${SHIELD}" fill="#2a2f35" stroke="${Y}" stroke-width="4"/><path d="M25 22v20M39 22v20" ${stroke(Y, 6)}/>`);
ICON.stop = svgIcon(`<path d="M22 6h20l16 16v20L42 58H22L6 42V22z" fill="${RED}" stroke="#ffb0a6" stroke-width="2.5"/><rect x="22" y="22" width="20" height="20" rx="2" fill="#fff"/>`);
ICON.sell = svgIcon(`<circle cx="32" cy="32" r="22" fill="#1f5a2b" stroke="${GRN}" stroke-width="4"/><circle cx="32" cy="32" r="15.5" ${stroke('#8dffa0', 1.6)}/><text x="32" y="41.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-size="27" fill="#c8ffd2">$</text>`);
// research (Tech Center)
ICON.r_turbine = svgIcon(`<circle cx="32" cy="32" r="26" ${stroke('#3a4048', 3)}/><path d="M36 6L18 34h13l-3 24 18-30H33z" fill="${Y}" stroke="#fff4b0" stroke-width="1.5"/>`);
ICON.r_loaders = svgIcon(`<ellipse cx="32" cy="44" rx="18" ry="6" fill="#1f5a2b" stroke="${GRN}" stroke-width="3"/><ellipse cx="32" cy="35" rx="18" ry="6" fill="#1f5a2b" stroke="${GRN}" stroke-width="3"/><ellipse cx="32" cy="26" rx="18" ry="6" fill="#2a7a3a" stroke="${GRN}" stroke-width="3"/><path d="M32 4v12M26 10l6-6 6 6" ${stroke('#c8ffd2', 3.5)}/>`);
ICON.r_rapid = svgIcon(`<path d="M8 12l20 20L8 52M32 12l20 20-20 20" ${stroke(BLU, 8)}/>`);
ICON.r_armor = svgIcon(`<path d="${SHIELD}" fill="#1e3a52" stroke="${BLU}" stroke-width="4"/><path d="M32 20v24M20 32h24" ${stroke('#cdeaff', 5)}/>`);
ICON.r_munitions = svgIcon(`<g fill="${ORG}" stroke="#ffd9a8" stroke-width="2"><path d="M12 54V30q0-10 7-18 7 8 7 18v24z"/><path d="M26 54V34q0-8 6-15 6 7 6 15v20z" opacity=".85"/><path d="M40 54V30q0-10 7-18 7 8 7 18v24z"/></g><path d="M8 54h48" ${stroke('#ffd9a8', 3)}/>`);
ICON.r_optics = svgIcon(`<path d="M3 32Q32 6 61 32 32 58 3 32z" fill="#1c2f3d" stroke="${BLU}" stroke-width="4"/><circle cx="32" cy="32" r="11" fill="${PUR}" stroke="#e5d6ff" stroke-width="2.5"/><circle cx="32" cy="32" r="4.5" fill="#1b1e22"/><circle cx="36" cy="28" r="2.5" fill="#fff"/>`);

let drawIcon = null;
function iconPainter() {
  const W = 256,
    H = 192;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(W, H);
  r.setPixelRatio(1);
  r.setClearColor(0x000000, 0);
  r.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.05)]; // hides foundations / hulls below the waterline
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const o2 = out.getContext('2d');
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x59606a, 0.95));
  const key = new THREE.DirectionalLight(0xfff2dc, 1.0);
  key.position.set(-5, 10, 7);
  s.add(key);
  const rim = new THREE.DirectionalLight(0x9cc8ff, 0.55);
  rim.position.set(6, 5, -8);
  s.add(rim);
  const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 500);
  const dir = new THREE.Vector3(1.0, 0.82, 1.45).normalize();
  r.debug.checkShaderErrors = false;
  return t => {
    const isB = !!BD[t];
    const m = isB ? mkBuilding(t, 0) : mkUnit(t, 0);
    m.rotation.y = -0.6;
    if (!isB && UD[t].cls === 'air') m.position.y = 1.5;
    s.add(m);
    m.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(m);
    bb.min.y = Math.max(bb.min.y, 0);
    const c = bb.getCenter(new THREE.Vector3()),
      corners = [];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) corners.push(new THREE.Vector3(x, y, z));
    // pull the camera back until the whole model fits (leaving room for the label strip at the bottom)
    let lo = 1,
      hi = 400,
      ext = null;
    const place = d => {
      cam.position.copy(c).addScaledVector(dir, d);
      cam.lookAt(c);
      cam.updateMatrixWorld(true);
      cam.updateProjectionMatrix();
      let mx = 0,
        my = 0;
      for (const p of corners) {
        const q = p.clone().project(cam);
        mx = Math.max(mx, Math.abs(q.x));
        my = Math.max(my, Math.abs(q.y));
      }
      return [mx, my];
    };
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      ext = place(mid);
      if (ext[0] > 0.9 || ext[1] > 0.7) lo = mid;
      else hi = mid;
    }
    place(hi);
    cam.setViewOffset(W, H, 0, H * 0.12, W, H); // lift the model into the upper part of the tile
    r.render(s, cam);
    cam.clearViewOffset();
    // backdrop + soft ground shadow + the render
    const g = o2.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.45, W * 0.75);
    g.addColorStop(0, '#454c55');
    g.addColorStop(1, '#17191c');
    o2.fillStyle = g;
    o2.fillRect(0, 0, W, H);
    cam.setViewOffset(W, H, 0, H * 0.12, W, H);
    cam.updateProjectionMatrix();
    const gp = new THREE.Vector3(c.x, 0, c.z).project(cam),
      gx = (gp.x + 1) / 2 * W,
      gy = (1 - gp.y) / 2 * H;
    const half = Math.max(...corners.map(p => Math.abs(p.clone().project(cam).x))) * W * 0.5;
    o2.save();
    o2.translate(gx, gy);
    o2.scale(1, 0.32);
    const sh = o2.createRadialGradient(0, 0, 4, 0, 0, half * 0.9);
    sh.addColorStop(0, '#000000aa');
    sh.addColorStop(1, '#00000000');
    o2.fillStyle = sh;
    o2.beginPath();
    o2.arc(0, 0, half * 0.9, 0, Math.PI * 2);
    o2.fill();
    o2.restore();
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    o2.drawImage(r.domElement, 0, 0);
    // thin inner frame
    o2.strokeStyle = '#ffffff18';
    o2.strokeRect(0.5, 0.5, W - 1, H - 1);
    s.remove(m);
    return out.toDataURL('image/jpeg', 0.9);
  };
}
// (Re)defines every unit/building icon as lazy: rendered on first use, then cached. The rest are filled in
// during idle time. Call again when the national style changes.
let iconGen = 0;
function makeIcons() {
  const gen = ++iconGen;
  const items = BUILD_ORDER.concat(Object.keys(BD).filter(k => !BUILD_ORDER.includes(k) && k !== 'hq'), Object.keys(UD));
  for (const t of items) {
    let url = null;
    Object.defineProperty(ICON, t, {
      configurable: true,
      enumerable: true,
      get: () => url || (url = (drawIcon || (drawIcon = iconPainter()))(t)),
    });
  }
  const idle = window.requestIdleCallback || (f => setTimeout(f, 50));
  let i = 0;
  const next = () => {
    if (gen !== iconGen || i >= items.length) return;
    ICON[items[i++]];
    idle(next);
  };
  setTimeout(() => idle(next), 1200); // after the deploy transition
}

export { ICON, makeIcons };
