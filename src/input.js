import { $, MAP, clamp, rnd } from './defs.js';
import { H, W, cam, camera, canvas, sun } from './scene.js';
import { initAudio, sfx } from './audio.js';
import { G } from './state.js';
import { canHit, cls, pickEnt, screenToGround, toScreen } from './helpers.js';
import { marker } from './effects.js';
import { assignHauler, nodeAt } from './economy.js';
import { findHQ, launchPower } from './powers.js';
import { sellSel, assignGroup, cancelModes, cancelPlace, cmdBtns, holdSel, issueGuard, issueMove, myUnits, pressCmd, recallGroup, setSel, startAmove, startGuard, stopSel, toast, tryPlace, updPlace } from './ui.js';

/* ---------------- input ---------------- */
const mouse = { x: W / 2, y: H / 2, in: false, down: false, sx: 0, sy: 0, drag: false };
const keys = {};
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mouseenter', () => (mouse.in = true));
document.addEventListener('mouseleave', () => (mouse.in = false));
canvas.addEventListener('mousedown', ev => {
  initAudio();
  if (G.over || !G.started) return;
  mouse.x = ev.clientX;
  mouse.y = ev.clientY;
  mouse.in = true;
  if (ev.button === 0) {
    if (G.placing) {
      G.placing.hold = { sx: ev.clientX, sy: ev.clientY };
      return;
    }
    if (G.targeting) {
      const p = screenToGround(ev.clientX, ev.clientY);
      if (p) launchPower(G.targeting, p.x, p.z);
      return;
    }
    if (G.guardMode) {
      const p = screenToGround(ev.clientX, ev.clientY),
        us = myUnits().filter(u => u.d.dmg);
      G.guardMode = false;
      if (p && us.length) {
        issueGuard(us, p.x, p.z);
        marker(p.x, p.z, 0xf5c518);
        sfx('click');
      }
      return;
    }
    if (G.amoveMode) {
      const p = screenToGround(ev.clientX, ev.clientY),
        us = myUnits();
      G.amoveMode = false;
      if (p && us.length) {
        issueMove(us, p.x, p.z, true);
        marker(p.x, p.z, 0xff9a30);
        sfx('click');
      }
      return;
    }
    mouse.down = true;
    mouse.sx = ev.clientX;
    mouse.sy = ev.clientY;
    mouse.drag = false;
  } else if (ev.button === 2) {
    rightClick(ev);
  }
});
addEventListener('mousemove', ev => {
  mouse.x = ev.clientX;
  mouse.y = ev.clientY;
  if (mouse.down && Math.hypot(ev.clientX - mouse.sx, ev.clientY - mouse.sy) > 6) mouse.drag = true;
  const H0 = G.placing && G.placing.hold;
  if (H0 && G.placing.type !== 'airfield') {
    const dx = ev.clientX - H0.sx,
      dy = ev.clientY - H0.sy;
    if (Math.hypot(dx, dy) > 40) {
      // drag direction on screen (down = south = +Z) is the way the building's front faces,
      // snapped to eighths of a turn so a shaky click never leaves a building slightly askew
      G.placing.rot = Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) * (Math.PI / 4);
    }
  }
});
addEventListener('mouseup', ev => {
  if (ev.button === 0 && G.placing && G.placing.hold) {
    updPlace();
    G.placing.hold = null;
    tryPlace();
    return;
  }
  if (ev.button !== 0 || !mouse.down) return;
  mouse.down = false;
  if (mouse.drag) {
    const x0 = Math.min(mouse.sx, ev.clientX),
      x1 = Math.max(mouse.sx, ev.clientX),
      y0 = Math.min(mouse.sy, ev.clientY),
      y1 = Math.max(mouse.sy, ev.clientY);
    let f = G.ents.filter(e => {
      if (e.dead || !e.isUnit || e.team !== 0) return false;
      const p = toScreen(e.pos.x, e.pos.y + 1, e.pos.z);
      return p && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
    });
    if (f.some(e => !e.d.hauler)) f = f.filter(e => !e.d.hauler); // don't drag your trucks into battle
    setSel(ev.shiftKey ? [...new Set(G.sel.concat(f))] : f);
    if (f.length) sfx('click');
  } else {
    const e = pickEnt(ev.clientX, ev.clientY);
    if (e) {
      if (ev.shiftKey && e.team === 0 && G.sel.every(s => s.team === 0)) {
        setSel(G.sel.includes(e) ? G.sel.filter(s => s !== e) : G.sel.concat([e]));
      } else setSel([e]);
      if (e.team === 0) sfx('click');
    } else if (!ev.shiftKey) setSel([]);
  }
  mouse.drag = false;
});
canvas.addEventListener('dblclick', ev => {
  const e = pickEnt(ev.clientX, ev.clientY);
  if (!e || e.team !== 0 || !e.isUnit) return;
  setSel(
    G.ents.filter(
      u =>
        !u.dead &&
        u.isUnit &&
        u.team === 0 &&
        u.type === e.type &&
        (() => {
          const p = toScreen(u.pos.x, 1, u.pos.z);
          return p && p.x > 0 && p.x < W && p.y > 0 && p.y < H;
        })(),
    ),
  );
});
function rightClick(ev) {
  if (G.placing) {
    cancelPlace();
    toast('Cancelled');
    return;
  }
  if (G.targeting || G.amoveMode || G.guardMode) {
    cancelModes();
    toast('Cancelled');
    return;
  }
  const mine = G.sel.filter(e => e.team === 0 && !e.dead);
  let units = mine.filter(e => e.isUnit);
  const tgt = pickEnt(ev.clientX, ev.clientY);
  const p = screenToGround(ev.clientX, ev.clientY);
  // trucks: right-click a supply area, your derrick or your Supply Center to (re)start hauling
  const ownDrop = tgt && tgt.team === 0 && tgt.isBuilding && !tgt.constructing && (tgt.type === 'derrick' || tgt.type === 'supply');
  const src = ownDrop ? tgt : !tgt && p ? nodeAt(p.x, p.z) : null;
  const trucks = units.filter(u => u.d.hauler);
  if (src && src.kind !== 'oil' && trucks.length) {
    trucks.forEach(u => assignHauler(u, src));
    marker(src.pos.x, src.pos.z, 0x6bff6b);
    sfx('click');
    units = units.filter(u => !u.d.hauler);
    if (!units.length) return;
  }
  if (units.length) {
    if (tgt && tgt.team === 1) {
      const able = units.filter(u => u.d.dmg && canHit(u, tgt));
      if (!able.length) {
        toast(
          cls(tgt) === 'air'
            ? "Selected units can't hit aircraft — use AA, missiles or jets"
            : "Selected units can't attack that",
        );
        sfx('err');
        return;
      }
      able.forEach(u => {
        u.order = { t: 'attack' };
        u.target = tgt;
      });
      marker(tgt.pos.x, tgt.pos.z, 0xff4030);
      sfx('click');
      return;
    }
    if (tgt && tgt.team === 0 && tgt.isUnit && tgt.d.cap) {
      const loaders = units.filter(u => u !== tgt && !u.d.naval && (u.d.cls === 'inf' || u.d.cls === 'veh'));
      if (loaders.length) {
        const room = tgt.d.cap - tgt.cargo.length;
        loaders.slice(0, room).forEach(u => {
          u.order = { t: 'board', tr: tgt };
          u.target = null;
        });
        marker(tgt.pos.x, tgt.pos.z, 0x6bff6b);
        toast(room ? 'Boarding ' + tgt.d.name : 'Transport is full', !room);
        sfx('click');
        return;
      }
    }
    if (tgt && tgt.team === 0 && tgt.isBuilding && !tgt.constructing && tgt.hp < tgt.maxHp) {
      const dz = units.filter(u => u.d.builder);
      if (dz.length) {
        dz.forEach(u => {
          u.order = { t: 'repair', site: tgt };
          u.target = null;
        });
        marker(tgt.pos.x, tgt.pos.z, 0x6bff6b);
        toast('Repairing ' + tgt.d.name);
        sfx('click');
        return;
      }
    }
    if (tgt && tgt.team === 0 && tgt.isBuilding && tgt.constructing) {
      const dz = units.filter(u => u.d.builder);
      if (dz.length) {
        dz.forEach(u => {
          u.order = { t: 'build', site: tgt };
        });
        marker(tgt.pos.x, tgt.pos.z, 0xf5c518);
        sfx('click');
        return;
      }
    }
    if (p) {
      issueMove(units, p.x, p.z, ev.shiftKey);
      marker(p.x, p.z, 0x6bff6b);
      sfx('click');
    }
  } else if (mine.length === 1 && mine[0].isBuilding && mine[0].d.produces && p) {
    mine[0].rally = { x: p.x, z: p.z };
    marker(p.x, p.z, 0xf5c518);
    toast('Rally point set');
  }
}
/* Zoom eases towards `zoomTo` (null = at rest) and keeps the ground under the cursor where it is.
   The step is proportional to the height, so wheel notches and trackpad swipes feel the same near and far. */
const ZMIN = 24,
  ZMAX = 150;
let zoomTo = null,
  zoomAt = null;
canvas.addEventListener(
  'wheel',
  ev => {
    ev.preventDefault();
    if (!G.started) return;
    let d = ev.deltaY * (ev.deltaMode === 1 ? 16 : 1); // some mice report lines, not pixels
    if (ev.ctrlKey) d *= 8; // trackpad pinch arrives as small ctrl+wheel steps
    d = clamp(d, -120, 120); // one notch is one step, however large the mouse reports it
    zoomTo = clamp((zoomTo === null ? cam.h : zoomTo) * Math.exp(d * 0.0015), ZMIN, ZMAX);
    zoomAt = screenToGround(ev.clientX, ev.clientY);
  },
  { passive: false },
);
// a pinch over the HUD must not zoom the whole web page
addEventListener('wheel', ev => ev.ctrlKey && ev.preventDefault(), { passive: false });
function zoomUpdate(dt) {
  if (zoomTo === null) return;
  let h = cam.h + (zoomTo - cam.h) * (1 - Math.exp(-dt * 14));
  if (Math.abs(zoomTo - h) < 0.05) h = zoomTo;
  if (zoomAt) {
    const k = h / cam.h;
    cam.x = zoomAt.x + (cam.x - zoomAt.x) * k;
    cam.z = zoomAt.z + (cam.z - zoomAt.z) * k;
  }
  cam.h = h;
  if (h === zoomTo) zoomTo = null;
}
addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  keys[k] = true;
  if (!G.started || G.over) return;
  const dm = /^(?:Digit|Numpad)([1-9])$/.exec(ev.code);
  if (dm) {
    // Ctrl+N assigns a group. N recalls it, except while a build/production card is open (then N
    // presses card button N); Shift+N always recalls.
    const i = +dm[1] - 1,
      c = cmdBtns[i];
    ev.preventDefault();
    if (ev.ctrlKey) assignGroup(i);
    else if (c && !c.it.k && !ev.shiftKey) pressCmd(i);
    else recallGroup(i);
    return;
  }
  if (ev.ctrlKey || ev.metaKey) return;
  if (k === 'escape') {
    if (!$('guide').hidden) toggleHelp(false);
    else cancelModes();
  }
  else if (k === 'f') startAmove();
  else if (k === 'g') startGuard();
  else if (k === 'v') holdSel();
  else if (k === 'delete' || k === 'backspace') sellSel();
  else if (k === 'x') stopSel();
  else if (k === ' ') {
    ev.preventDefault();
    const hq = findHQ(0);
    if (hq) {
      cam.x = hq.pos.x + 8;
      cam.z = hq.pos.z - 8;
    }
  } else if (k === 'q') {
    setSel(G.ents.filter(e => !e.dead && e.isUnit && e.team === 0 && e.d.dmg));
  } else if (k === 'r' && G.placing && G.placing.type !== 'airfield') G.placing.rot = (G.placing.rot || 0) + Math.PI / 4;
  else if (k === 'h') toggleHelp();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) ev.preventDefault();
});
addEventListener('keyup', ev => {
  keys[ev.key.toLowerCase()] = false;
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  mouse.in = false;
});
function toggleHelp(show) {
  const g = $('guide');
  g.hidden = typeof show === 'boolean' ? !show : !g.hidden;
}
$('guidebtn').addEventListener('click', () => toggleHelp());
$('guideclose').addEventListener('click', () => toggleHelp(false));
$('guideok').addEventListener('click', () => toggleHelp(false));
$('guide').addEventListener('mousedown', ev => {
  if (ev.target === $('guide')) toggleHelp(false);
});
$('gtabs').addEventListener('click', ev => {
  const t = ev.target.dataset && ev.target.dataset.t;
  if (!t) return;
  document.querySelectorAll('#gtabs button, #guide .gbody section').forEach(el => el.classList.toggle('on', el.dataset.t === t));
});
$('mute').addEventListener('click', () => {
  G.muted = !G.muted;
  $('mute').textContent = 'Sound: ' + (G.muted ? 'off' : 'on');
  try {
    if (G.muted) speechSynthesis.cancel();
  } catch (e) {}
});
$('again').addEventListener('click', () => {
  try {
    sessionStorage.setItem('yf-skip-title', '1'); // after a match go straight back to the setup screen
  } catch (e) {}
  location.reload();
});

function camUpdate(dt) {
  if (!G.started) {
    // menu backdrop: slow drift over the map
    const t = performance.now() / 1000;
    cam.x = Math.sin(t * 0.045) * 170;
    cam.z = Math.cos(t * 0.035) * 130;
    cam.h = 110;
  }
  zoomUpdate(dt);
  const sp = cam.h * 1.1 * dt;
  if (keys['w'] || keys['arrowup']) cam.z -= sp;
  if (keys['s'] || keys['arrowdown']) cam.z += sp;
  if (keys['a'] || keys['arrowleft']) cam.x -= sp;
  if (keys['d'] || keys['arrowright']) cam.x += sp;
  if (mouse.in && !mouse.down && G.started) {
    const e = 14;
    if (mouse.x < e) cam.x -= sp;
    if (mouse.x > W - e) cam.x += sp;
    if (mouse.y < e) cam.z -= sp;
    if (mouse.y > H - 6) cam.z += sp;
  }
  cam.x = clamp(cam.x, -MAP, MAP);
  cam.z = clamp(cam.z, -MAP, MAP);
  camera.position.set(cam.x + rnd(G.shake), cam.h, cam.z + cam.h * 0.72 + rnd(G.shake));
  // Snap the shadow frustum to whole shadow-map texels (in light space), otherwise every shadow edge
  // shimmers while the camera moves.
  {
    // a tighter shadow map when zoomed in gives crisper shadows. Stepped, and only tightened once a zoom has
    // settled, so shadows do not pop while the wheel is turning
    const sc = sun.shadow.camera,
      half = clamp(Math.ceil((cam.h * 1.7) / 20) * 20, 60, 180);
    if (half > sc.right || (half < sc.right && zoomTo === null)) {
      Object.assign(sc, { left: -half, right: half, top: half, bottom: -half });
      sc.updateProjectionMatrix();
    }
    const off = new THREE.Vector3(-70, 130, 50),
      L = off.clone().normalize(),
      R = new THREE.Vector3(0, 1, 0).cross(L).normalize(),
      U = L.clone().cross(R),
      texel = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x,
      T = new THREE.Vector3(cam.x, 0, cam.z),
      a = T.dot(R),
      b = T.dot(U);
    T.addScaledVector(R, Math.round(a / texel) * texel - a).addScaledVector(U, Math.round(b / texel) * texel - b);
    sun.position.copy(T).add(off);
    sun.target.position.copy(T);
    sun.target.updateMatrixWorld();
  }
  camera.lookAt(cam.x, 0, cam.z);
  G.shake = Math.max(0, G.shake - dt * 1.5);
}

export { camUpdate, mouse };
