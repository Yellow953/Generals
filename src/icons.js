import { BD, BUILD_ORDER, UD } from './defs.js';
import { mkBuilding, mkUnit } from './models.js';

/* ---------------- icons (rendered from the models) ---------------- */
const ICON = {};
const svgIcon = body =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#23262a"/>${body}</svg>`,
  );
ICON.amove = svgIcon('<g fill="none" stroke="#f5c518" stroke-width="4"><circle cx="32" cy="30" r="13"/><path d="M32 8v12M32 40v12M10 30h12M42 30h12"/></g>');
ICON.hold = svgIcon('<path d="M32 8l19 7v14c0 12-8 20-19 25C21 49 13 41 13 29V15z" fill="none" stroke="#f5c518" stroke-width="4"/>');
ICON.stop = svgIcon('<rect x="18" y="14" width="28" height="28" rx="3" fill="#e0483a"/>');
function makeIcons() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(196, 148);
  r.setPixelRatio(1);
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x3a3a3a, 1.0));
  const dl = new THREE.DirectionalLight(0xffffff, 0.9);
  dl.position.set(-5, 10, 7);
  s.add(dl);
  const c = new THREE.PerspectiveCamera(30, 196 / 148, 0.1, 300);
  const bgm = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshBasicMaterial({ color: 0x2a2e26 }),
  );
  bgm.rotation.x = -Math.PI / 2;
  s.add(bgm);
  const items = BUILD_ORDER.concat(Object.keys(UD));
  for (const t of items) {
    const isB = !!BD[t];
    const m = isB ? mkBuilding(t, 0) : mkUnit(t, 0);
    const sz = isB
      ? Math.max(BD[t].w, BD[t].d) * 1.05
      : { ranger: 3.2, missile: 3.4, artillery: 7, heli: 10, jet: 8.5, humvee: 5.4, avenger: 5.6, destroyer: 11, cruiser: 13, transport: 11 }[t] ||
        5.8;
    m.rotation.y = -0.55;
    if (!isB && UD[t].cls === 'air') m.position.y = 1.5;
    s.add(m);
    c.position.set(sz * 1.35, sz * 1.25, sz * 1.9);
    c.lookAt(0, sz * 0.15, 0);
    r.render(s, c);
    ICON[t] = r.domElement.toDataURL();
    s.remove(m);
  }
  r.dispose();
  try {
    r.forceContextLoss();
  } catch (e) {}
}

export { ICON, makeIcons };
