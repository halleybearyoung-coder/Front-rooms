// Procedural textures: everything is painted at load time on canvases (no image files).
// Each generator returns { map, normalMap, roughnessMap? } as THREE textures, tileable where it matters.
import * as THREE from 'three';

let ANISO = 8;
export function setAnisotropy(a) { ANISO = a; }
let SCALE = 1; // Chromebook mode builds quarter-size textures and skips normal maps (much faster to load)
export function setTextureScale(k) { SCALE = k; }
const px = (n) => Math.max(64, Math.round(n * SCALE));
export const liteTextures = () => SCALE < 1;

// ---------- tileable value noise ----------
function hash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vnoise(x, y, px, py, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py;
  const x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const a = hash(x0, y0, seed), b = hash(x1, y0, seed), c = hash(x0, y1, seed), d = hash(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, period, oct = 4, seed = 1, gain = 0.5) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f, period * f, period * f, seed + i * 17);
    n += a; a *= gain; f *= 2;
  }
  return s / n;
}

// ---------- helpers ----------
export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function tex(c, { srgb = true, repeat = true, aniso = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (aniso) t.anisotropy = ANISO;
  t.needsUpdate = true;
  return t;
}
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

// Height field (Float32Array, 0..1, wraps) -> tangent-space normal map canvas.
export function heightToNormal(h, w, hh, strength = 2) {
  if (SCALE < 1) { const f = canvas(1), fx = f.getContext('2d'); fx.fillStyle = 'rgb(128,128,255)'; fx.fillRect(0, 0, 1, 1); return f; }
  const c = canvas(w, hh), ctx = c.getContext('2d');
  const img = ctx.createImageData(w, hh), d = img.data;
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const l = h[y * w + ((x - 1 + w) % w)], r = h[y * w + ((x + 1) % w)];
      const u = h[((y - 1 + hh) % hh) * w + x], dn = h[((y + 1) % hh) * w + x];
      let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function heightFromCanvas(c, channel = 3) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const h = new Float32Array(c.width * c.height);
  for (let i = 0; i < h.length; i++) h[i] = d[i * 4 + channel] / 255;
  return h;
}
function grayCanvas(w, h, fn) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = clamp(fn(x, y)) * 255, i = (y * w + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ---------- wallpaper (damask) ----------
function damaskPath(ctx, s) {
  // half motif, drawn on the right side; mirrored by caller
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.bezierCurveTo(s * 0.18, -s * 0.78, s * 0.42, -s * 0.62, s * 0.34, -s * 0.36);
  ctx.bezierCurveTo(s * 0.28, -s * 0.18, s * 0.08, -s * 0.22, s * 0.12, -s * 0.05);
  ctx.bezierCurveTo(s * 0.2, s * 0.12, s * 0.58, -s * 0.05, s * 0.62, s * 0.22);
  ctx.bezierCurveTo(s * 0.66, s * 0.48, s * 0.36, s * 0.62, s * 0.18, s * 0.5);
  ctx.bezierCurveTo(s * 0.3, s * 0.72, s * 0.14, s * 0.92, 0, s);
  ctx.lineTo(0, -s);
  ctx.fill();
  // scroll curl
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.3, s * 0.1, 0, Math.PI * 2);
  ctx.moveTo(s * 0.28, -s * 0.48);
  ctx.arc(s * 0.26, -s * 0.46, s * 0.06, 0, Math.PI * 2);
  ctx.fill();
  // leaf sprigs
  ctx.beginPath();
  ctx.ellipse(s * 0.72, -s * 0.42, s * 0.16, s * 0.05, -0.7, 0, Math.PI * 2);
  ctx.ellipse(s * 0.78, s * 0.72, s * 0.14, s * 0.045, 0.6, 0, Math.PI * 2);
  ctx.fill();
}
function drawDamask(ctx, x, y, s) {
  for (const sx of [1, -1]) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, 1); damaskPath(ctx, s); ctx.restore();
  }
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, -s * 1.12, s * 0.07, 0, Math.PI * 2); ctx.arc(0, s * 1.12, s * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function wallpaper({ base = '#cdbf8e', ink = '#a59660', stripe = '#c3b483', size = 1024, seed = 3, motif = 'damask' } = {}) {
  size = px(size);
  const c = canvas(size), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  // fine stripes
  const sw = size / 16;
  ctx.fillStyle = stripe;
  for (let i = 0; i < 16; i += 2) ctx.fillRect(i * sw + sw * 0.15, 0, sw * 0.08, size);
  // motif mask (also used for emboss)
  const m = canvas(size), mc = m.getContext('2d');
  mc.fillStyle = '#fff';
  if (motif === 'damask') {
    const s = size * 0.2;
    for (const [px, py] of [[0.25, 0.25], [0.75, 0.75], [-0.25, 0.75], [1.25, 0.25], [0.25, 1.25], [0.75, -0.25], [-0.25, -0.25], [1.25, 1.25], [1.25, -0.25], [-0.25, 1.25], [0.75, 1.75], [0.25, -0.75]]) {
      drawDamask(mc, px * size, py * size, s);
    }
  } else if (motif === 'flower') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = (i + 0.5 + (j % 2) * 0.5) * size / 4, y = (j + 0.5) * size / 4;
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2;
        mc.beginPath(); mc.ellipse(x + Math.cos(a) * size * 0.025, y + Math.sin(a) * size * 0.025, size * 0.022, size * 0.011, a, 0, Math.PI * 2); mc.fill();
      }
      mc.beginPath(); mc.arc(x, y, size * 0.01, 0, Math.PI * 2); mc.fill();
      mc.beginPath(); mc.ellipse(x + size * 0.045, y + size * 0.04, size * 0.018, size * 0.006, 0.8, 0, Math.PI * 2); mc.fill();
    }
  }
  // tint the motif and composite
  const tinted = canvas(size), tc = tinted.getContext('2d');
  tc.drawImage(m, 0, 0); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = ink; tc.fillRect(0, 0, size, size);
  ctx.globalAlpha = 0.85; ctx.drawImage(tinted, 0, 0); ctx.globalAlpha = 1;
  // paper fibre + mottling
  const img = ctx.getImageData(0, 0, size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  const md = mc.getImageData(0, 0, size, size).data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, n = fbm(x / size * 8, y / size * 8, 8, 4, seed), f = fbm(x / size * 128, y / size * 128, 128, 2, seed + 9);
    const k = 0.86 + n * 0.22 + (f - 0.5) * 0.06;
    d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k * 0.98;
    hgt[i] = md[i * 4 + 3] / 255 * 0.6 + f * 0.4;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 1.6), { srgb: false }) };
}

// ---------- carpet ----------
export function carpet({ base = '#6b5a4a', size = 512, seed = 7 } = {}) {
  size = px(size);
  const [r, g, b] = hex(base);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const lo = fbm(x / size * 6, y / size * 6, 6, 3, seed);
    const hi = fbm(x / size * 160, y / size * 160, 160, 2, seed + 3);
    const sp = hash(x, y, seed) > 0.985 ? 0.25 : 0;
    const k = 0.72 + lo * 0.35 + (hi - 0.5) * 0.45 + sp;
    d[i * 4] = clamp(r * k, 0, 255); d[i * 4 + 1] = clamp(g * k, 0, 255); d[i * 4 + 2] = clamp(b * k, 0, 255); d[i * 4 + 3] = 255;
    hgt[i] = hi * 0.8 + lo * 0.2;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 3.5), { srgb: false }) };
}

// ---------- hardwood planks ----------
export function hardwood({ base = '#7a4f2c', size = 1024, planks = 12, seed = 11 } = {}) {
  size = px(size);
  const [r, g, b] = hex(base);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const pw = size / planks;
  // plank seams along y at random offsets per column
  const offs = Array.from({ length: planks }, (_, i) => hash(i, 3, seed));
  const lens = Array.from({ length: planks }, (_, i) => 0.5 + hash(i, 5, seed) * 0.5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const col = Math.floor(x / pw), fx = (x % pw) / pw;
    const v = (y / size + offs[col]) / lens[col];
    const seg = Math.floor(v), fv = v - seg;
    const id = col * 31 + seg;
    const tint = 0.78 + hash(id, 1, seed) * 0.4;
    const warp = fbm(x / size * 4, y / size * 4, 4, 3, seed + id % 7) * 6;
    const grain = Math.sin((fx * 3 + warp + hash(id, 2, seed) * 10) * 9) * 0.5 + 0.5;
    const fine = fbm(x / size * 2 * planks, y / size * 64, 2 * planks, 2, seed + 5);
    let k = tint * (0.82 + grain * 0.14 + fine * 0.12);
    const seamX = Math.min(fx, 1 - fx) * pw, seamY = Math.min(fv, 1 - fv) * size * lens[col];
    const seam = Math.min(seamX, seamY);
    const gap = seam < 1.2 ? 0.35 : seam < 2.5 ? 0.75 : 1;
    k *= gap;
    const i = y * size + x;
    d[i * 4] = clamp(r * k, 0, 255); d[i * 4 + 1] = clamp(g * k, 0, 255); d[i * 4 + 2] = clamp(b * k, 0, 255); d[i * 4 + 3] = 255;
    hgt[i] = gap * 0.8 + grain * 0.05 + fine * 0.15;
    const wear = fbm(x / size * 5, y / size * 5, 5, 3, seed + 21);
    rough[i] = 0.28 + wear * 0.35 + (gap < 1 ? 0.3 : 0);
  }
  ctx.putImageData(img, 0, 0);
  const rc = grayCanvas(size, size, (x, y) => rough[y * size + x]);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 2.5), { srgb: false }), roughnessMap: tex(rc, { srgb: false }) };
}

// ---------- furniture wood grain ----------
export function woodGrain({ base = '#4a2c18', size = 512, seed = 5, ring = 22 } = {}) {
  size = px(size);
  const [r, g, b] = hex(base);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // grain runs up the board: long streaks, soft rings that open and close, pores, and slow drifts from red-dark to honey
    const u = x / size, v = y / size, w = fbm(u * 3, v * 2, 3, 4, seed), st = fbm(u * 64 + w * 5, v * 2, 64, 3, seed + 2), fi = fbm(u * 200, v * 5, 200, 2, seed + 4);
    const q = (u * ring * 0.42 + w * 1.7 + st * 0.35) % 1, rg = q < 0.82 ? q / 0.82 : (1 - q) / 0.18, pore = Math.max(0, fbm(u * 256, v * 10, 256, 2, seed + 9) - 0.6) * 2.2, dr = fbm(u * 2, v * 2, 2, 3, seed + 6);
    const t = clamp(0.62 * st + 0.22 * fi + 0.28 * dr + 0.16 * (1 - rg) - 0.12, 0, 1), k = 0.5 + 0.86 * t - pore * 0.5 - 0.13 * Math.pow(rg, 5);
    const i = y * size + x;
    d[i * 4] = clamp(r * k * (1.06 - 0.02 * t), 0, 255); d[i * 4 + 1] = clamp(g * k * (0.84 + 0.24 * t), 0, 255); d[i * 4 + 2] = clamp(b * k * (0.78 + 0.26 * t), 0, 255); d[i * 4 + 3] = 255;
    hgt[i] = st * 0.45 + fi * 0.35 - pore * 0.7 - Math.pow(rg, 5) * 0.12;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 1.2), { srgb: false }) };
}

// ---------- brick ----------
export function brick({ size = 1024, seed = 13 } = {}) {
  size = px(size);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  const rows = 16, cols = 6, bh = size / rows, bw = size / cols, mortar = size / 220;
  const palette = [hex('#7d3a26'), hex('#8e4630'), hex('#6b2f1f'), hex('#9a5236'), hex('#5e2a1c')];
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / bh), fy = y % bh;
    const off = (row % 2) * bw / 2;
    for (let x = 0; x < size; x++) {
      const xx = (x + off) % size, col = Math.floor(xx / bw), fx = xx % bw;
      const id = row * 13 + col;
      const isM = fy < mortar || fx < mortar;
      const i = y * size + x;
      const n = fbm(x / size * 32, y / size * 32, 32, 3, seed);
      let rgb;
      if (isM) {
        const k = 0.55 + n * 0.25; rgb = [150 * k, 140 * k, 125 * k]; hgt[i] = 0.1 + n * 0.1;
      } else {
        const p = palette[Math.floor(hash(id, 1, seed) * palette.length)];
        const k = 0.8 + n * 0.35 + (hash(x, y, seed) - 0.5) * 0.12;
        rgb = [p[0] * k, p[1] * k, p[2] * k];
        const edge = Math.min(fy - mortar, bh - fy, fx - mortar, bw - fx);
        hgt[i] = 0.6 + Math.min(edge / 6, 1) * 0.3 + n * 0.1;
      }
      d[i * 4] = clamp(rgb[0], 0, 255); d[i * 4 + 1] = clamp(rgb[1], 0, 255); d[i * 4 + 2] = clamp(rgb[2], 0, 255); d[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 4), { srgb: false }) };
}

// ---------- popcorn ceiling / plaster ----------
export function plaster({ base = '#d8d2c2', size = 512, seed = 17, bumps = 3.5 } = {}) {
  size = px(size);
  const [r, g, b] = hex(base);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = fbm(x / size * 64, y / size * 64, 64, 3, seed);
    const lo = fbm(x / size * 4, y / size * 4, 4, 3, seed + 2);
    const i = y * size + x;
    const k = 0.9 + lo * 0.12 + (n - 0.5) * 0.12;
    d[i * 4] = clamp(r * k, 0, 255); d[i * 4 + 1] = clamp(g * k, 0, 255); d[i * 4 + 2] = clamp(b * k, 0, 255); d[i * 4 + 3] = 255;
    hgt[i] = Math.pow(n, 1.6);
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, bumps), { srgb: false }) };
}

// ---------- upholstery ----------
export function fabric({ base = '#5b6b4a', accent = '#6e7d58', size = 512, seed = 23, pattern = true } = {}) {
  size = px(size);
  const [r, g, b] = hex(base), [ar, ag, ab] = hex(accent);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wx = Math.sin(x / size * Math.PI * 2 * 96) * 0.5 + 0.5, wy = Math.sin(y / size * Math.PI * 2 * 96) * 0.5 + 0.5;
    const weave = ((Math.floor(x / size * 96) + Math.floor(y / size * 96)) % 2 ? wx : wy);
    const n = fbm(x / size * 8, y / size * 8, 8, 3, seed);
    let mix = 0;
    if (pattern) {
      // soft repeating floral blotches
      const fx = (x / size) * 4, fy = (y / size) * 4;
      const cx = Math.floor(fx) + 0.5 + ((Math.floor(fy) % 2) ? 0.5 : 0), cy = Math.floor(fy) + 0.5;
      let dd = 9;
      for (const ox of [-1, 0, 1]) dd = Math.min(dd, Math.hypot(fx - (cx + ox), fy - cy));
      const ang = Math.atan2(fy - cy, fx - cx);
      const petal = 0.28 + 0.08 * Math.sin(ang * 5);
      mix = dd < petal ? 0.8 : dd < petal + 0.03 ? 0.4 : 0;
    }
    const k = 0.78 + weave * 0.18 + n * 0.12;
    const i = y * size + x;
    d[i * 4] = clamp(lerp(r, ar, mix) * k, 0, 255); d[i * 4 + 1] = clamp(lerp(g, ag, mix) * k, 0, 255); d[i * 4 + 2] = clamp(lerp(b, ab, mix) * k, 0, 255); d[i * 4 + 3] = 255;
    hgt[i] = weave * 0.7 + n * 0.3;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 2), { srgb: false }) };
}

// ---------- exterior clapboard siding ----------
export function siding({ base = '#8f9488', size = 512, seed = 29 } = {}) {
  size = px(size);
  const [r, g, b] = hex(base);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const hgt = new Float32Array(size * size);
  const boards = 8;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fy = (y / size * boards) % 1;
    const n = fbm(x / size * 16, y / size * 16, 16, 3, seed);
    const k = (0.7 + fy * 0.3) * (0.85 + n * 0.25) * (fy > 0.95 ? 0.6 : 1);
    const i = y * size + x;
    d[i * 4] = clamp(r * k, 0, 255); d[i * 4 + 1] = clamp(g * k, 0, 255); d[i * 4 + 2] = clamp(b * k, 0, 255); d[i * 4 + 3] = 255;
    hgt[i] = fy;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c), normalMap: tex(heightToNormal(hgt, size, size, 3), { srgb: false }) };
}

// ---------- grass / ground ----------
export function ground({ size = 512, seed = 31 } = {}) {
  size = px(size);
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = fbm(x / size * 16, y / size * 16, 16, 4, seed), hi = hash(x, y, seed);
    const i = (y * size + x) * 4, k = 0.6 + n * 0.6 + (hi - 0.5) * 0.2;
    d[i] = 38 * k; d[i + 1] = 48 * k; d[i + 2] = 30 * k; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c) };
}

// ---------- flashlight cookie (lens rings + hotspot) ----------
export function flashlightCookie(size = 256) {
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x / size - 0.5) * 2, dy = (y / size - 0.5) * 2, r = Math.hypot(dx, dy);
    let v = Math.exp(-r * r * 2.2) * 0.75 + Math.exp(-r * r * 30) * 0.5;
    v += Math.max(0, Math.sin(r * 38)) * 0.06 * (1 - r);
    v += (Math.abs(r - 0.62) < 0.035 ? 0.18 : 0);
    v *= 1 - clamp((r - 0.8) / 0.2);
    v += (hash(x >> 2, y >> 2, 4) - 0.5) * 0.03;
    const i = (y * size + x) * 4, k = clamp(v) * 255;
    d[i] = k; d[i + 1] = k * 0.97; d[i + 2] = k * 0.88; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = tex(c, { repeat: false });
  return t;
}

// ---------- soft radial sprite ----------
export function radialSprite(size = 128, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = canvas(size), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.5)')); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return tex(c, { repeat: false });
}

// ---------- simple painting for frames ----------
export function painting(kind, seed = 1, w = 256, h = 320) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  const R = (i) => hash(i, seed, 77);
  if (kind === 'landscape') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3d4a5a'); g.addColorStop(0.55, '#b89a6a'); g.addColorStop(0.56, '#46502f'); g.addColorStop(1, '#262c18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2f3a26';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, h * 0.58);
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * (0.5 + i * 0.03) - Math.sin(x / w * 6 + R(i) * 9) * h * 0.04 - R(i + x) * 6);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      ctx.fillStyle = ['#2a3322', '#232b1c', '#1d2417', '#161c12'][i];
    }
    // a little house far away, window lit
    ctx.fillStyle = '#1a1a14'; ctx.fillRect(w * 0.6, h * 0.5, w * 0.12, h * 0.06);
    ctx.beginPath(); ctx.moveTo(w * 0.59, h * 0.5); ctx.lineTo(w * 0.66, h * 0.46); ctx.lineTo(w * 0.73, h * 0.5); ctx.fill();
    ctx.fillStyle = '#ffcf7a'; ctx.fillRect(w * 0.64, h * 0.52, w * 0.02, h * 0.015);
  } else if (kind === 'portrait') {
    // faded photo: a house front, sun-bleached
    ctx.fillStyle = '#c9b89a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9fae9c'; ctx.fillRect(0, 0, w, h * 0.45);
    ctx.fillStyle = '#8a7b66'; ctx.fillRect(w * 0.2, h * 0.35, w * 0.6, h * 0.4);
    ctx.fillStyle = '#5d4e3d'; ctx.beginPath(); ctx.moveTo(w * 0.15, h * 0.36); ctx.lineTo(w * 0.5, h * 0.18); ctx.lineTo(w * 0.85, h * 0.36); ctx.fill();
    ctx.fillStyle = '#3d362c'; ctx.fillRect(w * 0.45, h * 0.55, w * 0.1, h * 0.2);
    ctx.fillStyle = '#e8dcb5'; ctx.fillRect(w * 0.27, h * 0.45, w * 0.12, h * 0.1); ctx.fillRect(w * 0.61, h * 0.45, w * 0.12, h * 0.1);
    ctx.fillStyle = '#6f7d55'; ctx.fillRect(0, h * 0.75, w, h * 0.25);
  } else if (kind === 'still') {
    ctx.fillStyle = '#2b2018'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.4, h * 0.4, 10, w * 0.5, h * 0.5, w * 0.8);
    g.addColorStop(0, 'rgba(120,90,50,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6d2a1e'; ctx.beginPath(); ctx.arc(w * 0.4, h * 0.62, w * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a7a3a'; ctx.beginPath(); ctx.arc(w * 0.6, h * 0.66, w * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a4a52'; ctx.fillRect(w * 0.45, h * 0.3, w * 0.12, h * 0.3);
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(0, h * 0.75, w, h * 0.25);
  }
  // varnish crackle + vignette
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, dx = x / w - 0.5, dy = y / h - 0.5;
    const v = 1 - (dx * dx + dy * dy) * 1.2, n = 0.9 + hash(x, y, seed) * 0.1;
    d[i] *= v * n * 1.02; d[i + 1] *= v * n; d[i + 2] *= v * n * 0.85;
  }
  ctx.putImageData(img, 0, 0);
  return tex(c, { repeat: false });
}

export const noiseHash = hash;
