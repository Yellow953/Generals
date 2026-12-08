import { $, PD } from './defs.js';

/* ---------------- three setup ---------------- */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7fa0a4);
scene.fog = new THREE.Fog(0x7fa0a4, 220, 420);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // with antialiasing, 2× costs 78% more pixels for little gain
renderer.debug.checkShaderErrors = false; // the check stalls on every shader compile
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
const canvas = renderer.domElement;
const camera = new THREE.PerspectiveCamera(40, 1, 1, 1000);
const cam = { x: -52 + PD[0], z: 52 + PD[1], h: 80 };

scene.add(new THREE.HemisphereLight(0xf2eedc, 0x404c33, 0.62));
const sun = new THREE.DirectionalLight(0xfff0d6, 0.78);
sun.position.set(-70, 130, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 340 });
sun.shadow.bias = -0.0006;
scene.add(sun.target);
scene.add(sun);

const ov = $('overlay'),
  ctx = ov.getContext('2d');
let W = innerWidth,
  H = innerHeight;
const dpr = Math.min(devicePixelRatio, 2);
function resize() {
  W = innerWidth;
  H = innerHeight;
  renderer.setSize(W, H);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  ov.width = W * dpr;
  ov.height = H * dpr;
  ov.style.width = W + 'px';
  ov.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

// Sharpness gives way to smoothness: while frames run slow, render fewer pixels (down to 1× resolution).
let slowT = 0,
  frames = 0;
function adaptResolution(dt) {
  slowT += dt;
  frames++;
  if (slowT < 2) return;
  const ratio = renderer.getPixelRatio();
  if (slowT / frames > 0.022 && ratio > 1) {
    renderer.setPixelRatio(Math.max(1, ratio - 0.25));
    renderer.setSize(W, H);
  }
  slowT = frames = 0;
}

export { adaptResolution, H, W, cam, camera, canvas, ctx, renderer, scene, sun };
