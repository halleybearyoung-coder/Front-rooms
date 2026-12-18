// Every texture in the game is painted procedurally onto canvases: no image assets needed.
import * as THREE from 'three';
import { mulberry32 } from './rng.js';

const cache = new Map();
let maxAniso = 4;
export function setMaxAnisotropy(n) { maxAniso = n; }

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
}

function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

function addNoise(g, S, amount, r, mono = true) {
  const id = g.getImageData(0, 0, S, S);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] += n; d[i + 1] += mono ? n : (r() - 0.5) * amount; d[i + 2] += mono ? n : (r() - 0.5) * amount;
  }
  g.putImageData(id, 0, 0);
}

// draw fn(x, y) at all wrap offsets so features tile seamlessly
function wrapDraw(S, x, y, fn) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) fn(x + dx, y + dy);
}

function stain(g, S, x, y, rad, color) {
  wrapDraw(S, x, y, (px, py) => {
    const gr = g.createRadialGradient(px, py, rad * 0.1, px, py, rad);
    gr.addColorStop(0, color);
    gr.addColorStop(0.7, color.replace(/[\d.]+\)$/, (m) => (parseFloat(m) * 0.6).toFixed(3) + ')'));
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(px, py, rad, 0, Math.PI * 2); g.fill();
  });
}

/* Old damask wallpaper. One texture tile = WALL_TILE metres. */
export const WALL_TILE = 0.9;
export function wallpaper(variant = 'mustard', seed = 7) {
  return cached('wp:' + variant + seed, () => {
    const pal = {
      mustard: { base: '#c4ad62', ink: 'rgba(110,86,34,0.42)', hi: 'rgba(255,244,196,0.16)' },
      sick: { base: '#a8a56a', ink: 'rgba(78,80,40,0.45)', hi: 'rgba(240,240,190,0.12)' },
      rose: { base: '#9c6f5e', ink: 'rgba(70,34,28,0.45)', hi: 'rgba(255,210,190,0.12)' },
      dark: { base: '#6d5a3a', ink: 'rgba(40,28,14,0.5)', hi: 'rgba(230,200,140,0.08)' },
    }[variant];
    const S = 512, c = makeCanvas(S), g = c.getContext('2d'), r = mulberry32(seed);
    g.fillStyle = pal.base; g.fillRect(0, 0, S, S);
    // vertical stripes
    for (let x = 0; x < S; x += 64) {
      g.fillStyle = pal.hi; g.fillRect(x + 4, 0, 18, S);
      g.fillStyle = 'rgba(60,44,14,0.07)'; g.fillRect(x + 44, 0, 2, S);
    }
    // damask motif
    const motif = (x, y) => {
      g.save(); g.translate(x, y); g.fillStyle = pal.ink;
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.ellipse(0, -24, 8, 20, 0, 0, Math.PI * 2); g.fill();
        g.rotate(Math.PI / 2);
      }
      g.rotate(Math.PI / 4);
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.ellipse(0, -30, 3, 10, 0, 0, Math.PI * 2); g.fill();
        g.rotate(Math.PI / 2);
      }
      g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fillStyle = pal.hi; g.fill();
      g.restore();
    };
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
      const x = gx * 128 + (gy % 2 ? 64 : 0) + 32, y = gy * 128 + 64;
      wrapDraw(S, x, y, motif);
    }
    addNoise(g, S, 16, r);
    // age stains + damp
    for (let k = 0; k < 6; k++) stain(g, S, r() * S, r() * S, 40 + r() * 110, `rgba(90,62,20,${0.05 + r() * 0.08})`);
    // drip streaks
    for (let k = 0; k < 5; k++) {
      const x = r() * S, len = 60 + r() * 220, y0 = r() * S;
      wrapDraw(S, x, y0, (px, py) => {
        const gr = g.createLinearGradient(px, py, px, py + len);
        gr.addColorStop(0, 'rgba(80,58,20,0.16)'); gr.addColorStop(1, 'rgba(80,58,20,0)');
        g.fillStyle = gr; g.fillRect(px - 2, py, 3 + r() * 3, len);
      });
    }
    return toTexture(c);
  });
}

/* Worn carpet. One tile = FLOOR_TILE metres. */
export const FLOOR_TILE = 0.6;
export function carpet(variant = 'beige', seed = 3) {
  return cached('cp:' + variant + seed, () => {
    const base = { beige: [138, 118, 82], damp: [104, 92, 62], red: [96, 40, 34] }[variant];
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), r = mulberry32(seed);
    const id = g.createImageData(S, S), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (r() - 0.5) * 38 + (r() < 0.04 ? -30 : 0);
      d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n * 0.8; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    g.globalAlpha = 0.25;
    for (let k = 0; k < 900; k++) {
      const x = r() * S, y = r() * S, a = r() * Math.PI * 2, l = 2 + r() * 4;
      g.strokeStyle = r() < 0.5 ? 'rgba(40,30,15,1)' : 'rgba(220,200,160,1)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.globalAlpha = 1;
    for (let k = 0; k < 3; k++) stain(g, S, r() * S, r() * S, 20 + r() * 50, `rgba(50,38,18,${0.08 + r() * 0.1})`);
    return toTexture(c);
  });
}

export const CEIL_TILE = 1.2;
export function ceiling(kind = 'plaster', seed = 5) {
  return cached('ce:' + kind + seed, () => {
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), r = mulberry32(seed);
    g.fillStyle = kind === 'tiles' ? '#cfc8b0' : '#d8d2bf';
    g.fillRect(0, 0, S, S);
    addNoise(g, S, kind === 'tiles' ? 18 : 26, r);
    if (kind === 'tiles') {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let k = 0; k < 400; k++) g.fillRect(r() * S, r() * S, 1.5, 1.5);
      g.strokeStyle = '#8f8873'; g.lineWidth = 4;
      g.strokeRect(0, 0, S / 2, S / 2); g.strokeRect(S / 2, 0, S / 2, S / 2);
      g.strokeRect(0, S / 2, S / 2, S / 2); g.strokeRect(S / 2, S / 2, S / 2, S / 2);
    }
    for (let k = 0; k < 3; k++) stain(g, S, r() * S, r() * S, 15 + r() * 40, `rgba(120,90,30,${0.08 + r() * 0.1})`);
    return toTexture(c);
  });
}

export function wood(tone = 'oak', seed = 9) {
  return cached('wd:' + tone + seed, () => {
    const col = { oak: [118, 80, 46], dark: [62, 40, 24], pale: [168, 136, 96], door: [134, 96, 58] }[tone];
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), r = mulberry32(seed);
    const id = g.createImageData(S, S), d = id.data;
    const freq = 0.09 + r() * 0.05;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const w = Math.sin((x + Math.sin(y * 0.03) * 8 + Math.sin(y * 0.11) * 2) * freq * 2.2) * 0.5 + 0.5;
      const n = (r() - 0.5) * 10;
      const k = 0.86 + w * 0.16;
      const i = (y * S + x) * 4;
      d[i] = col[0] * k + n; d[i + 1] = col[1] * k + n; d[i + 2] = col[2] * k + n; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    return toTexture(c);
  });
}

export function fabric(color = '#5d6b45', seed = 11, floral = true) {
  return cached('fb:' + color + seed + floral, () => {
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), r = mulberry32(seed);
    g.fillStyle = color; g.fillRect(0, 0, S, S);
    // weave
    for (let y = 0; y < S; y += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + (y % 4 ? 0.04 : 0)})`; g.fillRect(0, y, S, 1); }
    for (let x = 0; x < S; x += 2) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(x, 0, 1, S); }
    if (floral) {
      for (let k = 0; k < 14; k++) {
        const x = r() * S, y = r() * S, s = 6 + r() * 7;
        wrapDraw(S, x, y, (px, py) => {
          g.fillStyle = 'rgba(210,170,120,0.35)';
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            g.beginPath(); g.arc(px + Math.cos(a) * s, py + Math.sin(a) * s, s * 0.6, 0, Math.PI * 2); g.fill();
          }
          g.fillStyle = 'rgba(120,40,30,0.5)'; g.beginPath(); g.arc(px, py, s * 0.45, 0, Math.PI * 2); g.fill();
        });
      }
    }
    addNoise(g, S, 14, r);
    return toTexture(c);
  });
}

export function rug(seed = 13) {
  return cached('rug' + seed, () => {
    const W = 512, H = 352, c = makeCanvas(W, H), g = c.getContext('2d'), r = mulberry32(seed);
    g.fillStyle = '#5a1f1c'; g.fillRect(0, 0, W, H);
    const bands = ['#1f2a44', '#c7a35a', '#5a1f1c', '#1f2a44', '#8a3a2a'];
    bands.forEach((b, i) => { g.strokeStyle = b; g.lineWidth = 10; g.strokeRect(10 + i * 12, 10 + i * 12, W - 20 - i * 24, H - 20 - i * 24); });
    g.save(); g.translate(W / 2, H / 2);
    for (let k = 0; k < 8; k++) {
      g.rotate(Math.PI / 4); g.fillStyle = k % 2 ? '#c7a35a' : '#1f2a44';
      g.beginPath(); g.ellipse(0, -55, 18, 50, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#8a3a2a'; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
    g.restore();
    addNoise(g, W, 30, r);
    for (let k = 0; k < 4; k++) stain(g, W, r() * W, r() * H, 30 + r() * 50, 'rgba(30,20,10,0.25)');
    return toTexture(c, { repeat: false });
  });
}

export function metal(seed = 17, tone = '#7c7a72') {
  return cached('mt:' + seed + tone, () => {
    const S = 128, c = makeCanvas(S), g = c.getContext('2d'), r = mulberry32(seed);
    g.fillStyle = tone; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(0, y, S, 1); }
    addNoise(g, S, 12, r);
    for (let k = 0; k < 3; k++) stain(g, S, r() * S, r() * S, 10 + r() * 30, 'rgba(110,60,20,0.25)');
    return toTexture(c);
  });
}

/* Generic text-on-canvas texture (TV screens, signs, scrawls). */
export function textCanvas(lines, {
  w = 320, h = 240, bg = '#000', color = '#e8f4ff', font = 'VT323', size = 40, glow = true, align = 'center', lineGap = 1.1, alpha = false,
} = {}) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  if (!alpha) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.textAlign = align; g.textBaseline = 'middle';
  const total = lines.length * size * lineGap;
  lines.forEach((ln, i) => {
    const text = typeof ln === 'string' ? ln : ln.t;
    const s = (typeof ln === 'object' && ln.s) || size;
    g.font = `${s}px "${font}", monospace`;
    g.fillStyle = (typeof ln === 'object' && ln.c) || color;
    if (glow) { g.shadowColor = g.fillStyle; g.shadowBlur = 12; }
    const x = align === 'center' ? w / 2 : 16;
    g.fillText(text, x, h / 2 - total / 2 + (i + 0.5) * size * lineGap);
  });
  return c;
}

export function textTexture(lines, opts) {
  const t = toTexture(textCanvas(lines, opts), { repeat: false });
  return t;
}

/* Scratched / smeared handwriting on a transparent background. */
export function scrawlTexture(text, { w = 512, h = 256, color = 'rgba(70,14,8,0.9)', size = 70, seed = 1 } = {}) {
  const c = makeCanvas(w, h), g = c.getContext('2d'), r = mulberry32(seed);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${size}px "Special Elite", "Courier New", monospace`;
  const lines = text.split('\n');
  lines.forEach((ln, li) => {
    const y = h / 2 + (li - (lines.length - 1) / 2) * size * 1.05;
    for (let pass = 0; pass < 4; pass++) {
      g.save();
      g.translate(w / 2 + (r() - 0.5) * 4, y + (r() - 0.5) * 4);
      g.rotate((r() - 0.5) * 0.04);
      g.fillStyle = color; g.globalAlpha = 0.35 + pass * 0.12;
      g.fillText(ln, 0, 0);
      g.restore();
    }
    // drips
    for (let k = 0; k < 6; k++) {
      const x = w / 2 + (r() - 0.5) * size * ln.length * 0.5;
      g.fillStyle = color; g.globalAlpha = 0.5;
      g.fillRect(x, y + size * 0.3, 2 + r() * 2, 10 + r() * 40);
    }
  });
  g.globalAlpha = 1;
  return toTexture(c, { repeat: false });
}

/* Paintings / photos for frames. */
export function paintingTexture(kind, seed = 21) {
  return cached('pt:' + kind + seed, () => {
    const W = 256, H = 320, c = makeCanvas(W, H), g = c.getContext('2d'), r = mulberry32(seed);
    if (kind === 'family') {
      // a family photo where nobody has a face
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#6f6a55'); bg.addColorStop(1, '#3d3a2c');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const people = [[60, 190, 1.0], [128, 175, 1.15], [196, 190, 1.0], [100, 240, 0.7], [160, 245, 0.65]];
      for (const [x, y, s] of people) {
        g.fillStyle = ['#4a3b5a', '#2f3e4a', '#5a3b2f', '#6a5a2a'][Math.floor(r() * 4)];
        g.beginPath(); g.ellipse(x, y + 60 * s, 34 * s, 70 * s, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#d9c2a5'; g.beginPath(); g.ellipse(x, y - 25 * s, 20 * s, 25 * s, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3a2a1a'; g.beginPath(); g.ellipse(x, y - 42 * s, 21 * s, 12 * s, 0, Math.PI, 0); g.fill();
      }
    } else if (kind === 'house') {
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1a1c2a'); sky.addColorStop(1, '#3b3a3a');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#20231c'; g.fillRect(0, 230, W, 90);
      g.fillStyle = '#4a3d33'; g.fillRect(60, 140, 140, 100);
      g.beginPath(); g.moveTo(50, 140); g.lineTo(130, 85); g.lineTo(210, 140); g.fillStyle = '#2b2320'; g.fill();
      g.fillStyle = '#ffd77a'; g.fillRect(85, 165, 30, 26); g.fillRect(145, 165, 30, 26);
      g.fillStyle = '#120f0c'; g.fillRect(118, 195, 24, 45);
    } else if (kind === 'room') {
      // a painting of this very room
      g.fillStyle = '#a99459'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#6d5a3a'; g.fillRect(0, 220, W, 100);
      g.fillStyle = '#4c5a3a'; g.fillRect(30, 180, 120, 50); g.fillRect(30, 160, 120, 25);
      g.fillStyle = '#2a2a2a'; g.fillRect(170, 150, 60, 50);
      g.fillStyle = '#8fc'; g.globalAlpha = 0.4; g.fillRect(176, 156, 48, 36); g.globalAlpha = 1;
      g.fillStyle = '#3d2e1e'; g.fillRect(100, 60, 50, 90);
    } else {
      // abstract still life
      g.fillStyle = '#3b3427'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#7a2e22'; g.beginPath(); g.arc(90, 200, 40, 0, 7); g.fill();
      g.fillStyle = '#c9a85a'; g.beginPath(); g.arc(160, 215, 30, 0, 7); g.fill();
      g.fillStyle = '#5a6a3a'; g.fillRect(40, 240, 180, 20);
    }
    addNoise(g, W, 22, r);
    // varnish yellowing + vignette
    const v = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 220);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,12,0,0.55)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    return toTexture(c, { repeat: false });
  });
}

export function clockFaceCanvas(size = 256, style = 'cream') {
  const c = makeCanvas(size), g = c.getContext('2d'), R = size / 2;
  g.fillStyle = style === 'cream' ? '#efe6cc' : '#d7d0b8';
  g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.fill();
  const rg = g.createRadialGradient(R, R, R * 0.4, R, R, R);
  rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(90,60,20,0.35)');
  g.fillStyle = rg; g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1b1712'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${size * 0.13}px "Special Elite", serif`;
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    g.fillText(String(i), R + Math.cos(a) * R * 0.76, R + Math.sin(a) * R * 0.76);
  }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    g.lineWidth = big ? 3 : 1;
    g.beginPath();
    g.moveTo(R + Math.cos(a) * R * (big ? 0.88 : 0.92), R + Math.sin(a) * R * (big ? 0.88 : 0.92));
    g.lineTo(R + Math.cos(a) * R * 0.97, R + Math.sin(a) * R * 0.97);
    g.strokeStyle = '#1b1712'; g.stroke();
  }
  return c;
}

export function clockFaceTexture() {
  return cached('clockface', () => toTexture(clockFaceCanvas(256), { repeat: false }));
}

export function paperTexture(seed = 31) {
  return cached('paper' + seed, () => {
    const W = 256, H = 320, c = makeCanvas(W, H), g = c.getContext('2d'), r = mulberry32(seed);
    g.fillStyle = '#e4d9b8'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(40,40,60,0.75)'; g.lineWidth = 2;
    for (let y = 50; y < 260; y += 24) {
      g.beginPath(); g.moveTo(30, y);
      for (let x = 30; x < 210 - r() * 60; x += 6) g.lineTo(x, y + Math.sin(x * 0.5) * 2 + (r() - 0.5) * 2);
      g.stroke();
    }
    addNoise(g, W, 16, r);
    return toTexture(c, { repeat: false });
  });
}

export function grilleTexture() {
  return cached('grille', () => {
    const S = 128, c = makeCanvas(S), g = c.getContext('2d');
    g.fillStyle = '#2b2118'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#0d0907';
    for (let y = 4; y < S; y += 8) for (let x = 4; x < S; x += 8) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
    return toTexture(c);
  });
}

/* Set a plane/box UV so a texture tile covers `tile` metres. */
export function worldUV(geometry, sizeU, sizeV, tile) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sizeU / tile, uv.getY(i) * sizeV / tile);
  uv.needsUpdate = true;
  return geometry;
}
