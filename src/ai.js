import { BD, ED, UD, rnd } from './defs.js';
import { say } from './audio.js';
import { G, spawnBuilding, spawnUnitFrom } from './state.js';
import { canHit, cls, powerFactor, rectDist, techMissing } from './helpers.js';
import { airstrikeAt, findHQ } from './powers.js';
import { toast } from './ui.js';

/* ---------------- enemy AI ---------------- */
/* Difficulty presets. Everything the AI does that can be tuned lives here; `normal` is the original
   balance plus the new behaviours at a moderate level.
   start/every: first attack wave and gap between waves (s) · wave0/waveStep/waveMax: wave size
   prod: production interval multiplier (<1 = faster) · startCash / cash: starting money and income multiplier
   dozers: how many builders it keeps (it starts with one, like you)
   buildGap: seconds it waits between starting two new buildings (how fast its base grows)
   heliFirst/heli: first / repeat helicopter timer (s) · counters: build units that counter yours
   smart: chance a wave picks a weakly defended economy target instead of the nearest building
   airstrike {from, cd}: AI generals airstrike · jets {from, max}: Raptor raids on targets without AA */
const DIFFS = {
  easy: {
    id: 'easy', name: 'Easy', desc: 'Slower build-up, small waves, no airstrikes or jets. Good for learning the game.',
    start: 180, every: 100, wave0: 3, waveStep: 1, waveMax: 9, prod: 1.4, startCash: 6000, cash: 0.7, dozers: 1, buildGap: 26,
    heliFirst: 260, heli: 90, counters: false, smart: 0, airstrike: null, jets: null,
  },
  normal: {
    id: 'normal', name: 'Normal', desc: 'Steady waves that adapt to your army, occasional airstrikes and jet raids.',
    start: 120, every: 70, wave0: 4, waveStep: 2, waveMax: 16, prod: 1, startCash: 10000, cash: 1, dozers: 2, buildGap: 15,
    heliFirst: 180, heli: 55, counters: true, smart: 0.4,
    airstrike: { from: 300, cd: 150 }, jets: { from: 420, max: 1 },
  },
  hard: {
    id: 'hard', name: 'Hard', desc: 'Early pressure, big waves, targets your power and economy, frequent airstrikes and jet squadrons.',
    start: 80, every: 50, wave0: 5, waveStep: 3, waveMax: 22, prod: 0.75, startCash: 12000, cash: 1.3, dozers: 3, buildGap: 8,
    heliFirst: 120, heli: 40, counters: true, smart: 0.85,
    airstrike: { from: 180, cd: 90 }, jets: { from: 240, max: 3 },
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
  plan: [],
  dozerT: 0,
  buildT: 0,
  reserve: 0,
};
// Build order and base layout (south-west player view; deploy() mirrors it for the other start).
// Slots are tried in this order whenever the tech tree allows it and the AI can afford it.
const AI_ORDER = [
  ['power', 56, -56],
  ['barracks', 74, -50],
  ['supply', 92, -74],
  ['power', 90, -52],
  ['factory', 50, -77],
  ['turret', 42, -50],
  ['power', 100, -36],
  ['turret', 58, -40],
  ['sam', 66, -32],
  ['airfield', 88, -96],
  ['turret', 36, -68],
  ['sam', 30, -58],
];
function setupAIBase(at) {
  AI.plan = AI_ORDER.map(([type, x, z]) => {
    const [px, pz] = at(x + ED[0], z + ED[1]);
    return { type, x: px, z: pz };
  });
}
const AIF = ['tank', 'humvee', 'tank', 'avenger', 'tank', 'artillery'],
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
  AI.buildT = 5; // first building shortly after the start
  G.aiCash = d.startCash;
  G.aiIncome = d.cash;
  AI.stats = { waves: 0, strikes: 0, raids: 0 };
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
  const base = AIF[AI.fi++ % AIF.length];
  if (!AI.diff.counters) return base;
  const m = playerMix();
  if (m.air && Math.random() < Math.min(0.55, 0.2 + 0.12 * m.air)) return 'avenger';
  if (m.inf >= 6 && m.inf > m.veh * 1.5 && Math.random() < 0.4) return 'humvee';
  return base;
}
function pickBarracksUnit() {
  const base = AIB[AI.bi++ % AIB.length];
  if (AI.diff.counters && playerMix().veh >= 5 && Math.random() < 0.6) return 'missile';
  return base;
}
// Wave target: sometimes (AI.diff.smart) a weakly defended economy building, otherwise the nearest one.
const TARGET_BONUS = { power: 70, supply: 55, factory: 35, airfield: 25, barracks: 15 };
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
  const d = AI.diff.airstrike;
  if (!d || G.gameT < d.from || !findHQ(1)) return;
  AI.strikeCd -= dt;
  if (AI.strikeCd > 0) return;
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
  const friendly =
    best && G.ents.some(e => !e.dead && e.team === 1 && Math.hypot(e.pos.x - best.pos.x, e.pos.z - best.pos.z) < 18);
  if (!best || bs < 4 || friendly) {
    AI.strikeCd = 8; // nothing worth bombing yet: look again shortly
    return;
  }
  AI.strikeCd = d.cd;
  AI.stats.strikes++;
  toast('Enemy airstrike inbound!', true);
  airstrikeAt(best.pos.x, best.pos.z, 1);
}
// Raptor raids: fully armed jets strike a ground target that has no anti-air nearby.
function updJets(dt) {
  const d = AI.diff.jets,
    af = G.BLD.find(b => b.team === 1 && b.type === 'airfield' && !b.constructing);
  if (!d || !af || G.gameT < d.from) return;
  const jets = G.ents.filter(e => !e.dead && e.team === 1 && e.d.jet);
  AI.jetT -= dt * powerFactor(1);
  if (AI.jetT <= 0 && jets.length < d.max && aiPay('jet')) {
    AI.jetT = 45;
    spawnUnitFrom(af, 'jet');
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
  const blocked = p =>
    G.BLD.some(b => !b.dead && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < (b.d.w + BD[p.type].w) / 2 + 1 && !slotTaken(p));
  const next = AI.plan.find(p => !slotTaken(p) && !techMissing(p.type, 1).length && !blocked(p));
  // save up for the next building before buying more units (otherwise expensive ones, like the Airfield, never get built)
  AI.reserve = next ? BD[next.type].cost : 0;
  // builders: one to start, more once power + barracks stand
  AI.dozerT -= dt;
  const want = !dozers.length ? 1 : done('power') && done('barracks') ? AI.diff.dozers : 1;
  if (dozers.length < want && AI.dozerT <= 0 && G.aiCash >= UD.dozer.cost) {
    G.aiCash -= UD.dozer.cost;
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
    if (AI.buildT <= 0 && next && G.aiCash >= BD[next.type].cost) {
      G.aiCash -= BD[next.type].cost;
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
  const c = UD[type].cost;
  if (G.aiCash < c + AI.reserve) return false;
  G.aiCash -= c;
  return true;
}
function updAI(dt) {
  updAIBuild(dt);
  updStrike(dt);
  updJets(dt);
  const fac = G.BLD.find(b => b.team === 1 && b.type === 'factory' && !b.constructing),
    bar = G.BLD.find(b => b.team === 1 && b.type === 'barracks' && !b.constructing);
  const pf = powerFactor(1);
  AI.tank -= dt * pf;
  if (fac && AI.tank <= 0) {
    const type = pickFactoryUnit();
    if (aiPay(type)) {
      AI.tank = Math.max(11, 24 - G.gameT / 50) * AI.diff.prod;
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
      AI.inf = Math.max(6, 10 - G.gameT / 90) * AI.diff.prod;
      const u = spawnUnitFrom(bar, type);
      u.order = { t: 'move', x: AI.rally.x + rnd(7), z: AI.rally.z + rnd(7) };
    } else {
      AI.bi--;
      AI.inf = 2;
    }
  }
  const af = G.BLD.find(b => b.team === 1 && b.type === 'airfield' && !b.constructing);
  AI.air -= dt * pf;
  if (af && AI.air <= 0) {
    if (!aiPay('heli')) AI.air = 3;
    else {
      AI.air = AI.diff.heli;
      const u = spawnUnitFrom(af, 'heli');
      u.order = { t: 'move', x: AI.rally.x + rnd(8), z: AI.rally.z + rnd(8) };
      if (!AI.warned) {
        AI.warned = true;
        toast('Enemy aircraft detected — build anti-air!', true);
        say('Enemy aircraft detected');
      }
    }
  }
  if (G.gameT >= AI.attackAt) {
    const grp = G.ents.filter(e => e.isUnit && e.team === 1 && !e.dead && !e.attacking && !e.guard && !e.d.jet);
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
  AI.retarget -= dt;
  if (AI.retarget <= 0) {
    AI.retarget = 1;
    for (const u of G.ents)
      if (u.isUnit && u.team === 1 && !u.dead && u.attacking && !u.order && !u.target) {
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
