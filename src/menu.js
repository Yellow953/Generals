import { $, ED, MAP, PD } from './defs.js';
import { cam, camera, renderer, scene } from './scene.js';
import { loadTank, loadUnitModels } from './models.js';
import { groundH, miniBg } from './terrain.js';
import { findPath, rebuildBld } from './pathfinding.js';
import { makeIcons } from './icons.js';
import { initAudio, say, sfx, voiceClipSlug } from './audio.js';
import { G, PW, powers, spawnBuilding, spawnUnit, spawnUnitFrom } from './state.js';
import { canHit, powerOf } from './helpers.js';
import { updFx } from './effects.js';
import { kill } from './combat.js';
import { AI, DIFFS, setDifficulty, setupAIBase } from './ai.js';
import { startSell } from './buildings.js';
import { canPlace, groups, issueGuard, issueMove, setSel, toast, updPowersUI } from './ui.js';
import { drawMini } from './minimap.js';
import { frame, step } from './loop.js';

/* ---------------- menu: loading → title → skirmish setup ---------------- */
const star = (cx, cy, R, r) => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      k = i % 2 ? r : R;
    p.push((cx + Math.cos(a) * k).toFixed(2) + ',' + (cy + Math.sin(a) * k).toFixed(2));
  }
  return p.join(' ');
};
const FLAGS = {
  usa:
    '<rect width="30" height="20" fill="#fff"/>' +
    [0, 1, 2, 3, 4, 5, 6].map(i => `<rect y="${(i * 20) / 13 * 2}" width="30" height="${20 / 13}" fill="#b22234"/>`).join('') +
    '<rect width="12.5" height="10.8" fill="#3c3b6e"/>',
  uk:
    '<rect width="30" height="20" fill="#012169"/><path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/>' +
    '<path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.5"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.4"/>',
  germany: '<rect width="30" height="7" fill="#111"/><rect y="6.67" width="30" height="6.67" fill="#dd0000"/><rect y="13.33" width="30" height="6.67" fill="#ffce00"/>',
  france: '<rect width="10" height="20" fill="#0055a4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ef4135"/>',
  russia: '<rect width="30" height="7" fill="#fff"/><rect y="6.67" width="30" height="6.67" fill="#0039a6"/><rect y="13.33" width="30" height="6.67" fill="#d52b1e"/>',
  china: `<rect width="30" height="20" fill="#de2910"/><polygon points="${star(6, 6, 3.6, 1.5)}" fill="#ffde00"/>`,
};
const flagSvg = id => `<svg viewBox="0 0 30 20" preserveAspectRatio="none">${FLAGS[id]}</svg>`;
const COUNTRIES = [
  { id: 'usa', name: 'United States' },
  { id: 'uk', name: 'United Kingdom' },
  { id: 'germany', name: 'Germany' },
  { id: 'france', name: 'France' },
  { id: 'russia', name: 'Russia' },
  { id: 'china', name: 'China' },
];
// Maps. `starts` are the slots a player can pick; only River Crossing exists so far.
// Other maps need their own terrain data before they can be enabled (ready: true).
const MAPS = [
  {
    id: 'crossing',
    name: 'River Crossing',
    blurb: 'A diagonal river with three bridges and four fords. Two rival bases in opposite corners.',
    tag: '600 × 600',
    ready: true,
    starts: [
      { id: 'sw', label: 'South-West', x: -180, z: 180, sign: 1 },
      { id: 'ne', label: 'North-East', x: 180, z: -180, sign: -1 },
    ],
  },
  { id: 'highway', name: 'Desert Highway', blurb: 'Open dunes and one long road. Fast, exposed fights.', tag: 'SOON' },
  { id: 'pass', name: 'Frozen Pass', blurb: 'A narrow mountain choke point with hidden flanks.', tag: 'SOON' },
  { id: 'archipelago', name: 'Archipelago', blurb: 'Island chains where the navy decides the war.', tag: 'SOON' },
];
const TIPS = [
  '<b>Tip:</b> Build a Power Plant first. Without power, turrets and factories shut down.',
  '<b>Tip:</b> Park damaged tanks next to a War Factory to repair them.',
  '<b>Tip:</b> Jets strike a target, then return to rearm. Right-click the ground to set a guard zone.',
  '<b>Tip:</b> A dozer repairs damaged buildings when you right-click them.',
  '<b>Tip:</b> Kill the enemy Power Plants and its turrets and SAM sites go dark.',
];

let cfg = { map: 'crossing', side: 'sw', country: 'usa', enemy: 'russia', difficulty: 'normal' };
try {
  Object.assign(cfg, JSON.parse(localStorage.getItem('yf-setup') || '{}'));
} catch (e) {}
const mapDef = () => MAPS.find(m => m.id === cfg.map && m.ready) || MAPS[0];
const countryDef = id => COUNTRIES.find(c => c.id === id) || COUNTRIES[0];
if (cfg.enemy === cfg.country || !COUNTRIES.some(c => c.id === cfg.enemy)) pickEnemy();
function pickEnemy() {
  const o = COUNTRIES.filter(c => c.id !== cfg.country);
  cfg.enemy = o[Math.floor(Math.random() * o.length)].id;
}

function showScreen(id) {
  for (const s of document.querySelectorAll('#menu .scr')) s.classList.toggle('on', s.id === 'scr-' + id);
  $('menu').classList.toggle('lobby', id === 'lobby');
}

function renderLobby() {
  const map = mapDef();
  // maps
  $('maplist').innerHTML = '';
  for (const m of MAPS) {
    const b = document.createElement('button');
    b.className = 'card' + (m === map ? ' sel' : '');
    b.disabled = !m.ready;
    b.innerHTML = `<span class="tag">${m.tag}</span><b>${m.name}</b><small>${m.blurb}</small>`;
    b.onclick = () => {
      cfg.map = m.id;
      cfg.side = m.starts[0].id;
      renderLobby();
    };
    $('maplist').appendChild(b);
  }
  // start-position preview: the real terrain, with a clickable marker per start slot
  const pv = $('pv'),
    cv = $('pvcan'),
    g = cv.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.drawImage(miniBg, 0, 0, cv.width, cv.height);
  g.strokeStyle = '#ffffff14';
  g.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const p = (cv.width / 6) * i;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, cv.height);
    g.moveTo(0, p);
    g.lineTo(cv.width, p);
    g.stroke();
  }
  pv.querySelectorAll('.mk').forEach(n => n.remove());
  for (const st of map.starts) {
    const mine = st.id === cfg.side,
      b = document.createElement('button');
    b.className = 'mk' + (mine ? ' you' : '');
    b.style.left = ((st.x + MAP) / (2 * MAP)) * 100 + '%';
    b.style.top = ((st.z + MAP) / (2 * MAP)) * 100 + '%';
    b.innerHTML = `<span class="pin">${flagSvg(mine ? cfg.country : cfg.enemy)}</span><span class="lab">${mine ? 'YOU' : 'ENEMY'}</span>`;
    b.title = mine ? 'Your start position' : 'Click to start here instead';
    b.onclick = () => {
      cfg.side = st.id;
      sfx('click');
      renderLobby();
    };
    pv.appendChild(b);
  }
  const st = map.starts.find(s => s.id === cfg.side) || map.starts[0];
  $('pvnote').innerHTML = `Starting in the <b>${st.label}</b> · click a marker to switch sides`;
  // countries
  $('clist').innerHTML = '';
  for (const c of COUNTRIES) {
    const b = document.createElement('button');
    b.className = 'card' + (c.id === cfg.country ? ' sel' : '');
    b.innerHTML = `${flagSvg(c.id)}<b>${c.name}</b>`;
    b.onclick = () => {
      cfg.country = c.id;
      if (cfg.enemy === c.id) pickEnemy();
      sfx('click');
      renderLobby();
    };
    $('clist').appendChild(b);
  }
  const me = countryDef(cfg.country);
  $('cinfo').innerHTML = `<h4>${flagSvg(me.id)}${me.name}</h4>Country flavour is cosmetic for now. Faction units and bonuses are planned.`;
  $('diffs').innerHTML = '';
  for (const d of Object.values(DIFFS)) {
    const b = document.createElement('button');
    b.className = 'seg' + (d.id === cfg.difficulty ? ' sel' : '');
    b.textContent = d.name;
    b.onclick = () => {
      cfg.difficulty = d.id;
      sfx('click');
      renderLobby();
    };
    $('diffs').appendChild(b);
  }
  $('diffinfo').textContent = (DIFFS[cfg.difficulty] || DIFFS.normal).desc;
  $('vs').innerHTML =
    `<span>${flagSvg(cfg.country)}<b>${me.name}</b><small>YOU</small></span><em>VS</em>` +
    `<span>${flagSvg(cfg.enemy)}<b>${countryDef(cfg.enemy).name}</b><small>AI · ${(DIFFS[cfg.difficulty] || DIFFS.normal).name.toUpperCase()}</small></span>`;
}

/* Spawns both bases and starts the match. The layout is authored for a player in the
   south-west; for the north-east start every position is point-mirrored (x,z → -x,-z). The river
   is point-symmetric, so the map plays the same from either side. */
function deploy() {
  const map = mapDef(),
    st = map.starts.find(s => s.id === cfg.side) || map.starts[0],
    m = st.sign,
    at = (x, z) => [m * x, m * z];
  try {
    localStorage.setItem('yf-setup', JSON.stringify(cfg));
  } catch (e) {}
  initAudio();
  const P = [PD[0], PD[1]],
    E = [ED[0], ED[1]];
  const sp = (kind, t, x, z) => spawnUnit(kind, t, ...at(x, z));
  const sb = (kind, t, x, z) => spawnBuilding(kind, t, ...at(x, z), true);
  sb('hq', 0, -70 + P[0], 70 + P[1]);
  sp('dozer', 0, -56 + P[0], 57 + P[1]);
  sp('ranger', 0, -54 + P[0], 64 + P[1]);
  sp('ranger', 0, -51 + P[0], 62 + P[1]);
  // the AI starts exactly like you: a Command Center, one dozer and two rangers; it builds the rest
  sb('hq', 1, 72 + E[0], -72 + E[1]);
  for (const [t, x, z] of [
    ['dozer', 56 + E[0], -57 + E[1]],
    ['ranger', 54 + E[0], -64 + E[1]],
    ['ranger', 51 + E[0], -62 + E[1]],
  ]) {
    const u = sp(t, 1, x, z);
    if (t !== 'dozer') {
      u.guard = true; // the two rangers defend the base; the dozer is the AI's builder
      u.home = { x: u.pos.x, z: u.pos.z };
    }
  }
  setupAIBase(at);
  setDifficulty(cfg.difficulty);
  [AI.rally.x, AI.rally.z] = at(36 + E[0], -36 + E[1]);
  G.BLD = G.ents.filter(e => e.isBuilding);
  rebuildBld();
  PW[0] = powerOf(0);
  PW[1] = powerOf(1);
  [cam.x, cam.z] = at(-52 + P[0], 52 + P[1]);
  cam.h = 80;
  const me = countryDef(cfg.country);
  $('flag').innerHTML = flagSvg(me.id) + `<span>${me.name.toUpperCase()}</span>`;
  setSel([]);
  updPowersUI(true);
  drawMini();
  document.body.classList.remove('menu');
  $('menu').classList.add('out');
  setTimeout(() => $('menu').remove(), 800);
  G.started = true;
  say('Welcome back, General');
  toast('Build a Power Plant, then Barracks and a War Factory');
}
$('startbtn').addEventListener('click', deploy);
$('playbtn').addEventListener('click', () => {
  initAudio();
  sfx('click');
  renderLobby();
  showScreen('lobby');
});
$('backbtn').addEventListener('click', () => showScreen('title'));

/* ---------------- loading ---------------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
let loadShown = 0;
function setLoad(frac, text) {
  loadShown = Math.max(loadShown, frac);
  $('lfill').style.width = (loadShown * 100).toFixed(1) + '%';
  $('lpct').textContent = Math.round(loadShown * 100) + '%';
  if (text) $('ltext').textContent = text;
}
function preloadVoices(onTick) {
  const list = window.__VOICE_B64
    ? Promise.resolve(Object.keys(window.__VOICE_B64))
    : fetch('assets/audio/voice/manifest.json').then(r => (r.ok ? r.json() : [])).catch(() => []);
  return list.then(keys => {
    let n = 0;
    return Promise.all(
      keys.map(
        k =>
          new Promise(res => {
            let done = false;
            const fin = () => {
              if (done) return;
              done = true;
              onTick(++n / keys.length);
              res();
            };
            const a = voiceClipSlug(k);
            if (!a || a.readyState >= 3) return fin();
            a.addEventListener('canplaythrough', fin, { once: true });
            a.addEventListener('error', fin, { once: true });
            setTimeout(fin, 8000); // never hang the loading screen on one clip
          }),
      ),
    );
  });
}
async function boot() {
  $('ltip').innerHTML = TIPS[Math.floor(Math.random() * TIPS.length)];
  setLoad(0.1, 'Terrain generated');
  await Promise.race([document.fonts ? document.fonts.ready : 0, sleep(2500)]);
  setLoad(0.18, 'Loading tank model');
  await loadTank();
  await loadUnitModels();
  setLoad(0.45, 'Loading voice lines');
  await preloadVoices(f => setLoad(0.45 + f * 0.4, 'Loading voice lines'));
  setLoad(0.86, 'Rendering unit icons');
  await sleep(30); // let the bar paint before the synchronous icon pass
  makeIcons();
  setLoad(0.96, 'Preparing renderer');
  await sleep(30);
  renderer.render(scene, camera); // uploads textures / compiles shaders now, not on the first frame in game
  setLoad(1, 'Ready');
  await sleep(450);
  G.bgOn = true;
  let skip = false;
  try {
    skip = sessionStorage.getItem('yf-skip-title') === '1';
    sessionStorage.removeItem('yf-skip-title');
  } catch (e) {}
  if (skip) {
    renderLobby();
    showScreen('lobby');
  } else showScreen('title');
}

if (/[?&]debug\b/.test(location.search))
  window.__yf = {
    cam,
    ents: () => G.ents,
    spawnUnit,
    spawnBuilding,
    spawnUnitFrom,
    issueMove,
    issueGuard,
    findPath,
    groundH,
    canHit,
    AI,
    powers,
    setSel,
    sel: () => G.sel,
    groups,
    cfg,
    G,
    deploy,
    ff: n => {
      G.started = true;
      for (let i = 0; i < n && !G.over; i++) {
        step(0.05);
        updFx(0.05);
      }
    },
    kill,
    canPlace,
    sell: b => startSell(b),
    tech: () => G.tech,
    money: () => G.money,
    give: m => {
      G.money += m;
    },
  };
requestAnimationFrame(frame);
boot();
