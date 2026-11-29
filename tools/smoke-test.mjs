// Headless smoke test: loads the game with ?debug, fast-forwards the simulation and checks for errors.
// Requires: npm i && npx playwright install chromium.   Usage: npm test
import { chromium } from 'playwright';
import { start } from './serve.mjs';

const server = await start(5179);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto('http://localhost:5179/?debug');
// loading screen → title → setup → deploy
await page.waitForFunction(() => document.getElementById('scr-title').classList.contains('on'), null, { timeout: 90000 });
await page.screenshot({ path: 'dist/menu-title.png' }).catch(() => {});
await page.click('#playbtn');
await page.waitForSelector('#scr-lobby.on');
await page.screenshot({ path: 'dist/menu-lobby.png' }).catch(() => {});
await page.click('#startbtn');
await page.waitForFunction(() => !document.getElementById('menu') || document.getElementById('menu').classList.contains('out'));

// tech tree: with only a Command Center the dozer can build just the Power Plant; the AI starts with a base of 1 building
await page.evaluate(() => { const y = __yf; y.setSel([y.ents().find(e => e.type === 'dozer' && e.team === 0)]); });
await page.waitForTimeout(400);
const locked0 = await page.$$eval('#cmds .cmd.locked', n => n.length);
const aiStart = await page.evaluate(() => { const t = __yf.ents().filter(e => e.team === 1 && !e.dead); return { b: t.filter(e => e.isBuilding && e.type !== 'power').length, u: t.filter(e => e.isUnit).length }; });
console.log('tech', { locked0, aiStart });

const crossMap = await page.evaluate(() => __yf.findPath(-180, 180, 180, -180).length);
const result = await page.evaluate(() => {
  const y = __yf;
  y.spawnBuilding('power', 0, -160, 150, true);
  const af = y.spawnBuilding('airfield', 0, -150, 195, true);
  y.spawnUnitFrom(af, 'jet');
  const g = [];
  for (let i = 0; i < 12; i++) g.push(y.spawnUnit(['tank', 'humvee', 'ranger', 'missile'][i % 4], 0, -170 + (i % 4) * 4, 155 + Math.floor(i / 4) * 4));
  y.issueMove(g, 20, -20);
  y.ff(20 * 60 * 4); // 4 simulated minutes (incl. enemy waves)
  const live = y.ents().filter(e => !e.dead && e.isUnit);
  return { units: live.length, wet: live.filter(u => u.d.cls !== 'air' && !u.d.naval && y.groundH(u.pos.x, u.pos.z) < -1.3).length };
});

// controls: groups, hold position, stop
const ctl = await (async () => {
  await page.evaluate(() => { const y = __yf; window.__t = [y.spawnUnit('tank', 0, -140, 150), y.spawnUnit('tank', 0, -136, 150)]; y.setSel(window.__t); });
  await page.keyboard.press('Control+Digit3');
  await page.evaluate(() => __yf.setSel([]));
  await page.keyboard.press('Digit3');
  const recalled = await page.evaluate(() => __yf.sel().length);
  // hold: an enemy rifleman just outside tank range must not be chased
  await page.keyboard.press('g');
  // an enemy dozer 31 away (edge distance ~26) is inside the idle auto-acquire distance (24+4): a free tank walks over, a held one doesn't
  const r = await page.evaluate(() => { const y = __yf; const t = window.__t[0];
    const free = y.spawnUnit('tank', 0, -100, 100);
    for (const [u, dz] of [[t, 0], [free, 0]]) { y.spawnUnit('dozer', 1, u.pos.x + 31, u.pos.z + dz); }
    const p0 = [[t.pos.x, t.pos.z], [free.pos.x, free.pos.z]];
    y.ff(20 * 4);
    const mv = (u, p) => Math.hypot(u.pos.x - p[0], u.pos.z - p[1]);
    return { moved: mv(t, p0[0]), freeMoved: mv(free, p0[1]), hold: t.hold }; });
  await page.keyboard.press('x');
  const held = await page.evaluate(() => window.__t.every(t => !t.order && !t.hold));
  return { recalled, moved: r.moved, freeMoved: r.freeMoved, hold: r.hold, stopped: held };
})();
console.log('controls', ctl);
await page.screenshot({ path: 'dist/smoke.png' }).catch(() => {});
await browser.close(); server.close();

console.log({ crossMapWaypoints: crossMap, ...result, errors });
if (locked0 !== 7 || aiStart.b !== 1 || aiStart.u !== 3 || ctl.recalled !== 2 || ctl.moved > 1 || ctl.freeMoved < 1 || !ctl.hold || !ctl.stopped || errors.length || result.wet > 0 || crossMap < 1) { console.error('SMOKE TEST FAILED'); process.exit(1); }
console.log('Smoke test passed');
