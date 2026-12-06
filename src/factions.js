import { BD, BUILD_ORDER, UD } from './defs.js';

/* ---------------- factions (countries) ----------------
   Each faction has
     swap       generic unit → its own version (production menus, AI build lists, paradrops)
     ban        generic units it cannot build at all
     buildings  its exclusive structures (BD entries with `faction`; effects are wired where noted in CLAUDE.md)
     mods       passive buffs applied to the resolved definitions: match {kind:'unit'|'bld', cls, arm, type, defence}
                fields hp dmg range speed cost time income power regen (regen = share of max hp per second)
     start      starting-money multiplier
     powers     its two Generals powers (`air` slot and `para` slot), each {kind, name, max, desc, …}:
                  bombs {n, dmg, rad}   a bomber run on a target (n=1 is one huge bomb)
                  barrage {shells, rad, dmg}  rocket/artillery rain on a target
                  emp {rad, secs}       stuns enemy vehicles, aircraft on the ground and buildings in a radius
                  drop {unit, count}    paratroopers at a target
                  repair {frac}         instantly repairs all your units and buildings
                  cash {amount}         instant money
                  reinforce {unit, count}  units appear at your Command Center
   Resolved definitions: udef(type, team) / bdef(type, team) return a per-team copy of UD/BD with the buffs
   applied, and entities keep it as `e.d`. Always use these instead of UD[...] / BD[...] when a team is known. */
const FACTIONS = {
  usa: {
    name: 'United States',
    tag: 'AIR SUPREMACY',
    blurb: 'High-tech air power and elite specialists. The strongest air force in the game and the deadliest bombing runs.',
    swap: { tank: 'crusader', ranger: 'delta', jet: 'stealth' },
    ban: [],
    buildings: ['satellite', 'patriot'],
    start: 1,
    mods: [
      { kind: 'unit', cls: 'air', dmg: 1.15, hp: 1.1, cost: 0.9 },
    ],
    powers: {
      air: { kind: 'bombs', name: 'Carpet Bombing', max: 70, n: 10, dmg: 420, rad: 10, desc: '10 bombs along a bombing run' },
      para: { kind: 'drop', name: 'Delta Drop', max: 80, count: 5, unit: 'delta', desc: '5 Delta Force operators land at the target' },
    },
    buffs: ['Aircraft: +15% damage, +10% health, 10% cheaper', 'Satellite Uplink: +25% vision, powers recharge faster'],
  },
  uk: {
    name: 'United Kingdom',
    tag: 'FORTRESS',
    blurb: 'Rules the waves with the strongest navy. Tough infantry and the best defences in the game. Buildings repair themselves. No heavy bombers, but nothing is harder to dislodge.',
    swap: { tank: 'challenger', missile: 'commando', artillery: 'mortar', jet: 'harrier' },
    ban: ['bomber', 'cruiser'],
    buildings: ['bunker', 'pillbox'],
    start: 1,
    mods: [
      { kind: 'unit', cls: 'inf', hp: 1.2 },
      { kind: 'unit', cls: 'ship', hp: 1.35, dmg: 1.25, range: 1.1, speed: 1.1, cost: 0.85, time: 0.8 },
      { kind: 'bld', defence: true, hp: 1.25, range: 1.15 },
      { kind: 'bld', regen: 0.004 },
      { kind: 'bld', type: 'power', hp: 1.3 },
    ],
    powers: {
      air: { kind: 'repair', name: 'Emergency Repair', max: 100, frac: 0.6, desc: 'Instantly repairs 60% of all your units and buildings' },
      para: { kind: 'drop', name: 'SAS Drop', max: 70, count: 6, unit: 'commando', desc: '6 SAS commandos land at the target' },
    },
    buffs: ['Royal Navy: ships +35% health, +25% damage, +10% range and speed, 15% cheaper, built 20% faster', 'Infantry +20% health', 'Defences +25% health, +15% range', 'All buildings repair themselves'],
  },
  germany: {
    name: 'Germany',
    tag: 'ARMOURED',
    blurb: 'Precision engineering: sturdy self-repairing vehicles, long-range artillery, efficient production and a surplus of power. Its EMP shuts the enemy down.',
    swap: { tank: 'leopard', missile: 'jager', avenger: 'gepard', artillery: 'panzerhaubitze' },
    ban: ['bomber', 'cruiser', 'carrier', 'towed'],
    buildings: ['autofab', 'railgun'],
    start: 0.9,
    mods: [
      { kind: 'unit', cls: 'veh', hp: 1.1, regen: 0.008 },
      { kind: 'unit', time: 0.92 },
      { kind: 'bld', type: 'power', power: 3 },
    ],
    powers: {
      air: { kind: 'emp', name: 'EMP Pulse', max: 90, rad: 48, secs: 14, desc: 'Disables enemy vehicles and buildings in a wide area for 14 s' },
      para: { kind: 'reinforce', name: 'Panzer Reinforcement', max: 120, count: 3, unit: 'leopard', desc: '3 Leopard tanks roll out of your Command Center' },
    },
    buffs: ['Vehicles +10% health and slowly self-repair', 'Units train 8% faster', 'Power Plants +3 power'],
  },
  france: {
    name: 'France',
    tag: 'MOBILE',
    blurb: 'Fast construction, the fastest units in the game and a strong economy. Sees further than anyone. Out-builds and out-manoeuvres its enemies.',
    swap: { tank: 'amx', ranger: 'legion', humvee: 'vbl', heli: 'tigre' },
    ban: ['bomber', 'cruiser', 'mrls'],
    buildings: ['trade', 'eiffel'],
    start: 1.2,
    mods: [
      { kind: 'bld', time: 0.85 },
      { kind: 'bld', income: 1.15 },
      { kind: 'unit', cls: 'veh', speed: 1.1 },
      { kind: 'unit', cls: 'inf', speed: 1.1 },
    ],
    powers: {
      air: { kind: 'cash', name: 'Requisition', max: 100, amount: 3000, desc: '+$3,000 immediately' },
      para: { kind: 'drop', name: 'Légion Drop', max: 80, count: 6, unit: 'legion', desc: '6 Légionnaires land at the target' },
    },
    buffs: ['Buildings construct 15% faster', 'Income +15%, starts with 20% more money', 'All ground units +10% speed'],
  },
  russia: {
    name: 'Russia',
    tag: 'MASS & ARTILLERY',
    blurb: 'Cheap vehicles and infantry in huge numbers, tough helicopters and rocket artillery. A Rocket Barrage flattens whole bases. Quantity is a quality.',
    swap: { artillery: 'grad', ranger: 'conscript', heli: 'hind', humvee: 'btr' },
    ban: ['carrier'],
    buildings: ['silo', 's300'],
    start: 1,
    mods: [
      { kind: 'unit', cls: 'veh', cost: 0.9 },
      { kind: 'unit', cls: 'inf', cost: 0.85 },
      { kind: 'unit', arm: 'arty', range: 1.1 },
    ],
    powers: {
      air: { kind: 'barrage', name: 'Rocket Barrage', max: 90, shells: 44, rad: 30, dmg: 170, desc: '44 rockets rain over a wide area for 9 s' },
      para: { kind: 'drop', name: 'Conscript Drop', max: 70, count: 10, unit: 'conscript', desc: '10 Conscripts land at the target' },
    },
    buffs: ['Vehicles 10% cheaper, infantry 15% cheaper', 'Artillery +10% range', 'Conscripts train in pairs'],
  },
  china: {
    name: 'China',
    tag: 'SWARM',
    blurb: 'Cheap infantry swarms trained in pairs, enormous armour and a political edge. A single Fuel-Air Bomb can erase a base cluster.',
    swap: { tank: 'overlord', ranger: 'redguard', missile: 'tankhunter', jet: 'j20' },
    ban: [],
    buildings: ['propaganda', 'quad'],
    start: 1.1,
    mods: [
      { kind: 'unit', cls: 'inf', cost: 0.9, time: 0.8 },
      { kind: 'unit', cls: 'inf', dmg: 1.05 },
      { kind: 'bld', type: 'barracks', hp: 1.2 },
    ],
    powers: {
      air: { kind: 'bombs', name: 'Fuel-Air Bomb', max: 110, n: 1, dmg: 1700, rad: 28, desc: 'One colossal bomb that devastates everything in a huge radius' },
      para: { kind: 'reinforce', name: 'Human Wave', max: 100, count: 12, unit: 'redguard', desc: '12 PLA riflemen pour out of your Command Center' },
    },
    buffs: ['Infantry 10% cheaper, train 20% faster, +5% damage', 'Barracks +20% health', 'PLA Rifle Squads train in pairs'],
  },
};

// Real names of each country's equipment (exclusive units carry theirs in defs.js). A unit a country does
// not operate is in its `ban` list instead. See docs/ASSET_PLAN.md.
const NAMES = {
  usa: {
    truck: 'HEMTT Supply Truck', dozer: 'M9 ACE Dozer', missile: 'Javelin Team', humvee: 'Humvee', avenger: 'Avenger', artillery: 'M109 Paladin', towed: 'M777 Howitzer', mrls: 'M142 HIMARS', lrsam: 'Patriot Launcher',
    heli: 'AH-64 Apache', drone: 'MQ-9 Reaper', bomber: 'B-52 Stratofortress', fighter: 'F/A-18 Super Hornet',
    transport: 'San Antonio Transport', destroyer: 'Arleigh Burke Destroyer', cruiser: 'Ticonderoga Cruiser', submarine: 'Virginia Submarine', carrier: 'Gerald R. Ford Carrier',
  },
  uk: {
    truck: 'MAN SV Supply Truck', dozer: 'Terrier', ranger: 'Royal Marine', humvee: 'Jackal', avenger: 'Stormer HVM', towed: 'L118 Light Gun', mrls: 'M270 MLRS', lrsam: 'Sky Sabre',
    heli: 'Wildcat AH1', drone: 'Protector RG1', fighter: 'F-35B Lightning',
    transport: 'Bay Class Transport', destroyer: 'Type 45 Destroyer', submarine: 'Astute Submarine', carrier: 'Queen Elizabeth Carrier',
  },
  germany: {
    truck: 'Unimog Supply Truck', dozer: 'Dachs', ranger: 'Panzergrenadier', humvee: 'Fennek', mrls: 'PULS', lrsam: 'IRIS-T SLM',
    jet: 'Tornado IDS', heli: 'H145M', drone: 'Heron TP',
    transport: 'Type 520 Landing Craft', destroyer: 'F124 Frigate', submarine: 'Type 212A Submarine',
  },
  france: {
    truck: 'Renault GBC Supply Truck', dozer: 'EBG', missile: 'MMP Team', avenger: 'Crotale NG', artillery: 'CAESAR', towed: 'TRF1 Towed Gun', lrsam: 'SAMP/T Mamba',
    jet: 'Mirage 2000', drone: 'Patroller', fighter: 'Rafale M',
    transport: 'Mistral Transport', destroyer: 'Horizon Destroyer', submarine: 'Suffren Submarine', carrier: 'Charles de Gaulle Carrier',
  },
  russia: {
    truck: 'KamAZ Supply Truck', dozer: 'IMR-3', tank: 'T-90M', missile: 'Kornet Team', avenger: 'Pantsir-S1', towed: 'D-30 Howitzer', mrls: 'BM-30 Smerch', lrsam: 'S-400 Triumf',
    jet: 'Su-35', bomber: 'Tu-95 Bear', drone: 'Orion',
    transport: 'Ivan Gren Transport', destroyer: 'Udaloy Destroyer', cruiser: 'Slava Cruiser', submarine: 'Yasen Submarine',
  },
  china: {
    truck: 'Shaanxi Supply Truck', dozer: 'GCZ-110', humvee: 'Dongfeng Mengshi', avenger: 'PGZ-09', artillery: 'PLZ-05', towed: 'AH4 Howitzer', mrls: 'PHL-03', lrsam: 'HQ-9 Launcher',
    bomber: 'H-6K', heli: 'Z-10', drone: 'Wing Loong II', fighter: 'J-15',
    transport: 'Type 071 Transport', destroyer: 'Type 052D Destroyer', cruiser: 'Type 055 Cruiser', submarine: 'Type 093 Submarine', carrier: 'Fujian Carrier',
  },
};
// display name of a unit type for a country
const nameOf = (id, type) => NAMES[id][type] || UD[type].name;
const fid = [null, null]; // faction id per team
const UC = [{}, {}],
  BC = [{}, {}];
function setFactions(a, b) {
  fid[0] = FACTIONS[a] ? a : 'usa';
  fid[1] = FACTIONS[b] ? b : 'russia';
  UC[0] = {};
  UC[1] = {};
  BC[0] = {};
  BC[1] = {};
}
const factionId = team => fid[team] || (team ? 'russia' : 'usa');
const factionOf = team => FACTIONS[factionId(team)];
const fswap = (type, team) => factionOf(team).swap[type] || type;
const isBanned = (type, team) => factionOf(team).ban.includes(type);
function matches(m, d, kind) {
  if (m.kind !== kind) return false;
  if (m.cls && d.cls !== m.cls) return false;
  if (m.arm && d.arm !== m.arm) return false;
  if (m.type && m.type !== d.__type) return false;
  if (m.defence && !(d.dmg && kind === 'bld')) return false;
  return true;
}
function resolve(d, type, kind, team) {
  const r = Object.assign({}, d, { __type: type });
  if (kind === 'unit') r.name = nameOf(factionId(team), type);
  for (const m of factionOf(team).mods) {
    if (!matches(m, r, kind)) continue;
    if (m.hp) r.hp = Math.round(r.hp * m.hp);
    if (m.dmg && r.dmg) r.dmg *= m.dmg;
    if (m.range && r.range) r.range *= m.range;
    if (m.speed && r.speed) r.speed *= m.speed;
    if (m.cost) r.cost = Math.round(r.cost * m.cost);
    if (m.time) {
      if (kind === 'unit' && r.time) r.time *= m.time;
      if (kind === 'bld' && r.build) r.build *= m.time;
    }
    if (m.income && r.income) r.income = [Math.round(r.income[0] * m.income), r.income[1]];
    if (m.power && r.power > 0) r.power += m.power;
    if (m.regen) r.regen = (r.regen || 0) + m.regen;
  }
  if (kind === 'bld' && r.produces) r.produces = [...new Set(r.produces.map(t => fswap(t, team)))].filter(t => !isBanned(t, team));
  return r;
}
function udef(type, team) {
  return UC[team][type] || (UC[team][type] = resolve(UD[type], type, 'unit', team));
}
function bdef(type, team) {
  return BC[team][type] || (BC[team][type] = resolve(BD[type], type, 'bld', team));
}
// The dozer's build menu for a team: the common list plus its own buildings.
const facBuildings = team => factionOf(team).buildings;
const buildList = team => BUILD_ORDER.concat(facBuildings(team));
const powerDef = (team, key) => factionOf(team).powers[key];
const startMoney = team => factionOf(team).start;

export { FACTIONS, nameOf, bdef, buildList, facBuildings, factionId, factionOf, fswap, isBanned, powerDef, setFactions, startMoney, udef };
