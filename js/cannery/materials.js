// The cannery: quay concrete and quarry tiles that mirror the lamps, white wall tiles with the grout gone black, rusted tin,
// painted brick, stainless steel, fish skin, netting, and yellow oilskin.
import * as THREE from 'three';
import * as TX from '../gfx/textures.js';
import { addGrime } from '../gfx/shaders.js';
import { wetGround } from '../lot/materials.js';

const { fbm, canvas, tex, heightToNormal, noiseHash: hash } = TX, S = (n) => (TX.liteTextures() ? n / 4 : n), n2 = (s) => new THREE.Vector2(s, s), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// f(u, v) → [r, g, b (0–255), height]
export function bake(size, strength, f) { const N = S(size), c = canvas(N), x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = f(i / N, j / N), o = (j * N + i) * 4; d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[4] ?? 255; H[j * N + i] = q[3]; } x.putImageData(im, 0, 0); return { map: tex(c), normalMap: tex(heightToNormal(H, N, N, strength), { srgb: false }) }; }
// tiles: n to a side, grout g wide
export const tiles = (n, g, base, dirt, seed, bond = 0) => (u, v) => {
  const row = Math.floor(v * n), x = (u * n + (bond && row % 2 ? 0.5 : 0)) % n, a = Math.floor(x), fu = x - a, fv = v * n - row, e = Math.min(fu, 1 - fu, fv, 1 - fv), t = sm(g, g * 2.2, e), k = hash(a, row, seed), gone = k > 0.985 ? 1 : 0, st = fbm(u * 5, v * 5, 5, 4, seed), run = fbm(u * 24, v * 3, 24, 3, seed + 4), w = (0.9 + 0.14 * k) * (1 - 0.32 * sm(0.5, 0.8, st)) * (1 - 0.22 * sm(0.55, 0.85, run)), col = gone ? [92, 84, 74] : base; const m = t * (1 - gone * 0.5);
  return [mix(dirt[0], col[0] * w, m), mix(dirt[1], col[1] * w * (1 - 0.05 * st), m), mix(dirt[2], col[2] * w * (1 - 0.12 * st), m), gone ? 0.1 : t * 0.5 + 0.03 * hash(a, row, 9) * (fu - fv)];
};
// what the crew are made of. The index uses these on their own
export function crewMaterials() {
  const M = {}, std = (o) => new THREE.MeshStandardMaterial(o), phys = (o) => new THREE.MeshPhysicalMaterial(o); M.boot = phys({ color: 0x0b0d0c, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  M.iron = std({ color: 0x24272a, metalness: 0.75, roughness: 0.5 }); M.steel = std({ color: 0xb4b8b6, metalness: 0.9, roughness: 0.34 }); M.wood = std({ color: 0x5a4028, roughness: 0.8 }); M.brass = std({ color: 0x8a6a30, metalness: 0.9, roughness: 0.5 }); return M;
}
export async function makeCanneryMaterials(M0, progress = () => {}) {
  const M = {}, std = (o) => new THREE.MeshStandardMaterial(o), phys = (o) => new THREE.MeshPhysicalMaterial(o), step = async (l, f) => { f(); progress(l); await new Promise((r) => setTimeout(r, 0)); }, uv = (m, k) => { m.userData.uv = k; return m; };
  await step('concrete', () => {
    M.wet = { tRefl: { value: null }, reflMat: { value: new THREE.Matrix4() }, reflOn: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0.1 }, reflPx: { value: new THREE.Vector2() } }; const slab = bake(1024, 3, (u, v) => { const a = fbm(u * 6, v * 6, 6, 5, 3), f = fbm(u * 64, v * 64, 64, 3, 8), cr = Math.abs(fbm(u * 5, v * 5, 5, 5, 21) - 0.5), crack = (1 - sm(0.0, 0.0045, cr)) * sm(0.56, 0.66, fbm(u * 3, v * 3, 3, 3, 40)), j = Math.min(u, 1 - u, v, 1 - v), jt = 1 - sm(0.002, 0.007, j), g = (96 + 46 * a + 26 * (f - 0.5)) * (1 - 0.6 * crack) * (1 - 0.6 * jt); return [g * 0.98, g * 0.97, g * 0.92, a * 0.35 + f * 0.12 - crack * 0.3 - jt * 0.5]; });
    M.deck = uv(wetGround(M.wet, slab), 1 / 4);
    const q = bake(1024, 2.6, tiles(8, 0.028, [126, 62, 46], [34, 30, 28], 5)); M.floor = uv(wetGround(M.wet, q), 1 / 2);
  });
  await step('white tiles', () => {
    const w = bake(1024, 1.8, tiles(8, 0.02, [214, 216, 204], [44, 42, 36], 11, 1)); M.tile = uv(phys({ ...w, normalScale: n2(0.7), roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.22 }), 1 / 1.6); addGrime(M.tile, { amount: 0.4, scale: 0.5, stains: 0.6, ceiling: 6.5, floorDark: 0.5 });
    const b = bake(512, 3.2, (u, v) => { const T = tiles(12, 0.05, [104, 124, 108], [70, 84, 74], 17, 1)(u * 1, v), p = sm(0.6, 0.66, fbm(u * 7, v * 7, 7, 5, 31)); return [mix(T[0], 118, p), mix(T[1], 72, p), mix(T[2], 58, p), T[3] - p * 0.14]; }); M.brick = uv(std({ ...b, roughness: 0.82 }), 1 / 2.4); addGrime(M.brick, { amount: 0.5, scale: 0.4, stains: 0.6, ceiling: 6.5, floorDark: 0.3, peel: 0.88 });
  });
  await step('tin', () => {
    const c = bake(512, 5, (u, v) => { const wv = Math.sin(u * Math.PI * 2 * 16), r = sm(0.48, 0.72, fbm(u * 6, v * 4, 6, 5, 7) + 0.18 * (v > 0.92 || v < 0.05 ? 1 : 0)), n = fbm(u * 40, v * 40, 40, 3, 2), g = 108 + 14 * n + wv * 6; return [mix(g * 0.92, 112 + 50 * n, r), mix(g, 56 + 28 * n, r), mix(g * 1.0, 30 + 14 * n, r), wv * 0.5 + r * 0.06 * n]; }); M.tin = uv(std({ ...c, metalness: 0.45, roughness: 0.58, side: THREE.DoubleSide }), 1 / 2.2); addGrime(M.tin, { amount: 0.4, scale: 0.4, stains: 0.5, ceiling: 6, floorDark: 0.4 });
    const s = bake(512, 1.2, (u, v) => { const l = fbm(u * 2, v * 130, 130, 2, 4), sp = sm(0.7, 0.8, fbm(u * 9, v * 9, 9, 4, 14)), g = 168 + 34 * (l - 0.5) - 60 * sp; return [g, g, g * 0.98, l * 0.12]; }); M.steel = uv(std({ ...s, metalness: 0.92, roughness: 0.36 }), 1); M.rust = std({ color: 0x5a3018, metalness: 0.4, roughness: 0.85 }); M.iron = std({ color: 0x24272a, metalness: 0.75, roughness: 0.5 }); M.paintG = std({ color: 0x2c4a40, metalness: 0.3, roughness: 0.55 }); M.paintB = std({ color: 0x1c3346, metalness: 0.2, roughness: 0.5 }); M.red = std({ color: 0x8a1410, metalness: 0.2, roughness: 0.5 }); M.white = std({ color: 0xb9b7a8, roughness: 0.6 });
  });
  await step('the catch', () => {
    const f = bake(512, 1.6, (u, v) => { const n = 26, row = Math.floor(v * n), x = u * n + (row % 2 ? 0.5 : 0), a = x - Math.floor(x) - 0.5, b = v * n - row, r = Math.hypot(a, b - 0.1), e = sm(0.62, 0.5, r), k = hash(Math.floor(x) % n, row, 3), back = sm(0.35, 0.62, v), g = mix(196, 62, back) * (0.8 + 0.2 * e) * (0.92 + 0.16 * k); return [g * 0.92, g * 0.98, g * 1.04, e * 0.4]; }); M.fish = phys({ ...f, side: THREE.DoubleSide, metalness: 0.45, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, iridescence: 0.7, iridescenceIOR: 1.6 }); M.eye = phys({ color: 0x0a0a08, roughness: 0.05, clearcoat: 1 }); M.gut = phys({ color: 0x5a0d0c, roughness: 0.25, clearcoat: 1 });
    const N = S(512), c = canvas(N), x = c.getContext('2d'); x.clearRect(0, 0, N, N); x.strokeStyle = '#7d8a5e'; const n = 8, h = N / n; for (let k = -n; k <= n * 2; k++) { x.lineWidth = Math.max(1.4, N / 170); x.beginPath(); x.moveTo(k * h, 0); x.lineTo(k * h + N, N); x.moveTo(k * h, 0); x.lineTo(k * h - N, N); x.stroke(); } x.fillStyle = '#a3ad7a'; for (let i = 0; i <= n; i++) for (let j = 0; j <= n * 2; j++) { x.beginPath(); x.arc((i + (j % 2) * 0.5) * h, j * h / 2, N / 120, 0, 7); x.fill(); } M.net = uv(std({ map: tex(c), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.95 }), 1.4); M.rope = std({ color: 0x9a7f4e, roughness: 0.95 });
    for (const [k, m] of Object.entries(crewMaterials())) M[k] ||= m;
    const ic = bake(256, 2, (u, v) => { const a = fbm(u * 4, v * 4, 4, 5, 61), c = 1 - sm(0, 0.02, Math.abs(fbm(u * 3, v * 3, 3, 4, 67) - 0.5)), g = 120 + 90 * a + 70 * c; return [g * 0.8, g * 0.95, g, a * 0.5 + c * 0.2]; }); M.ice = phys({ ...ic, color: 0x8cc4e0, normalScale: n2(0.5), roughness: 0.16, transparent: true, opacity: 0.84, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x04141c }); M.strip = phys({ color: 0x9fb29a, roughness: 0.2, transparent: true, opacity: 0.42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }); M.glass = phys({ color: 0x9fb0a8, roughness: 0.15, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  });
  await step('timber', () => {
    const w = bake(512, 2.6, (u, v) => { const b = Math.floor(v * 4), f = v * 4 - b, g = fbm(u * 3, v * 70, 70, 3, 6 + b), e = sm(0.0, 0.04, Math.min(f, 1 - f)), l = (0.55 + 0.6 * g) * e, k = hash(b, 1, 2) * 20; return [(96 + k) * l, (78 + k) * l, (56 + k) * l, g * 0.3 + e * 0.6]; }); M.wood = uv(std({ ...w, roughness: 0.88 }), 1); M.hull = std({ ...w, color: 0x8fc4e0, roughness: 0.5, side: THREE.DoubleSide }); M.lamp = std({ color: 0x30342f, metalness: 0.6, roughness: 0.5 });  M.paper = std({ color: 0xb8ae90, roughness: 0.9 });
    const hz = canvas(256), y = hz.getContext('2d'); y.fillStyle = '#b98a08'; y.fillRect(0, 0, 256, 256); y.fillStyle = '#14130f'; for (let i = -4; i < 8; i++) { y.beginPath(); y.moveTo(i * 64, 0); y.lineTo(i * 64 + 32, 0); y.lineTo(i * 64 + 32 - 256, 256); y.lineTo(i * 64 - 256, 256); y.fill(); } y.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 500; i++) { y.globalAlpha = 0.5; y.beginPath(); y.arc(Math.random() * 256, Math.random() * 256, Math.random() * 7, 0, 7); y.fill(); } M.hazard = std({ map: tex(hz), roughness: 0.55, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const sd = bake(512, 6, (u, v) => { const r = Math.sin((v * 26 + fbm(u * 4, v * 4, 4, 4, 9) * 5) * Math.PI * 2 / 1.0), n = fbm(u * 60, v * 60, 60, 3, 1), g = 78 + r * 8 + n * 26; return [g * 1.02, g * 0.95, g * 0.82, r * 0.5 + n * 0.15]; }); M.sand = uv(phys({ ...sd, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 }), 1 / 5); M.bone = std({ color: 0xb8ae92, roughness: 0.7 });
    M.crowd = { straw: M.fish }; // the bits that fly about here are scales
  });
  return M;
}
