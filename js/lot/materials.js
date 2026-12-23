// Materials for the parking lot. The ground is the star: wet asphalt with puddles, planar reflections,
// rain ripples and world-space wear. Road paint is the same shader with a stencil on top.
import * as THREE from 'three';
import * as TX from '../gfx/textures.js';
import * as LT from './textures.js';
import { addGrime } from '../gfx/shaders.js';
import { bake, grain, fbm, hash, sm } from '../gfx/bake.js';

const n2 = (s) => new THREE.Vector2(s, s);
const NOISE2 = /* glsl */`
float wh(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float wn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
float wfbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*wn(p); p=p*2.03+17.1; a*=0.5; } return s; }
// expanding rings from random drops; returns a small slope
vec2 ripples(vec2 p, float t){
  vec2 sum = vec2(0.0);
  for (int k=0;k<2;k++){
    vec2 q = p*(k==0?3.1:4.7) + float(k)*7.7, c = floor(q);
    for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
      vec2 g = c + vec2(float(i),float(j)); float h = wh(g + float(k)*3.1);
      vec2 o = q - g - vec2(wh(g+1.7), wh(g+9.2));
      float ph = fract(t*(0.7+h*0.5) + h*9.0), r = length(o), w = r - ph*0.9;
      sum += (o/max(r,1e-3)) * sin(w*34.0) * exp(-abs(w)*16.0) * (1.0-ph);
    }
  }
  return sum;
}`;

export function wetGround(shared, { map = null, normalMap = null, paint = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: paint || map, normalMap, normalScale: n2(0.9), roughness: 0.8, metalness: 0, transparent: !!paint, depthWrite: !paint });
  if (paint) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec4 vRP; uniform mat4 reflMat;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpp = modelMatrix*vec4(transformed,1.0); vWP = wpp.xyz; vRP = reflMat*wpp;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec4 vRP; uniform sampler2D tRefl; uniform float reflOn, uTime, uRain; uniform vec2 reflPx;\n${NOISE2}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 gp = vWP.xz;
        float gLo = wfbm(gp*0.17 + 3.0), gMid = wfbm(gp*0.9);
        float pud = smoothstep(0.505, 0.575, wfbm(gp*0.21 + 40.0) + (gMid-0.5)*0.10);   // standing water
        float damp = 0.35 + 0.65*smoothstep(0.26, 0.56, gLo);
        ${paint ? `
        float wear = wfbm(gp*5.0)*0.6 + wn(gp*31.0)*0.4;
        diffuseColor.a *= smoothstep(0.36, 0.52, wear) * 0.82 * (1.0 - pud*0.55);
        diffuseColor.rgb = vec3(0.50,0.49,0.44) * (0.7 + 0.5*gMid);` : `
        diffuseColor.rgb *= 0.55 + 0.62*gLo;`}
        diffuseColor.rgb *= mix(1.0, 0.62, damp);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*0.32, pud);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(0.78, 0.34, damp), 0.045, pud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 rip = ripples(gp, uTime) * uRain * exp(-length(vViewPosition)*0.10);
        vec3 gUp = normalize((viewMatrix*vec4(rip.x*0.16, 1.0, rip.y*0.16, 0.0)).xyz);
        normal = normalize(mix(normal, gUp, clamp(pud*1.0, 0.0, 1.0)));`)
      // the planar reflection already shows the lights; their analytic highlights on top would be white blobs
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular *= mix(1.0, reflOn > 0.5 ? 0.03 : 0.35, pud);`)
      .replace('#include <opaque_fragment>', `
        if (reflOn > 0.5) {
          vec2 ruv = vRP.xy / vRP.w;
          float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)), 0.0, 1.0), 3.0);
          vec2 bump = (vec2(gMid, wn(gp*9.0)) - 0.5);
          // puddle: sharp mirror nudged by ripples. damp asphalt: a tall smeared streak
          vec3 sharp = texture2D(tRefl, ruv + rip*0.012 + bump*0.004).rgb;
          vec3 smear = vec3(0.0); float jit = wh(gl_FragCoord.xy*0.071);
          for (int i=0;i<6;i++){ float f = (float(i)+jit)/6.0 - 0.5; smear += texture2D(tRefl, ruv + vec2(bump.x*0.05 + (wh(gl_FragCoord.xy*0.013+float(i))-0.5)*0.012, f*0.16)).rgb; }
          smear /= 6.0;
          vec3 refl = mix(smear*(0.10 + 0.72*fres)*(0.35+0.65*damp), sharp*(0.16 + 0.84*fres), pud);
          outgoingLight += min(refl, vec3(6.0))${paint ? ' * 0.5' : ''};
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `wet${paint ? 'P' : ''}`;
  return m;
}

export async function makeLotMaterials(M0, progress = () => {}) {
  const M = {}, step = async (label, fn) => { fn(); progress(label); await new Promise((r) => setTimeout(r, 0)); };
  const std = (o, uv = 1, grime = null) => { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = uv; if (grime) addGrime(m, { ceiling: 40, ...grime }); return m; };
  const phys = (o, uv = 1, grime = null) => { const m = new THREE.MeshPhysicalMaterial(o); m.userData.uv = uv; if (grime) addGrime(m, { ceiling: 40, ...grime }); return m; };
  // uniforms shared by every ground surface
  M.wet = { tRefl: { value: null }, reflMat: { value: new THREE.Matrix4() }, reflOn: { value: 0 }, uTime: { value: 0 }, uRain: { value: 1 }, reflPx: { value: new THREE.Vector2() } };
  await step('asphalt', () => {
    const a = LT.asphalt();
    M.asphalt = wetGround(M.wet, a); M.asphalt.userData.uv = 1 / 4;
    M.paint = wetGround(M.wet, { paint: LT.paintAtlas() }); M.paint.userData.uv = 1;
  });
  await step('concrete', () => {
    const p = TX.plaster({ base: '#7b7a74', seed: 61, bumps: 1.6 });
    M.concrete = std({ map: p.map, normalMap: p.normalMap, roughness: 0.72 }, 1 / 1.6, { amount: 0.55, stains: 0.8, floorDark: 0.35, seed: 3 });
    M.stucco = std({ map: p.map, normalMap: p.normalMap, color: 0x9a9488, roughness: 0.85 }, 1 / 2.2, { amount: 0.6, stains: 1.0, floorDark: 0.5, seed: 9, ceiling: 5.6, peel: 0.98 });
    M.curbRed = std({ map: p.map, normalMap: p.normalMap, color: 0x8a2a20, roughness: 0.7 }, 1 / 1.6, { amount: 0.7, stains: 0.9, seed: 5 });
    M.yellow = std({ map: p.map, color: 0xb88a1c, roughness: 0.6 }, 1 / 1.6, { amount: 0.7, stains: 0.9, seed: 6 });
  });
  await step('storefront', () => {
    const k = TX.brick({ seed: 53 });
    M.brick = std({ map: k.map, normalMap: k.normalMap, normalScale: n2(1), color: 0xa8a098, roughness: 0.85 }, 1 / 1.3, { amount: 0.55, stains: 0.9, floorDark: 0.5, seed: 14, ceiling: 5.6 });
    const G = [0, 1, 2].map((i) => grain([150, 112, 70], [92, 62, 36], { n: 3, long: 26, fig: 1.6, seed: 21 + i * 6 })), pw = bake(1024, 1.4, (u, v) => { const i = Math.floor(v * 3), f = v * 3 - i, g = G[i](u + i * 0.31, v), t = 0.8 + 0.3 * hash(i, 4, 9), e = sm(0, 0.03, Math.min(f, 1 - f)); let k = 1; for (let q = 0; q < 3; q++) { const d = Math.hypot((u - hash(i, q, 3)) * 1.6, (f - 0.2 - 0.6 * hash(i, q, 5)) / 3) * 34; k *= 1 - 0.62 * Math.exp(-d * d) - 0.16 * Math.exp(-((d - 1.7) ** 2) * 3); } const wet = sm(0.5, 0.75, fbm(u * 5, v * 5, 5, 5, 77)), c = t * k * (1 - 0.35 * wet) * (0.4 + 0.6 * e); return [g[0] * c, g[1] * c, g[2] * c * 0.95, g[3] * 0.8 + e * 0.5 + k * 0.2]; });
    M.ply = std({ ...pw, roughness: 0.88 }, 1 / 1.41, { amount: 0.5, stains: 0.9, seed: 2 });
    M.wallpaper = M0.wallLiving; M.carpet = M0.carpet; M.couch = M0.couch; M.woodDark = M0.woodDark; M.linen = M0.linen;
  });
  await step('fences', () => {
    const f = LT.chainLink();
    M.chain = std({ map: f, alphaTest: 0.35, transparent: false, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.7, color: 0xb8bcc0 }, 1 / 0.16);
    M.chain.userData.noAO = true;
    M.galv = std({ color: 0x6d7276, metalness: 0.8, roughness: 0.45 });
  });
  await step('car paint', () => {
    // sun-dead paint under a wet film: dull base, glossy clear coat
    const paint = (color, seed, rough = 0.55) => phys({ color, roughness: rough, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.16 }, 1, { amount: 0.65, stains: 1.0, floorDark: 0.75, scale: 1.4, seed, rich: 0.22 });
    M.cars = { cream: paint(0xb0a482, 1), maroon: paint(0x6e1c20, 2), blue: paint(0x2c4a6a, 3), green: paint(0x33523f, 4), silver: paint(0x858a90, 5, 0.4), brown: paint(0x5e4028, 6), white: paint(0xa8a69e, 7), teal: paint(0x2a6668, 8) };
    M.carGlass = phys({ color: 0x05070a, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6 }, 1, { amount: 0.3, stains: 0.5, scale: 2, seed: 4, rich: 0 });
    M.carBlack = std({ color: 0x0b0b0c, roughness: 0.6 });
    M.tyre = std({ color: 0x101011, roughness: 0.92 });
    M.rust = std({ color: 0x4a2412, roughness: 0.95 }, 1, { amount: 0.8, stains: 1, seed: 8 });
    M.lens = phys({ color: 0x9aa0a4, roughness: 0.12, clearcoat: 1, emissive: 0xffe2b0, emissiveIntensity: 0 });
    M.tail = phys({ color: 0x4a0606, roughness: 0.18, clearcoat: 1, emissive: 0xff1808, emissiveIntensity: 0 });
    M.amber = phys({ color: 0x5a2a04, roughness: 0.2, clearcoat: 1, emissive: 0xff8a10, emissiveIntensity: 0 });
    M.chrome = std({ color: 0xb8bcc0, metalness: 1, roughness: 0.22 });
  });
  for (const k of ['steel', 'metalGrey', 'plasticBlack', 'plasticRed', 'plasticBeige', 'brass', 'iron', 'glass', 'paper', 'rubber']) M[k] = M0[k];
  M.bark = std({ color: 0x0c0a09, roughness: 1 });
  M.litter = std({ color: 0x55524a, roughness: 0.95 });
  M.black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  return M;
}
