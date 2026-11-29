// Shrinks a generated GLB (e.g. from Higgsfield / Tripo) into a game-ready asset.
//   node tools/optimize-glb.mjs <in.glb> <out.glb> [--ratio 0.25] [--error 0.02] [--tex 512] [--keep-pbr]
// Default: weld -> simplify to ~25% triangles -> drop normal/ORM maps -> 512px JPEG base color -> quantize.
// The 3.4 MB Tripo tank became 185 KB (~4k triangles) with these defaults.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, textureCompress, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const args = process.argv.slice(2);
const [input, output] = args.filter(a => !a.startsWith('--') && !/^\d/.test(a));
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? Number(args[i + 1]) : def; };
if (!input || !output) { console.error('usage: node tools/optimize-glb.mjs in.glb out.glb [--ratio 0.25] [--error 0.02] [--tex 512] [--keep-pbr]'); process.exit(1); }

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
if (!args.includes('--keep-pbr')) {
  for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setMetallicFactor(0.2); m.setRoughnessFactor(0.8);
  }
}
const tex = opt('tex', 512);
await doc.transform(
  weld({ tolerance: 0.0005 }),
  simplify({ simplifier: MeshoptSimplifier, ratio: opt('ratio', 0.25), error: opt('error', 0.02) }),
  prune(), dedup(), quantize(),
  textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [tex, tex], quality: 80 }),
);
await io.write(output, doc);
let tris = 0;
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
const { size } = await import('node:fs').then(fs => fs.statSync(output));
console.log(`${output}: ${Math.round(tris)} triangles, ${(size / 1024).toFixed(0)} KB`);
