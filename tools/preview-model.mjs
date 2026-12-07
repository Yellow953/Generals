// Contact sheet for approving models: renders the Blender scripts and puts them in one labelled image.
//   npm run preview -- usa              every model of a country → dist/preview-usa.png
//   npm run preview -- usa/tank russia/tank
// --name=x writes dist/preview-x.png. Models are shown in their country's colours.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pool } from './pool.mjs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'tools/blender');
const blender = process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender';
const want = process.argv.slice(2).filter(a => !a.startsWith('--'));
const name = (process.argv.find(a => a.startsWith('--name=')) || '').slice(7) || want.join('_').replaceAll('/', '-');
// the country palettes, read from the game so the sheet matches it
const styles = {};
for (const [, id, body] of fs.readFileSync(path.join(root, 'src/styles.js'), 'utf8').matchAll(/^  (\w+): \{ (wall: 0x.*?) \},?$/gm))
  styles[id] = Object.fromEntries([...body.matchAll(/(\w+): 0x([0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
if (!want.length) {
  console.error('usage: npm run preview -- <country | country/role> …');
  process.exit(1);
}
const keys = want.flatMap(w => (w.includes('/') ? [w] : fs.readdirSync(path.join(src, w)).filter(f => f.endsWith('.py')).sort().map(f => `${w}/${f.slice(0, -3)}`)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yf-preview-'));
const exec = promisify(execFile);
const run = (country, ...args) =>
  exec(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', ...args], { maxBuffer: 1 << 26, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', YF_PALETTE: JSON.stringify(styles[country] || {}) } });
const W = 800,
  H = 560,
  cols = Math.min(3, keys.length);
const tiles = [];
await pool(keys, async (key, i) => {
  const glb = path.join(tmp, i + '.glb'),
    png = path.join(tmp, i + '.png');
  await run(key.split('/')[0], path.join(src, key + '.py'), '--', glb);
  await run('', path.join(src, 'render.py'), '--', glb, png);
  const left = (i % cols) * W,
    top = Math.floor(i / cols) * H;
  const label = `<svg width="${W}" height="48"><rect width="${W}" height="48" fill="#000" opacity="0.6"/><text x="16" y="33" font-family="Arial" font-size="26" fill="#f5c518">${key}</text></svg>`;
  tiles.push({ input: png, left, top }, { input: Buffer.from(label), left, top });
});
const out = path.join(root, 'dist', `preview-${name}.png`);
fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp({ create: { width: cols * W, height: Math.ceil(keys.length / cols) * H, channels: 3, background: '#222' } })
  .composite(tiles)
  .png()
  .toFile(out);
fs.rmSync(tmp, { recursive: true });
console.log('→', path.relative(root, out));
