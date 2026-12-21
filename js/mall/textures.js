// Textures for the mall: terrazzo, cosmic arcade carpet, roller shutters, fir branches, printed signs.
import * as THREE from 'three';
import { fbm, canvas, tex, noiseHash as hash, liteTextures } from '../gfx/textures.js';
import { finish } from '../motel/textures.js';

const PI = Math.PI, S0 = (n) => (liteTextures() ? Math.max(64, n / 4) : n), font = (s, f = '"IM Fell English", Georgia, serif') => `${s}px ${f}`;
// polished terrazzo in 1.5 m squares with thin brass strips
export function terrazzo({ base = '#c9bba6', chips = ['#a8967f', '#dccfb8', '#8b8074', '#b98d78', '#9aa39b', '#d6c6a6'], strip = '#a68a4a', seed = 3 } = {}) {
  const S = S0(1024), c = canvas(S), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, S, S); const r = (i, k) => hash(i, k, seed);
  for (let i = 0; i < (S > 300 ? 9000 : 1200); i++) { const cx = r(i, 1) * S, cy = r(i, 2) * S, R = (0.0014 + Math.pow(r(i, 3), 3) * 0.0062) * S, n = 4 + Math.floor(r(i, 4) * 3), a0 = r(i, 5) * 7; x.fillStyle = chips[Math.floor(r(i, 6) * chips.length)]; for (const ox of [0, cx < 20 ? S : cx > S - 20 ? -S : 0]) { x.beginPath(); for (let k = 0; k < n; k++) { const a = a0 + (k / n) * PI * 2, q = R * (0.65 + 0.5 * r(i, 7 + k)); x.lineTo(cx + ox + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); if (!ox) break; } }
  const w = S / 170; x.fillStyle = strip; x.fillRect(0, 0, S, w); x.fillRect(0, 0, w, S);
  return finish(c, (a, b, i, j) => { const e = i < w || j < w, d = fbm(a * 5, b * 5, 5, 4, seed + 1), sc = fbm(a * 60, b * 8, 60, 2, seed + 4); return [e ? 0.9 : 0.8 + d * 0.3, e ? 0.8 : 0.72 + sc * 0.06, e ? 0.34 : 0.1 + d * 0.2 + (sc > 0.68 ? 0.12 : 0)]; }, 1.1, true);
}
// the carpet every arcade had: planets and squiggles that glow under black light
export function cosmicCarpet() {
  const S = S0(1024), c = canvas(S), g = canvas(S), cols = ['#ff3fb0', '#27e0ff', '#ffe04a', '#7dff5a', '#ff7a2a', '#a45aff'], r = (i, k) => hash(i, k, 77);
  for (const [cv, bg] of [[c, '#0c0a22'], [g, '#000']]) {
    const x = cv.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, S, S); x.lineCap = 'round';
    for (let i = 0; i < 62; i++) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const cx = r(i, 1) * S + ox, cy = r(i, 2) * S + oy, k = i % 6, col = cols[Math.floor(r(i, 3) * 6)]; if (cx < -120 || cy < -120 || cx > S + 120 || cy > S + 120) continue; x.save(); x.translate(cx, cy); x.rotate(r(i, 4) * 6.3); x.scale(S / 1024, S / 1024); x.strokeStyle = x.fillStyle = col; x.lineWidth = 9;
      if (k === 0) { x.beginPath(); x.arc(0, 0, 30, 0, 7); x.fill(); x.strokeStyle = cols[(i + 2) % 6]; x.lineWidth = 7; x.beginPath(); x.ellipse(0, 0, 52, 14, 0.4, 0, 7); x.stroke(); }
      else if (k === 1) { x.beginPath(); for (let q = 0; q < 7; q++) x[q ? 'lineTo' : 'moveTo'](q * 19 - 57, q % 2 ? 15 : -15); x.stroke(); } else if (k === 2) { x.beginPath(); for (let q = 0; q < 40; q++) { const a = q * 0.32, R = 4 + q * 0.95; x.lineTo(Math.cos(a) * R, Math.sin(a) * R); } x.stroke(); }
      else if (k === 3) { x.beginPath(); for (let q = 0; q < 10; q++) { const a = (q / 10) * PI * 2, R = q % 2 ? 13 : 32; x.lineTo(Math.cos(a) * R, Math.sin(a) * R); } x.fill(); } else if (k === 4) { x.lineWidth = 10; x.strokeRect(-20, -20, 40, 40); } else { x.beginPath(); x.moveTo(0, -26); x.lineTo(25, 20); x.lineTo(-25, 20); x.closePath(); x.stroke(); }
      x.restore();
    }
    for (let i = 0; i < 420; i++) { x.fillStyle = cols[i % 6]; const q = (1 + r(i, 9) * 3) * S / 1024; x.fillRect(r(i, 7) * S, r(i, 8) * S, q, q); }
  }
  const f = finish(c, (a, b) => { const n = fbm(a * 170, b * 170, 170, 2, 5), d = fbm(a * 6, b * 6, 6, 4, 8); return [0.55 + n * 0.5 - (d > 0.6 ? 0.18 : 0), n, 0.9]; }, 3); return { ...f, emissiveMap: tex(g) };
}
export function shutter() { // interlocking slats, 10 to a texture
  const S = S0(512), c = canvas(S), x = c.getContext('2d'); x.fillStyle = '#8b8d8c'; x.fillRect(0, 0, S, S); return finish(c, (a, b) => { const v = (b * 10) % 1, p = Math.sin(v * PI), d = fbm(a * 5, b * 5, 5, 4, 9), gap = v < 0.06 ? 0.35 : 1; return [(0.6 + 0.4 * p) * gap * (0.75 + d * 0.5), p, 0.45]; }, 5);
}
export function firBranch() { // one flat spray of needles, tip at the top; a little snow has settled on it
  const w = 256, h = 384, c = canvas(w, h), x = c.getContext('2d'), r = (i, k) => hash(i, k, 21); x.clearRect(0, 0, w, h); x.lineCap = 'round'; const twig = (x0, y0, a, l, d) => { const x1 = x0 + Math.sin(a) * l, y1 = y0 - Math.cos(a) * l; x.strokeStyle = '#2c2012'; x.lineWidth = 5 - d * 1.6; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); const n = Math.floor(l / 2.3); for (let i = 0; i < n; i++) { const t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t; for (const s of [-1, 1]) { const b = a + s * (0.72 + r(i, d + s + 3) * 0.35), q = (15 + r(i, d + s) * 9) * (1.05 - t * 0.45), g = 48 + r(i, 9 + s) * 48; x.strokeStyle = r(i, 12 + s) > 0.93 ? '#aebdb8' : `rgb(${g * 0.38 | 0},${g | 0},${g * 0.46 | 0})`; x.lineWidth = 2.1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.sin(b) * q, py - Math.cos(b) * q); x.stroke(); } } };
  twig(w / 2, h - 4, 0, h - 40, 0); for (let i = 0; i < 9; i++) { const y = h - 40 - i * 34, l = 92 * (1 - i / 11); for (const s of [-1, 1]) twig(w / 2, y, s * 0.85, l, 1); } const t = tex(c, { repeat: false }); return t;
}
// printed things
export const paint = (w, h, draw, o) => { const c = canvas(w, h); draw(c.getContext('2d'), w, h); const t = tex(c, { repeat: false, ...o }); t.userData = { c }; return t; };
// tube lettering on black: goes on an additive or basic material, so only the glass glows
export function tubeSign(text, { col = '#ff3fb0', core = '#ffe6f6', w = 2048, h = 384, f = '"IM Fell English", Georgia, serif', size = 270, dead = '', italic = false, deco = null, gap = 14 } = {}) {
  return paint(w, h, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.font = `${italic ? 'italic ' : ''}${size}px ${f}`; x.textBaseline = 'middle'; x.lineJoin = 'round'; const L = [...text], A = L.map((ch) => x.measureText(ch).width + gap), tot = A.reduce((a, b) => a + b, 0), k = Math.min(1, (w - 90) / tot); x.save(); x.translate(w / 2, h / 2 + size * 0.03); x.scale(k, k); let px = -tot / 2;
    L.forEach((ch, i) => { if (dead[i] === '0') { x.strokeStyle = '#1c1412'; x.lineWidth = 10; x.strokeText(ch, px, 0); } else { x.shadowColor = col; x.shadowBlur = 40; x.strokeStyle = col; x.lineWidth = 15; x.strokeText(ch, px, 0); x.shadowBlur = 10; x.strokeStyle = core; x.lineWidth = 5; x.strokeText(ch, px, 0); } x.shadowBlur = 0; px += A[i]; }); x.restore(); if (deco) deco(x, w, h, col, core); });
}
export { font };
void THREE;
