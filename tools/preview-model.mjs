// Contact sheet for approving models: renders the Blender scripts and puts them in one labelled image.
//   npm run preview -- usa              every model of a country → dist/preview-usa.png
//   npm run preview -- usa/tank russia/tank
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'tools/blender');
const blender = process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender';
const want = process.argv.slice(2);
if (!want.length) {
  console.error('usage: npm run preview -- <country | country/role> …');
  process.exit(1);
}
const keys = want.flatMap(w => (w.includes('/') ? [w] : fs.readdirSync(path.join(src, w)).filter(f => f.endsWith('.py')).sort().map(f => `${w}/${f.slice(0, -3)}`)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yf-preview-'));
const run = (...args) => execFileSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', ...args], { stdio: 'ignore', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const W = 800,
  H = 560,
  cols = Math.min(3, keys.length);
const tiles = [];
for (const [i, key] of keys.entries()) {
  const glb = path.join(tmp, 'm.glb'),
    png = path.join(tmp, i + '.png');
  run(path.join(src, key + '.py'), '--', glb);
  run(path.join(src, 'render.py'), '--', glb, png);
  const left = (i % cols) * W,
    top = Math.floor(i / cols) * H;
  const label = `<svg width="${W}" height="48"><rect width="${W}" height="48" fill="#000" opacity="0.6"/><text x="16" y="33" font-family="Arial" font-size="26" fill="#f5c518">${key}</text></svg>`;
  tiles.push({ input: png, left, top }, { input: Buffer.from(label), left, top });
  console.log('rendered', key);
}
const out = path.join(root, 'dist', `preview-${want.join('_').replaceAll('/', '-')}.png`);
fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp({ create: { width: cols * W, height: Math.ceil(keys.length / cols) * H, channels: 3, background: '#222' } })
  .composite(tiles)
  .png()
  .toFile(out);
fs.rmSync(tmp, { recursive: true });
console.log('→', path.relative(root, out));
