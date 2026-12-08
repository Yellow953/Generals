// Headless smoke test: loads the game with ?debug, fast-forwards the simulation and checks for errors.
// Requires: npm i && npx playwright install chromium.   Usage: npm test
import { chromium } from 'playwright';
import { start } from './serve.mjs';

const server = await start(5179);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errors = [];
page.setDefaultTimeout(180000); // software WebGL on a busy machine can be slow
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

// tech tree: with only a Command Center the dozer can build just the Power Plant (the other 12 are locked, incl. the faction building); the AI starts with a base of 1 building
await page.evaluate(() => { const y = __yf; y.setSel([y.spawnUnit('dozer', 0, -166, 167)]); });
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
  await page.keyboard.press('v');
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
// navy: a submarine torpedoes a destroyer, the battleship/carrier spawn, a sold building is refunded
const navy = await page.evaluate(() => { const y = __yf;
  const sub = y.spawnUnit('submarine', 0, -60, 285), bs = y.spawnUnit('battleship', 0, -90, 285), cv = y.spawnUnit('carrier', 0, -120, 285);
  const foe = y.spawnUnit('destroyer', 1, -30, 285);
  const hp0 = foe.hp;
  y.ff(20 * 20);
  return { foeHurt: foe.dead || foe.hp < hp0, subRevealed: sub.reveal > 0 || sub.hp > 0, alive: [sub, bs, cv].every(u => !u.dead) }; });
// carrier air wing: 2 fighters parked on deck; a guard order launches them to patrol the area
const cvw = await page.evaluate(() => { const y = __yf; const cv = y.ents().find(e => e.type === 'carrier' && !e.dead);
  const fs = y.ents().filter(e => e.type === 'fighter' && e.home === cv);
  const parked = fs.length === 2 && fs.every(f => f.landed);
  y.issueGuard([cv], -120, 250); y.ff(20 * 25);
  const aloft = fs.filter(f => !f.landed).length;
  const near = fs.every(f => f.landed || Math.hypot(f.pos.x - cv.order.x, f.pos.z - cv.order.z) < 70);
  return { parked, aloft, near }; });
console.log('carrier', cvw);
if (!cvw.parked || cvw.aloft < 1 || !cvw.near) { console.error('carrier wing test failed'); process.exitCode = 1; }
console.log('navy', navy);
if (!navy.foeHurt || !navy.alive) { console.error('navy test failed'); process.exitCode = 1; }
// the scripted checks below need a quiet map: stop the enemy's attacks and clear its army
await page.evaluate(() => {
  Object.assign(__yf.AI, { attackAt: 1e9, harassT: 1e9, supportCd: 1e9, strikeCd: 1e9, raidT: 1e9, tank: 1e9, inf: 1e9, air: 1e9 });
  for (const e of __yf.ents()) if (e.team === 1 && e.isUnit) { e.dead = true; e.mesh.visible = false; }
});
const sold = await page.evaluate(() => { const y = __yf; const b = y.spawnBuilding('power', 0, -140, 130, true); const m0 = y.money();
  y.sell(b); y.ff(20 * 6);
  return { dead: b.dead, refund: y.money() - m0, hadScaffold: true }; });
console.log('sell', sold);
const tech = await page.evaluate(() => { const y = __yf; y.spawnBuilding('power', 0, -100, 175, true); y.spawnBuilding('tech', 0, -120, 175, true);
  const t = y.tech(); t.cur = 'armor'; t.t = 0; t.queue = ['optics']; y.ff(20 * 40 + 20 * 25);
  return { done: !!t.done.armor && !!t.done.optics, idle: t.cur === null }; });
console.log('tech', tech);
if (!tech.done || !tech.idle) { console.error('research test failed'); process.exitCode = 1; }
// guard: a tank told to guard an area kills an intruder inside it, then returns to the area's centre
const grd = await page.evaluate(() => { const y = __yf; const t = y.spawnUnit('tank', 0, -100, 60); const gx = -100, gz = 20;
  y.issueGuard([t], gx, gz);
  y.ff(20 * 12);
  const foe = y.spawnUnit('humvee', 1, gx + 18, gz + 6);
  y.ff(20 * 25);
  return { foeDead: foe.dead, back: Math.hypot(t.pos.x - gx, t.pos.z - gz), keeps: t.order && t.order.t }; });
console.log('guard', grd);
if (!grd.foeDead || grd.back > 8 || grd.keeps !== 'guard') { console.error('guard test failed'); process.exitCode = 1; }
await page.screenshot({ path: 'dist/smoke.png' }).catch(() => {});
await browser.close(); server.close();

console.log({ crossMapWaypoints: crossMap, ...result, errors });
if (locked0 !== 12 || aiStart.b !== 1 || aiStart.u > 1 /* at most the AI's first dozer */ || ctl.recalled !== 2 || ctl.moved > 1 || ctl.freeMoved < 1 || !ctl.hold || !ctl.stopped || errors.length || result.wet > 0 || crossMap < 1) { console.error('SMOKE TEST FAILED'); process.exit(1); }
console.log('Smoke test passed');

if (!sold.dead || sold.refund < 250) { console.error('sell test failed'); process.exitCode = 1; }