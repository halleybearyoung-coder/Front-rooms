// Materials for the aquarium. Every dry surface knows about the big sheets of lit water around it ("washes"): each one throws
// its colour and its moving caustics on whatever faces it.
import * as THREE from 'three';
import * as TX from '../gfx/textures.js';
import { terrazzo } from '../mall/textures.js';
import { ceramic, acoustic } from '../motel/textures.js';
import { CAUSTIC } from '../motel/materials.js';
import { addGrime } from '../gfx/shaders.js';
import { glossy, patch, reflUniforms } from '../gfx/reflect.js';

const n2 = (s) => new THREE.Vector2(s, s), V = (x, y, z) => new THREE.Vector3(x, y, z);
// centre, reach, box it stays inside
export const WASHES = [
  { id: 'hall', c: V(0, 3.2, -29.6), r: 8.5, min: V(-9.1, -1, -29.2), max: V(9.1, 8, -14.9), col: [0.10, 0.62, 0.78] },
  { id: 'jelly', c: V(0, 1.7, -8), r: 7, min: V(-2.3, -1, -15.1), max: V(2.3, 4, -0.9), col: [0.5, 0.2, 0.8] },
  { id: 'column', c: V(0, 2.3, 2.2), r: 3.2, min: V(-7.1, -1, -0.95), max: V(7.1, 6, 9.1), col: [0.3, 0.5, 1.0] },
  { id: 'tunnel', c: V(-12, 4.5, -8), r: 6.5, min: V(-13.8, -1, -17.2), max: V(-10.2, 3, 2.2), col: [0.16, 0.8, 0.95] },
  { id: 'front', c: V(0, 1.5, 9.8), r: 3.4, min: V(-7.1, -1, 0), max: V(7.1, 6, 9.1), col: [0.05, 0.3, 0.42] },
  { id: 'moon', c: V(13.4, -0.6, -26.8), r: 3.0, min: V(9, -1, -30.1), max: V(17.1, 6, -22.4), col: [0.12, 0.9, 0.8] },
  { id: 'touch', c: V(5.4, 0.6, -23.2), r: 1.5, min: V(1.5, -1, -28.8), max: V(9.1, 8, -18), col: [0.2, 0.9, 0.75] },
];
export const washUniforms = () => ({ wT: { value: 0 }, wC: { value: WASHES.map((w) => new THREE.Vector4(w.c.x, w.c.y, w.c.z, w.r)) }, wLo: { value: WASHES.map((w) => w.min) }, wHi: { value: WASHES.map((w) => w.max) }, wCol: { value: WASHES.map(() => new THREE.Color(0, 0, 0)) } });
export function washed(m, u, k = 1) {
  return patch(m, `wash${k}`, (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQW; varying vec3 vQN;').replace('#include <project_vertex>', '#include <project_vertex>\n{ mat4 qm = modelMatrix;\n#ifdef USE_INSTANCING\nqm = modelMatrix*instanceMatrix;\n#endif\nvQW = (qm*vec4(transformed,1.0)).xyz; vQN = normalize(mat3(qm)*objectNormal); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQW; varying vec3 vQN; uniform float wT; uniform vec4 wC[${WASHES.length}]; uniform vec3 wLo[${WASHES.length}], wHi[${WASHES.length}], wCol[${WASHES.length}];\n${CAUSTIC}`).replace('#include <opaque_fragment>', `{
        vec3 qs = vec3(0.0), qd = vec3(0.0), qn = normalize(vQN)*(gl_FrontFacing ? 1.0 : -1.0); for (int i = 0; i < ${WASHES.length}; i++) { if (any(lessThan(vQW, wLo[i])) || any(greaterThan(vQW, wHi[i]))) continue; vec3 d = wC[i].xyz - vQW; float l = length(d), a = 1.0/(1.0 + l*l/(wC[i].w*wC[i].w)); float f = dot(qn, d/l); qs += wCol[i]*a*(0.16 + 0.10*max(0.0, f)); qd += wCol[i]*a*(0.22 + 0.78*max(0.0, f)); }
        if (qd.x + qd.y + qd.z > 0.004) { vec2 q = abs(qn.y) > 0.6 ? vQW.xz : (abs(qn.x) > 0.6 ? vQW.zy : vQW.xy); float c = caustic(q*1.15 + 2.0, wT*0.75); outgoingLight += diffuseColor.rgb*(qs + qd*(0.12 + 1.45*c))*${k.toFixed(2)}; }
      }
      #include <opaque_fragment>`);
  });
}
export async function makeAquaMaterials(M0, progress = () => {}) {
  const M = {}, ru = (M.refl = reflUniforms()), wu = (M.wash = washUniforms()), step = async (l, f) => { f(); progress(l); await new Promise((r) => setTimeout(r, 0)); };
  const std = (o, uv = 1, g = null, k = 1) => { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = uv; if (g) addGrime(m, g); return washed(m, wu, k); }, phys = (o, uv = 1, g = null, k = 1) => { const m = new THREE.MeshPhysicalMaterial(o); m.userData.uv = uv; if (g) addGrime(m, g); return washed(m, wu, k); };
  await step('wet stone', () => {
    const a = terrazzo({ base: '#23343c', chips: ['#35505a', '#1a262c', '#4c6a70', '#6f8a8a', '#162026', '#2f6a70'], strip: '#8f7a42', seed: 23 }); M.floor = std({ map: a.map, normalMap: a.normalMap, normalScale: n2(0.14), roughnessMap: a.roughnessMap, roughness: 0.95 }, 1 / 1.6, { amount: 0.4, stains: 0.5, floorDark: 0, scale: 0.4, seed: 5 });
    const c = ceramic({ n: 6, cols: ['#46585c', '#3c4d52'], grout: '#1b2427', vary: 0.2, gap: 0.016, seed: 34, rough: [0.22, 0.6] }); M.lino = std({ map: c.map, normalMap: c.normalMap, normalScale: n2(0.4), roughnessMap: c.roughnessMap, roughness: 1 }, 1 / 1.3, { amount: 0.6, stains: 0.9, floorDark: 0, scale: 0.5, seed: 17 });
    glossy(M.floor, ru, { gloss: 1.15, blur: 0.3, base: 0.085, bump: 0.05 }); glossy(M.lino, ru, { gloss: 1.2, blur: 0.5, base: 0.08, bump: 0.05 }); M.floor.envMapIntensity = M.lino.envMapIntensity = 0.4;
  });
  await step('sea walls', () => {
    const q = TX.plaster({ base: '#4f7076', seed: 61, bumps: 1.6 }); M.wall = std({ map: q.map, normalMap: q.normalMap, normalScale: n2(0.4), roughness: 0.78 }, 1 / 1.7, { amount: 0.6, stains: 0.95, floorDark: 0.5, ceiling: 40, scale: 0.4, seed: 3, peel: 0.92 }); M.wallDark = std({ map: q.map, normalMap: q.normalMap, normalScale: n2(0.4), color: 0x4a6470, roughness: 0.74 }, 1 / 1.7, { amount: 0.6, stains: 0.9, floorDark: 0.5, ceiling: 40, scale: 0.35, seed: 6, peel: 0.95 });
    const t = ceramic({ n: 8, cols: ['#1f5f66', '#1a525a', '#256d70'], grout: '#0e2226', vary: 0.34, gap: 0.028, seed: 41, rough: [0.1, 0.6] }); M.tile = std({ map: t.map, normalMap: t.normalMap, normalScale: n2(0.6), roughnessMap: t.roughnessMap, roughness: 1 }, 1 / 0.95, { amount: 0.4, stains: 0.6, floorDark: 0.4, ceiling: 40, scale: 0.5, seed: 9 }); const w = ceramic({ n: 8, cols: ['#b9c2b6', '#aeb8ae'], grout: '#4b534c', vary: 0.16, gap: 0.026, seed: 44, rough: [0.16, 0.7] }); M.tileW = std({ map: w.map, normalMap: w.normalMap, normalScale: n2(0.5), roughnessMap: w.roughnessMap, roughness: 1 }, 1 / 1.1, { amount: 0.6, stains: 1.0, floorDark: 0.6, ceiling: 2.7, scale: 0.5, seed: 12 });
    const p = acoustic(); M.panels = std({ map: p.map, normalMap: p.normalMap, normalScale: n2(0.6), color: 0x8d9a98, roughness: 0.95 }, 1 / 1.2, { amount: 0.5, stains: 1.0, floorDark: 0, seed: 7 }); M.black = std({ color: 0x0c1216, roughness: 0.85 }); M.dark = std({ color: 0x121b20, roughness: 0.6 }); const k = TX.carpet({ base: '#1d3a4c', seed: 71 }); M.seaCarpet = std({ map: k.map, normalMap: k.normalMap, normalScale: n2(0.8), roughness: 0.97 }, 1 / 0.7, { amount: 0.5, stains: 0.6, floorDark: 0, scale: 0.4, seed: 13 });
  });
  await step('rust', () => { const r = TX.plaster({ base: '#ffffff', seed: 88, bumps: 2.6 }); const metal = (c, o = {}) => std({ map: r.map, normalMap: r.normalMap, normalScale: n2(0.22), color: c, metalness: 0.45, roughness: 0.5, ...o }, 1 / 0.8, { amount: 0.8, stains: 1.2, floorDark: 0.4, scale: 1.4, seed: 21 }); M.paintGreen = metal(0x2f5e50); M.paintGrey = metal(0x5c686c); M.paintRed = metal(0x8c2a1c); M.paintBlue = metal(0x234f78); M.paintYellow = metal(0xb8902a); M.rust = metal(0x6b3a22, { metalness: 0.2, roughness: 0.85 }); M.pipe = metal(0x3d5a58, { metalness: 0.7, roughness: 0.38 }); M.rock = std({ map: r.map, normalMap: r.normalMap, normalScale: n2(0.8), color: 0x5a5a52, roughness: 0.66 }, 1 / 0.6, { amount: 0.9, stains: 0.6, floorDark: 0, scale: 2, seed: 31 }); M.bone = std({ map: r.map, normalMap: r.normalMap, normalScale: n2(0.9), color: 0xb9ab8c, roughness: 0.7 }, 1 / 0.6, { amount: 0.8, stains: 0.9, floorDark: 0, scale: 1.5, seed: 33 }); });
  M.glass = phys({ color: 0xd8f0f0, roughness: 0.03, transparent: true, opacity: 0.07, envMapIntensity: 1.3, depthWrite: false }, 1, null, 0); M.caseGlass = phys({ color: 0xe6f4f0, roughness: 0.04, transparent: true, opacity: 0.12, envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide }, 1, null, 0); M.wrap = phys({ color: 0xe8f0f4, roughness: 0.14, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }, 1, null, 0.4);
  M.gold = std({ color: 0xb07a4e, metalness: 1, roughness: 0.32 }); M.suit = std({ color: 0x5c5340, roughness: 0.8 }); M.star1 = std({ color: 0xc8542a, roughness: 0.5 }); M.star2 = std({ color: 0x8a3a6a, roughness: 0.5 }); M.white = std({ color: 0xc9cec6, roughness: 0.5 }); M.chalk = std({ color: 0x16241f, roughness: 0.92 });
  M.toys = [0x2f8fb8, 0xd87a4a, 0x5aa86a, 0xd8b84a, 0x8a6ac0].map((c) => phys({ color: c, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.7, 0.75, 0.75) }));
  for (const k of ['wood', 'woodDark', 'cherry', 'oak', 'trim', 'trimDark', 'brass', 'brassDull', 'chrome', 'steel', 'metalGrey', 'iron', 'plasticBlack', 'plasticRed', 'paper', 'linen', 'velvet', 'couch', 'armchair', 'rubber', 'rug', 'doorPaint', 'cardboard']) if (M0[k]) { const m = M0[k].clone(); m.userData = { uv: M0[k].userData.uv }; m.onBeforeCompile = M0[k].onBeforeCompile; if (Object.prototype.hasOwnProperty.call(M0[k], 'customProgramCacheKey')) m.customProgramCacheKey = M0[k].customProgramCacheKey; m.envMap = null; M[k] = washed(m, wu); }
  return M;
}
