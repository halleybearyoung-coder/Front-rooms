// Materials for the pier: wet boards that mirror every bulb, paint that is coming off in the salt air, striped canvas,
// carousel gloss, and one shader that runs every light bulb on the fairground.
import * as THREE from 'three';
import * as TX from '../gfx/textures.js';
import { addGrime } from '../gfx/shaders.js';
import { wetGround } from '../lot/materials.js';

const n2 = (s) => new THREE.Vector2(s, s), { fbm, canvas, tex, heightToNormal, noiseHash: hash } = TX, C = (h) => new THREE.Color(h);
const S = (n) => (TX.liteTextures() ? n / 4 : n);
// weathered decking, two metres to a side: ten boards across, nailed to a joist every metre
function boards() {
  const N = S(1024), c = canvas(N), x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, H = new Float32Array(N * N), B = 10;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, b = Math.floor(v * B), f = v * B - b, off = hash(b, 1, 5), su = (u + off) % 1, end = Math.min(su, 1 - su) * N, id = b * 7 + (u + off >= 1 ? 1 : 0), e = Math.min(f, 1 - f) * (N / B), warp = fbm(u * 3, v * 3, 3, 3, 9) * 3;
    const grain = 0.5 + 0.5 * Math.sin((f * 5 + warp + fbm(u * 6, b, 6, 2, id) * 5) * 7), fine = fbm(u * 8, v * 190, 190, 2, 3), split = Math.max(0, 1 - Math.abs(fbm(u * 2, v * 40, 40, 3, 21) - 0.5) / 0.012), gap = e < 2.6 * (N / 1024) + 1.2 || end < 1.6 ? 0.08 : e < 7 * (N / 1024) ? 0.72 : 1;
    let k = (0.62 + hash(id, 2, 5) * 0.42) * (0.72 + grain * 0.2 + fine * 0.34) * (1 - split * 0.45) * gap; const nx = Math.min(Math.abs((u * 2) % 1 - 0.03), 1), nail = Math.hypot(nx * 0.5 * N, (Math.abs(f - 0.5) - 0.28) * (N / B)) < 4 * (N / 1024) ? 1 : 0; if (nail) k *= 0.4;
    const q = (j * N + i) * 4, g = fbm(u * 4, v * 4, 4, 3, 31); d[q] = Math.min(255, (104 + g * 26) * k + nail * 22); d[q + 1] = Math.min(255, (96 + g * 20) * k + nail * 8); d[q + 2] = Math.min(255, (86 + g * 12) * k); d[q + 3] = 255; H[j * N + i] = gap * 0.9 + grain * 0.1 + fine * 0.28 - split * 0.3 + (1 - Math.pow(Math.abs(f - 0.5) * 2, 4)) * 0.12;
  }
  x.putImageData(im, 0, 0); return { map: tex(c), normalMap: tex(heightToNormal(H, N, N, 3), { srgb: false }) };
}
// painted boards standing upright: 8 to a texture, the paint lifting off in scales
function painted(hex, seed, peel = 0.5) {
  const N = S(512), c = canvas(N), x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, H = new Float32Array(N * N), p = C(hex).convertLinearToSRGB(), P = [p.r * 255, p.g * 255, p.b * 255], B = 8;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, b = Math.floor(u * B), f = u * B - b, e = Math.min(f, 1 - f) * (N / B), n = fbm(u * 7, v * 7, 7, 4, seed) * 0.7 + fbm(u * 30, v * 10, 30, 3, seed + 3) * 0.3, bare = Math.max(0, Math.min(1, (n - (0.72 - peel * 0.3)) * 22)), g = 0.72 + 0.4 * fbm(u * 110, v * 5, 110, 3, seed + 7), gap = e < 1.5 ? 0.25 : e < 4 ? 0.8 : 1, t = 0.86 + hash(b, 1, seed) * 0.2, q = (j * N + i) * 4;
    for (let k = 0; k < 3; k++) d[q + k] = Math.min(255, (P[k] * t * (0.86 + 0.14 * g) * (1 - bare) + [98, 84, 66][k] * g * bare) * gap); d[q + 3] = 255; H[j * N + i] = gap * 0.7 + (1 - bare) * 0.3 + g * 0.08;
  }
  x.putImageData(im, 0, 0); return { map: tex(c), normalMap: tex(heightToNormal(H, N, N, 2.4), { srgb: false }) };
}
// awning canvas: broad stripes, salt stains, a coarse weave
function striped(a, b, seed) {
  const N = S(512), c = canvas(N), x = c.getContext('2d'); x.fillStyle = b; x.fillRect(0, 0, N, N); x.fillStyle = a; x.fillRect(0, 0, N / 2, N); const im = x.getImageData(0, 0, N, N), d = im.data, H = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, w = 0.5 + 0.25 * Math.sin(i * 1.6) + 0.25 * Math.sin(j * 1.6), n = fbm(u * 3, v * 3, 3, 4, seed), k = 0.62 + n * 0.62 + (w - 0.5) * 0.12, st = Math.max(0, fbm(u * 5, v * 2, 5, 4, seed + 9) - 0.56) * 2.4, q = (j * N + i) * 4; d[q] = Math.min(255, d[q] * k * (1 - st * 0.5)); d[q + 1] = Math.min(255, d[q + 1] * k * (1 - st * 0.62)); d[q + 2] = Math.min(255, d[q + 2] * k * (1 - st * 0.75)); H[j * N + i] = w * 0.3 + n * 0.8; }
  x.putImageData(im, 0, 0); return { map: tex(c), normalMap: tex(heightToNormal(H, N, N, 1.6), { srgb: false }) };
}

// ------------------------------------------------------------------ light bulbs
// every bulb is one instance: colour, phase, and what it does — 0 steady, 1 chase, 2 always on, 3 bad contact
export const bulbUniforms = () => ({ uT: { value: 0 }, uPow: { value: 0 }, uWave: { value: 0 }, uGain: { value: 1 }, uSurge: { value: 0 }, uChase: { value: 1 } });
export function bulbs(U, list, { r = 0.045, lite = false } = {}) {
  const g = new THREE.SphereGeometry(r, lite ? 6 : 8, lite ? 4 : 5), n = list.length, col = new Float32Array(n * 3), ph = new Float32Array(n * 2), m = new THREE.Matrix4(), c = new THREE.Color();
  const mat = (U.mat ||= new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(U).filter(([k]) => k[0] === 'u')), vertexShader: `uniform float uT, uPow, uWave, uGain, uSurge, uChase; attribute vec3 iCol; attribute vec2 iPh; varying vec3 vC, vN2, vV; float h(float x){ return fract(sin(x*91.7)*43758.5); }
    void main(){ vec4 o = modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.), w = modelMatrix*instanceMatrix*vec4(position,1.0); float on = iPh.y > 1.5 && iPh.y < 2.5 ? 1.0 : uPow*step(abs(o.z + 29.4), uWave); if (iPh.y > 0.5 && iPh.y < 1.5) on *= 0.16 + 0.84*step(0.5, fract(iPh.x - uT*uChase)); if (iPh.y > 2.5) on *= step(0.35, sin(uT*23.0 + iPh.x*40.0)*sin(uT*7.1 + iPh.x*90.0) + 0.7);
      if (uSurge > 0.0) on *= step(uSurge*0.7, h(floor(uT*22.0) + iPh.x*17.0)); vC = iCol*(0.05 + on*uGain*2.7); vN2 = normalize(mat3(viewMatrix)*mat3(modelMatrix)*mat3(instanceMatrix)*normal); vec4 mv = viewMatrix*w; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC, vN2, vV; void main(){ float k = max(0.0, dot(normalize(vN2), normalize(vV))); gl_FragColor = vec4(vC*(0.45 + 0.75*k*k), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  const im = new THREE.InstancedMesh(g, mat, n); list.forEach((b, i) => { m.makeTranslation(...b.p); im.setMatrixAt(i, m); c.set(b.c ?? 0xffc070); col.set([c.r, c.g, c.b], i * 3); ph.set([b.ph ?? hash(i, 4, 9), b.k ?? 0], i * 2); }); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 3)); g.setAttribute('iPh', new THREE.InstancedBufferAttribute(ph, 2)); im.frustumCulled = false; im.userData.noAO = true; return im;
}

// ------------------------------------------------------------------ what the prizes hang from (the index needs these alone)
let CROWD = null;
export const crowdMaterials = () => (CROWD ||= { button: new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }), straw: new THREE.MeshStandardMaterial({ color: 0xb8923e, roughness: 1, side: THREE.DoubleSide }), hat: new THREE.MeshPhysicalMaterial({ color: 0x0b0a0c, roughness: 0.55, sheen: 1, sheenRoughness: 0.3, sheenColor: C(0x555060) }) });

export async function makePierMaterials(M0, progress = () => {}) {
  const M = {}, step = async (l, f) => { f(); progress(l); await new Promise((r) => setTimeout(r, 0)); };
  const std = (o, uv = 1, g = null) => { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = uv; if (g) addGrime(m, { ceiling: 40, ...g }); return m; }, phys = (o, uv = 1, g = null) => { const m = new THREE.MeshPhysicalMaterial(o); m.userData.uv = uv; if (g) addGrime(m, { ceiling: 40, ...g }); return m; };
  M.wet = { tRefl: { value: null }, reflMat: { value: new THREE.Matrix4() }, reflOn: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0.12 }, reflPx: { value: new THREE.Vector2() } }; M.bulb = bulbUniforms();
  await step('boards', () => { const b = boards(); M.deck = wetGround(M.wet, b); { const wet = M.deck.onBeforeCompile; M.deck.onBeforeCompile = (sh) => { wet(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular /= 1.0 + 1.6*reflectedLight.directSpecular;'); }; M.deck.customProgramCacheKey = () => 'pierdeck'; } M.deck.userData.uv = 0.5; M.deckDry = std({ map: b.map, normalMap: b.normalMap, roughness: 0.85 }, 0.5, { amount: 0.5, stains: 0.6, seed: 2 }); });
  await step('salt and paint', () => {
    const pb = (hex, seed, peel) => { const t = painted(hex, seed, peel); return std({ map: t.map, normalMap: t.normalMap, normalScale: n2(1), roughness: 0.68 }, 1 / 1.2, { amount: 0.6, stains: 0.9, floorDark: 0.5, seed }); };
    M.red = pb(0x8c1a16, 3, 0.45); M.cream = pb(0xcdbf98, 5, 0.5); M.teal = pb(0x1f6a68, 7, 0.55); M.navy = pb(0x20304e, 9, 0.5); M.mustard = pb(0xb27a1c, 11, 0.5); M.shack = pb(0x5a5a50, 13, 1.1);
    M.whiteIron = std({ color: 0xa8aaa2, roughness: 0.5, metalness: 0.15 }, 1, { amount: 0.9, stains: 1.2, scale: 1.8, seed: 6 }); M.rust = std({ color: 0x5a2c16, roughness: 0.92 }, 1, { amount: 0.8, stains: 1, seed: 8 }); M.ironDark = std({ color: 0x24282a, roughness: 0.5, metalness: 0.6 }, 1, { amount: 0.6, stains: 0.9, seed: 9 }); M.pile = std({ color: 0x241d16, roughness: 0.95 });
  });
  await step('canvas', () => { const a = striped('#8e1a1c', '#d8caa4', 1), b = striped('#1d5a5e', '#d8caa4', 2), c = striped('#a8741a', '#e0d4b4', 3); const cv = (t, e = 0) => { const m = phys({ map: t.map, normalMap: t.normalMap, normalScale: n2(0.5), roughness: 0.9, side: THREE.DoubleSide, emissiveMap: e ? t.map : null, emissive: C(e ? 0xffa050 : 0), emissiveIntensity: 0, sheen: 0.4, sheenColor: C(0xc0b090) }, 1); return m; }; M.awnRed = cv(a); M.awnTeal = cv(b); M.awnGold = cv(c); M.tent = cv(a, 1); });
  await step('carousel gloss', () => {
    M.gilt = phys({ color: 0xc8963a, metalness: 1, roughness: 0.3, clearcoat: 0.5 }, 1, { amount: 0.5, stains: 0.8, scale: 2.2, seed: 12 }); M.brass = M0.brass; M.mirror = std({ color: 0xcfd4d6, metalness: 1, roughness: 0.06 }, 1, { amount: 0.7, stains: 1.1, scale: 2, seed: 14 }); M.horse = phys({ vertexColors: true, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.14 }, 1, { amount: 0.5, stains: 0.8, scale: 2.6, seed: 15 }); M.gloss = phys({ vertexColors: true, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide }, 1, { amount: 0.5, stains: 0.9, scale: 1.6, seed: 16 });
    M.balloon = phys({ roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.06, transparent: true, opacity: 0.95, envMapIntensity: 0.5 }); M.sawdust = std({ color: 0x8a6a40, roughness: 1 }, 1, { amount: 0.9, stains: 0.6, scale: 3, seed: 17 }); M.duck = phys({ color: 0xe0b010, roughness: 0.3, clearcoat: 0.8 }); M.beak = std({ color: 0xc85a10, roughness: 0.4 });
  });
  await step('prizes', () => Object.assign(M, { crowd: crowdMaterials() }));
  for (const k of ['steel', 'metalGrey', 'chrome', 'iron', 'plasticBlack', 'plasticRed', 'glass', 'paper', 'rubber', 'wood', 'woodDark', 'cherry', 'velvet', 'linen', 'trim', 'couch']) M[k] = M0[k];
  M.doorRed = phys({ color: 0x8a1a14, roughness: 0.35, clearcoat: 0.6 }, 1, { amount: 0.3, stains: 0.4, seed: 21 }); M.black = new THREE.MeshBasicMaterial({ color: 0x000000 }); M.cable = std({ color: 0x0c0c0c, roughness: 0.8 }); return M;
}
