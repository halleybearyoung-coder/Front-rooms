// Textures that only the parking lot needs, all painted at load time.
import * as THREE from 'three';
import { fbm, canvas, tex, heightToNormal, noiseHash as hash, liteTextures } from '../gfx/textures.js';

const PI = Math.PI;

// Old asphalt: aggregate, tar-filled cracks, patches. Tiles every ~4 m.
export function asphalt({ size = 1024, seed = 41 } = {}) {
  if (liteTextures()) size = 256;
  const c = canvas(size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, u = x / size, v = y / size;
    const lo = fbm(u * 5, v * 5, 5, 4, seed), fine = fbm(u * 170, v * 170, 170, 2, seed + 3), sp = hash(x, y, seed);
    // ridged noise = crack network, only where a second noise allows it
    const w1 = fbm(u * 4 + lo * 0.9, v * 4 + fine * 0.05, 4, 4, seed + 11), w2 = fbm(u * 3, v * 3, 3, 2, seed + 23);
    const crack = Math.max(0, 1 - Math.abs(w1 - 0.5) / 0.007) * (w2 > 0.46 ? 1 : 0);
    const tar = Math.max(0, 1 - Math.abs(fbm(u * 2 + 0.3, v * 2, 2, 4, seed + 31) - 0.52) / 0.011) * (w2 < 0.5 ? 0.8 : 0);
    const stone = sp > 0.93 ? 0.55 : sp > 0.8 ? 0.2 : 0;
    let k = 0.52 + lo * 0.5 + (fine - 0.5) * 0.7 + stone * 0.6;
    k *= 1 - crack * 0.75; k *= 1 - tar * 0.6;
    d[i * 4] = Math.min(255, 62 * k); d[i * 4 + 1] = Math.min(255, 62 * k); d[i * 4 + 2] = Math.min(255, 65 * k); d[i * 4 + 3] = 255;
    hgt[i] = 0.4 + fine * 0.5 + stone * 0.3 - crack * 0.9 - tar * 0.2;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 2.6), { srgb: false }) };
}

// Road-paint atlas, 4×4 cells. White on transparent; the asphalt shader wears it down in world space.
export const ATLAS = { solid: [0, 0], 0: [1, 0], 1: [2, 0], 2: [3, 0], 3: [0, 1], 4: [1, 1], 5: [2, 1], 6: [3, 1], 7: [0, 2], 8: [1, 2], 9: [2, 2], arrow: [3, 2], EXIT: [0, 3], SLOW: [1, 3], hatch: [2, 3], eye: [3, 3] };
export function paintAtlas() {
  const S = 1024, q = S / 4, c = canvas(S), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [k, [cx, cy]] of Object.entries(ATLAS)) {
    x.save(); x.beginPath(); x.rect(cx * q, cy * q, q, q); x.clip(); x.translate((cx + 0.5) * q, (cy + 0.5) * q);
    if (k === 'solid') x.fillRect(-q / 2, -q / 2, q, q);
    else if (/^\d$/.test(k)) { x.font = `bold ${q * 0.95}px "Arial Narrow", Impact, sans-serif`; x.fillText(k, 0, q * 0.05); }
    else if (k === 'arrow') { x.beginPath(); x.moveTo(0, -q * 0.46); x.lineTo(q * 0.3, -q * 0.08); x.lineTo(q * 0.1, -q * 0.08); x.lineTo(q * 0.1, q * 0.46); x.lineTo(-q * 0.1, q * 0.46); x.lineTo(-q * 0.1, -q * 0.08); x.lineTo(-q * 0.3, -q * 0.08); x.closePath(); x.fill(); }
    else if (k === 'EXIT' || k === 'SLOW') { x.scale(1, 2.1); x.font = `bold ${q * 0.42}px Impact, "Arial Narrow", sans-serif`; x.fillText(k, 0, q * 0.02); }
    else if (k === 'hatch') { x.lineWidth = q * 0.09; for (let i = -4; i < 5; i++) { x.beginPath(); x.moveTo(i * q * 0.28 - q * 0.6, q * 0.6); x.lineTo(i * q * 0.28 + q * 0.6, -q * 0.6); x.stroke(); } }
    else if (k === 'eye') { x.lineWidth = q * 0.05; x.beginPath(); x.moveTo(-q * 0.44, 0); x.quadraticCurveTo(0, -q * 0.42, q * 0.44, 0); x.quadraticCurveTo(0, q * 0.42, -q * 0.44, 0); x.stroke(); x.beginPath(); x.arc(0, 0, q * 0.14, 0, 7); x.fill(); }
    x.restore();
  }
  return tex(c, { repeat: false });
}
export function atlasUV(k) { const [cx, cy] = ATLAS[k], e = 0.004; return [cx / 4 + e, 1 - (cy + 1) / 4 + e, (cx + 1) / 4 - e, 1 - cy / 4 - e]; }

export function chainLink() {
  const S = liteTextures() ? 64 : 128, c = canvas(S), x = c.getContext('2d');
  x.clearRect(0, 0, S, S);
  const line = (w, col) => { x.strokeStyle = col; x.lineWidth = w; for (const [a, b] of [[-1, 1], [1, -1]]) for (let i = -1; i < 2; i++) { x.beginPath(); x.moveTo(i * S, a > 0 ? S : 0); x.lineTo(i * S + S, a > 0 ? 0 : S); x.stroke(); void b; } };
  line(S * 0.085, '#4a4d50'); line(S * 0.035, '#a7adb0');
  const t = tex(c); return t;
}

export function plywood(seed = 1) {
  const S = 256, c = canvas(S), x = c.getContext('2d'), img = x.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) {
    const g = Math.sin((i / S * 9 + fbm(i / S * 3, y / S * 3, 3, 3, seed) * 5) * PI * 2) * 0.5 + 0.5, n = fbm(i / S * 60, y / S * 4, 60, 2, seed + 4), stain = fbm(i / S * 3, y / S * 3, 3, 3, seed + 8);
    const k = (0.55 + g * 0.14 + n * 0.28) * (stain > 0.56 ? 0.62 : 1), o = (y * S + i) * 4;
    d[o] = 122 * k; d[o + 1] = 96 * k; d[o + 2] = 62 * k; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return tex(c);
}

// The neon sign. lit = string mask, one char per letter: '1' lit, '0' dead.
export function neonSign(text, mask, col = '#ff3a22', core = '#ffd0b8') {
  const w = 2048, h = 320, c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#0a0808'; x.fillRect(0, 0, w, h);
  x.font = '230px "IM Fell English", Georgia, serif'; x.textBaseline = 'middle';
  const adv = [...text].map((ch) => x.measureText(ch).width + 26), total = adv.reduce((a, b) => a + b, 0);
  let px = (w - total) / 2;
  [...text].forEach((ch, i) => {
    const on = mask[i] === '1';
    x.lineJoin = 'round';
    if (on) { x.shadowColor = col; x.shadowBlur = 46; x.strokeStyle = col; x.lineWidth = 13; x.strokeText(ch, px, h / 2 + 8); x.shadowBlur = 12; x.strokeStyle = core; x.lineWidth = 4.5; x.strokeText(ch, px, h / 2 + 8); }
    else { x.shadowBlur = 0; x.strokeStyle = '#2c1512'; x.lineWidth = 9; x.strokeText(ch, px, h / 2 + 8); x.strokeStyle = '#4a2a24'; x.lineWidth = 2; x.strokeText(ch, px, h / 2 + 8); }
    x.shadowBlur = 0; px += adv[i];
  });
  return tex(c, { repeat: false });
}

export function panel(w, h, draw, { srgb = true } = {}) {
  const c = canvas(w, h), x = c.getContext('2d'); draw(x, w, h);
  return tex(c, { repeat: false, srgb });
}
export function weather(x, w, h, amt = 0.5, seed = 3) { // rust streaks + grime on a printed sign
  for (let i = 0; i < 46 * amt; i++) {
    const a = hash(i, 1, seed) * w, b = hash(i, 2, seed) * h * 0.7, l = 20 + hash(i, 3, seed) * h * 0.4;
    const g = x.createLinearGradient(0, b, 0, b + l); g.addColorStop(0, `rgba(70,36,14,${0.32 * amt})`); g.addColorStop(1, 'rgba(70,36,14,0)');
    x.fillStyle = g; x.fillRect(a, b, 2 + hash(i, 4, seed) * 7, l);
  }
  const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(16,12,8,${0.75 * amt})`); x.fillStyle = g; x.fillRect(0, 0, w, h);
}

// Watcher's face: cracked porcelain, wept black.
export function watcherFace() {
  const S = 512, c = canvas(S), x = c.getContext('2d');
  const img = x.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) {
    const n = fbm(i / S * 6, y / S * 6, 6, 4, 71), cr = Math.max(0, 1 - Math.abs(fbm(i / S * 5 + n, y / S * 5, 5, 4, 77) - 0.5) / 0.008), o = (y * S + i) * 4;
    const k = (0.68 + n * 0.4) * (1 - cr * 0.7);
    d[o] = 196 * k; d[o + 1] = 190 * k; d[o + 2] = 178 * k; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // streaks running down from where the sockets sit (sphere UV: face centre at u=.25 for +z)
  for (const u of [0.195, 0.305]) for (let i = 0; i < 9; i++) {
    const px = (u + (hash(i, 5, 9) - 0.5) * 0.045) * S, y0 = 0.42 * S, l = (0.16 + hash(i, 6, 9) * 0.34) * S;
    const g = x.createLinearGradient(0, y0, 0, y0 + l); g.addColorStop(0, 'rgba(4,3,4,.95)'); g.addColorStop(1, 'rgba(4,3,4,0)');
    x.fillStyle = g; x.fillRect(px, y0, 2 + hash(i, 7, 9) * 6, l);
  }
  return tex(c, { repeat: false });
}
