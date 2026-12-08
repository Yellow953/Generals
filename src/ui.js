import { $, BD, BUILD_ORDER, MAP, RESEARCH, SELL_TIME, TEAM, UD } from './defs.js';
import { bdef, buildList, powerDef, udef } from './factions.js';
import { TARGETED, launchPower } from './powers.js';
import { cam, scene } from './scene.js';
import { mkBuilding } from './models.js';
import { groundH, onBridge } from './terrain.js';
import { bLocal, obbHit, touchesShore, walkable } from './pathfinding.js';
import { ICON } from './icons.js';
import { initAudio, say, sfx } from './audio.js';
import { G, PW, footY, powers, spawnBuilding, targetRing } from './state.js';
import { HEAL, isOffline, screenToGround, techMissing } from './helpers.js';
import { sellValue, startSell } from './buildings.js';
import { unloadShip } from './units.js';
import { freeOil, nodeBlocks } from './economy.js';
import { mouse } from './input.js';

/* ---------------- UI ---------------- */

function toast(t, warn) {
  const el = $('toast');
  el.textContent = t;
  el.className = warn ? 'warn' : '';
  el.style.opacity = 1;
  G.toastT = 2.6;
}
let cmdBtns = [];
function setSel(arr) {
  G.sel = arr.filter(e => !e.dead);
  for (const e of G.ents) {
    if (e.ring) e.ring.visible = false;
    if (e.healRing) e.healRing.visible = false;
  }
  for (const e of G.sel) {
    e.ring.visible = true;
    if (e.healRing && e.team === 0) e.healRing.visible = true;
  }
  buildCmds();
  lastQ = '';
}
function buildCmds() {
  const box = $('cmds');
  box.innerHTML = '';
  cmdBtns = [];
  const mine = G.sel.filter(e => e.team === 0 && !e.dead);
  let list = [];
  if (mine.some(e => e.isUnit && e.d.builder))
    list = buildList(0).map(t => ({
      type: t,
      name: BD[t].name,
      cost: bdef(t, 0).cost,
      tip: BD[t].blurb,
      act: () => startPlace(t),
      req: () => techMissing(t, 0),
    }));
  else if (mine.length === 1 && mine[0].d && mine[0].d.cap)
    list = [
      {
        type: 'transport',
        name: 'Unload',
        cost: 0,
        act: () => {
          const tr = mine[0];
          if (!tr.cargo.length) return toast('Transport is empty');
          unloadShip(tr, tr.pos.x, tr.pos.z);
        },
      },
    ];
  else if (mine.some(e => e.isUnit && e.d.jet))
    list = [
      {
        type: 'jet',
        name: 'Return to base',
        cost: 0,
        act: () => {
          mine
            .filter(e => e.d.jet)
            .forEach(e => {
              e.resume = null;
              e.order = null;
              e.target = null;
            });
          toast('Jets returning to base');
        },
      },
    ];
  else if (mine.length && mine.every(e => e.isBuilding && !e.constructing && e.selling == null)) {
    if (mine.length === 1) {
      const b = mine[0];
      if (b.d.produces)
        list = b.d.produces.map(t => ({ type: t, name: udef(t, 0).name, cost: udef(t, 0).cost, tip: UD[t].blurb, act: () => queueUnit(b, t) }));
      if (b.type === 'tech')
        list = Object.entries(RESEARCH).map(([id, R]) => ({
          type: 'r_' + id,
          name: R.name,
          cost: R.cost,
          done: !!G.tech.done[id],
          tip: R.desc,
          act: () => {
            if (G.tech.done[id]) return toast(R.name + ' is already researched');
            if (G.tech.cur === id || G.tech.queue.includes(id)) return toast(R.name + ' is already queued');
            if (G.tech.queue.length >= 5) return toast('Research queue full', true);
            G.money -= R.cost;
            if (G.tech.cur) {
              G.tech.queue.push(id);
              toast(R.name + ' queued (#' + G.tech.queue.length + ')');
            } else {
              G.tech.cur = id;
              G.tech.t = 0;
              toast('Researching ' + R.name + ' — ' + R.desc);
            }
            buildCmds();
          },
        }));
    }
    if (mine.length === 1 && mine[0].d.charge)
      list.push({
        type: 'silo',
        name: 'Launch missile',
        cost: 0,
        act: () => {
          const b = mine[0];
          if ((b.charge || 0) < b.d.charge) return toast('Missile charging — ' + Math.ceil(b.d.charge - (b.charge || 0)) + ' s left');
          cancelModes();
          G.silo = b;
          G.targeting = 'silo';
          targetRing.visible = true;
          toast('Select the missile target — right-click to cancel');
        },
      });
    if (mine.some(e => e.type !== 'hq'))
      list.push({ type: 'sell', name: 'Sell', cost: 0, k: 'del', act: sellSel });
  }
  else if (mine.some(e => e.isUnit && !e.d.jet))
    list = [
      { type: 'amove', name: 'Attack-move', cost: 0, k: 'f', act: startAmove },
      { type: 'guard', name: 'Guard area', cost: 0, k: 'g', act: startGuard },
      { type: 'hold', name: 'Hold position', cost: 0, k: 'v', act: holdSel },
      { type: 'stop', name: 'Stop', cost: 0, k: 'x', act: stopSel },
    ];
  if (mine.length === 1 && mine[0].d.hangar && !mine[0].dead)
    list.unshift({
      type: 'fighter',
      name: udef('fighter', 0).name,
      cost: UD.fighter.cost,
      act: () => {
        const c = mine[0];
        if (G.ents.filter(j => !j.dead && j.home === c).length + c.queue.length >= c.d.hangar) return toast('Hangar full — 4 fighters max', true);
        G.money -= UD.fighter.cost;
        c.queue.push({ type: 'fighter', t: 0 });
        toast('Fighter building…');
      },
    });
  box.style.setProperty('--cols', Math.max(5, Math.ceil(list.length / 2)));
  list.forEach((it, i) => {
    const el = document.createElement('button');
    el.className = 'cmd';
    el.innerHTML = `<img src="${ICON[it.type]}" alt=""><span class="hk">${it.k ? it.k.toUpperCase() : i + 1}</span><span class="price">${it.cost ? '$' + it.cost.toLocaleString() : ''}</span><div class="lbl">${it.name}<span class="cost"></span></div>`;
    el.addEventListener('click', () => pressCmd(i));
    if (it.tip) el.title = it.tip;
    if (it.done) el.classList.add('done');
    box.appendChild(el);
    cmdBtns.push({ el, it, costEl: el.querySelector('.cost'), priceEl: el.querySelector('.price'), txt: '' });
  });
  if (!list.length) {
    const msg = G.sel.length
      ? G.sel[0].team === 1
        ? 'Enemy structure/unit'
        : G.sel[0].constructing
          ? 'Under construction…'
          : 'Right-click the map to command'
      : 'Select a unit or structure';
    box.innerHTML = `<div class="empty">${msg}</div>`;
  }
}
/* ---- unit commands (card buttons and hotkeys F / G / X) ---- */

const GUARD_R_GROUND = 32; // radius of the area a ground unit guards
const myUnits = () => G.sel.filter(e => e.team === 0 && !e.dead && e.isUnit && !e.d.jet);
function startAmove() {
  if (!myUnits().some(u => u.d.dmg)) return toast('Select combat units first');
  cancelModes();
  G.amoveMode = true;
  toast('Attack-move: click a destination — units fight everything on the way · right-click cancels');
}
function sellSel() {
  const bs = G.sel.filter(e => e.team === 0 && e.isBuilding && !e.dead && e.type !== 'hq');
  if (!bs.length) return;
  let total = 0;
  for (const b of bs) if (startSell(b)) total += sellValue(b);
  if (!total) return;
  toast('Selling for $' + total.toLocaleString() + ' — ' + SELL_TIME + ' s');
  sfx('click');
  buildCmds();
}
function startGuard() {
  if (!myUnits().some(u => u.d.dmg)) return toast('Select combat units first');
  cancelModes();
  G.guardMode = true;
  toast('Guard: click the area to guard — units defend that circle and return to it · right-click cancels');
}
function issueGuard(units, x, z) {
  const n = units.length,
    cols = Math.ceil(Math.sqrt(n)),
    rows = Math.ceil(n / cols),
    sp = 4;
  units.forEach((u, i) => {
    const ox = ((i % cols) - (cols - 1) / 2) * sp,
      oz = (Math.floor(i / cols) - (rows - 1) / 2) * sp;
    u.order = { t: 'guard', x: x + ox, z: z + oz, r: GUARD_R_GROUND };
    u.target = null;
    u.hold = false;
  });
  toast('Guarding area');
}
function holdSel() {
  const us = myUnits();
  if (!us.length) return;
  for (const u of us) {
    u.order = null;
    u.target = null;
    u.hold = true;
  }
  toast('Holding position');
  sfx('click');
}
function stopSel() {
  const us = myUnits();
  if (!us.length) return;
  for (const u of us) {
    u.order = null;
    u.target = null;
    u.hold = false;
    u.resume = null;
    u.unloadAt = null;
    if (u.d.hauler) u.manual = true;
  }
  sfx('click');
}

/* ---- control groups: Ctrl+1–9 assign, 1–9 (or Shift+1–9) recall, tap twice to jump the camera ---- */
const groups = Array.from({ length: 9 }, () => []);
let lastGroupKey = -1,
  lastGroupT = 0,
  groupsHtml = '';
const liveGroup = i => (groups[i] = groups[i].filter(e => !e.dead));
function assignGroup(i) {
  const mine = G.sel.filter(e => e.team === 0 && !e.dead);
  groups[i] = mine.slice();
  toast(mine.length ? `Group ${i + 1}: ${mine.length} selected` : `Group ${i + 1} cleared`);
  sfx('click');
  updGroupsUI();
}
function recallGroup(i) {
  const g = liveGroup(i);
  if (!g.length) return false;
  const now = performance.now();
  if (lastGroupKey === i && now - lastGroupT < 400) {
    cam.x = g.reduce((a, e) => a + e.pos.x, 0) / g.length;
    cam.z = g.reduce((a, e) => a + e.pos.z, 0) / g.length + 6;
  }
  lastGroupKey = i;
  lastGroupT = now;
  setSel(g.slice());
  sfx('click');
  return true;
}
function updGroupsUI() {
  const h = groups
    .map((_, i) => [i, liveGroup(i).length])
    .filter(([, n]) => n)
    .map(([i, n]) => `<button data-g="${i}"><b>${i + 1}</b>${n}</button>`)
    .join('');
  if (h === groupsHtml) return;
  groupsHtml = h;
  $('groups').innerHTML = h;
}
$('groups').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (b) recallGroup(+b.dataset.g);
});

function pressCmd(i) {
  const c = cmdBtns[i];
  if (!c) return;
  initAudio();
  if (c.it.done) return toast(c.it.name + ' is already researched');
  const miss = c.it.req ? c.it.req() : [];
  if (miss.length) {
    toast('Requires ' + miss.map(r => BD[r].name).join(' + '), true);
    sfx('err');
    return;
  }
  if (G.money < c.it.cost) {
    toast('Insufficient funds', true);
    say('Insufficient funds');
    sfx('err');
    return;
  }
  sfx('click');
  c.it.act();
}
function jetsFor(b) {
  return (
    G.ents.filter(j => !j.dead && j.d.jet && j.home === b).length + b.queue.filter(q => UD[q.type].jet).length
  );
}
function queueUnit(b, t) {
  if (b.queue.length >= 5) {
    toast('Queue full');
    return;
  }
  if (UD[t].jet && jetsFor(b) >= 4) {
    toast('Airfield full — 4 jets max', true);
    sfx('err');
    return;
  }
  G.money -= udef(t, 0).cost;
  b.queue.push({ type: t, t: 0 });
  lastQ = '';
}
function startPlace(t) {
  cancelModes();
  const miss = techMissing(t, 0);
  if (miss.length) {
    toast('Requires ' + miss.map(r => BD[r].name).join(' + '), true);
    sfx('err');
    return;
  }
  const g = mkBuilding(t, 0);
  g.traverse(o => {
    if (o.isMesh) {
      o.material = o.material.clone();
      o.material.transparent = true;
      o.material.opacity = 0.55;
      o.castShadow = false;
    }
  });
  const foot = new THREE.Mesh(
    new THREE.PlaneGeometry(BD[t].w, BD[t].d),
    new THREE.MeshBasicMaterial({ color: 0x33ff66, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  foot.rotation.x = -Math.PI / 2;
  foot.position.y = 0.6;
  g.add(foot);
  scene.add(g);
  G.placing = { type: t, g, foot, ok: false, x: 0, z: 0, rot: 0, hold: null };
  toast('Place ' + BD[t].name + ' — hold click and drag (or R) to rotate · right-click cancels');
  updPlace();
}
function canPlace(t, x, z, rot) {
  const d = BD[t];
  rot = rot || 0;
  const rr = Math.hypot(d.w, d.d) / 2;
  if (Math.abs(x) + rr > MAP - 3 || Math.abs(z) + rr > MAP - 3) return false;
  if (t === 'derrick') {
    // exactly on a free oil field, with no enemy standing there
    return !!freeOil(x, z, 1) && !G.ents.some(e => !e.dead && e.isUnit && e.team === 1 && Math.hypot(e.pos.x - x, e.pos.z - z) < d.w / 2 + e.r);
  }
  if (nodeBlocks(x, z, d.w, d.d)) return false;
  if (t === 'dock' && !touchesShore(x, z, d.w, d.d, rot)) return false;
  let lo = 99,
    hi = -99;
  for (let a = -1; a <= 1; a += 0.5)
    for (let b = -1; b <= 1; b += 0.5) {
      const lx = (a * d.w) / 2,
        lz = (b * d.d) / 2,
        px = x + lx * Math.cos(rot) + lz * Math.sin(rot),
        pz = z - lx * Math.sin(rot) + lz * Math.cos(rot);
      if (!walkable(px, pz) || onBridge(px, pz)) return false;
      const h = groundH(px, pz);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
  if (t === 'dock' ? hi - lo > 2.6 || lo < -1.2 : hi - lo > (t === 'airfield' ? 2.8 : 1.8) || lo < -0.4) return false;
  for (const b of G.ents) {
    if (b.dead) continue;
    if (b.isBuilding) {
      if (obbHit(x, z, d.w, d.d, rot, b.pos.x, b.pos.z, b.d.w, b.d.d, b.rot || 0, 1)) return false;
    } else if (b.team === 1) {
      const [lx, lz] = bLocal({ pos: { x, z }, rot }, b.pos.x, b.pos.z);
      if (Math.abs(lx) < d.w / 2 + b.r && Math.abs(lz) < d.d / 2 + b.r) return false;
    }
  }
  return true; // anywhere on clear, flat ground
}
function updPlace() {
  if (!G.placing) return;
  const p = G.placing.hold ? { x: G.placing.x, z: G.placing.z } : screenToGround(mouse.x, mouse.y);
  if (!p) return;
  const field = G.placing.type === 'derrick' && freeOil(p.x, p.z, 14), // snaps onto a nearby oil field
    x = field ? field.pos.x : Math.round(p.x),
    z = field ? field.pos.z : Math.round(p.z),
    pd = BD[G.placing.type];
  G.placing.g.position.set(x, footY(x, z, pd.w, pd.d, G.placing.rot), z);
  // the preview glides between the 45° steps (the short way round)
  const turn = (G.placing.rot || 0) - G.placing.g.rotation.y;
  G.placing.g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.35;
  G.placing.x = x;
  G.placing.z = z;
  G.placing.ok = canPlace(G.placing.type, x, z, G.placing.rot);
  G.placing.foot.material.color.set(G.placing.ok ? 0x33ff66 : 0xff3333);
}
function tryPlace() {
  const t = G.placing.type;
  if (!G.placing.ok) {
    toast(t === 'derrick' ? 'Oil Derricks can only be built on a free oil field (the black pools near your base)' : G.placing.type === 'dock' ? "Docks must be built on the shore, touching the water" : "Can't build there — the ground must be clear and flat", true);
    sfx('err');
    return;
  }
  if (G.money < bdef(t, 0).cost) {
    toast('Insufficient funds', true);
    sfx('err');
    return;
  }
  if (techMissing(t, 0).length) {
    toast('Requirement lost — rebuild the missing building first', true);
    sfx('err');
    return;
  }
  G.money -= bdef(t, 0).cost;
  const s = spawnBuilding(t, 0, G.placing.x, G.placing.z, false, G.placing.rot);
  const dz = G.sel
    .filter(e => e.isUnit && e.d.builder && e.team === 0 && !e.dead)
    .sort(
      (a, b) =>
        Math.hypot(a.pos.x - s.pos.x, a.pos.z - s.pos.z) - Math.hypot(b.pos.x - s.pos.x, b.pos.z - s.pos.z),
    );
  if (dz[0]) {
    dz[0].order = { t: 'build', site: s };
    dz[0].target = null;
  }
  sfx('build');
  cancelPlace();
}
function cancelPlace() {
  if (G.placing) {
    scene.remove(G.placing.g);
    G.placing = null;
  }
}
function cancelModes() {
  G.amoveMode = false;
  G.guardMode = false;
  cancelPlace();
  G.targeting = null;
  targetRing.visible = false;
  updPowersUI(true);
}
function issueMove(units, x, z, amove) {
  const n = units.length,
    cols = Math.ceil(Math.sqrt(n)),
    rows = Math.ceil(n / cols),
    sp = 4;
  units.forEach((u, i) => {
    const ox = ((i % cols) - (cols - 1) / 2) * sp,
      oz = (Math.floor(i / cols) - (rows - 1) / 2) * sp;
    u.order = { t: u.d.jet ? 'guard' : amove ? 'amove' : 'move', x: x + ox, z: z + oz };
    u.target = null;
    u.resume = null;
    if (u.d.hauler) u.manual = true; // steered by hand: stays put until sent to supplies again
    if (u.d.cap) u.unloadAt = u.cargo.length && groundH(x, z) > -0.9 ? { x, z } : null;
  });
  if (units.some(u => u.d.jet) && units[0].team === 0)
    toast('Jets guarding area — they return to rearm when out of missiles');
}

function updPowersUI(force) {
  for (const k of ['air', 'para']) {
    const P = powers[k],
      el = $('pw-' + k);
    const ready = P.cd <= 0;
    $('pw-' + k + '-cd').style.height = (ready ? 0 : (P.cd / P.max) * 100) + '%';
    $('pw-' + k + '-t').textContent =
      G.targeting === k ? 'Click a target…' : ready ? 'READY' : Math.ceil(P.cd) + 's';
    el.classList.toggle('ready', ready && G.targeting !== k);
    el.classList.toggle('active', G.targeting === k);
  }
}
function pressPower(k) {
  initAudio();
  if (G.over || !G.started) return;
  const P = powers[k],
    pd = powerDef(0, k);
  if (P.cd > 0) {
    toast(P.name + ' not ready');
    sfx('err');
    return;
  }
  cancelPlace();
  if (!TARGETED.has(pd.kind)) {
    launchPower(k); // instant powers (repair, cash, reinforcements) need no target
    return;
  }
  G.targeting = G.targeting === k ? null : k;
  targetRing.visible = !!G.targeting;
  targetRing.material.color.set(pd.kind === 'drop' ? 0x6bff6b : pd.kind === 'emp' ? 0x7fd0ff : 0xff4030);
  targetRing.scale.setScalar(pd.kind === 'bombs' ? 1 : pd.kind === 'drop' ? 0.6 : (pd.rad || 8) / 8);
  if (G.targeting) toast('Select ' + P.name + ' target — right-click to cancel');
  updPowersUI(true);
}
$('pw-air').addEventListener('click', () => pressPower('air'));
$('pw-para').addEventListener('click', () => pressPower('para'));

let lastQ = '';
function updInfo() {
  const n = $('selName'),
    s = $('selSub'),
    hp = $('hpfill'),
    q = $('queue');
  const live = G.sel.filter(e => !e.dead);
  if (!live.length) {
    n.textContent = 'No selection';
    s.textContent = 'Drag to select · right-click to command';
    hp.parentNode.style.visibility = 'hidden';
    if (lastQ !== 'x') {
      q.innerHTML = '';
      lastQ = 'x';
    }
    return;
  }
  hp.parentNode.style.visibility = 'visible';
  let ratio;
  if (live.length === 1) {
    const e = live[0];
    ratio = e.hp / e.maxHp;
    n.textContent = (e.team === 1 ? 'Enemy ' : '') + e.d.name;
    n.style.color = TEAM[e.team].css;
    let st = Math.ceil(e.hp) + ' / ' + e.maxHp + ' HP';
    if (e.constructing)
      st =
        'Under construction — ' +
        Math.floor(e.progress * 100) +
        '%' +
        (G.ents.some(u => u.order && u.order.site === e) ? '' : ' (needs a dozer)');
    else if (e.isUnit && e.order && e.order.t === 'repair')
      st =
        'Repairing ' +
        e.order.site.d.name +
        ' — ' +
        Math.floor((e.order.site.hp / e.order.site.maxHp) * 100) +
        '%';
    else if (isOffline(e)) st = 'OFFLINE — low power';
    else if (e.isUnit && e.order && e.order.t === 'build')
      st = 'Building ' + e.order.site.d.name + ' — ' + Math.floor(e.order.site.progress * 100) + '%';
    else if (e.isUnit && e.d.jet)
      st +=
        ' · Missiles ' +
        e.ammo +
        '/' +
        e.d.ammo +
        ' · ' +
        (e.landed
          ? e.ammo < e.d.ammo
            ? 'Rearming'
            : 'Landed'
          : e.tk
            ? 'Taking off'
            : e.target
              ? 'Attacking'
              : e.order && e.order.t === 'guard'
                ? 'Guarding area'
                : 'Returning to base');
    else if (e.isUnit && e.d.hauler)
      st += ' · ' + (e.manual ? 'Parked — right-click supplies to resume' : e.order ? 'Moving' : e.haulState || 'Waiting') + (e.cash ? ' · carrying $' + e.cash : '');
    else if (e.isUnit)
      st +=
        ' · ' +
        (e.dropping ? 'Dropping' : e.target ? 'Engaging' : e.order ? 'Moving' : 'Idle') +
        (e.d.minRange ? ' · min range ' + e.d.minRange : '');
    else if (e.type === 'airfield')
      st += ' · Jets ' + G.ents.filter(j => !j.dead && j.d.jet && j.home === e).length + '/4';
    else {
      if (e.type === 'derrick') st += ' · Oil stored $' + Math.floor(e.oil || 0) + ' / ' + e.d.store;
      if (e.type === 'tech')
        st += G.tech.cur ? ' · Researching ' + RESEARCH[G.tech.cur].name + ' ' + Math.floor((G.tech.t / RESEARCH[G.tech.cur].time) * 100) + '%' + (G.tech.queue.length ? ' (+' + G.tech.queue.length + ' queued)' : '') : ' · Research idle';
      else if (HEAL[e.type]) st += ' · ' + HEAL[e.type].label;
      else if (e.d.power) st += ' · Power ' + (e.d.power > 0 ? '+' : '') + e.d.power;
    }
    s.textContent = st;
    const key = e.id + ':' + e.queue?.map(x => x.type).join(',');
    if (e.isBuilding && e.team === 0 && e.queue) {
      if (key !== lastQ) {
        lastQ = key;
        q.innerHTML = '';
        e.queue.forEach((it, i) => {
          const d = document.createElement('div');
          d.className = 'qi';
          d.title = 'Click to cancel';
          d.innerHTML = `<img src="${ICON[it.type]}"><div class="qp"></div>`;
          d.addEventListener('mousedown', ev => {
            ev.stopPropagation();
            const idx = e.queue.indexOf(it);
            if (idx >= 0) {
              e.queue.splice(idx, 1);
              G.money += udef(it.type, 0).cost;
              lastQ = '';
              sfx('click');
            }
          });
          q.appendChild(d);
        });
      }
      const bars = q.querySelectorAll('.qp');
      e.queue.forEach((it, i) => {
        if (bars[i]) bars[i].style.width = (it.t / udef(it.type, 0).time) * 100 + '%';
      });
    } else if (lastQ !== 'x') {
      q.innerHTML = '';
      lastQ = 'x';
    }
  } else {
    const c = {};
    let h = 0,
      m = 0;
    live.forEach(e => {
      c[e.d.name] = (c[e.d.name] || 0) + 1;
      h += e.hp;
      m += e.maxHp;
    });
    ratio = h / m;
    n.textContent = live.length + ' units selected';
    n.style.color = '#f5c518';
    s.textContent = Object.entries(c)
      .map(([k, v]) => v + '× ' + k)
      .join(' · ');
    if (lastQ !== 'x') {
      q.innerHTML = '';
      lastQ = 'x';
    }
  }
  hp.style.width = ratio * 100 + '%';
  hp.style.background = ratio > 0.6 ? '#5fd35f' : ratio > 0.3 ? '#e8c53a' : '#e0483a';
}
function updTop(dt) {
  G.shownMoney += (G.money - G.shownMoney) * Math.min(1, dt * 8);
  if (Math.abs(G.money - G.shownMoney) < 1) G.shownMoney = G.money;
  $('money').textContent = '$' + Math.round(G.shownMoney).toLocaleString();
  const [p, c] = PW[0];
  $('ptext').textContent = c + '/' + p;
  $('pfill').style.width = (p ? Math.min(100, (c / p) * 100) : 100) + '%';
  $('pfill').style.background = c > p ? '#e0483a' : c > p * 0.8 ? '#e8c53a' : '#5fd35f';
  $('lowpower').style.display = c > p ? 'block' : 'none';
  const t = Math.floor(G.gameT);
  $('clock').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  for (const b of cmdBtns) {
    const miss = b.it.req ? b.it.req() : [];
    const res = b.it.type.startsWith('r_') ? b.it.type.slice(2) : null;
    b.el.classList.toggle('off', !b.it.done && G.money < b.it.cost);
    b.el.classList.toggle('locked', miss.length > 0);
    b.el.classList.toggle('active', !!res && (G.tech.cur === res || G.tech.queue.includes(res)));
    const txt = miss.length
      ? 'Needs ' + miss.map(r => BD[r].name).join(' + ')
      : b.it.done
        ? '\u2713 Researched'
        : res && G.tech.cur === res
          ? 'Researching ' + Math.floor((G.tech.t / RESEARCH[res].time) * 100) + '%'
          : res && G.tech.queue.includes(res)
            ? 'Queued #' + (G.tech.queue.indexOf(res) + 1)
            : '';
    if (txt !== b.txt) {
      b.txt = txt;
      if (b.costEl) b.costEl.textContent = txt;
    }
    if (b.priceEl) b.priceEl.style.display = !txt && b.it.cost ? '' : 'none';
  }
}

export { sellSel, GUARD_R_GROUND, issueGuard, startGuard, assignGroup, buildCmds, canPlace, cancelModes, cancelPlace, cmdBtns, groups, holdSel, issueMove, myUnits, pressCmd, recallGroup, setSel, startAmove, stopSel, toast, tryPlace, updGroupsUI, updInfo, updPlace, updPowersUI, updTop };
