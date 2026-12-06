// Maps + factions test: deploys each map with a different faction pairing and checks that the terrain,
// pathfinding, faction stats, exclusive units/buildings and the AI all work. Usage: npm run test:factions
import { chromium } from 'playwright';
import { start } from './serve.mjs';

const server = await start(5180);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const SETUPS = [
  { map: 'crossing', side: 'sw', country: 'usa', enemy: 'russia', difficulty: 'normal' },
  { map: 'highway', side: 'e', country: 'germany', enemy: 'china', difficulty: 'hard' },
  { map: 'pass', side: 's', country: 'uk', enemy: 'france', difficulty: 'normal' },
  { map: 'archipelago', side: 'sw', country: 'russia', enemy: 'usa', difficulty: 'hard' },
  { map: 'archipelago', side: 'ne', country: 'china', enemy: 'germany', difficulty: 'normal' },
];
let failed = false;
for (const cfg of SETUPS) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
  const errors = [];
  page.setDefaultTimeout(180000);
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(c => { localStorage.setItem('yf-setup', JSON.stringify(c)); sessionStorage.setItem('yf-skip-title', '1'); }, cfg);
  await page.goto('http://localhost:5180/?debug');
  await page.waitForSelector('#scr-lobby.on', { timeout: 120000 });
  await page.click('#startbtn');
  await page.waitForFunction(() => !document.getElementById('menu') || document.getElementById('menu').classList.contains('out'));
  const r = await page.evaluate(({ cfg }) => {
    const y = __yf, me = y.factionOf(0), foe = y.factionOf(1);
    const hq0 = y.ents().find(e => e.type === 'hq' && e.team === 0), hq1 = y.ents().find(e => e.type === 'hq' && e.team === 1);
    // exclusive unit / building stats resolve for the right team only
    const uniq = Object.values(me.swap)[0], ub = me.buildings[0];
    const out = { uniq, ub, uniqCost: y.udef(uniq, 0).cost, enemyUniq: Object.values(foe.swap)[0] };
    // spawn the exclusive building and a unique unit, run the sim
    const ox = hq0.pos.x, oz = hq0.pos.z, k = Math.sign(-ox) || 1, k2 = Math.sign(-oz) || 1;
    const b = y.spawnBuilding(ub, 0, ox + 36 * k, oz + 6 * k2, true);
    const u = y.spawnUnit(uniq, 0, ox + 24 * k, oz + 20 * k2);
    const b2 = y.spawnBuilding(me.buildings[1], 0, ox + 36 * k, oz + 22 * k2, true);
    out.bldOk = !!b2.mesh && !!b.mesh && b.d.hp === y.bdef(ub, 0).hp;
    out.path = y.findPath(hq0.pos.x, hq0.pos.z, hq1.pos.x, hq1.pos.z).length;
    out.start = [Math.round(hq0.pos.x), Math.round(hq0.pos.z)];
    // both Generals powers fire without errors
    const tx = hq1.pos.x + 80 * (Math.sign(-hq1.pos.x) || 1), tz = hq1.pos.z + 80 * (Math.sign(-hq1.pos.z) || 1);
    y.castPower(0, 'air', tx, tz);
    y.castPower(0, 'para', tx, tz);
    y.ff(20 * 15);
    y.issueMove([u], hq0.pos.x - 10 * k, hq0.pos.z - 10 * k2);
    y.ff(20 * 60 * 5);
    const live = y.ents().filter(e => !e.dead && e.isUnit);
    out.units = live.length;
    out.wet = live.filter(e => e.d.cls !== 'air' && !e.d.naval && y.groundH(e.pos.x, e.pos.z) < -1.3).length;
    out.aiBlds = [...new Set(y.ents().filter(e => !e.dead && e.isBuilding && e.team === 1).map(e => e.type))];
    out.aiUnits = [...new Set(live.filter(e => e.team === 1).map(e => e.type))];
    out.ships = live.filter(e => e.team === 1 && e.d.naval).length;
    // rosters: nothing a country does not operate is on its menus or in the AI's army
    const menus = t => ['hq', 'barracks', 'supply', 'factory', 'airfield', 'dock'].flatMap(b => y.bdef(b, t).produces || []);
    out.rosterBad = [0, 1].flatMap(t => menus(t).filter(u => y.factionOf(t).ban.includes(u) || u === 'battleship'))
      .concat(out.aiUnits.filter(u => foe.ban.includes(u)));
    return out;
  }, { cfg });
  console.log(cfg.map, cfg.country, 'vs', cfg.enemy, r, errors);
  if (errors.length || r.rosterBad.length || r.wet || r.path < 1 || !r.bldOk || r.aiBlds.length < 2 || (cfg.map === 'archipelago' && !r.aiBlds.includes('dock'))) failed = true;
  await page.close();
}
await browser.close();
server.close();
if (failed) { console.error('FACTION TEST FAILED'); process.exit(1); }
console.log('FACTION TEST OK');
