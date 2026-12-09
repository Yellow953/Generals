const $ = id => document.getElementById(id);
const MAP = 300;
const LAND_R = 258; // land ends here (rounded-square radius); beyond it is ocean
const MK = MAP / 110; // scale vs. the original map
const PD = [-110, 110]; // player base offset vs. original layout
const ED = [110, -110]; // enemy base offset vs. original layout
const rnd = a => (Math.random() * 2 - 1) * a;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function angLerp(a, b, t) {
  let d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * Math.min(1, t);
}

/* ---------------- definitions ---------------- */
const TEAM = [
  { acc: 0xf5c518, body: 0x6d6a44, dark: 0x3b3a28, css: '#f5c518' },
  { acc: 0xd23b2a, body: 0x595c60, dark: 0x2c2e31, css: '#e0483a' },
];
// `req`: building types (finished, alive, same team) needed before this one can be built, like a tech tree.
const BD = {
  hq: {
    name: 'Command Center',
    hp: 3200,
    w: 14,
    d: 14,
    power: 4,
    cost: 0,
    build: 1,
    produces: ['dozer'],
    income: [25, 5],
  },
  power: { name: 'Power Plant', hp: 900, w: 8, d: 8, power: 10, cost: 800, build: 8 },
  barracks: {
    req: ['power'],
    name: 'Barracks',
    hp: 1000,
    w: 9,
    d: 7,
    power: -2,
    cost: 500,
    build: 8,
    produces: ['ranger', 'missile'],
  },
  supply: {
    req: ['power'],
    name: 'Supply Center',
    hp: 1300,
    w: 10,
    d: 8,
    power: -2,
    cost: 1500,
    build: 10,
    produces: ['truck'], // comes with one free truck
  },
  derrick: {
    req: ['supply'],
    name: 'Oil Derrick',
    hp: 900,
    w: 7,
    d: 7,
    power: -2,
    cost: 2500,
    build: 14,
    pump: 14, // oil value per second
    store: 1600,
    blurb: 'Only on an oil field. Pumps oil that supply trucks must carry to a Supply Center. Never runs dry.',
  },
  factory: {
    req: ['barracks', 'supply'],
    name: 'War Factory',
    hp: 1800,
    w: 12,
    d: 10,
    power: -4,
    cost: 2000,
    build: 13,
    produces: ['tank', 'humvee', 'avenger', 'artillery', 'towed', 'mrls', 'lrsam'],
  },
  turret: {
    req: ['barracks'],
    name: 'Defense Turret',
    hp: 1600,
    w: 4,
    d: 4,
    power: -3,
    cost: 1000,
    build: 8,
    range: 34,
    dmg: 75,
    rof: 1.5,
    arm: 'cannon',
  },
  airfield: {
    req: ['factory'],
    name: 'Airfield',
    hp: 1800,
    w: 30,
    d: 16,
    power: -5,
    cost: 2500,
    build: 14,
    produces: ['jet', 'bomber', 'heli', 'drone'],
  },
  howitzer: {
    req: ['factory'],
    name: 'Artillery Emplacement',
    hp: 1100,
    w: 6,
    d: 6,
    power: -4,
    cost: 1800,
    build: 11,
    range: 75,
    minRange: 18,
    dmg: 140,
    rof: 5,
    arm: 'arty',
    splash: 6,
    blurb: 'Very long-range shelling of ground targets. Needs something to spot for it, and cannot fire at close range.',
  },
  tech: {
    req: ['factory'],
    name: 'Tech Center',
    hp: 1400,
    w: 11,
    d: 9,
    power: -4,
    cost: 2000,
    build: 14,
  },
  dock: {
    req: ['factory'],
    name: 'Naval Dock',
    hp: 1500,
    w: 14,
    d: 12,
    power: -2,
    cost: 1800,
    build: 12,
    produces: ['transport', 'destroyer', 'cruiser', 'submarine', 'carrier'], // no battleships: no navy has one today
  },
  sam: {
    req: ['factory'],
    name: 'SAM Site',
    hp: 1400,
    w: 4,
    d: 4,
    power: -3,
    cost: 1200,
    build: 8,
    range: 44,
    dmg: 70,
    rof: 1.3,
    arm: 'aa',
  },
};
// Research bought at the Tech Center (global, one-time, per team). Effects are applied where noted.
const RESEARCH = {
  turbine: { name: 'Turbine Upgrade', cost: 1500, time: 25, desc: '+6 power from every Power Plant' },
  loaders: { name: 'Auto Loaders', cost: 1800, time: 25, desc: '+50% value for every truck delivery' },
  rapid: { name: 'Rapid Production', cost: 2000, time: 30, desc: '+40% production speed in all buildings' },
  armor: { name: 'Reinforced Armor', cost: 2200, time: 35, desc: 'Your units take 15% less damage' },
  munitions: { name: 'Advanced Munitions', cost: 2200, time: 35, desc: 'Your units deal 15% more damage' },
  optics: { name: 'Wide-Area Optics', cost: 1200, time: 20, desc: '+25% vision range' },
};
const SELL_RATE = 0.5; // share of the price (and of upgrades) refunded when selling
const SELL_TIME = 4; // seconds a sale takes
// parking spots on the carrier's flight deck (local x, z)
const DECK_PADS = [[3, -11], [3, -5], [3, 1], [-1.3, -11]]; // port side: the island is to starboard (-x)
// The airfield is modelled 30 × 16 and enlarged by AF_SIZE. Pads and runway positions below are world units.
const AF_SIZE = 1.6;
const PAD_SPOTS = [
  [-10.5, 2.4],
  [-5, 2.4],
  [0.5, 2.4],
  [6, 2.4],
];
const PADS = PAD_SPOTS.map(([x, z]) => [x * AF_SIZE, z * AF_SIZE]);
const RUNWAY = {
  z: -4.6 * AF_SIZE, // centreline
  taxi: -0.9 * AF_SIZE, // parallel taxiway
  east: 9 * AF_SIZE, // where jets start their roll and touch down
  eastLink: 11.3 * AF_SIZE, // link taxiway up to the runway's east end
  westLink: -13 * AF_SIZE, // and the exit at the west end
  deck: 0.54 * AF_SIZE + 0.35, // height of a parked aircraft above the building's base
};
const BUILD_ORDER = ['power', 'barracks', 'supply', 'derrick', 'factory', 'airfield', 'dock', 'tech', 'turret', 'sam', 'howitzer'];
const UD = {
  truck: { name: 'Supply Truck', hp: 300, r: 1.8, speed: 11, cost: 600, time: 6, cls: 'veh', hauler: true, load: 250, blurb: 'Hauls containers and oil to your Supply Center, where they are sold.' },
  dozer: { name: 'M88 Dozer', hp: 350, r: 1.8, speed: 9, cost: 1000, time: 7, cls: 'veh', builder: true },
  ranger: {
    name: 'Ranger',
    hp: 120,
    r: 0.8,
    speed: 6.5,
    cost: 225,
    time: 3.5,
    cls: 'inf',
    range: 17,
    dmg: 11,
    rof: 0.7,
    arm: 'rifle',
  },
  tank: {
    name: 'Battle Tank',
    hp: 520,
    r: 2.2,
    speed: 10,
    cost: 800,
    time: 8,
    cls: 'veh',
    range: 24,
    dmg: 60,
    rof: 2.1,
    arm: 'cannon',
  },
  humvee: {
    name: 'Humvee',
    hp: 260,
    r: 1.6,
    speed: 15,
    cost: 600,
    time: 5,
    cls: 'veh',
    range: 18,
    dmg: 8,
    rof: 0.22,
    arm: 'mg',
  },
  avenger: {
    name: 'Avenger AA',
    hp: 340,
    r: 1.7,
    speed: 12,
    cost: 900,
    time: 7,
    cls: 'veh',
    range: 32,
    dmg: 55,
    rof: 0.9,
    arm: 'aa',
  },
  artillery: {
    name: 'Paladin Artillery',
    hp: 300,
    r: 2.1,
    speed: 7,
    cost: 1200,
    time: 10,
    cls: 'veh',
    range: 50,
    minRange: 12,
    dmg: 110,
    rof: 4.5,
    arm: 'arty',
    splash: 5,
  },
  towed: {
    name: 'Towed Howitzer',
    hp: 220,
    r: 1.8,
    speed: 6,
    cost: 800,
    time: 8,
    cls: 'veh',
    range: 60,
    minRange: 14,
    dmg: 120,
    rof: 4,
    arm: 'arty',
    splash: 5,
    deploy: 3,
    blurb: 'Cheaper and longer-ranged than self-propelled artillery, but slow, fragile and needs 3 s to set up before firing.',
  },
  mrls: {
    name: 'MLRS',
    hp: 300,
    r: 2.3,
    speed: 9,
    cost: 2000,
    time: 14,
    cls: 'veh',
    range: 70,
    minRange: 22,
    dmg: 40,
    salvo: 8, // rockets per volley, each doing `dmg`
    rof: 8,
    arm: 'arty',
    splash: 4.5,
    deploy: 2,
    blurb: 'Multiple rocket launcher: a volley of 8 rockets saturates an area, then a long reload. Needs 2 s to set up.',
  },
  lrsam: {
    name: 'Long-Range SAM',
    hp: 360,
    r: 2.3,
    speed: 8,
    cost: 1800,
    time: 12,
    cls: 'veh',
    range: 70,
    sight: 80,
    dmg: 130,
    rof: 2.8,
    arm: 'aa',
    deploy: 3,
    blurb: 'Mobile air-defence launcher with very long reach. Aircraft only; needs 3 s to set up before firing.',
  },
  missile: {
    name: 'Missile Defender',
    hp: 100,
    r: 0.8,
    speed: 6,
    cost: 300,
    time: 4.5,
    cls: 'inf',
    range: 22,
    dmg: 38,
    rof: 2.2,
    arm: 'missile',
  },
  drone: {
    name: 'Attack Drone',
    hp: 150,
    r: 1.6,
    speed: 20,
    cost: 600,
    time: 6,
    cls: 'air',
    alt: 16,
    sight: 85, // a flying spotter
    range: 20,
    dmg: 30,
    rof: 1.6,
    arm: 'missile',
    blurb: 'Cheap, fragile unmanned aircraft with very long sight: scouts, spots for artillery and picks off targets.',
  },
  heli: {
    name: 'Comanche',
    hp: 420,
    r: 2.4,
    speed: 16,
    cost: 1500,
    time: 10,
    cls: 'air',
    alt: 11,
    range: 22,
    dmg: 15,
    rof: 0.22,
    arm: 'heli',
  },
  transport: {
    name: 'Transport Ship',
    hp: 650,
    r: 4,
    speed: 11,
    cost: 1200,
    time: 9,
    cls: 'ship',
    naval: true,
    cap: 8,
  },
  destroyer: {
    name: 'Destroyer',
    hp: 750,
    r: 3.6,
    speed: 13,
    cost: 1400,
    time: 10,
    cls: 'ship',
    naval: true,
    range: 32,
    dmg: 45,
    rof: 1.2,
    arm: 'cannon',
  },
  cruiser: {
    name: 'Cruiser',
    hp: 1100,
    r: 4.6,
    speed: 9,
    cost: 2300,
    time: 14,
    cls: 'ship',
    naval: true,
    range: 64,
    minRange: 16,
    dmg: 130,
    rof: 4,
    arm: 'arty',
    splash: 6,
  },
  submarine: {
    name: 'Submarine',
    hp: 650,
    r: 3,
    speed: 12,
    cost: 1900,
    time: 12,
    cls: 'ship',
    naval: true,
    stealth: true, // invisible to the enemy unless close to one of their units or just after firing
    range: 44,
    dmg: 190,
    rof: 3.2,
    arm: 'torpedo',
  },
  battleship: {
    name: 'Battleship',
    hp: 2400,
    r: 6.5,
    speed: 7,
    cost: 3500,
    time: 22,
    cls: 'ship',
    naval: true,
    range: 82,
    minRange: 22,
    dmg: 240,
    rof: 5,
    arm: 'arty',
    splash: 8,
  },
  carrier: {
    name: 'Aircraft Carrier',
    hp: 3000,
    r: 9,
    speed: 6,
    cost: 4200,
    time: 26,
    cls: 'ship',
    naval: true,
    range: 46, // flak batteries: hits aircraft only
    dmg: 28,
    rof: 0.5,
    arm: 'aa',
    repair: { rate: 12, range: 30 }, // repairs friendly ships nearby
    hangar: 4, // carries up to 4 fighters (2 on delivery); they patrol its guard area
  },
  fighter: {
    name: 'Sea Hawk Fighter',
    hp: 320,
    r: 2.4,
    speed: 34,
    cost: 1100,
    time: 10,
    cls: 'air',
    alt: 20,
    range: 28,
    dmg: 110,
    rof: 0.3,
    arm: 'missile',
    ammo: 4,
    jet: true,
    carrierBased: true,
  },
  bomber: {
    name: 'Heavy Bomber',
    hp: 900,
    r: 4.5,
    speed: 22,
    cost: 3000,
    time: 20,
    cls: 'air',
    alt: 26,
    range: 20,
    dmg: 220, // per bomb
    stick: 6, // bombs dropped per run
    splash: 7,
    rof: 5,
    arm: 'bomb',
    ammo: 2, // bombing runs before it must return to rearm
    jet: true,
    blurb: 'Big, slow, tough aircraft that carpets ground targets with 6 bombs per run (2 runs, then rearms). Its bombs hurt anyone below.',
  },
  jet: {
    name: 'Raptor Jet',
    hp: 400,
    r: 2.6,
    speed: 32,
    cost: 1600,
    time: 10,
    cls: 'air',
    alt: 20,
    range: 28,
    dmg: 150,
    rof: 0.3,
    arm: 'missile',
    ammo: 4,
    jet: true,
  },
};

/* ---------------- faction-exclusive content ----------------
   `faction`: the only country that can build it · `model`: the base model it is drawn from (models.js adds
   decorations / scale / tint). factions.js decides which generic unit each one replaces. */
Object.assign(UD, {
  // United States
  crusader: { faction: 'usa', model: 'tank', scale: 1.15, tint: 0x6f7f9a, name: 'M1A2 Abrams', hp: 720, r: 2.5, speed: 9, cost: 1100, time: 10, cls: 'veh', range: 26, dmg: 82, rof: 2.3, arm: 'cannon', blurb: 'Heavy main battle tank: tougher and harder-hitting than a standard tank.' },
  delta: { faction: 'usa', model: 'ranger', scale: 1.1, tint: 0x4a5a44, name: 'Delta Force', hp: 170, r: 0.8, speed: 7, cost: 350, time: 4.5, cls: 'inf', range: 22, dmg: 20, rof: 0.6, arm: 'rifle', blurb: 'Elite operator: more health, longer reach and heavier fire than regular infantry.' },
  // United Kingdom
  challenger: { faction: 'uk', model: 'tank', tint: 0x5b6a8c, name: 'Challenger 2', hp: 680, r: 2.2, speed: 9, cost: 950, time: 9, cls: 'veh', range: 26, dmg: 66, rof: 2.1, arm: 'cannon', blurb: 'Heavily armoured tank. Slower, but very hard to kill.' },
  commando: { faction: 'uk', model: 'missile', tint: 0x3d4a5c, name: 'SAS Commando', hp: 150, r: 0.8, speed: 7.5, cost: 300, time: 4, cls: 'inf', range: 20, dmg: 17, rof: 0.5, arm: 'rifle', blurb: 'Fast, resilient rifleman with a high rate of fire.' },
  // Germany
  leopard: { faction: 'germany', model: 'tank', tint: 0x8c8a5a, name: 'Leopard 2', hp: 560, r: 2.2, speed: 11.5, cost: 1000, time: 8, cls: 'veh', range: 27, dmg: 76, rof: 2.0, arm: 'cannon', blurb: 'Precision tank: faster, longer range and higher damage.' },
  jager: { faction: 'germany', model: 'missile', tint: 0x7a7a60, name: 'Panzerjäger', hp: 120, r: 0.8, speed: 6, cost: 350, time: 4.5, cls: 'inf', range: 25, dmg: 52, rof: 2.0, arm: 'missile', blurb: 'Anti-armour specialist with extended range.' },
  // France
  amx: { faction: 'france', model: 'tank', scale: 0.88, tint: 0x9aa070, name: 'Leclerc', hp: 400, r: 2.0, speed: 15, cost: 600, time: 5, cls: 'veh', range: 22, dmg: 48, rof: 1.6, arm: 'cannon', blurb: 'Fast, affordable tank. Wins by being first and being many.' },
  legion: { faction: 'france', model: 'ranger', tint: 0xb8b090, name: 'Foreign Legion', hp: 130, r: 0.8, speed: 7.5, cost: 250, time: 3, cls: 'inf', range: 18, dmg: 13, rof: 0.6, arm: 'rifle', blurb: 'Quick-training, quick-moving infantry.' },
  // Russia
  grad: { faction: 'russia', model: 'artillery', tint: 0x5f6b52, name: '2S19 Msta-S', hp: 240, r: 2.1, speed: 8, cost: 1100, time: 10, cls: 'veh', range: 62, minRange: 16, dmg: 70, rof: 3.0, arm: 'arty', splash: 6, blurb: 'Self-propelled howitzer: long range and a fast rate of fire.' },
  conscript: { faction: 'russia', model: 'ranger', scale: 0.95, tint: 0x6c6a58, name: 'Conscript Squad', batch: 2, hp: 85, r: 0.8, speed: 6.5, cost: 200, time: 3, cls: 'inf', range: 16, dmg: 8, rof: 0.7, arm: 'rifle', blurb: 'Trained in pairs for one price. Fragile, but they come in numbers.' },
  // China
  overlord: { faction: 'china', model: 'tank', scale: 1.45, tint: 0x8a3a30, name: 'Type 99A', hp: 1100, r: 3.2, speed: 7, cost: 1500, time: 13, cls: 'veh', range: 24, dmg: 72, rof: 2.2, arm: 'cannon', blurb: 'A moving fortress: huge armour, slow and expensive.' },
  redguard: { faction: 'china', model: 'ranger', tint: 0x9a4a40, name: 'PLA Rifle Squad', batch: 2, hp: 100, r: 0.8, speed: 6.8, cost: 300, time: 3.6, cls: 'inf', range: 16, dmg: 10, rof: 0.65, arm: 'rifle', blurb: 'Trained in pairs for one price. Build them by the dozen.' },
});
Object.assign(BD, {
  satellite: { faction: 'usa', model: 'tech', req: ['factory'], name: 'Satellite Uplink', hp: 900, w: 11, d: 9, power: -4, cost: 1800, build: 12, blurb: '+25% vision for all units; Generals powers recharge 30% faster.' },
  bunker: { faction: 'uk', model: 'turret', req: ['barracks'], name: 'Fortified Bunker', hp: 3400, w: 4, d: 4, power: -2, cost: 1200, build: 9, range: 36, dmg: 65, rof: 1.1, arm: 'cannon', blurb: 'A hardened defensive emplacement with more than double the armour of a turret.' },
  autofab: { faction: 'germany', model: 'barracks', req: ['factory'], name: 'Automated Assembly', hp: 1200, w: 9, d: 7, power: -4, cost: 1800, build: 12, blurb: 'Every production building works 25% faster.' },
  trade: { faction: 'france', model: 'supply', req: ['supply'], name: 'Trade Center', hp: 1100, w: 10, d: 8, power: -2, cost: 1800, build: 11, income: [110, 4], blurb: 'Extra income: $110 every 4 seconds.' },
  silo: { faction: 'russia', req: ['factory'], name: 'Missile Silo', hp: 1600, w: 10, d: 10, power: -6, cost: 3000, build: 16, charge: 150, blurb: 'Charges a heavy missile every 150 s: launch it anywhere on the map.' },
  propaganda: { faction: 'china', model: 'sam', req: ['barracks'], name: 'Propaganda Tower', hp: 700, w: 4, d: 4, power: -2, cost: 1000, build: 8, blurb: 'Heals friendly infantry within range (6 hp/s).' },
});

Object.assign(UD, {
  // more exclusive units (each replaces a generic one, see `swap` in factions.js)
  stealth: { faction: 'usa', model: 'jet', tint: 0x2a2e36, name: 'F-22 Raptor', hp: 340, r: 2.6, speed: 38, cost: 2000, time: 12, cls: 'air', alt: 20, range: 30, dmg: 190, rof: 0.3, arm: 'missile', ammo: 4, jet: true, blurb: 'The best fighter in the sky: faster and harder-hitting than any other.' },
  mortar: { faction: 'uk', model: 'artillery', scale: 0.8, tint: 0x6a7a5c, name: 'Archer', hp: 180, r: 1.8, speed: 9, cost: 700, time: 6, cls: 'veh', range: 40, minRange: 8, dmg: 60, rof: 2.8, arm: 'arty', splash: 4, blurb: 'Cheap, light wheeled artillery with a short minimum range.' },
  harrier: { faction: 'uk', model: 'jet', tint: 0x6a7a6a, name: 'Eurofighter Typhoon', hp: 360, r: 2.5, speed: 28, cost: 1300, time: 8, cls: 'air', alt: 20, range: 26, dmg: 120, rof: 0.3, arm: 'missile', ammo: 4, jet: true, blurb: 'A cheaper, sturdier jet that hits a little softer.' },
  gepard: { faction: 'germany', model: 'avenger', tint: 0x8c8a5a, name: 'Skyranger 30', hp: 380, r: 1.8, speed: 12, cost: 850, time: 7, cls: 'veh', range: 36, dmg: 60, rof: 0.8, arm: 'aa', blurb: 'Anti-aircraft vehicle with extra reach and armour.' },
  panzerhaubitze: { faction: 'germany', model: 'artillery', tint: 0x8c8a5a, name: 'Panzerhaubitze 2000', hp: 320, r: 2.1, speed: 8, cost: 1400, time: 10, cls: 'veh', range: 56, minRange: 12, dmg: 135, rof: 4, arm: 'arty', splash: 5, blurb: 'Self-propelled howitzer: long range and very heavy shells.' },
  vbl: { faction: 'france', model: 'humvee', scale: 0.85, tint: 0x9aa070, name: 'VBL Recon', hp: 210, r: 1.4, speed: 20, cost: 450, time: 4, cls: 'veh', range: 18, dmg: 7, rof: 0.2, arm: 'mg', blurb: 'The fastest ground unit in the game.' },
  tigre: { faction: 'france', model: 'heli', tint: 0x8a96a8, name: 'Eurocopter Tiger', hp: 380, r: 2.3, speed: 20, cost: 1400, time: 9, cls: 'air', alt: 11, range: 24, dmg: 17, rof: 0.2, arm: 'heli', blurb: 'A fast, agile gunship.' },
  btr: { faction: 'russia', model: 'humvee', scale: 1.2, tint: 0x6c6a58, name: 'BTR-80 APC', hp: 400, r: 1.9, speed: 13, cost: 600, time: 6, cls: 'veh', range: 18, dmg: 9, rof: 0.22, arm: 'mg', blurb: 'Armoured personnel carrier: much tougher than a light scout vehicle.' },
  hind: { faction: 'russia', model: 'heli', tint: 0x5f6b52, name: 'Mi-24 Hind', hp: 600, r: 2.6, speed: 14, cost: 1500, time: 11, cls: 'air', alt: 11, range: 20, dmg: 14, rof: 0.22, arm: 'heli', blurb: 'Flying tank: slow, heavily armoured.' },
  tankhunter: { faction: 'china', model: 'missile', tint: 0x9a4a40, name: 'PLA HJ-12 Team', hp: 90, r: 0.8, speed: 6.5, cost: 220, time: 3.5, cls: 'inf', range: 20, dmg: 36, rof: 2.4, arm: 'missile', blurb: 'Cheap anti-armour infantry. Fragile.' },
  j20: { faction: 'china', model: 'jet', tint: 0x8a3a30, name: 'J-20 Fighter', hp: 300, r: 2.5, speed: 36, cost: 1200, time: 8, cls: 'air', alt: 20, range: 28, dmg: 130, rof: 0.3, arm: 'missile', ammo: 3, jet: true, blurb: 'Cheap and fast, but carries only 3 missiles.' },
});
Object.assign(BD, {
  patriot: { faction: 'usa', model: 'sam', req: ['factory'], name: 'Patriot Battery', hp: 1900, w: 4, d: 4, power: -4, cost: 1800, build: 10, range: 60, dmg: 105, rof: 1.4, arm: 'aa', blurb: 'Long-range anti-air: far stronger than a SAM Site.' },
  pillbox: { faction: 'uk', model: 'turret', req: ['barracks'], name: 'Machine-Gun Pillbox', hp: 1200, w: 4, d: 4, power: -1, cost: 450, build: 5, range: 26, dmg: 15, rof: 0.2, arm: 'mg', blurb: 'A cheap, fast-building anti-infantry emplacement.' },
  railgun: { faction: 'germany', model: 'turret', req: ['factory'], name: 'Railgun Emplacement', hp: 1900, w: 4, d: 4, power: -6, cost: 2400, build: 12, range: 62, dmg: 300, rof: 4.5, arm: 'cannon', blurb: 'Enormous range and damage, slow to fire. Power hungry.' },
  eiffel: { faction: 'france', model: 'sam', req: ['barracks'], name: 'Eiffel Radar Tower', hp: 600, w: 4, d: 4, power: -2, cost: 1200, build: 8, sight: 135, blurb: 'Huge vision radius: see the whole battlefield approach.' },
  s300: { faction: 'russia', model: 'sam', req: ['factory'], name: 'S-300 SAM Battery', hp: 1750, w: 4, d: 4, power: -4, cost: 1700, build: 10, range: 64, dmg: 95, rof: 1.5, arm: 'aa', blurb: 'Long-range anti-air with strong armour.' },
  quad: { faction: 'china', model: 'turret', req: ['barracks'], name: 'Gatling Cannon', hp: 1400, w: 4, d: 4, power: -3, cost: 1100, build: 8, range: 32, dmg: 19, rof: 0.2, arm: 'heli', blurb: 'Rapid-fire gun that shreds infantry and aircraft.' },
});
const BHP = 1.75; // every building's hp is multiplied by this, so a single superweapon doesn't flatten a base
// The price list above is scaled here: cheaper and quicker than authored, so armies meet more often.
const PRICE = 0.7,
  BUILD_TIME = 0.75;
for (const d of [...Object.values(BD), ...Object.values(UD)]) {
  if (d.cost) d.cost = Math.round((d.cost * PRICE) / 25) * 25;
  if (d.time) d.time = Math.round(d.time * BUILD_TIME * 10) / 10;
  if (d.build) d.build = Math.round(d.build * BUILD_TIME * 10) / 10;
}
// Footprint and model size of each building shape.
const BSIZE = { hq: 1.7, power: 1.6, barracks: 1.7, supply: 1.6, factory: 1.6, tech: 1.6, dock: 1.15, turret: 1.4, sam: 1.4, silo: 1.45, howitzer: 1.4, airfield: AF_SIZE };
for (const [k, b] of Object.entries(BD)) {
  b.hp = Math.round(b.hp * BHP);
  b.size = BSIZE[b.model || k] || 1;
  b.w = Math.round(b.w * b.size);
  b.d = Math.round(b.d * b.size);
}
const ARM = {
  rifle: { inf: 1, veh: 0.35, bld: 0.25, air: 0, ship: 0.3 },
  cannon: { inf: 0.6, veh: 1, bld: 1, air: 0, ship: 1 },
  mg: { inf: 1.3, veh: 0.3, bld: 0.2, air: 0, ship: 0.25 },
  heli: { inf: 1, veh: 0.45, bld: 0.4, air: 0.5, ship: 0.6 },
  missile: { inf: 0.35, veh: 1.1, bld: 0.7, air: 1.3, ship: 1.1 },
  arty: { inf: 1, veh: 0.8, bld: 1.2, air: 0, ship: 0.9 },
  aa: { inf: 0, veh: 0, bld: 0, air: 1, ship: 0 },
  bomb: { inf: 1, veh: 1, bld: 1, air: 0, ship: 1 },
  torpedo: { inf: 0, veh: 0, bld: 0.5, air: 0, ship: 1.6 },
};

export { DECK_PADS, RESEARCH, $, ARM, SELL_RATE, SELL_TIME, BD, BUILD_ORDER, ED, LAND_R, MAP, MK, PADS, PAD_SPOTS, PD, RUNWAY, TEAM, UD, angLerp, clamp, rnd };
