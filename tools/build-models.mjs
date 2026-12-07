// Builds the Blender-scripted models: tools/blender/<country>/<role>.py → assets/models/<country>/<role>.glb
// (compressed with meshopt), then rewrites assets/models/manifest.json.
//   npm run models                 all of them
//   npm run models -- usa/tank     only these (a country folder such as "usa" works too)
// Set BLENDER to use a different install.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pool } from './pool.mjs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'tools/blender'),
  out = path.join(root, 'assets/models');
const blender = process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender';
const keys = fs
  .readdirSync(src, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name !== '__pycache__')
  .flatMap(d => fs.readdirSync(path.join(src, d.name)).filter(f => f.endsWith('.py')).map(f => `${d.name}/${f.slice(0, -3)}`))
  .sort();
const want = process.argv.slice(2);
const todo = keys.filter(k => !want.length || want.some(w => k === w || k.startsWith(w + '/')));

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yf-models-'));
const exec = promisify(execFile);
await pool(todo, async (key, i) => {
  const raw = path.join(tmp, i + '.glb'),
    file = path.join(out, key + '.glb');
  const { stdout: log } = await exec(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(src, key + '.py'), '--', raw], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  const doc = await io.read(raw);
  // positions stay float: quantizing them would move the turret pivot into a node transform
  await doc.transform(weld(), dedup(), prune({ keepLeaves: true }), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/ }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await io.write(file, doc);
  console.log(`${key}: ${log.match(/MODEL .*: (\d+) triangles/)[1]} triangles, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
});
fs.rmSync(tmp, { recursive: true });
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(keys.filter(k => fs.existsSync(path.join(out, k + '.glb')))) + '\n');
