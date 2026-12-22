// Painting surfaces one pixel at a time. Used by the later levels: give it a function and it returns a colour map and a normal map.
import * as THREE from 'three';
import * as TX from './textures.js';

export const { fbm, canvas, tex, heightToNormal } = TX, hash = TX.noiseHash;
export const S = (n) => (TX.liteTextures() ? n / 4 : n), n2 = (s) => new THREE.Vector2(s, s), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
// f(u, v) → [r, g, b (0–255), height, alpha?]. w, h in pixels
export function bake(w, strength, f, h = w) { const W = S(w), Hh = S(h), c = canvas(W, Hh), x = c.getContext('2d'), im = x.createImageData(W, Hh), d = im.data, H = new Float32Array(W * Hh); for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const q = f(i / W, j / Hh), o = (j * W + i) * 4; d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[4] ?? 255; H[j * W + i] = q[3]; } x.putImageData(im, 0, 0); return { map: tex(c), normalMap: tex(heightToNormal(H, W, Hh, strength), { srgb: false }) }; }
// the same, but drawn over afterwards with the 2D canvas (paint: (ctx, w, h) → void)
export function bakeDraw(w, h, strength, f, paint) { const W = S(w), Hh = S(h), c = canvas(W, Hh), x = c.getContext('2d'), im = x.createImageData(W, Hh), d = im.data, H = new Float32Array(W * Hh); for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const q = f(i / W, j / Hh), o = (j * W + i) * 4; d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255; H[j * W + i] = q[3]; } x.putImageData(im, 0, 0); x.save(); x.scale(W / w, Hh / h); paint(x, w, h); x.restore(); return { map: tex(c), normalMap: tex(heightToNormal(H, W, Hh, strength), { srgb: false }) }; }
// wood with a grain that wanders. a, b: light and dark; long: how stretched; fig: how much it curls
export const grain = (a, b, { n = 5, long = 60, fig = 0.5, seed = 4 } = {}) => (u, v) => { const w = fbm(u * n, v * n, n, 4, seed + 3), l = fbm(u * 3 + w * fig, v * long, long, 4, seed), p = fbm(u * 12, v * long * 3, long * 3, 2, seed + 7), r = 0.5 + 0.5 * Math.sin((v * 9 + w * 4 * fig + l * 1.6) * 6.283), k = Math.max(0, Math.min(1, l * 0.62 + r * 0.26 + (p - 0.5) * 0.35)); return [...mix3(b, a, k), k * 0.2 + p * 0.1]; };
export const uv = (m, k) => { m.userData.uv = k; return m; };
