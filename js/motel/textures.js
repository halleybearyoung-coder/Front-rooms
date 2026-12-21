// Textures for the motel: carpet with a motif, scalloped wallpaper, ceramic tile, acoustic ceiling.
import { fbm, canvas, tex, heightToNormal, noiseHash as hash, liteTextures } from '../gfx/textures.js';

const PI = Math.PI, S0 = (n) => (liteTextures() ? Math.max(64, n / 4) : n);
// shade a painted canvas with a per-pixel function and derive a normal map from its height
export function finish(c, fn, strength, rough = false) {
  const w = c.width, h = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, w, h), d = im.data, hg = new Float32Array(w * h), rc = rough ? canvas(w, h) : null, rx = rough ? rc.getContext('2d') : null, ri = rough ? rx.createImageData(w, h) : null;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, [m, ht, ro] = fn(i / w, j / h, i, j, d[k * 4]); d[k * 4] = Math.min(255, d[k * 4] * m); d[k * 4 + 1] = Math.min(255, d[k * 4 + 1] * m); d[k * 4 + 2] = Math.min(255, d[k * 4 + 2] * m); hg[k] = ht; if (rough) { ri.data[k * 4] = 0; ri.data[k * 4 + 1] = ro * 255; ri.data[k * 4 + 2] = 0; ri.data[k * 4 + 3] = 255; } }
  x.putImageData(im, 0, 0); if (rough) rx.putImageData(ri, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hg, w, h, strength), { srgb: false }), roughnessMap: rough ? tex(rc, { srgb: false }) : null };
}

// Corridor carpet: stepped diamonds around a keyhole, in wine, navy and old gold. Tiles every 1.4 m.
export function motifCarpet() {
  const S = S0(1024), c = canvas(S), x = c.getContext('2d'), u = S / 16; x.fillStyle = '#3a1016'; x.fillRect(0, 0, S, S);
  const dia = (cx, cy, r, col, lw) => { x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath(); if (lw) { x.lineWidth = lw; x.strokeStyle = col; x.stroke(); } else { x.fillStyle = col; x.fill(); } };
  for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) {
    const cx = ox * S, cy = oy * S; dia(cx, cy, u * 7.2, '#16202e'); dia(cx, cy, u * 7.2, '#a8803a', u * 0.3); dia(cx, cy, u * 6.2, '#5e1a20', u * 0.55); dia(cx, cy, u * 4.9, '#a8803a', u * 0.16);
    for (let k = 0; k < 4; k++) { const a = (k * PI) / 2, px = cx + Math.cos(a) * u * 4.9, py = cy + Math.sin(a) * u * 4.9; dia(px, py, u * 0.62, '#a8803a'); dia(px, py, u * 0.3, '#3a1016'); }
    dia(cx, cy, u * 3.6, '#5e1a20'); dia(cx, cy, u * 3.6, '#c49a4c', u * 0.22);
    x.fillStyle = '#c49a4c'; x.beginPath(); x.arc(cx, cy - u * 0.55, u * 0.95, 0, 7); x.fill(); x.beginPath(); x.moveTo(cx - u * 0.45, cy - u * 0.2); x.lineTo(cx + u * 0.45, cy - u * 0.2); x.lineTo(cx + u * 0.85, cy + u * 1.7); x.lineTo(cx - u * 0.85, cy + u * 1.7); x.closePath(); x.fill();
  }
  for (const [ox, oy] of [[0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5]]) { dia(ox * S, oy * S, u * 0.9, '#a8803a'); dia(ox * S, oy * S, u * 0.45, '#16202e'); }
  return finish(c, (a, b, i, j) => { const hi = fbm(a * 170, b * 170, 170, 2, 5), lo = fbm(a * 5, b * 5, 5, 4, 9); return [0.6 + lo * 0.5 + (hi - 0.5) * 0.65 + (hash(i, j, 4) > 0.98 ? 0.2 : 0), hi]; }, 3.6);
}
// Wallpaper: overlapping fans with fine gold ribs.
export function fanPaper({ base = '#2f4a48', fan = '#37585a', line = '#a58a4c', seed = 3 } = {}) {
  const S = S0(1024), c = canvas(S), x = c.getContext('2d'), n = 4, r = S / n; x.fillStyle = base; x.fillRect(0, 0, S, S); const m = canvas(S), mx = m.getContext('2d'); mx.fillStyle = '#000'; mx.fillRect(0, 0, S, S);
  for (let row = -1; row <= n * 2 + 1; row++) for (let i = -1; i <= n; i++) {
    const cx = (i + (row % 2 ? 0.5 : 0) + 0.5) * r, cy = row * r * 0.5; for (const [q, w] of [[x, 1], [mx, 0]]) {
      q.beginPath(); q.arc(cx, cy, r * 0.5, PI, 0); q.closePath(); q.fillStyle = w ? fan : '#444'; q.fill(); q.strokeStyle = w ? line : '#fff'; q.lineWidth = S / 340; q.beginPath(); q.arc(cx, cy, r * 0.49, PI, 0); q.stroke(); q.lineWidth = S / 700; q.beginPath(); q.arc(cx, cy, r * 0.43, PI, 0); q.stroke();
      for (let k = 1; k < 10; k++) { const a = PI + (k * PI) / 10; q.beginPath(); q.moveTo(cx + Math.cos(a) * r * 0.08, cy + Math.sin(a) * r * 0.08); q.lineTo(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42); q.stroke(); }
      q.fillStyle = w ? line : '#fff'; q.beginPath(); q.arc(cx, cy, r * 0.055, PI, 0); q.fill();
    }
  }
  const md = mx.getImageData(0, 0, S, S).data;
  return finish(c, (a, b, i, j) => { const lo = fbm(a * 6, b * 6, 6, 4, seed), f = fbm(a * 130, b * 130, 130, 2, seed + 7); return [0.78 + lo * 0.32 + (f - 0.5) * 0.08, md[(j * S + i) * 4] / 255 * 0.7 + f * 0.3, 0.5]; }, 1.5);
}
// Ceramic tile, n×n per texture. cols: colours cycled as a checkerboard.
export function ceramic({ n = 8, cols = ['#d8d6c8'], grout = '#6d6a60', vary = 0.12, gap = 0.035, size = 1024, seed = 5, rough = [0.16, 0.8], dome = 0.5 } = {}) {
  const S = S0(size), c = canvas(S), x = c.getContext('2d'), q = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.fillStyle = cols[(i + j) % cols.length]; x.fillRect(i * q, j * q, q + 1, q + 1); }
  const g = parseInt(grout.slice(1), 16), gl = (((g >> 16) & 255) + ((g >> 8) & 255) + (g & 255)) / 765;
  return finish(c, (a, b, i, j, r0) => {
    const u = a * n, v = b * n, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, e = Math.min(fu, 1 - fu, fv, 1 - fv), h = hash(iu, iv, seed), dirt = fbm(a * 7, b * 7, 7, 4, seed + 2), chip = hash(iu, iv, seed + 9) > 0.988 ? fbm(a * 40, b * 40, 40, 2, seed) : 1;
    if (e < gap || chip < 0.42) return [(gl * 255 * (0.6 + dirt * 0.6)) / Math.max(24, r0), 0.1, rough[1]];
    const k = Math.min(1, (e - gap) / 0.06); return [(1 - vary / 2 + h * vary) * (0.82 + dirt * 0.28) * (0.88 + 0.12 * k), 0.35 + 0.65 * Math.pow(k, dome) + (h - 0.5) * 0.12, rough[0] + dirt * 0.18];
  }, 2.6, true);
}
// Suspended ceiling: pitted panels in a painted grid, a few of them stained brown.
export function acoustic() {
  const S = S0(1024), c = canvas(S), x = c.getContext('2d'), n = 2; x.fillStyle = '#c9c5b6'; x.fillRect(0, 0, S, S);
  return finish(c, (a, b, i, j) => { const fu = (a * n) % 1, fv = (b * n) % 1, e = Math.min(fu, 1 - fu, fv, 1 - fv); if (e < 0.018) return [1.05, 1]; if (e < 0.03) return [0.5, 0]; const p = fbm(a * 90, b * 90, 90, 2, 6), hole = hash(Math.floor(i / 5), Math.floor(j / 5), 8) > 0.88 && (i % 5) < 3 && (j % 5) < 3; return [(hole ? 0.62 : 0.94) + (p - 0.5) * 0.16, hole ? 0.2 : 0.6 + p * 0.25]; }, 2.4);
}
