import { MAP } from './defs.js';

/* Fog of war: shared state + shader patch. No dependencies on game modules, so terrain.js can use it. */
const FN = 150,
  CELL = (2 * MAP) / FN;
const FOG = {
  on: !/[?&]nofog\b/.test(location.search),
  N: FN,
  cell: CELL,
  vis: new Uint8Array(FN * FN), // 0 unexplored, 1 explored (shroud), 2 visible now
  data: new Uint8Array(FN * FN * 4),
};
FOG.tex = new THREE.DataTexture(FOG.data, FN, FN, THREE.RGBAFormat);
FOG.tex.minFilter = FOG.tex.magFilter = THREE.LinearFilter;
FOG.tex.generateMipmaps = false;
FOG.uniform = { value: FOG.tex };
FOG.data.fill(255); // fully lit until the game starts (the title screen shows the live map behind the menu)
FOG.tex.needsUpdate = true;

const cellOf = v => Math.min(FN - 1, Math.max(0, Math.floor((v + MAP) / CELL)));
FOG.at = (x, z) => (FOG.on ? FOG.vis[cellOf(z) * FN + cellOf(x)] : 2);
FOG.visible = (x, z) => FOG.at(x, z) === 2;

// Darken a standard material by the fog texture (world-space xz lookup; works with instancing)
function applyFog(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.fogTex = FOG.uniform;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFogW;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 fw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        fw = instanceMatrix * fw;
        #endif
        vFogW = (modelMatrix * fw).xz;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFogW;\nuniform sampler2D fogTex;')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        gl_FragColor.rgb *= texture2D(fogTex, (vFogW + ${MAP.toFixed(1)}) / ${(2 * MAP).toFixed(1)}).r;`,
      );
  };
  return m;
}
export { FOG, applyFog };
