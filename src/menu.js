import { $, BD, ED, MAP, PD, UD } from './defs.js';
import { cam, camera, renderer, scene } from './scene.js';
import { loadTank, loadUnitModels } from './models.js';
import { buildTerrain, groundH, miniBg } from './terrain.js';
import { MAPS, startXf } from './maps.js';
import { castPower } from './powers.js';
import { FACTIONS, bdef, factionOf, fswap, powerDef, setFactions, startMoney, udef } from './factions.js';
import { findPath, initGrids, rebuildBld } from './pathfinding.js';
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
const COUNTRIES = Object.keys(FACTIONS).map(id => ({ id, name: FACTIONS[id].name }));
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
// The terrain is rebuilt when a different map is chosen (the title/lobby background shows it too).
let builtMap = MAPS[0].id;
function ensureTerrain() {
  const m = mapDef();
  if (m.id === builtMap) return;
  builtMap = m.id;
  buildTerrain(m);
  initGrids();
}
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

// Summary of a faction for the lobby: tag, blurb, buffs, Generals powers, exclusive buildings and units
function factionCard(id) {
  const F = FACTIONS[id],
    unit = t => `<li><b>${UD[t].name}</b> <i>replaces ${UD[Object.keys(F.swap).find(k => F.swap[k] === t)].name}</i><br>${UD[t].blurb}</li>`,
    pw = k => `<li><b>${F.powers[k].name}</b> <i>${F.powers[k].max} s recharge</i><br>${F.powers[k].desc}</li>`,
    bld = t => `<li><b>${BD[t].name}</b> <i>$${BD[t].cost}</i><br>${BD[t].blurb}</li>`,
    buffs = F.buffs.concat(F.ban.length ? ['Cannot build: ' + F.ban.map(t => UD[t].name).join(', ')] : []);
  return (
    `<h4>${flagSvg(id)}${F.name}<em>${F.tag}</em></h4><p>${F.blurb}</p>` +
    `<h5>BUFFS</h5><ul>${buffs.map(t => `<li>${t}</li>`).join('')}</ul>` +
    `<h5>GENERALS POWERS</h5><ul>${pw('air')}${pw('para')}</ul>` +
    `<h5>EXCLUSIVE BUILDINGS</h5><ul>${F.buildings.map(bld).join('')}</ul>` +
    `<h5>EXCLUSIVE UNITS</h5><ul>${Object.values(F.swap).map(unit).join('')}</ul>`
  );
}
function renderLobby() {
  const map = mapDef();
  if (!map.starts.some(s => s.id === cfg.side)) cfg.side = map.starts[0].id;
  // maps
  $('maplist').innerHTML = '';
  for (const m of MAPS) {
    const b = document.createElement('button');
    b.className = 'card' + (m === map ? ' sel' : '');
    b.disabled = !m.ready;
    b.innerHTML = `<span class="tag">${m.tag}</span><b>${m.name}</b><small>${m.blurb}</small>`;
    if (m.ready) b.title = m.size;
    b.onclick = () => {
      cfg.map = m.id;
      cfg.side = m.starts[0].id;
      sfx('click');
      $('pvnote').textContent = 'Generating terrain…';
      setTimeout(() => {
        ensureTerrain();
        renderLobby();
      }, 30);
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
  $('cinfo').innerHTML = factionCard(me.id);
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
    mine = map.starts.find(s => s.id === cfg.side) || map.starts[0],
    theirs = map.starts.find(s => s !== mine),
    at = startXf(mine, 0), // canonical south-west layout → the player's start
    at1 = startXf(theirs, 1); // canonical north-east layout → the enemy's start
  ensureTerrain();
  setFactions(cfg.country, cfg.enemy);
  for (const k of ['air', 'para']) {
    const pd = powerDef(0, k);
    Object.assign(powers[k], { name: pd.name, max: pd.max, cd: Math.min(powers[k].cd, pd.max) });
    $('pw-' + k).querySelector('b').textContent = pd.name;
    $('pw-' + k).title = pd.desc;
  }
  try {
    localStorage.setItem('yf-setup', JSON.stringify(cfg));
  } catch (e) {}
  G.money = G.shownMoney = Math.round(10000 * startMoney(0));
  initAudio();
  const sp = (kind, t, x, z) => spawnUnit(kind, t, ...(t ? at1 : at)(x, z));
  const sb = (kind, t, x, z) => spawnBuilding(kind, t, ...(t ? at1 : at)(x, z), true);
  sb('hq', 0, -180, 180);
  sp('dozer', 0, -166, 167);
  sp(fswap('ranger', 0), 0, -164, 174);
  sp(fswap('ranger', 0), 0, -161, 172);
  // the AI starts exactly like you: a Command Center, one dozer and two rangers; it builds the rest
  sb('hq', 1, 182, -182);
  for (const [t, x, z] of [
    ['dozer', 166, -167],
    ['ranger', 164, -174],
    ['ranger', 161, -172],
  ]) {
    const u = sp(t === 'ranger' ? fswap('ranger', 1) : t, 1, x, z);
    if (t !== 'dozer') {
      u.guard = true; // the two rangers defend the base; the dozer is the AI's builder
      u.home = { x: u.pos.x, z: u.pos.z };
    }
  }
  setupAIBase(at1, !!map.naval);
  setDifficulty(cfg.difficulty);
  G.aiCash = Math.round(G.aiCash * startMoney(1));
  [AI.rally.x, AI.rally.z] = at1(146, -146);
  G.BLD = G.ents.filter(e => e.isBuilding);
  rebuildBld();
  PW[0] = powerOf(0);
  PW[1] = powerOf(1);
  [cam.x, cam.z] = at(-162, 162);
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
  ensureTerrain(); // the last-used map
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
    udef,
    bdef,
    factionOf,
    castPower,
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
