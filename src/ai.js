import { BD, ED, rnd } from './defs.js';
import { bdef, facBuildings, fswap, isBanned, powerDef, udef } from './factions.js';
import { groundH } from './terrain.js';
import { GN, NINF, cIdx, cPos, navOk, nearestFree, touchesShore, walkable } from './pathfinding.js';
import { say } from './audio.js';
import { G, spawnBuilding, spawnUnitFrom } from './state.js';
import { canHit, cls, powerFactor, rectDist, techMissing } from './helpers.js';
import { TARGETED, castPower, findHQ } from './powers.js';
import { toast } from './ui.js';
import { homeNodes, nodeBlocks } from './economy.js';

/* ---------------- enemy AI ---------------- */
/* Difficulty presets. Everything the AI does that can be tuned lives here; `normal` is the original
   balance plus the new behaviours at a moderate level.
   start/every: first attack wave and gap between waves (s) · wave0/waveStep/waveMax: wave size
   prod: production interval multiplier (<1 = faster) · startCash / cash: starting money and income multiplier
   dozers: how many builders it keeps (it starts with one, like you) · trucks: supply trucks it keeps
   buildGap: seconds it waits between starting two new buildings (how fast its base grows)
   heliFirst/heli: first / repeat helicopter timer (s) · counters: build units that counter yours
   smart: chance a wave picks a weakly defended economy target instead of the nearest building
   airstrike {from, cd}: AI generals airstrike · jets {from, max}: Raptor raids on targets without AA
   factories / barracks: how many it builds · dmg / armor: how much harder its units hit and how much damage
   they shrug off · defend: its idle army rushes to a base under attack · harass: seconds between small raids
   on your trucks and derricks · support: also uses its second generals power */
const DIFFS = {
  easy: {
    id: 'easy', name: 'Easy', desc: 'Slower build-up, small waves, no airstrikes or jets. Good for learning the game.',
    start: 180, every: 90, wave0: 3, waveStep: 1, waveMax: 10, prod: 1.7, startCash: 5000, cash: 0.65, dozers: 1, buildGap: 24, trucks: 2,
    heliFirst: 240, heli: 80, fleet: 3, counters: false, smart: 0, airstrike: null, jets: null,
    factories: 1, barracks: 1, dmg: 0.9, armor: 1, defend: false, harass: 0, support: false,
  },
  normal: {
    id: 'normal', name: 'Normal', desc: 'Steady waves that adapt to your army, occasional airstrikes and jet raids.',
    start: 120, every: 60, wave0: 5, waveStep: 2, waveMax: 20, prod: 1.1, startCash: 9000, cash: 1.1, dozers: 2, buildGap: 12, trucks: 3,
    heliFirst: 150, heli: 40, fleet: 7, counters: true, smart: 0.6,
    airstrike: { from: 240, cd: 120 }, jets: { from: 300, max: 2 },
    factories: 2, barracks: 1, dmg: 1, armor: 1, defend: true, harass: 80, support: true,
  },
  hard: {
    id: 'hard', name: 'Hard', desc: 'Early pressure, big waves, targets your power and economy, frequent airstrikes and jet squadrons.',
    start: 90, every: 45, wave0: 7, waveStep: 3, waveMax: 30, prod: 0.85, startCash: 13000, cash: 1.7, dozers: 3, buildGap: 6, trucks: 5,
    heliFirst: 100, heli: 25, fleet: 10, counters: true, smart: 0.9,
    airstrike: { from: 150, cd: 75 }, jets: { from: 180, max: 4 },
    factories: 3, barracks: 2, dmg: 1.2, armor: 1.2, defend: true, harass: 50, support: true,
  },
};
const AI = {
  diff: DIFFS.normal,
  stats: { waves: 0, strikes: 0, raids: 0 },
  strikeCd: 0,
  raidT: 0,
  jetT: 0,
  mixT: -99,
  mix: { veh: 0, inf: 0, air: 0 },
  tank: 30,
  inf: 12,
  air: 180,
  attackAt: 120,
  wave: 4,
  rally: { x: 36 + ED[0], z: -36 + ED[1] },
  retarget: 0,
  fi: 0,
  bi: 0,
  ni: 0,
  plan: [],
  dozerT: 0,
  buildT: 0,
  reserve: 0,
};
// Build order and base layout (south-west player view; deploy() mirrors it for the other start).
// Slots are tried in this order whenever the tech tree allows it and the AI can afford it.
const AI_ORDER = [
  ['power', 56, -56],
  ['supply', 68, -36],
  ['barracks', 74, -50],
  ['power', 90, -52],
  ['factory', 50, -77],
  ['turret', 42, -50],
  ['power', 100, -36],
  ['turret', 58, -40],
  ['sam', 66, -32],
  ['airfield', 88, -96],
  ['howitzer', 44, -92],
  ['turret', 36, -68],
  ['sam', 30, -58],
];
// Is this a legal, flat, dry spot for the building? (the AI doesn't use the player's placement rules)
function siteOk(type, x, z) {
  const d = BD[type];
  let lo = 99,
    hi = -99;
  for (let a = -1; a <= 1; a += 0.5)
    for (let b = -1; b <= 1; b += 0.5) {
      const px = x + (a * d.w) / 2,
        pz = z + (b * d.d) / 2;
      if (!walkable(px, pz)) return false;
      const h = groundH(px, pz);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
  return hi - lo <= (type === 'airfield' ? 2.8 : 1.8) && lo >= -0.4;
}
// Nearest legal spot to (x,z): the layout is authored for one map, so on others slots may land on rock or water.
function findSite(type, x, z, taken = []) {
  const free = (px, pz) =>
    siteOk(type, px, pz) && !nodeBlocks(px, pz, BD[type].w, BD[type].d) && !taken.some(t => Math.abs(px - t.x) < (BD[type].w + BD[t.type].w) / 2 + 1 && Math.abs(pz - t.z) < (BD[type].d + BD[t.type].d) / 2 + 1);
  if (free(x, z)) return [x, z];
  for (let r = 4; r <= (type === 'airfield' ? 100 : 44); r += 4)
    for (let k = 0; k < 12; k++) {
      const px = x + Math.cos((k * Math.PI) / 6) * r,
        pz = z + Math.sin((k * Math.PI) / 6) * r;
      if (free(px, pz)) return [px, pz];
    }
  return null;
}
// `at` maps canonical layout coordinates to this map's enemy start (see startXf in maps.js).
// A shoreline spot for the AI's Naval Dock: dry flat footprint with one side touching navigable water.
function findDockSite(hx, hz) {
  const d = BD.dock;
  for (let r = 24; r <= 150; r += 2)
    for (let k = 0; k < 48; k++) {
      const x = hx + Math.cos((k * Math.PI) / 24) * r,
        z = hz + Math.sin((k * Math.PI) / 24) * r;
      let ok = true,
        lo = 99,
        hi = -99;
      for (let a = -1; a <= 1 && ok; a += 0.5)
        for (let b = -1; b <= 1; b += 0.5) {
          const px = x + (a * d.w) / 2,
            pz = z + (b * d.d) / 2;
          if (!walkable(px, pz)) {
            ok = false;
            break;
          }
          const h = groundH(px, pz);
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      if (ok && hi - lo <= 2.6 && lo >= -1.2 && !nodeBlocks(x, z, d.w, d.d) && touchesShore(x, z, d.w, d.d, 0)) return [x, z];
    }
  return null;
}
function setupAIBase(at, naval) {
  const slots = AI_ORDER.concat(facBuildings(1).map((t, i) => [t, 28 + i * 22, -92 + i * 6]));
  if (facBuildings(1).includes('silo')) slots.push(['power', 108, -62]);
  // more production lines on the harder settings, straight after the first ones are up
  const extra = [];
  for (let i = 1; i < AI.diff.factories; i++) extra.push(['factory', 50 + i * 24, -78], ['power', 104, -20 - i * 16]);
  for (let i = 1; i < AI.diff.barracks; i++) extra.push(['barracks', 92, -70]);
  slots.splice(8, 0, ...extra);
  AI.plan = [];
  const hqAt = at(182, -182),
    taken = [{ type: 'hq', x: hqAt[0], z: hqAt[1] }];
  for (const [type, x, z] of slots) {
    const [px, pz] = at(x + ED[0], z + ED[1]);
    const site = findSite(type, px, pz, taken);
    if (site) {
      const s = { type, x: site[0], z: site[1] };
      AI.plan.push(s);
      taken.push(s);
    }
  }
  // derricks on its two oil fields, once the War Factory is up
  const after = AI.plan.findIndex(p => p.type === 'factory') + 1;
  AI.plan.splice(after, 0, ...homeNodes('oil', 1).map(n => ({ type: 'derrick', x: n.pos.x, z: n.pos.z })));
  if (naval) {
    const hq = at(182, -182),
      dk = findDockSite(hq[0], hq[1]);
    if (dk) AI.plan.splice(5, 0, { type: 'dock', x: dk[0], z: dk[1] });
  }
}
// Where a ship should sail to attack: open water next to the player's nearest building that has any.
function navalGoal(u) {
  let best = null,
    bd = 1e9;
  for (const b of G.BLD) {
    if (b.team !== 0 || b.dead) continue;
    const d = Math.hypot(b.pos.x - u.pos.x, b.pos.z - u.pos.z);
    if (d >= bd) continue;
    const k0 = cIdx(b.pos.z) * GN + cIdx(b.pos.x),
      k = nearestFree(k0, k0, true, 90),
      nx = cPos(k % GN),
      nz = cPos((k / GN) | 0);
    if (!navOk(nx, nz)) continue;
    bd = d;
    best = { x: nx, z: nz };
  }
  return best;
}
const AIN = ['destroyer', 'submarine', 'destroyer', 'cruiser'];
// what the AI's country does not operate is skipped
const nextOf = (list, i) => {
  const ok = list.filter(t => !isBanned(t, 1));
  return ok[i % ok.length];
};
const AIF = ['tank', 'humvee', 'tank', 'avenger', 'tank', 'artillery', 'tank', 'towed', 'lrsam', 'tank', 'mrls'],
  AIB = ['ranger', 'ranger', 'missile'];
function setDifficulty(id) {
  const d = DIFFS[id] || DIFFS.normal;
  AI.diff = d;
  AI.wave = d.wave0;
  AI.attackAt = d.start;
  AI.air = d.heliFirst;
  AI.strikeCd = 0;
  AI.jetT = 0;
  AI.dozerT = 0;
  AI.truckT = 0;
  AI.buildT = 5; // first building shortly after the start
  G.aiCash = d.startCash;
  G.aiIncome = d.cash;
  AI.stats = { waves: 0, strikes: 0, raids: 0 };
  AI.navT = 20;
  AI.ni = 0;
  AI.navWaveT = 0;
  AI.harassT = d.harass;
  AI.supportCd = 120;
}
// What the player is fielding right now (refreshed every 5 s): the AI builds counters from it.
function playerMix() {
  if (G.gameT - AI.mixT < 5) return AI.mix;
  AI.mixT = G.gameT;
  const m = { veh: 0, inf: 0, air: 0 };
  for (const e of G.ents) {
    if (e.dead || e.team !== 0 || !e.isUnit || !e.d.dmg) continue;
    const c = cls(e);
    if (c === 'air') m.air++;
    else if (c === 'inf') m.inf++;
    else if (c === 'veh') m.veh++;
  }
  return (AI.mix = m);
}
function pickFactoryUnit() {
  const base = fswap(nextOf(AIF, AI.fi++), 1);
  if (!AI.diff.counters) return base;
  const m = playerMix();
  if (m.air && Math.random() < Math.min(0.55, 0.2 + 0.12 * m.air)) return fswap('avenger', 1);
  if (m.inf >= 6 && m.inf > m.veh * 1.5 && Math.random() < 0.4) return fswap('humvee', 1);
  return base;
}
function pickBarracksUnit() {
  const base = fswap(AIB[AI.bi++ % AIB.length], 1);
  if (AI.diff.counters && playerMix().veh >= 5 && Math.random() < 0.6) return fswap('missile', 1);
  return base;
}
// Wave target: sometimes (AI.diff.smart) a weakly defended economy building, otherwise the nearest one.
const TARGET_BONUS = { power: 70, supply: 55, derrick: 50, factory: 35, airfield: 25, barracks: 15 };
function chooseWaveTarget(fromX, fromZ) {
  const mine = G.BLD.filter(b => b.team === 0 && !b.dead);
  if (!mine.length || Math.random() >= AI.diff.smart) return playerTarget(fromX, fromZ);
  const guns = mine.filter(b => b.type === 'turret' || b.type === 'sam');
  let best = null,
    bs = 1e9;
  for (const b of mine) {
    const defended = guns.filter(g => g !== b && Math.hypot(g.pos.x - b.pos.x, g.pos.z - b.pos.z) < 38).length;
    const sc = Math.hypot(b.pos.x - fromX, b.pos.z - fromZ) + defended * 55 - (TARGET_BONUS[b.type] || 0);
    if (sc < bs) {
      bs = sc;
      best = b;
    }
  }
  return best;
}
// AI generals airstrike: the densest cluster of the player's stuff, never next to its own units.
function updStrike(dt) {
  const d = AI.diff.airstrike,
    pd = powerDef(1, 'air');
  if (!d || G.gameT < d.from || !findHQ(1)) return;
  AI.strikeCd -= dt;
  if (AI.strikeCd > 0) return;
  if (!TARGETED.has(pd.kind)) {
    // repair / cash / reinforcements: no target needed
    AI.strikeCd = d.cd * (pd.max / 80);
    AI.stats.strikes++;
    castPower(1, 'air');
    return;
  }
  const mine = G.ents.filter(e => !e.dead && e.team === 0 && !e.dropping && cls(e) !== 'air');
  let best = null,
    bs = 0;
  for (const c of mine) {
    let sc = 0;
    for (const o of mine) {
      const dd = o.isBuilding ? rectDist(c.pos.x, c.pos.z, o) : Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
      if (dd < 11) sc += (o.isBuilding ? 2 : 1) + (o.type === 'power' || o.type === 'factory' ? 1 : 0);
    }
    if (sc > bs) {
      bs = sc;
      best = c;
    }
  }
  // bombs hit both teams, so never next to its own units
  const friendly =
    pd.kind === 'bombs' && best && G.ents.some(e => !e.dead && e.team === 1 && Math.hypot(e.pos.x - best.pos.x, e.pos.z - best.pos.z) < 18 + (pd.rad || 10));
  if (!best || bs < 4 || friendly) {
    AI.strikeCd = 8; // nothing worth hitting yet: look again shortly
    return;
  }
  AI.strikeCd = d.cd * (pd.max / 80);
  AI.stats.strikes++;
  toast('Enemy ' + pd.name + ' inbound!', true);
  castPower(1, 'air', best.pos.x, best.pos.z);
}
// Raptor raids: fully armed jets strike a ground target that has no anti-air nearby.
function updJets(dt) {
  const d = AI.diff.jets,
    af = G.BLD.find(b => b.team === 1 && b.type === 'airfield' && !b.constructing);
  if (!d || !af || G.gameT < d.from) return;
  const jets = G.ents.filter(e => !e.dead && e.team === 1 && e.d.jet);
  AI.jetT -= dt * powerFactor(1);
  const next = (AI.jn || 0) % 3 === 2 && !isBanned('bomber', 1) ? 'bomber' : fswap('jet', 1); // every third aircraft is a bomber
  if (AI.jetT <= 0 && jets.length < d.max && aiPay(next)) {
    AI.jn = (AI.jn || 0) + 1;
    AI.jetT = 45;
    spawnUnitFrom(af, next);
  }
  AI.raidT -= dt;
  if (AI.raidT > 0) return;
  AI.raidT = 6;
  const ready = jets.filter(j => j.landed && !j.order && j.ammo >= j.d.ammo);
  if (!ready.length) return;
  const aa = G.ents.filter(e => !e.dead && e.team === 0 && (e.type === 'sam' || e.d.arm === 'aa'));
  let best = null,
    bs = 1e9;
  for (const e of G.ents) {
    if (e.dead || e.team !== 0 || e.dropping || cls(e) === 'air' || !canHit(ready[0], e)) continue;
    if (aa.some(a => Math.hypot(a.pos.x - e.pos.x, a.pos.z - e.pos.z) < 48)) continue;
    const sc = Math.hypot(e.pos.x - af.pos.x, e.pos.z - af.pos.z) + (e.isBuilding ? 30 : 0) - (e.d.builder ? 40 : 0);
    if (sc < bs) {
      bs = sc;
      best = e;
    }
  }
  if (!best) return;
  AI.stats.raids++;
  for (const j of ready) {
    j.order = { t: 'attack' };
    j.target = best;
  }
}
function playerTarget(fromX, fromZ) {
  let best = null,
    bd = 1e9;
  for (const b of G.BLD) {
    if (b.team !== 0) continue;
    const d = Math.hypot(b.pos.x - fromX, b.pos.z - fromZ);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best || findHQ(0);
}
// A new spot for a Power Plant beyond the authored layout, near the AI's Command Center.
function addPowerSlot(hq) {
  const taken = AI.plan.concat(G.BLD.map(b => ({ type: b.type, x: b.pos.x, z: b.pos.z })));
  for (const [dx, dz] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30], [50, 50], [-50, 50], [50, -50], [-50, -50]]) {
    const site = findSite('power', hq.pos.x + dx, hq.pos.z + dz, taken);
    if (site) {
      const s = { type: 'power', x: site[0], z: site[1] };
      AI.plan.push(s);
      return s;
    }
  }
  return null;
}
// The AI builds its base like the player: a dozer is sent to each new building site (cost paid up front),
// following AI_ORDER and the tech tree. Destroyed buildings are simply rebuilt the same way, and lost
// dozers are replaced from the Command Center.
function updAIBuild(dt) {
  const hq = findHQ(1);
  if (!hq) return;
  const mine = G.BLD.filter(b => b.team === 1 && !b.dead);
  const done = t => mine.some(b => b.type === t && !b.constructing);
  const dozers = G.ents.filter(e => !e.dead && e.team === 1 && e.d.builder);
  const slotTaken = p => mine.some(b => b.type === p.type && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 3);
  // the same rectangle test findSite() plans with
  const blocked = p =>
    !slotTaken(p) && G.BLD.some(b => !b.dead && Math.abs(b.pos.x - p.x) < (b.d.w + BD[p.type].w) / 2 && Math.abs(b.pos.z - p.z) < (b.d.d + BD[p.type].d) / 2);
  const open = p => !slotTaken(p) && !techMissing(p.type, 1).length && !blocked(p);
  let next = AI.plan.find(open);
  // power comes first: if what stands (or is going up), plus the next building, would run short, build a plant
  const spare = mine.reduce((s, b) => s + (b.d.power || 0), 0) + (next ? bdef(next.type, 1).power || 0 : 0);
  if (spare < 0) next = AI.plan.find(p => p.type === 'power' && open(p)) || addPowerSlot(hq) || next;
  // save up for the next building before buying more units (otherwise expensive ones, like the Airfield, never get built)
  AI.reserve = next ? bdef(next.type, 1).cost : 0;
  // builders: one to start, more once power + barracks stand
  AI.dozerT -= dt;
  const want = !dozers.length ? 1 : done('power') && done('barracks') ? AI.diff.dozers : 1;
  if (dozers.length < want && AI.dozerT <= 0 && G.aiCash >= udef('dozer', 1).cost) {
    G.aiCash -= udef('dozer', 1).cost;
    spawnUnitFrom(hq, 'dozer');
    AI.dozerT = 12;
  }
  AI.buildT -= dt;
  const busy = new Set(dozers.map(d => d.order && d.order.t === 'build' && d.order.site));
  for (const d of dozers) {
    if (d.order && !(d.order.t === 'repair' && d.order.auto)) continue; // already busy
    const site = mine.find(b => b.constructing && !busy.has(b)); // a site whose builder died
    if (site) {
      d.order = { t: 'build', site };
      d.target = null;
      busy.add(site);
      continue;
    }
    if (AI.buildT <= 0 && next && G.aiCash >= bdef(next.type, 1).cost) {
      G.aiCash -= bdef(next.type, 1).cost;
      const s = spawnBuilding(next.type, 1, next.x, next.z, false);
      d.order = { t: 'build', site: s };
      d.target = null;
      AI.buildT = AI.diff.buildGap; // also keeps `next` / `mine` accurate: one new site per gap
      break;
    }
  }
}
// Pay for a unit from the AI treasury (keeping the reserve for buildings). False = can't afford it yet.
function aiPay(type) {
  const c = udef(type, 1).cost;
  if (G.aiCash < c + AI.reserve) return false;
  G.aiCash -= c;
  return true;
}
// Replace lost trucks and grow the fleet. Trucks are its income, so they ignore the building reserve.
function updTrucks(dt) {
  AI.truckT = (AI.truckT || 0) - dt;
  if (AI.truckT > 0) return;
  AI.truckT = 4;
  const sc = G.BLD.find(b => b.team === 1 && b.type === 'supply' && !b.constructing),
    cost = udef('truck', 1).cost;
  if (!sc || G.aiCash < cost) return;
  if (G.ents.filter(e => !e.dead && e.team === 1 && e.d.hauler).length >= AI.diff.trucks) return;
  G.aiCash -= cost;
  spawnUnitFrom(sc, 'truck');
  AI.truckT = 14;
}
// armed ground units that are not already out attacking (never dozers or trucks)
const army = () => G.ents.filter(e => e.isUnit && e.team === 1 && !e.dead && e.d.dmg && !e.attacking && !e.guard && !e.d.jet && !e.d.naval && !e.d.builder && !e.d.hauler);
// The nearest intruder close to any of its buildings draws the waiting army.
function defendBase() {
  const home = G.BLD.filter(b => b.team === 1 && !b.dead);
  const foe = G.ents.find(
    e => !e.dead && e.team === 0 && e.isUnit && !e.dropping && cls(e) !== 'air' && !e.d.naval && home.some(b => Math.hypot(b.pos.x - e.pos.x, b.pos.z - e.pos.z) < 50),
  );
  if (!foe) return;
  for (const u of army()) if (!u.target) u.order = { t: 'amove', x: foe.pos.x + rnd(5), z: foe.pos.z + rnd(5) };
}
// A few fast units slip out to hit supply trucks and derricks, between the big waves.
function updHarass(dt) {
  if (!AI.diff.harass || G.gameT < AI.diff.start) return;
  AI.harassT -= dt;
  if (AI.harassT > 0) return;
  const prey = G.ents.filter(e => !e.dead && e.team === 0 && (e.d.hauler || e.type === 'derrick' || e.d.builder));
  const raiders = army()
    .sort((a, b) => b.d.speed - a.d.speed)
    .slice(0, 3);
  if (!prey.length || raiders.length < 3) {
    AI.harassT = 10;
    return;
  }
  const t = prey[Math.floor(Math.random() * prey.length)];
  for (const u of raiders) {
    u.attacking = true;
    u.order = { t: 'amove', x: t.pos.x + rnd(4), z: t.pos.z + rnd(4) };
  }
  AI.harassT = AI.diff.harass;
}
// The second generals power: instant ones whenever ready, drops and the like onto your base.
function updSupport(dt) {
  if (!AI.diff.support || !findHQ(1)) return;
  AI.supportCd -= dt;
  if (AI.supportCd > 0 || G.gameT < AI.diff.start) return;
  const pd = powerDef(1, 'para');
  const t = playerTarget(AI.rally.x, AI.rally.z);
  if (!t) return;
  AI.supportCd = pd.max * (AI.diff.id === 'hard' ? 1.1 : 1.6);
  if (!TARGETED.has(pd.kind)) return void castPower(1, 'para');
  toast('Enemy ' + pd.name + ' inbound!', true);
  castPower(1, 'para', t.pos.x + rnd(12), t.pos.z + rnd(12));
}
function updAI(dt) {
  updAIBuild(dt);
  updTrucks(dt);
  updStrike(dt);
  updJets(dt);
  const lines = t => G.BLD.filter(b => b.team === 1 && b.type === t && !b.constructing),
    facs = lines('factory'),
    bars = lines('barracks'),
    fac = facs[AI.fi % (facs.length || 1)],
    bar = bars[AI.bi % (bars.length || 1)];
  const pf = powerFactor(1);
  AI.tank -= dt * pf;
  if (fac && AI.tank <= 0) {
    const type = pickFactoryUnit();
    if (aiPay(type)) {
      AI.tank = (Math.max(11, 24 - G.gameT / 50) * AI.diff.prod) / facs.length;
      const u = spawnUnitFrom(fac, type);
      u.order = { t: 'move', x: AI.rally.x + rnd(7), z: AI.rally.z + rnd(7) };
    } else {
      AI.fi--; // not enough money yet: same unit next time
      AI.tank = 2;
    }
  }
  AI.inf -= dt * pf;
  if (bar && AI.inf <= 0) {
    const type = pickBarracksUnit();
    if (aiPay(type)) {
      AI.inf = (Math.max(6, 10 - G.gameT / 90) * AI.diff.prod) / bars.length;
      const u = spawnUnitFrom(bar, type);
      u.order = { t: 'move', x: AI.rally.x + rnd(7), z: AI.rally.z + rnd(7) };
    } else {
      AI.bi--;
      AI.inf = 2;
    }
  }
  // navy (Archipelago): ships from the Naval Dock, sent out in groups against the player's coast
  const dock = G.BLD.find(b => b.team === 1 && b.type === 'dock' && !b.constructing);
  AI.navT = (AI.navT === undefined ? 20 : AI.navT) - dt * pf;
  if (dock) {
    const ships = G.ents.filter(e => e.isUnit && e.team === 1 && !e.dead && e.d.naval && e.d.dmg);
    if (AI.navT <= 0 && ships.length < AI.diff.fleet) {
      const type = nextOf(AIN, AI.ni++);
      if (aiPay(type)) {
        AI.navT = 26 * AI.diff.prod;
        spawnUnitFrom(dock, type);
      } else {
        AI.ni--;
        AI.navT = 3;
      }
    }
    const idle = ships.filter(e => !e.attacking);
    if (idle.length >= 2 && G.gameT >= 150 && (AI.navWaveT = (AI.navWaveT || 0) - dt) <= 0) {
      AI.navWaveT = 50;
      for (const u of idle) {
        const g = navalGoal(u);
        if (g) {
          u.attacking = true;
          u.order = { t: 'amove', x: g.x + rnd(6), z: g.z + rnd(6) };
        }
      }
    }
  }
  const af = G.BLD.find(b => b.team === 1 && b.type === 'airfield' && !b.constructing);
  AI.air -= dt * pf;
  if (af && AI.air <= 0) {
    // alternate helicopters and drones
    const air = (AI.hn || 0) % 2 ? 'drone' : fswap('heli', 1);
    if (!aiPay(air)) AI.air = 3;
    else {
      AI.air = AI.diff.heli;
      AI.hn = (AI.hn || 0) + 1;
      const u = spawnUnitFrom(af, air);
      u.order = { t: 'move', x: AI.rally.x + rnd(8), z: AI.rally.z + rnd(8) };
      if (!AI.warned) {
        AI.warned = true;
        toast('Enemy aircraft detected — build anti-air!', true);
        say('Enemy aircraft detected');
      }
    }
  }
  if (G.gameT >= AI.attackAt) {
    const grp = army();
    if (grp.length >= AI.wave) {
      const t = chooseWaveTarget(AI.rally.x, AI.rally.z);
      if (t) {
        grp.slice(0, AI.wave + 1).forEach(u => {
          u.attacking = true;
          u.order = { t: 'amove', x: t.pos.x + rnd(8), z: t.pos.z + rnd(8) };
        });
        AI.wave = Math.min(AI.diff.waveMax, AI.wave + AI.diff.waveStep);
        AI.attackAt = G.gameT + AI.diff.every;
        AI.stats.waves++;
        toast('Enemy attack wave incoming!', true);
        say('Enemy forces approaching');
      }
    }
  }
  updHarass(dt);
  updSupport(dt);
  AI.retarget -= dt;
  if (AI.retarget <= 0) {
    AI.retarget = 1;
    if (AI.diff.defend) defendBase();
    for (const u of G.ents)
      if (u.isUnit && u.team === 1 && !u.dead && u.attacking && !u.order && !u.target) {
        if (u.d.naval) {
          const g = navalGoal(u);
          if (g) u.order = { t: 'amove', x: g.x + rnd(6), z: g.z + rnd(6) };
          continue;
        }
        const t = playerTarget(u.pos.x, u.pos.z);
        if (t) u.order = { t: 'amove', x: t.pos.x + rnd(6), z: t.pos.z + rnd(6) };
      }
    for (const u of G.ents)
      if (
        u.isUnit &&
        u.team === 1 &&
        !u.dead &&
        u.guard &&
        !u.target &&
        !u.order &&
        Math.hypot(u.pos.x - u.home.x, u.pos.z - u.home.z) > 6
      )
        u.order = { t: 'amove', x: u.home.x, z: u.home.z };
  }
}

export { AI, DIFFS, setDifficulty, setupAIBase, updAI };
