// Materials for the mall. Borrows wood, metal and fabric from the house; everything else is its own.
import * as THREE from 'three';
import * as TX from '../gfx/textures.js';
import * as XT from './textures.js';
import { ceramic, acoustic } from '../motel/textures.js';
import { addGrime } from '../gfx/shaders.js';
import { glossy, patch, reflUniforms } from '../gfx/reflect.js';

const n2 = (s) => new THREE.Vector2(s, s), V3 = (a, b, c) => new THREE.Color(a, b, c);
// moulded fibreglass: seams at the joints, hairline cracks, a chip or two, a lifetime of handling. All in the body's own space,
// so it stays put when the thing changes its pose.
function fibreglass(o, seed) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8, ...o }); m.defines = { ...m.defines, NO_MICRO: '' };
  return patch(m, `dummy${seed}`, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBP;
      float dh(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float dn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float crack(vec3 p){ p += 0.35*vec3(dn(p*2.3), dn(p*2.3+7.0), dn(p*2.3+13.0)); vec3 g=floor(p), f=fract(p); float a=8.0,b=8.0; for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 o=vec3(float(i),float(j),float(k)); vec3 r=o+vec3(dh(g+o),dh(g+o+3.1),dh(g+o+5.7))-f; float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return sqrt(b)-sqrt(a); }
      float seam(float d, float w){ return smoothstep(w, w*0.25, abs(d)); } float dSoft, dCrk;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 bp = vBP + ${seed.toFixed(1)}*3.7; float ax = abs(vBP.x); float dirt = dn(bp*5.0)*0.6 + dn(bp*17.0)*0.4; dSoft = dirt;
        float sm = max(max(seam(vBP.y-1.086, 0.0035)*step(ax,0.17), seam(vBP.y-1.562, 0.003)*step(ax,0.07)), max(seam(vBP.y-0.957, 0.003)*step(0.18,ax), max(seam(vBP.y-1.2, 0.003)*step(0.17,ax), seam(vBP.y-0.525, 0.003)*step(vBP.y,0.6)*step(ax,0.17))));
        float where = smoothstep(0.40, 0.66, dn(bp*3.1+4.0)); dCrk = smoothstep(0.022, 0.004, crack(vBP*13.0 + ${seed.toFixed(1)}))*where*0.8; float chip = smoothstep(0.80, 0.83, dn(bp*13.0+9.0))*step(0.55, where);
        diffuseColor.rgb *= 0.80 + 0.26*dirt; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.80,0.68,0.50), smoothstep(0.52,0.8,dn(bp*2.2))*0.55);
        diffuseColor.rgb *= 1.0 - 0.86*max(sm, dCrk); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30,0.25,0.19), chip*0.9);
        { // it has run out of the eyes and out of the mouth, and dried
          float fr = smoothstep(0.02, 0.05, vBP.z), n1 = dn(vec3(vBP.x*170.0, vBP.y*9.0, 3.0)), n2 = dn(vec3(vBP.x*60.0, vBP.y*5.0, 8.0)); float tear = smoothstep(0.010, 0.002, abs(ax - 0.031 - 0.004*sin(vBP.y*90.0)))*smoothstep(1.716, 1.700, vBP.y)*smoothstep(1.56 + 0.12*n1, 1.60 + 0.12*n1, vBP.y); float mth = smoothstep(0.050, 0.030, ax + 0.02*n1)*smoothstep(1.672, 1.655, vBP.y)*smoothstep(1.18 + 0.36*n2, 1.24 + 0.36*n2, vBP.y); float gm = max(tear*0.85, mth*(0.45 + 0.55*n1))*fr; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055,0.006,0.004), gm*0.92); dSoft -= gm*0.5; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (dSoft-0.5)*0.35 + dCrk*0.4, 0.08, 1.0);');
  });
}
let DUMMY = null;
export function dummyMaterials() {
  if (DUMMY) return DUMMY; const M = {}, phys = (o) => { const m = new THREE.MeshPhysicalMaterial(o); m.userData.uv = 1; return m; };
    M.dummy = fibreglass({ color: 0x9d907e, vertexColors: true }, 1); M.dummyBlack = fibreglass({ color: 0x15141a, vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }, 2); const f = TX.fabric({ base: '#e6e6e6', accent: '#dcdcdc', size: 512, seed: 81, pattern: false }); M.cloth = phys({ map: f.map, normalMap: f.normalMap, normalScale: n2(1.1), roughness: 0.92, sheen: 0.35, sheenRoughness: 0.5, sheenColor: V3(0.5, 0.48, 0.45), vertexColors: true, side: THREE.DoubleSide }); M.cloth.defines = { ...M.cloth.defines, NO_MICRO: '' };
  return (DUMMY = M);
}
// one slider brings the whole place back to life
export async function makeMallMaterials(M0, progress = () => {}) {
  const M = {}, ru = (M.refl = reflUniforms()), step = async (l, f) => { f(); progress(l); await new Promise((r) => setTimeout(r, 0)); };
  const std = (o, uv = 1, g = null) => { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = uv; if (g) addGrime(m, g); return m; }, phys = (o, uv = 1, g = null) => { const m = new THREE.MeshPhysicalMaterial(o); m.userData.uv = uv; if (g) addGrime(m, g); return m; };
  await step('terrazzo', () => {
    const a = XT.terrazzo(); M.terrazzo = std({ map: a.map, normalMap: a.normalMap, normalScale: n2(0.12), roughnessMap: a.roughnessMap, roughness: 1 }, 1 / 1.5, { amount: 0.4, stains: 0.55, floorDark: 0, scale: 0.35, seed: 5 });
    const b = XT.terrazzo({ base: '#3b2f33', chips: ['#6d5058', '#8a7a72', '#241d20', '#a4837a', '#4a5552'], seed: 9 }); M.terrazzo2 = std({ map: b.map, normalMap: b.normalMap, normalScale: n2(0.12), roughnessMap: b.roughnessMap, roughness: 1 }, 1 / 1.5, { amount: 0.35, stains: 0.4, floorDark: 0, scale: 0.4, seed: 8 });
    for (const m of [M.terrazzo, M.terrazzo2]) { glossy(m, ru, { gloss: 1.35, blur: 0.2, base: 0.1, bump: 0.03 }); m.envMapIntensity = 0.4; }
  });
  await step('neon carpet', () => { const c = XT.cosmicCarpet(); M.cosmic = std({ map: c.map, normalMap: c.normalMap, normalScale: n2(0.9), roughness: 0.96, emissiveMap: c.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.05 }, 1 / 2.2); const k = TX.carpet({ base: '#5a6462', seed: 33 }); M.shopCarpet = std({ map: k.map, normalMap: k.normalMap, normalScale: n2(0.8), roughness: 0.97 }, 1 / 0.7, { amount: 0.5, stains: 0.7, floorDark: 0, scale: 0.4, seed: 13 }); });
  await step('plaster', () => {
    const q = TX.plaster({ base: '#cdbfae', seed: 44, bumps: 1.0 }); M.wall = std({ map: q.map, normalMap: q.normalMap, normalScale: n2(0.3), roughness: 0.82 }, 1 / 1.6, { amount: 0.5, stains: 0.8, floorDark: 0.35, ceiling: 5, scale: 0.35, seed: 3, peel: 0.88 }); M.wallRose = std({ map: q.map, normalMap: q.normalMap, normalScale: n2(0.3), color: 0xb59a8e, roughness: 0.8 }, 1 / 1.6, { amount: 0.5, stains: 0.6, floorDark: 0.4, ceiling: 40, scale: 0.4, seed: 6, peel: 0.9 }); M.black = std({ color: 0x0b0a10, roughness: 0.9 }); M.dark = std({ color: 0x17151a, roughness: 0.75 });
    const p = acoustic(); M.panels = std({ map: p.map, normalMap: p.normalMap, normalScale: n2(0.6), roughness: 0.95 }, 1 / 1.2, { amount: 0.4, stains: 0.7, floorDark: 0, seed: 7 }); const t = ceramic({ n: 8, cols: ['#b9543f', '#c26148'], grout: '#3f2c26', vary: 0.2, gap: 0.03, seed: 11, rough: [0.14, 0.6] }); M.fountainTile = std({ map: t.map, normalMap: t.normalMap, normalScale: n2(0.5), roughnessMap: t.roughnessMap, roughness: 1 }, 1 / 0.8); const s = ceramic({ n: 8, cols: ['#7fb7b4', '#6aa6a6'], grout: '#2c4646', vary: 0.25, gap: 0.04, seed: 12, rough: [0.12, 0.6] }); M.poolTile = std({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, roughness: 1 }, 1 / 0.7);
    const l = ceramic({ n: 4, cols: ['#75787a', '#6b6f72'], grout: '#33363a', vary: 0.1, gap: 0.006, seed: 14, rough: [0.3, 0.6] }); M.lino = std({ map: l.map, normalMap: l.normalMap, normalScale: n2(0.2), roughnessMap: l.roughnessMap, roughness: 1 }, 1 / 1.4, { amount: 0.6, stains: 0.8, floorDark: 0, scale: 0.5, seed: 17 }); glossy(M.lino, ru, { gloss: 0.8, blur: 0.7, base: 0.05 });
  });
  await step('shutters', () => { const s = XT.shutter(); M.shutter = std({ map: s.map, normalMap: s.normalMap, normalScale: n2(1.4), metalness: 0.55, roughness: 0.5 }, 1 / 0.9, { amount: 0.5, stains: 0.9, floorDark: 0.4, seed: 15 }); });
  await step('mannequins', () => {
    Object.assign(M, dummyMaterials());
  });
  await step('fir tree', () => { const t = XT.firBranch(); M.fir = std({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, color: 0xb9c8b4 }); M.fir.alphaToCoverage = true; M.fir.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); }; M.fir.customProgramCacheKey = () => 'fir'; });
  M.railGlass = phys({ color: 0xbfe0d8, roughness: 0.06, transparent: true, opacity: 0.12, envMapIntensity: 1.2, depthWrite: false }); M.shopGlass = phys({ color: 0xe6f0f0, roughness: 0.03, transparent: true, opacity: 0.1, envMapIntensity: 1.6, depthWrite: false }); M.skyGlass = phys({ color: 0x4a5a70, roughness: 0.25, transparent: true, opacity: 0.34, emissive: 0x18243a, emissiveIntensity: 1, depthWrite: false });
  M.gold = std({ color: 0xc79a3c, metalness: 1, roughness: 0.26 }); M.bauble = std({ color: 0xffffff, metalness: 0.85, roughness: 0.16, envMapIntensity: 1.6 }); M.snow = std({ color: 0xdfe8f2, roughness: 0.9 }); M.redPaint = std({ color: 0x8c1c16, roughness: 0.42 }); M.white = std({ color: 0xd9d4c8, roughness: 0.5 }); M.redCarpet = std({ color: 0x6d1016, roughness: 0.98 });
  M.gifts = [0xb3202c, 0x1f6fb0, 0xd8a72a, 0x2a7a46, 0x7a3aa0, 0xd0d0d8].map((c) => phys({ color: c, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  [M.plushA, M.plushB, M.plushC] = [0xc98a4a, 0xd88aa8, 0x7fa8c8].map((c) => phys({ color: c, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: V3(0.8, 0.75, 0.7) }));
  M.plush = phys({ color: 0xffffff, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: V3(0.8, 0.8, 0.8) });
  for (const k of ['wood', 'woodDark', 'cherry', 'oak', 'trim', 'trimDark', 'brass', 'brassDull', 'chrome', 'steel', 'metalGrey', 'iron', 'plasticBlack', 'plasticBeige', 'plasticRed', 'paper', 'linen', 'velvet', 'couch', 'armchair', 'ceramic', 'ceramicBlue', 'leaf', 'dirt', 'glass', 'glassDark', 'rubber', 'carpet', 'rug', 'plaster', 'wallLiving', 'doorPaint', 'bark', 'brick', 'stone', 'lampshade', 'curtain']) M[k] = M0[k];
  return M;
}
