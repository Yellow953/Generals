import { nodeLabel } from './economy.js';
import { RESEARCH, UD, clamp } from './defs.js';
import { udef } from './factions.js';
import { H, W, ctx } from './scene.js';
import { G, ftexts } from './state.js';
import { isOffline, screenToGround, toScreen } from './helpers.js';
import { groundH } from './terrain.js';
import { mouse } from './input.js';
import { GUARD_R_GROUND } from './ui.js';

/* ---------------- overlay drawing ---------------- */

const GUARD_R = 34; // keep in sync with jetFindNear(…, 34) in units.js

// A circle on the terrain, projected to the screen (follows hills)
function groundCircle(cx, cz, r, stroke, fill, dash, lw) {
  ctx.beginPath();
  let first = true;
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2,
      x = cx + Math.cos(a) * r,
      z = cz + Math.sin(a) * r,
      p = toScreen(x, groundH(x, z) + 0.3, z);
    if (!p) continue;
    if (first) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
    first = false;
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw || 2;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
}

// Guard areas (like C&C Generals): the circle a selected unit has been told to defend, plus a preview
// under the cursor while placing a guard (ground units) or when jets are selected.
function drawGuardRanges() {
  const seen = [];
  for (const u of G.sel) {
    const o = u.order;
    if (u.dead || u.team !== 0 || !u.isUnit || !o || o.t !== 'guard') continue;
    const r = o.r || GUARD_R;
    if (seen.some(s => Math.hypot(s.x - o.x, s.z - o.z) < 2 && s.r === r)) continue;
    seen.push({ x: o.x, z: o.z, r });
    groundCircle(o.x, o.z, r, '#f5c518cc', null); // outline only once the area is set
    const c = toScreen(o.x, groundH(o.x, o.z), o.z);
    if (c) {
      ctx.fillStyle = '#f5c518';
      ctx.fillRect(c.x - 2, c.y - 2, 4, 4);
    }
  }
  const jets = G.sel.some(e => !e.dead && e.team === 0 && e.isUnit && e.d.jet);
  if ((G.guardMode || jets) && mouse.in && !G.targeting && !G.placing && !mouse.drag) {
    const g = screenToGround(mouse.x, mouse.y);
    if (g) groundCircle(g.x, g.z, G.guardMode ? GUARD_R_GROUND : GUARD_R, G.guardMode ? '#f5c518' : '#ffffff77', G.guardMode ? '#f5c51822' : null, [6, 6]);
  }
}

function drawOverlay(dt) {
  ctx.clearRect(0, 0, W, H);
  drawGuardRanges();
  ctx.font = '700 13px Rajdhani,sans-serif';
  ctx.textAlign = 'center';
  for (const n of G.nodes) {
    if (n.kind === 'oil' && G.ents.some(b => !b.dead && b.type === 'derrick' && Math.hypot(b.pos.x - n.pos.x, b.pos.z - n.pos.z) < 3)) continue;
    const p = toScreen(n.pos.x, groundH(n.pos.x, n.pos.z) + 5, n.pos.z);
    if (!p || p.x < -60 || p.x > W + 60 || p.y < 0 || p.y > H) continue;
    const t = nodeLabel(n);
    ctx.fillStyle = '#000a';
    ctx.fillRect(p.x - ctx.measureText(t).width / 2 - 5, p.y - 12, ctx.measureText(t).width + 10, 16);
    ctx.fillStyle = n.kind === 'oil' ? '#f0e6c8' : '#4fe0a0';
    ctx.fillText(t, p.x, p.y);
  }
  for (const e of G.ents) {
    if (e.dead || e.fogHidden) continue;
    const show =
      e.ring.visible ||
      e === G.hover ||
      e.hp < e.maxHp * 0.999 ||
      e.constructing ||
      (e.isBuilding && isOffline(e)) ||
      (e.isUnit && e.d.jet && e.team === 0);
    if (!show) continue;
    const top = e.isBuilding
      ? e.type === 'airfield'
        ? 9.5
        : 7.5
      : e.d.cls === 'inf'
        ? 3.2
        : e.d.cls === 'air'
          ? 2.4
          : 3.6;
    const p = toScreen(e.pos.x, e.pos.y + top, e.pos.z);
    if (!p || p.x < -50 || p.x > W + 50 || p.y < -20 || p.y > H) continue;
    const w = e.isBuilding ? 54 : e.d.cls === 'inf' ? 20 : 32,
      r = clamp(e.hp / e.maxHp, 0, 1);
    ctx.fillStyle = '#000b';
    ctx.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, 6);
    ctx.fillStyle = r > 0.6 ? '#5fd35f' : r > 0.3 ? '#e8c53a' : '#e0483a';
    ctx.fillRect(p.x - w / 2, p.y, w * r, 4);
    if (e.isUnit && e.d.jet) {
      const n = e.d.ammo,
        pw = 6,
        gp = 2,
        tot = n * pw + (n - 1) * gp,
        x0 = p.x - tot / 2;
      ctx.fillStyle = '#000b';
      ctx.fillRect(x0 - 2, p.y + 6, tot + 4, 8);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i < e.ammo ? '#f5c518' : '#3a3a3a';
        ctx.fillRect(x0 + i * (pw + gp), p.y + 8, pw, 4);
      }
      if (e.landed && e.ammo < n) {
        ctx.fillStyle = '#7fd0ff';
        ctx.fillRect(x0 + e.ammo * (pw + gp), p.y + 12, (pw * (e.reload || 0)) / 2, 1.5);
      }
    }
    if (e.constructing) {
      ctx.fillStyle = '#000b';
      ctx.fillRect(p.x - w / 2 - 1, p.y + 6, w + 2, 5);
      ctx.fillStyle = '#f5c518';
      ctx.fillRect(p.x - w / 2, p.y + 7, w * e.progress, 3);
    }
    if (e.isBuilding && e.queue && e.queue.length && e.team === 0) {
      const q = e.queue[0];
      ctx.fillStyle = '#000b';
      ctx.fillRect(p.x - w / 2 - 1, p.y + 6, w + 2, 5);
      ctx.fillStyle = '#7fd0ff';
      ctx.fillRect(p.x - w / 2, p.y + 7, (w * q.t) / udef(q.type, e.team).time, 3);
    }
    if (e.isBuilding && e.selling != null) {
      ctx.font = '700 13px Rajdhani,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000c';
      ctx.fillRect(p.x - 40, p.y - 20, 80, 16);
      ctx.fillStyle = '#5fd35f';
      ctx.fillText('$ SELLING ' + Math.ceil(e.selling) + 's', p.x, p.y - 8);
    }
    if (e.type === 'tech' && e.team === 0 && !e.constructing && G.tech.cur) {
      ctx.fillStyle = '#000b';
      ctx.fillRect(p.x - w / 2 - 1, p.y + 6, w + 2, 5);
      ctx.fillStyle = '#b48cff';
      ctx.fillRect(p.x - w / 2, p.y + 7, (w * G.tech.t) / RESEARCH[G.tech.cur].time, 3);
    }
    if (e.isBuilding && isOffline(e) && Math.sin(G.gameT * 6) > -0.3) {
      ctx.font = '700 13px Rajdhani,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000c';
      ctx.fillRect(p.x - 34, p.y - 20, 68, 16);
      ctx.fillStyle = '#ff5a4a';
      ctx.fillText('⚡ OFFLINE', p.x, p.y - 8);
    }
    if (e.ring.visible && e.isBuilding && e.rally && e.team === 0) {
      const rp = toScreen(e.rally.x, 0, e.rally.z),
        bp = toScreen(e.pos.x, 0, e.pos.z);
      if (rp && bp) {
        ctx.strokeStyle = '#f5c51899';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(bp.x, bp.y);
        ctx.lineTo(rp.x, rp.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f5c518';
        ctx.fillRect(rp.x - 1, rp.y - 16, 2, 16);
        ctx.fillRect(rp.x + 1, rp.y - 16, 9, 6);
      }
    }
  }
  for (let i = ftexts.length - 1; i >= 0; i--) {
    const f = ftexts[i];
    f.t += dt;
    if (f.t > 1.4) {
      ftexts.splice(i, 1);
      continue;
    }
    const p = toScreen(f.x, f.y + f.t * 4, f.z);
    if (!p) continue;
    ctx.globalAlpha = 1 - f.t / 1.4;
    ctx.font = '700 16px Rajdhani,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(f.txt, p.x + 1, p.y + 1);
    ctx.fillStyle = f.col;
    ctx.fillText(f.txt, p.x, p.y);
    ctx.globalAlpha = 1;
  }
  if (mouse.down && mouse.drag) {
    ctx.strokeStyle = '#6bff6b';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#6bff6b18';
    const x = Math.min(mouse.sx, mouse.x),
      y = Math.min(mouse.sy, mouse.y),
      w = Math.abs(mouse.x - mouse.sx),
      h = Math.abs(mouse.y - mouse.sy);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }
}

export { drawOverlay };
