// Materials for the motel. Anything near the pool is lit by it: caustics on dry surfaces, colour absorbed with depth below the waterline.
import * as THREE from 'three';
import * as TX from '../gfx/textures.js';
import * as MT from './textures.js';
import { addGrime } from '../gfx/shaders.js';
import { glossy, patch } from '../gfx/reflect.js';

const n2 = (s) => new THREE.Vector2(s, s);
export const CAUSTIC = /* glsl */`
vec2 ch2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float cell(vec2 p, float t){ vec2 g=floor(p), f=fract(p); float a=8.0, b=8.0; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)); vec2 h=ch2(g+o); vec2 r=o+0.5+0.42*sin(t+6.283*h)-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(b)-sqrt(a); }
float caustic(vec2 p, float t){ vec2 w = vec2(sin(p.y*0.9+t*0.5), cos(p.x*0.8-t*0.4))*0.25; float a = 1.0-smoothstep(0.0,0.34,cell(p+w, t)), b = 1.0-smoothstep(0.0,0.30,cell(p*1.55-w+7.0, t*1.3)); return a*a*0.7 + b*b*0.5 + a*b*1.6; }`;
// shared by every surface in the pool hall
export const poolUniforms = () => ({ pT: { value: 0 }, pLevel: { value: -0.12 }, pLight: { value: 1 }, pGlow: { value: new THREE.Color(0.16, 0.85, 0.8) } });
function poolLit(m, u, { above = 1 } = {}) {
  return patch(m, `pool${above}`, (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW; varying vec3 vPN;').replace('#include <project_vertex>', '#include <project_vertex>\nvPW = (modelMatrix*vec4(transformed,1.0)).xyz; vPN = normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPW; varying vec3 vPN; uniform float pT, pLevel, pLight; uniform vec3 pGlow;\n${CAUSTIC}`)
      .replace('#include <opaque_fragment>', `{
        float dep = pLevel - vPW.y; vec2 q = abs(vPN.y) > 0.6 ? vPW.xz : (abs(vPN.x) > 0.6 ? vPW.zy : vPW.xy);
        vec2 pc = clamp(vPW.xz, vec2(4.5,-28.5), vec2(14.5,-20.5)); bool inPool = distance(pc, vPW.xz) < 0.06;
        if (dep > 0.0 && inPool) { float c = caustic(q*1.05, pT*0.8); vec3 ab = exp(-dep*vec3(0.42,0.13,0.11) - length(vViewPosition)*vec3(0.035,0.012,0.01)); outgoingLight = outgoingLight*ab + diffuseColor.rgb*(pGlow+vec3(0.16,0.0,0.0))*pLight*(0.30 + 0.95*c*exp(-dep*0.35))*ab; }
        else { float d = distance(pc, vPW.xz), up = vPN.y < -0.5 ? 1.0 : 0.62; float c = caustic(q*0.62 + 3.0, pT*0.7); outgoingLight += diffuseColor.rgb*pGlow*pLight*${above.toFixed(2)}*up*(0.07 + 0.5*c)*exp(-d*0.36)*smoothstep(-0.2,1.6,vPW.y + (vPN.y < -0.5 ? 2.0 : 0.0))*(vPN.y > 0.6 ? 0.12 : 1.0); }
      }
      #include <opaque_fragment>`);
  });
}

// what the Housekeeper is made of (the index needs her without her motel)
let KEEP = null;
export function keeperMaterials() {
  if (KEEP) return KEEP; const M = {}, std = (o, uv = 1, g = null) => { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = uv; if (g) addGrime(m, g); return m; }, phys = (o, uv = 1) => { const m = new THREE.MeshPhysicalMaterial(o); m.userData.uv = uv; return m; };
  const g = TX.fabric({ base: '#8f8a78', accent: '#a29c88', seed: 42, pattern: false }); M.towel = phys({ map: g.map, normalMap: g.normalMap, normalScale: n2(1), roughness: 0.98, sheen: 1, sheenColor: new THREE.Color(0xffffff), color: 0xf0ead8 }, 1 / 0.22);
  M.glove = phys({ color: 0x8f6f12, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.35 });
  const cl = TX.fabric({ base: '#4d5a62', accent: '#56646d', size: 512, seed: 61, pattern: false }), al = TX.fabric({ base: '#b9b3a0', accent: '#c2bcaa', size: 512, seed: 62, pattern: false }), rep = (t) => { t.repeat.set(2.2, 2.2); return t; };
  M.uniform = phys({ map: rep(cl.map), normalMap: rep(cl.normalMap), normalScale: n2(1.1), roughness: 0.93, sheen: 0.25, sheenColor: new THREE.Color(0x6a7884), side: THREE.DoubleSide }); M.apron = std({ map: rep(al.map), normalMap: rep(al.normalMap), normalScale: n2(1), roughness: 0.94, side: THREE.DoubleSide }, 1, { amount: 0.8, stains: 1, floorDark: 0.6, seed: 3 });
  return (KEEP = M);
}
export async function makeMotelMaterials(M0, LM, ru, progress = () => {}) {
  const M = {}, step = async (l, f) => { f(); progress(l); await new Promise((r) => setTimeout(r, 0)); };
  const std = (o, uv = 1, g = null) => { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = uv; if (g) addGrime(m, g); return m; }, phys = (o, uv = 1, g = null) => { const m = new THREE.MeshPhysicalMaterial(o); m.userData.uv = uv; if (g) addGrime(m, g); return m; };
  M.pool = poolUniforms(); M.wet = LM.wet;
  await step('patterned carpet', () => { const c = MT.motifCarpet(); M.hallCarpet = std({ map: c.map, normalMap: c.normalMap, normalScale: n2(0.9), roughness: 0.97 }, 1 / 1.4, { amount: 0.5, stains: 0.7, floorDark: 0, scale: 0.4, seed: 4 }); });
  await step('fan wallpaper', () => {
    const a = MT.fanPaper(); M.hallPaper = std({ map: a.map, normalMap: a.normalMap, normalScale: n2(0.55), roughness: 0.7 }, 1 / 0.9, { amount: 0.42, stains: 0.6, floorDark: 0.3, ceiling: 2.7, seed: 3 });
    const b = MT.fanPaper({ base: '#8d6a4c', fan: '#9a7656', line: '#6d4a30', seed: 8 }); M.roomPaper = std({ map: b.map, normalMap: b.normalMap, normalScale: n2(0.4), roughness: 0.85 }, 1 / 1.1, { amount: 0.45, stains: 0.7, floorDark: 0.35, seed: 6 });
  });
  await step('tiles', () => {
    const k = MT.ceramic({ n: 4, cols: ['#d9d2bd', '#171a1c'], grout: '#3a382f', vary: 0.08, gap: 0.008, seed: 3, rough: [0.1, 0.7] }); M.checker = std({ map: k.map, normalMap: k.normalMap, normalScale: n2(0.25), roughnessMap: k.roughnessMap, roughness: 1 }, 1 / 1.6, { amount: 0.35, stains: 0.4, floorDark: 0, scale: 0.5, seed: 8 });
    const d = MT.ceramic({ n: 16, cols: ['#b9c4bd', '#aab8b2', '#c2c9bf'], grout: '#5c655f', vary: 0.18, gap: 0.05, seed: 6, rough: [0.2, 0.7] }); M.deck = std({ map: d.map, normalMap: d.normalMap, normalScale: n2(0.6), roughnessMap: d.roughnessMap, roughness: 1 }, 1 / 1.5, { amount: 0.5, stains: 0.6, floorDark: 0, scale: 0.5, seed: 12 });
    const p = MT.ceramic({ n: 10, cols: ['#d4e4dc', '#c6dcd4'], grout: '#7d9891', vary: 0.12, gap: 0.03, seed: 9, rough: [0.12, 0.6] }); M.poolTile = std({ map: p.map, normalMap: p.normalMap, normalScale: n2(0.7), roughnessMap: p.roughnessMap, roughness: 1 }, 1 / 1.5);
    M.poolWall = std({ map: p.map, normalMap: p.normalMap, normalScale: n2(0.6), roughnessMap: p.roughnessMap, roughness: 1, color: 0xb9c6bd }, 1 / 1.5, { amount: 0.55, stains: 0.9, floorDark: 0.4, ceiling: 5.2, seed: 15 });
    const t = MT.ceramic({ n: 12, cols: ['#1d6f74', '#17595f', '#237f82'], grout: '#0d3033', vary: 0.3, gap: 0.05, seed: 2, rough: [0.1, 0.6] }); M.band = std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 }, 1 / 0.75);
    const l = MT.ceramic({ n: 6, cols: ['#8a8a74', '#7d7e68'], grout: '#4b4a3c', vary: 0.12, gap: 0.006, seed: 4, rough: [0.28, 0.6] }); M.lino = std({ map: l.map, normalMap: l.normalMap, normalScale: n2(0.2), roughnessMap: l.roughnessMap, roughness: 1 }, 1 / 1.8, { amount: 0.6, stains: 0.8, floorDark: 0, scale: 0.5, seed: 19 });
  });
  await step('ceiling panels', () => { const a = MT.acoustic(); M.panels = std({ map: a.map, normalMap: a.normalMap, normalScale: n2(0.6), roughness: 0.95 }, 1 / 1.2, { amount: 0.3, stains: 0.5, floorDark: 0, seed: 2 }); });
  await step('bedspreads', () => {
    const f = TX.fabric({ base: '#7a3b22', accent: '#b5803c', seed: 41 }); M.spread = phys({ map: f.map, normalMap: f.normalMap, normalScale: n2(0.8), roughness: 0.85, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xc08050) }, 1 / 0.5);
    const c = TX.fabric({ base: '#5a5240', accent: '#6d6248', seed: 43 }); M.drape = phys({ map: c.map, normalMap: c.normalMap, roughness: 0.9, side: THREE.DoubleSide, sheen: 0.7, sheenColor: new THREE.Color(0xa09070) }, 1 / 0.5);
  });
  // polished floors mirror what stands on them; the deck is wet
  glossy(M.checker, ru, { gloss: 1.3, blur: 0.22, base: 0.09, bump: 0.03 }); glossy(M.deck, ru, { gloss: 1.45, blur: 0.4, base: 0.1 }); glossy(M.lino, ru, { gloss: 1.0, blur: 0.6, base: 0.06 });
  for (const m of [M.checker, M.deck, M.lino]) m.envMapIntensity = 0.45;
  for (const m of [M.poolTile, M.band]) poolLit(m, M.pool); poolLit(M.poolWall, M.pool, { above: 1.5 }); poolLit(M.deck, M.pool, { above: 0.7 });
  M.poolCeil = std({ color: 0xaeb4a8, roughness: 0.9 }, 1, { amount: 0.5, stains: 0.9, floorDark: 0, ceiling: 40, seed: 5 }); poolLit(M.poolCeil, M.pool, { above: 1.8 });
  // the front door at the bottom of the pool: it has to be seen through two and a half metres of water
  M.sunkDoor = std({ color: 0x8a2018, roughness: 0.4 }); M.sunkTrim = std({ color: 0xd8ccb0, roughness: 0.5 }); M.sunkBrass = std({ color: 0xd0a040, roughness: 0.3, metalness: 0.6 }); for (const m of [M.sunkDoor, M.sunkTrim, M.sunkBrass]) poolLit(m, M.pool);
  M.water = waterMaterial(ru, M.pool);
  Object.assign(M, keeperMaterials());
  for (const k of ['stucco', 'galv', 'asphalt', 'paint', 'concrete', 'curbRed', 'carBlack', 'cars', 'carGlass', 'tyre', 'rust', 'lens', 'tail', 'amber', 'yellow']) M[k] = LM[k];
  for (const k of ['wood', 'woodDark', 'cherry', 'oak', 'wainscot', 'trim', 'trimDark', 'brass', 'brassDull', 'chrome', 'steel', 'metalGrey', 'iron', 'plasticBlack', 'plasticBeige', 'plasticRed', 'paper', 'linen', 'velvet', 'couch', 'armchair', 'ceramic', 'ceramicBlue', 'leaf', 'dirt', 'glass', 'glassDark', 'rubber', 'carpet', 'rug', 'plaster', 'coat1', 'lampshade', 'bark']) M[k] = M0[k];
  M.black = new THREE.MeshBasicMaterial({ color: 0 });
  return M;
}

function waterMaterial(ru, pu) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...ru, ...pu, stir: { value: 0 }, calm: { value: 1 } },
    vertexShader: 'varying vec3 vW; varying vec4 vRP; uniform mat4 reflMat; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vRP = reflMat*w; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D tRefl; uniform float reflOn, pT, pLight, stir; uniform vec3 pGlow; varying vec3 vW; varying vec4 vRP;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float vn(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float hgt(vec2 p){ float t=pT; float a = vn(p*1.3+vec2(t*0.25,t*0.12))*0.6 + vn(p*2.9-vec2(t*0.2,-t*0.33))*0.3 + vn(p*7.1+vec2(-t*0.5,t*0.4))*0.1; vec2 c=p-vec2(13.0,-24.5); float r=length(c); a += stir*(sin(r*9.0-t*7.0+atan(c.y,c.x)*3.0)*0.35*exp(-r*0.5) - 1.6*exp(-r*r*1.4)); return a; }
      void main(){ vec2 p=vW.xz; float e=0.05, h0=hgt(p); vec3 n=normalize(vec3((h0-hgt(p+vec2(e,0.)))*(1.5+stir), 1.0, (h0-hgt(p+vec2(0.,e)))*(1.5+stir))); vec3 v=normalize(cameraPosition-vW); float f=0.06+0.94*pow(1.0-clamp(dot(n,v),0.0,1.0),3.6);
        vec3 refl = reflOn>0.5 ? min(texture2D(tRefl, vRP.xy/vRP.w + n.xz*0.16).rgb, vec3(5.0)) : vec3(0.05,0.10,0.11);
        vec3 body = pGlow*pLight*(0.03+0.10*h0*h0); float spec=pow(max(dot(reflect(-v,n), normalize(vec3(0.3,0.8,0.25))),0.0),160.0)*0.6;
        vec3 col = mix(body, refl, f) + spec*vec3(0.9,1.0,1.0)*0.4; float crest = smoothstep(0.56,0.86,h0), slope = clamp(length(n.xz)*2.2, 0.0, 1.0); col += pGlow*pLight*(crest*0.34 + slope*0.10) + vec3(0.7,0.95,1.0)*pow(max(dot(n, normalize(v+vec3(0.35,0.9,-0.2))),0.0),220.0)*1.6; float a = clamp(0.36 + f*0.9 + crest*0.22 + slope*0.16 + stir*0.2, 0.0, 1.0); gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
