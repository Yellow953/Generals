import { MAP } from './defs.js';
import { G } from './state.js';
import { FOG } from './fogmat.js';
import { hasBuilding, spotted } from './helpers.js';

/* ---------------- fog of war ---------------- */
// Player-side vision. Enemy units are only visible inside a currently visible cell; enemy buildings,
// once seen, stay visible (under the dimmed "explored" shroud). The AI does not use fog.
const SIGHT = { inf: 40, veh: 48, air: 58, ship: 52, bld: 52 };
const sightOf = e => (e.d.sight || (e.d.jet ? 72 : e.isBuilding ? SIGHT.bld : SIGHT[e.d.cls] || 44)) * (G.tech.done.optics ? 1.25 : 1) * (hasBuilding(0, 'satellite') ? 1.25 : 1);

const mini = document.createElement('canvas');
mini.width = mini.height = FOG.N;
const mctx = mini.getContext('2d'),
  mimg = mctx.createImageData(FOG.N, FOG.N);

function stamp(x, z, r) {
  const N = FOG.N,
    c = FOG.cell,
    vis = FOG.vis;
  const x0 = Math.max(0, Math.floor((x - r + MAP) / c)),
    x1 = Math.min(N - 1, Math.floor((x + r + MAP) / c)),
    z0 = Math.max(0, Math.floor((z - r + MAP) / c)),
    z1 = Math.min(N - 1, Math.floor((z + r + MAP) / c)),
    r2 = r * r;
  for (let j = z0; j <= z1; j++) {
    const dz = (j + 0.5) * c - MAP - z;
    for (let i = x0; i <= x1; i++) {
      const dx = (i + 0.5) * c - MAP - x;
      if (dx * dx + dz * dz <= r2) vis[j * N + i] = 2;
    }
  }
}

// Cells seen by the player's own units and buildings (a strike reveal is not "scouting": it leaves no memory).
let own = null;
function updateFog() {
  if (!FOG.on) return;
  const vis = FOG.vis;
  for (let i = 0; i < vis.length; i++) if (vis[i] === 2) vis[i] = 1;
  for (const e of G.ents) if (!e.dead && e.team === 0) stamp(e.pos.x, e.pos.z, sightOf(e));
  own = own || new Uint8Array(vis.length);
  own.set(vis);
  for (const r of G.reveals || []) stamp(r.x, r.z, r.r); // superweapon strike areas, shown only while they last
  const shown = vis.slice();
  vis.set(own); // draw with the strike areas, remember without them
  const d = FOG.data,
    m = mimg.data;
  for (let i = 0; i < vis.length; i++) {
    const v = shown[i] === 2 ? 255 : shown[i] === 1 ? 205 : 150; // terrain stays visible, only dimmed
    d[i * 4] = v;
    m[i * 4 + 3] = shown[i] === 2 ? 0 : shown[i] === 1 ? 45 : 95;
  }
  FOG.tex.needsUpdate = true;
  mctx.putImageData(mimg, 0, 0);
  for (const e of G.ents) {
    if (e.dead || e.team === 0) continue;
    const scouted = FOG.visible(e.pos.x, e.pos.z),
      struck = (G.reveals || []).some(r => Math.hypot(e.pos.x - r.x, e.pos.z - r.z) <= r.r);
    if (e.isBuilding) {
      if (scouted) e.seen = true;
      e.fogHidden = !e.seen && !struck;
    } else e.fogHidden = !(scouted || struck) || (e.d.stealth && !spotted(e, 0));
    e.mesh.visible = !e.fogHidden;
    if (e.fogHidden && e.ring) e.ring.visible = false;
  }
}
export { updateFog, mini as fogCanvas };
