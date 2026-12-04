import { $, MAP, TEAM, clamp } from './defs.js';
import { H, W, cam } from './scene.js';
import { miniBg } from './terrain.js';
import { sfx } from './audio.js';
import { G } from './state.js';
import { screenToGround } from './helpers.js';
import { fogCanvas } from './fog.js';
import { issueMove } from './ui.js';

/* ---------------- minimap ---------------- */
const mm = $('minimap'),
  mctx = mm.getContext('2d');
function drawMini() {
  const s = 152 / (2 * MAP);
  mctx.drawImage(miniBg, 0, 0);
  mctx.drawImage(fogCanvas, 0, 0, 152, 152);
  for (const n of G.nodes) {
    const x = (n.pos.x + MAP) * s,
      y = (n.pos.z + MAP) * s;
    mctx.fillStyle = n.kind === 'oil' ? '#0b0b0b' : n.amount > 0 ? '#4fe0a0' : '#666';
    mctx.strokeStyle = n.kind === 'oil' ? '#fff' : '#000';
    mctx.lineWidth = 1;
    mctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    mctx.strokeRect(x - 2.5, y - 2.5, 5, 5);
  }
  for (const e of G.ents) {
    if (e.dead || e.fogHidden) continue;
    const x = (e.pos.x + MAP) * s,
      y = (e.pos.z + MAP) * s;
    mctx.fillStyle = TEAM[e.team].css;
    if (e.isBuilding) {
      mctx.globalAlpha = e.constructing ? 0.5 : 1;
      mctx.save();
      mctx.translate(x, y);
      mctx.rotate(-(e.rot || 0));
      mctx.fillRect(-(e.d.w * s) / 2, -(e.d.d * s) / 2, e.d.w * s, e.d.d * s);
      mctx.globalAlpha = 1;
      mctx.strokeStyle = '#000';
      mctx.lineWidth = 0.5;
      mctx.strokeRect(-(e.d.w * s) / 2, -(e.d.d * s) / 2, e.d.w * s, e.d.d * s);
      mctx.restore();
    } else mctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  const pts = [
    [0, 0],
    [W, 0],
    [W, H - 170],
    [0, H - 170],
  ].map(([a, b]) => screenToGround(a, b));
  if (pts.every(p => p)) {
    mctx.strokeStyle = '#fff';
    mctx.lineWidth = 1;
    mctx.beginPath();
    pts.forEach((p, i) => {
      const x = (p.x + MAP) * s,
        y = (p.z + MAP) * s;
      i ? mctx.lineTo(x, y) : mctx.moveTo(x, y);
    });
    mctx.closePath();
    mctx.stroke();
  }
}
let mmDown = false;
function mmMove(ev) {
  const r = mm.getBoundingClientRect();
  cam.x = clamp(((ev.clientX - r.left) / r.width) * 2 * MAP - MAP, -MAP, MAP);
  cam.z = clamp(((ev.clientY - r.top) / r.height) * 2 * MAP - MAP, -MAP, MAP);
}
mm.addEventListener('mousedown', ev => {
  if (ev.button === 0) {
    mmDown = true;
    mmMove(ev);
  } else if (ev.button === 2) {
    const r = mm.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * 2 * MAP - MAP,
      z = ((ev.clientY - r.top) / r.height) * 2 * MAP - MAP;
    const u = G.sel.filter(e => e.isUnit && e.team === 0);
    if (u.length) {
      issueMove(u, x, z);
      sfx('click');
    }
  }
});
addEventListener('mousemove', ev => {
  if (mmDown) mmMove(ev);
});
addEventListener('mouseup', () => {
  mmDown = false;
});
mm.addEventListener('contextmenu', e => e.preventDefault());

export { drawMini };
