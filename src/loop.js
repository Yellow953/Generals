import { $ } from './defs.js';
import { updScenery } from './scenery.js';
import { adaptResolution, camera, canvas, renderer, scene } from './scene.js';
import { say } from './audio.js';
import { G, PW, powers, targetRing } from './state.js';
import { hasBuilding, pickEnt, powerOf, screenToGround } from './helpers.js';
import { updFx } from './effects.js';
import { updShells } from './combat.js';
import { separate, updUnit } from './units.js';
import { updBuilding } from './buildings.js';
import { updPlanes, updPowerFx } from './powers.js';
import { updAI } from './ai.js';
import { toast, updGroupsUI, updInfo, updPlace, updPowersUI, updTop } from './ui.js';
import { updateFog } from './fog.js';
import { drawMini } from './minimap.js';
import { camUpdate, mouse } from './input.js';
import { drawOverlay } from './overlay.js';

/* ---------------- game loop ---------------- */
function endGame(win) {
  if (G.over) return;
  G.over = true;
  setTimeout(() => {
    $('endT').textContent = win ? 'VICTORY' : 'DEFEAT';
    $('endT').style.color = win ? '#f5c518' : '#e0483a';
    $('endP').textContent = win
      ? `Enemy Command Center destroyed in ${Math.floor(G.gameT / 60)}:${String(Math.floor(G.gameT % 60)).padStart(2, '0')}.`
      : 'Your Command Center has fallen.';
    $('end').hidden = false;
    say(win ? 'Mission accomplished' : 'Mission failed');
  }, 1600);
}
let miniT = 0,
  infoT = 0,
  cleanT = 0,
  fogT = 0;
function step(dt) {
  G.gameT += dt;
  G.BLD = G.ents.filter(e => e.isBuilding && !e.dead);
  PW[0] = powerOf(0);
  PW[1] = powerOf(1);
  const lowNow = PW[0][1] > PW[0][0];
  if (lowNow && !step.low) {
    toast('Low power — defenses and production offline', true);
    say('Low power');
  } else if (!lowNow && step.low) {
    toast('Power restored');
  }
  step.low = lowNow;
  const elow = PW[1][1] > PW[1][0];
  if (elow && !step.elow) toast('Enemy power down — their defenses are offline');
  step.elow = elow;
  for (const e of G.ents) {
    if (e.dead) continue;
    if (e.isUnit) updUnit(e, dt);
    else updBuilding(e, dt);
  }
  separate();
  fogT -= dt;
  if (fogT <= 0) {
    fogT = 0.2;
    updateFog();
  }
  updShells(dt);
  updPlanes(dt);
  updPowerFx(dt);
  updAI(dt);
  for (const k in powers) {
    const P = powers[k];
    if (P.cd > 0) {
      P.cd -= dt * (hasBuilding(0, 'satellite') ? 1.3 : 1);
      if (P.cd <= 0) {
        P.cd = 0;
        say(P.name + ' ready');
        toast(P.name + ' ready');
      }
    }
  }
  cleanT += dt;
  if (cleanT > 2) {
    cleanT = 0;
    G.ents = G.ents.filter(e => !e.dead);
  }
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.started && !document.hidden) adaptResolution(dt);
  if (G.started && !G.over) step(dt);
  else if (G.over) {
    updFx(dt);
    updShells(dt);
  }
  if (G.started && !G.over) updFx(dt);
  camUpdate(dt);
  updScenery(dt);
  if (G.placing) updPlace();
  if (G.targeting) {
    const p = screenToGround(mouse.x, mouse.y);
    if (p) {
      targetRing.position.x = p.x;
      targetRing.position.z = p.z;
      targetRing.position.y = p.y + 0.3;
      targetRing.material.opacity = 0.6 + Math.sin(now / 120) * 0.3;
    }
  }
  G.hovT -= dt;
  if (G.hovT <= 0) {
    G.hovT = 0.08;
    G.hover = mouse.in && !mouse.down && !G.placing ? pickEnt(mouse.x, mouse.y) : null;
    canvas.style.cursor =
      G.placing || G.targeting || G.amoveMode || G.guardMode
        ? 'crosshair'
        : G.hover && G.hover.team === 1 && G.sel.some(e => e.team === 0 && e.d.dmg)
          ? 'crosshair'
          : G.hover
            ? 'pointer'
            : 'default';
  }
  if (G.bgOn) renderer.render(scene, camera); // not while loading: the heavy startup work would make it stutter
  drawOverlay(dt);
  if (G.toastT > 0) {
    G.toastT -= dt;
    if (G.toastT <= 0) $('toast').style.opacity = 0;
  }
  updTop(dt);
  infoT -= dt;
  if (infoT <= 0) {
    infoT = 0.1;
    updInfo();
    updPowersUI();
    updGroupsUI();
  }
  miniT -= dt;
  if (miniT <= 0) {
    miniT = 0.15;
    drawMini();
  }
}

export { endGame, frame, step };
