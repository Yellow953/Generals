// Bundles the game into ONE self-contained HTML file (dist/yellow-front.html):
// CSS, Three.js, GLTFLoader, game code (bundled with esbuild) and the tank model (base64) are all inlined.
// Use it to share the game as a single file / Claude artifact. Usage: npm run build
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let html = read('index.html');

const inlineScript = src => `<script>\n${read(src).replace(/<\/script/gi, '<\\/script')}\n</script>`;
// NB: use replacer functions so `$&`, `$'` etc. inside the inlined code are not treated as patterns
html = html.replace('<link rel="stylesheet" href="src/style.css">', () => `<style>\n${read('src/style.css')}\n</style>`);
html = html.replace('<script src="vendor/three.min.js"></script>', () => inlineScript('vendor/three.min.js'));
html = html.replace('<script src="vendor/GLTFLoader.js"></script>', () => inlineScript('vendor/GLTFLoader.js'));
html = html.replace('<script src="vendor/meshopt_decoder.js"></script>', () => inlineScript('vendor/meshopt_decoder.js'));
const glb = fs.readFileSync(path.join(root, 'assets/models/tank.glb')).toString('base64');
// voice lines: { slug: base64 mp3 } (see tools/make-voices.py)
const unitGlbs = {};
// Blender models: all countries, or `npm run build -- --countries usa,russia` for a smaller file
const only = process.argv.includes('--countries') ? process.argv[process.argv.indexOf('--countries') + 1].split(',') : null;
const models = JSON.parse(read('assets/models/manifest.json')).filter(k => !only || only.includes(k.split('/')[0]));
for (const n of ['ranger', 'missile', ...models]) {
  const f = path.join(root, 'assets/models', n + '.glb');
  if (fs.existsSync(f)) unitGlbs[n] = fs.readFileSync(f).toString('base64');
}
const voiceDir = path.join(root, 'assets/audio/voice');
const voices = {};
if (fs.existsSync(voiceDir))
  for (const f of fs.readdirSync(voiceDir).filter(f => f.endsWith('.mp3')))
    voices[f.slice(0, -4)] = fs.readFileSync(path.join(voiceDir, f)).toString('base64');
// the game is ES modules (src/main.js): bundle them into one classic script for the single file
const bundled = (await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', write: false })).outputFiles[0].text;
html = html.replace('<script type="module" src="src/main.js"></script>', () =>
  `<script>window.__TANK_GLB_B64=${JSON.stringify(glb)};window.__GLB_B64=${JSON.stringify(unitGlbs)};window.__MODELS=${JSON.stringify(models)};window.__VOICE_B64=${JSON.stringify(voices)};</script>\n<script>\n${bundled.replace(/<\/script/gi, '<\\/script')}\n</script>`);

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist/yellow-front.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${path.relative(root, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
