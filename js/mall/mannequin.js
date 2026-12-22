// The Mannequins. Bodies are sculpted as blended volumes (capsules, ellipsoids) and turned into a mesh, then posed with a
// simple skeleton. Every part is rigid, with a seam at each joint, exactly like the real thing. The jaw is on a hinge, like a
// ventriloquist's dummy, and somebody has put real teeth in it, and real eyes. Clothes are the same volumes, a little fatter, with folds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fuse, tint, move, raw, teeth, eyeball, socket, sinew, flesh } from '../gfx/flesh.js';

const PI = Math.PI;
// ------------------------------------------------------------------ volumes
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const cap = (x, y, z, a, b, r1, r2) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t); };
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), L = (a, b, t) => a + (b - a) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };

// surface nets: one vertex per cell the surface passes through, joined into quads
function nets(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 2, nz = Math.ceil((hi[2] - lo[2]) / h) + 2, D = new Float32Array(nx * ny * nz), I = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => (k * ny + j) * nx + i, pos = [], nor = [], idx = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8), e = h * 0.35;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = D[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (c[q] < 0) m++; } if (!m || m === 8) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) { if (c[a] < 0 === c[b] < 0) continue; const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    x = lo[0] + (i + x / n) * h; y = lo[1] + (j + y / n) * h; z = lo[2] + (k + z / n) * h; let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; I[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, d, g, flip) => { if (a < 0 || b < 0 || d < 0 || g < 0) return; if (flip) idx.push(a, d, b, a, g, d); else idx.push(a, b, d, a, d, g); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) quad(I[at(i, j - 1, k - 1)], I[at(i, j, k - 1)], I[at(i, j, k)], I[at(i, j - 1, k)], !s); if (s !== D[at(i, j + 1, k)] < 0) quad(I[at(i - 1, j, k - 1)], I[at(i - 1, j, k)], I[at(i, j, k)], I[at(i, j, k - 1)], !s); if (s !== D[at(i, j, k + 1)] < 0) quad(I[at(i - 1, j - 1, k)], I[at(i, j - 1, k)], I[at(i, j, k)], I[at(i - 1, j, k)], !s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

export { smin, smax, cap, ell, vn, nets };

// ------------------------------------------------------------------ the body, standing straight, facing +z, 1.84 m
const B = { root: 0, spine: 1, head: 2, sL: 3, sR: 4, eL: 5, eR: 6, wL: 7, wR: 8, hL: 9, hR: 10, kL: 11, kR: 12, jaw: 13 };
const PIV = [[0, 0.98, 0], [0, 1.085, 0], [0, 1.555, 0], [-0.196, 1.462, -0.005], [0.196, 1.462, -0.005], [-0.226, 1.2, -0.008], [0.226, 1.2, -0.008], [-0.241, 0.952, 0.014], [0.241, 0.952, 0.014], [-0.088, 0.925, 0], [0.088, 0.925, 0], [-0.095, 0.522, 0.004], [0.095, 0.522, 0.004], [0, 1.672, -0.004]], PAR = [-1, 0, 1, 1, 1, 3, 4, 5, 6, 0, 0, 9, 10, 2];
const torso = (x, y, z) => { const a = Math.abs(x); let d = ell(x, y, z, [0, 1.355, -0.004], [0.152, 0.205, 0.1]); d = smin(d, cap(a, y, z, [0, 1.485, -0.012], [0.158, 1.468, -0.008], 0.05, 0.05), 0.07); d = smin(d, ell(a, y, z, [0.064, 1.372, 0.058], [0.07, 0.058, 0.044]), 0.05); d = smin(d, ell(x, y, z, [0, 1.13, 0.004], [0.116, 0.15, 0.084]), 0.09); d = smin(d, cap(x, y, z, [0, 1.47, -0.014], [0, 1.56, 0.002], 0.056, 0.047), 0.05); d = smax(d, -cap(a, y, z, [0.03, 1.515, 0.075], [0.13, 1.5, 0.06], 0.012, 0.01), 0.02); return d; };
const hips = (x, y, z) => { const a = Math.abs(x); let d = ell(x, y, z, [0, 0.985, 0.0], [0.153, 0.118, 0.1]); d = smin(d, ell(a, y, z, [0.07, 0.925, -0.05], [0.082, 0.088, 0.07]), 0.06); return smin(d, ell(x, y, z, [0, 1.09, 0.003], [0.118, 0.09, 0.084]), 0.06); };
const thigh = (x, y, z) => { const a = Math.abs(x); let d = cap(a, y, z, [0.088, 0.915, -0.002], [0.095, 0.53, 0.006], 0.09, 0.054); d = smin(d, ell(a, y, z, [0.094, 0.72, 0.03], [0.058, 0.17, 0.05]), 0.05); return smin(d, cap(a, y, z, [0.095, 0.53, 0.016], [0.095, 0.5, 0.014], 0.047, 0.044), 0.03); };
const shin = (x, y, z) => { const a = Math.abs(x); let d = cap(a, y, z, [0.095, 0.51, 0.004], [0.098, 0.1, -0.012], 0.05, 0.03); d = smin(d, ell(a, y, z, [0.099, 0.36, -0.03], [0.045, 0.125, 0.043]), 0.045); d = smin(d, cap(a, y, z, [0.099, 0.05, -0.03], [0.112, 0.03, 0.15], 0.038, 0.027), 0.045); return smax(d, -y, 0.012); };
const upper = (x, y, z) => { const a = Math.abs(x); let d = cap(a, y, z, [0.196, 1.462, -0.006], [0.226, 1.2, -0.008], 0.054, 0.037); return smin(d, ell(a, y, z, [0.208, 1.33, 0.012], [0.042, 0.1, 0.044]), 0.04); };
const fore = (x, y, z) => { const a = Math.abs(x); let d = cap(a, y, z, [0.226, 1.2, -0.008], [0.241, 0.958, 0.013], 0.036, 0.023); return smin(d, ell(a, y, z, [0.231, 1.12, 0.0], [0.037, 0.085, 0.038]), 0.03); };
const hand = (x, y, z) => { const a = Math.abs(x); let d = ell(a, y, z, [0.243, 0.898, 0.022], [0.018, 0.05, 0.036]); d = smin(d, cap(a, y, z, [0.241, 0.965, 0.013], [0.242, 0.925, 0.018], 0.0215, 0.021), 0.02); for (let i = 0; i < 4; i++) { const q = 0.049 - i * 0.0185, l = [0.074, 0.082, 0.077, 0.06][i], bend = 0.006 + i * 0.003; d = smin(d, cap(a, y, z, [0.244, 0.862, q], [0.24, 0.862 - l * 0.52, q + 0.003], 0.0092, 0.0084), 0.009); d = smin(d, cap(a, y, z, [0.24, 0.862 - l * 0.52, q + 0.003], [0.232 - bend, 0.862 - l, q + 0.001], 0.0084, 0.0068), 0.004); } d = smin(d, cap(a, y, z, [0.236, 0.915, 0.05], [0.224, 0.872, 0.074], 0.0125, 0.0095), 0.014); return smin(d, cap(a, y, z, [0.224, 0.872, 0.074], [0.219, 0.84, 0.077], 0.0095, 0.0075), 0.005); };
const skull = (x, y, z) => { const a = Math.abs(x); let d = ell(x, y, z, [0, 1.732, -0.01], [0.073, 0.098, 0.092]); d = smin(d, ell(x, y, z, [0, 1.668, 0.018], [0.053, 0.062, 0.062]), 0.045); d = smin(d, ell(a, y, z, [0.036, 1.69, 0.05], [0.026, 0.024, 0.024]), 0.03); d = smin(d, cap(a, y, z, [0, 1.744, 0.079], [0.036, 1.742, 0.068], 0.012, 0.01), 0.018); d = smax(d, -ell(a, y, z, [0.031, 1.722, 0.096], [0.024, 0.016, 0.022]), 0.016); d = smin(d, ell(a, y, z, [0.031, 1.719, 0.066], [0.018, 0.012, 0.014]), 0.008); d = smin(d, cap(x, y, z, [0, 1.735, 0.08], [0, 1.694, 0.101], 0.0065, 0.0105), 0.014); d = smin(d, ell(a, y, z, [0.011, 1.69, 0.088], [0.009, 0.007, 0.01]), 0.007); d = smin(d, cap(a, y, z, [0, 1.6575, 0.0845], [0.019, 1.6555, 0.076], 0.0055, 0.0035), 0.006); d = smin(d, cap(a, y, z, [0, 1.6465, 0.082], [0.015, 1.6475, 0.0755], 0.0065, 0.004), 0.006); d = smin(d, ell(x, y, z, [0, 1.622, 0.06], [0.022, 0.018, 0.02]), 0.02); d = smin(d, ell(a, y, z, [0.075, 1.705, -0.012], [0.009, 0.028, 0.017]), 0.01); return d; }, throat = (x, y, z) => cap(x, y, z, [0, 1.556, 0.0], [0, 1.65, -0.012], 0.045, 0.044), head = (x, y, z) => smin(skull(x, y, z), throat(x, y, z), 0.03);
// the cut goes in at the corners of the mouth and all the way back
const CUT = (x, y, z) => Math.max(y - 1.6625, 0.006 - z), brow = (x, y, z) => smin(smax(head(x, y, z), -CUT(x, y, z), 0.003), throat(x, y, z), 0.006), jaw = (x, y, z) => smax(skull(x, y, z) + 0.0012, CUT(x, y, z) + 0.0016, 0.003);

// folds for cloth: long soft creases that gather where a joint bends
const fold = (x, y, z, k = 1) => (0.0055 * Math.sin(y * 46 + Math.sin(x * 31 + z * 22) * 1.7 + vn(x * 9, y * 7, z * 9) * 7) + 0.006 * (vn(x * 14, y * 5, z * 14) - 0.5)) * k;
const WHITE = [0.92, 0.9, 0.86];
// name, volume, side (0 middle, ±1), bone, bounding box, cell size
function piece(f, s, bone, lo, hi, h, col = null) {
  const F = s ? (x, y, z) => smax(f(x, y, z), 0.0 - s * x + 0.002, 0.004) : f, g = nets(F, lo, hi, h), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), uv = new Float32Array(n * 2), p = g.attributes.position; for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; uv[i * 2] = (p.getX(i) + p.getZ(i) * 0.8) * 8.5; uv[i * 2 + 1] = p.getY(i) * 8.5; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i)) : col || [1, 1, 1]; c.set(q, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function bodyParts(L, only = null) {
  const h = L ? 0.034 : 0.019, hf = L ? 0.014 : 0.0072, out = [], sb = (s, a, b, y0, y1, z0, z1) => [[s > 0 ? a : -b, y0, z0], [s > 0 ? b : -a, y1, z1]], w = (n) => !only || only.includes(n);
  if (w('torso')) out.push(piece((x, y, z) => smax(torso(x, y, z), 1.089 - y, 0.004), 0, B.spine, [-0.25, 1.06, -0.15], [0.25, 1.62, 0.15], h)); if (w('hips')) out.push(piece((x, y, z) => smax(hips(x, y, z), y - 1.083, 0.004), 0, B.root, [-0.2, 0.8, -0.16], [0.2, 1.12, 0.15], h)); if (w('head')) out.push(piece(brow, 0, B.head, [-0.105, 1.5, -0.13], [0.105, 1.85, 0.135], hf), piece(jaw, 0, B.jaw, [-0.085, 1.575, -0.01], [0.085, 1.685, 0.115], hf * 0.8));
  for (const s of [-1, 1]) { const q = s < 0 ? 'L' : 'R'; if (w('thigh')) out.push(piece(thigh, s, B['h' + q], ...sb(s, -0.02, 0.21, 0.44, 1.03, -0.13, 0.13), h)); if (w('shin')) out.push(piece(shin, s, B['k' + q], ...sb(s, 0.02, 0.19, -0.03, 0.58, -0.12, 0.21), h * 0.85)); if (w('upper')) out.push(piece(upper, s, B['s' + q], ...sb(s, 0.12, 0.3, 1.14, 1.54, -0.09, 0.09), h * 0.9)); if (w('fore')) out.push(piece(fore, s, B['e' + q], ...sb(s, 0.17, 0.3, 0.91, 1.26, -0.07, 0.08), h * 0.8)); if (w('hand')) out.push(piece(hand, s, B['w' + q], ...sb(s, 0.17, 0.29, 0.75, 1.0, -0.05, 0.11), hf)); }
  return out;
}
// ---- clothes. Each garment is a list of volumes on their bones.
const box = (s, a, b, y0, y1, z0, z1) => [[s > 0 ? a : -b, y0, z0], [s > 0 ? b : -a, y1, z1]];
function sleeves(L, t, col, { short = false, cuff = null, k = 1 } = {}) {
  const h = L ? 0.036 : 0.019, out = []; for (const s of [-1, 1]) { const q = s < 0 ? 'L' : 'R'; out.push(piece((x, y, z) => smax(upper(x, y, z) - t - fold(x, y, z, k), (short ? 1.3 : 1.12) - y, 0.01), s, B['s' + q], ...box(s, 0.1, 0.33, 1.1, 1.58, -0.12, 0.12), h, col)); if (!short) out.push(piece((x, y, z) => smax(fore(x, y, z) - t * 0.9 - (cuff && y < 1.012 ? 0.012 : 0) - fold(x, y, z, k * 0.8), 0.968 - y, 0.008), s, B['e' + q], ...box(s, 0.13, 0.33, 0.94, 1.3, -0.11, 0.12), h, cuff ? (x, y) => (y < 1.014 ? cuff : typeof col === 'function' ? col(x, y) : col) : col)); } return out;
}
function top(L, t, col, { hem = 0.9, k = 1, neck = 1.545, belly = 0, open = false } = {}) {
  const h = L ? 0.036 : 0.019, B0 = (x, y, z) => { let d = torso(x, y, z); if (belly) d = smin(d, ell(x, y, z, [0, 1.14, 0.05], [0.15 + belly, 0.17, 0.11 + belly]), 0.09); return d - t - fold(x, y, z, k); }, H0 = (x, y, z) => { let d = hips(x, y, z); if (belly) d = smin(d, ell(x, y, z, [0, 1.1, 0.05], [0.15 + belly, 0.17, 0.11 + belly]), 0.09); return d - t * 1.15 - fold(x, y, z, k); };
  const cut = (d, x, y, z) => (open ? smax(d, -cap(x, y, z, [0, 1.6, 0.12], [0, 1.28, 0.16], 0.075, 0.012), 0.006) : d);
  return [piece((x, y, z) => cut(smax(smax(B0(x, y, z), y - neck, 0.01), 1.07 - y, 0.004), x, y, z), 0, B.spine, [-0.3, 1.04, -0.2], [0.3, 1.6, 0.27], h, col), piece((x, y, z) => smax(smax(H0(x, y, z), y - 1.105, 0.004), hem - y, 0.01), 0, B.root, [-0.28, hem - 0.03, -0.22], [0.28, 1.14, 0.27], h, col)];
}
function trousers(L, t, col) { const h = L ? 0.036 : 0.02, out = [piece((x, y, z) => smax(hips(x, y, z) - t - fold(x, y, z, 0.7), y - 1.06, 0.006), 0, B.root, [-0.22, 0.8, -0.18], [0.22, 1.09, 0.17], h, col)]; for (const s of [-1, 1]) { const q = s < 0 ? 'L' : 'R'; out.push(piece((x, y, z) => thigh(x, y, z) - t - fold(x, y, z, 0.9), s, B['h' + q], ...box(s, -0.02, 0.24, 0.42, 1.05, -0.16, 0.16), h, col)); out.push(piece((x, y, z) => { const a = Math.abs(x); return smax(smin(shin(x, y, z), cap(a, y, z, [0.096, 0.5, 0], [0.1, 0.09, -0.012], 0.052, 0.058), 0.02) - t - fold(x, y, z, 1.1), 0.055 - y, 0.01); }, s, B['k' + q], ...box(s, -0.0, 0.22, 0.02, 0.6, -0.14, 0.14), h, col)); } return out; }
function shoes(col) { const out = []; for (const s of [-1, 1]) { const q = s < 0 ? 'L' : 'R'; out.push(piece((x, y, z) => { const a = Math.abs(x); let d = cap(a, y, z, [0.099, 0.05, -0.035], [0.114, 0.034, 0.16], 0.046, 0.034); d = smin(d, cap(a, y, z, [0.099, 0.1, -0.02], [0.099, 0.06, -0.02], 0.043, 0.045), 0.03); return smax(smax(d, 0.004 - y, 0.004), y - 0.12, 0.006); }, s, B['k' + q], ...box(s, 0.03, 0.2, -0.01, 0.15, -0.11, 0.22), 0.012, col)); } return out; }
function skirt(col, y0 = 0.56, flare = 0.2) { // hangs from the hips
  const A = 60, R = 26, pos = [], idx = [], c = [], uv = [], n = [], si = [], sw = []; for (let j = 0; j <= R; j++) { const v = j / R, y = 1.1 + (y0 - 1.1) * v; for (let i = 0; i <= A; i++) { const a = (i / A) * PI * 2, w = 1 + 0.09 * Math.sin(a * 11 + 0.8) * v + 0.05 * Math.sin(a * 23) * v, hp = Math.min(1, (1.1 - y) / 0.11), rx = (0.132 + 0.056 * hp + flare * v * v) * w, rz = (0.098 + 0.06 * hp + flare * v * v) * w; pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz); uv.push((i / A) * 11, y * 8.5); const q = typeof col === 'function' ? col(0, y) : col; c.push(...q); si.push(B.root, 0, 0, 0); sw.push(1, 0, 0, 0); } } for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i; idx.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); void n; return g;
}
const wig = (L, col) => piece((x, y, z) => { let d = ell(x, y, z, [0, 1.738, -0.016], [0.086, 0.102, 0.1]); d = smin(d, ell(x, y, z, [0, 1.65, -0.055], [0.085, 0.09, 0.055]), 0.05); d -= 0.004 * Math.sin(Math.atan2(x, z) * 34 + y * 14) + 0.004 * vn(x * 60, y * 9, z * 60); return smax(smax(d, -ell(x, y, z, [0, 1.66, 0.1], [0.068, 0.118, 0.09]), 0.012), 1.575 - y, 0.012); }, 0, B.head, [-0.12, 1.55, -0.15], [0.12, 1.87, 0.13], L ? 0.018 : 0.0095, col);
const OUTFIT = {
  bare: () => [], black: () => [],
  suit: (L) => { const c = [0.035, 0.04, 0.055]; return [...top(L, 0.011, WHITE, { hem: 0.96, neck: 1.565, k: 0.5 }), ...top(L, 0.021, c, { hem: 0.84, open: true, neck: 1.55 }), ...sleeves(L, 0.017, c), ...trousers(L, 0.013, c), ...shoes([0.02, 0.016, 0.014]), piece((x, y, z) => { const d = cap(x, y, z, [0, 1.52, 0.082], [0, 1.2, 0.118], 0.014, 0.026); return smax(d, Math.abs(z - 0.066 - (1.56 - y) * 0.13) - 0.034, 0.004); }, 0, B.spine, [-0.05, 1.12, 0.03], [0.05, 1.56, 0.17], 0.009, [0.38, 0.03, 0.04])]; },
  dress: (L) => { const c = [0.42, 0.02, 0.035]; return [...top(L, 0.009, c, { hem: 1.0, neck: 1.475, k: 0.6 }), ...sleeves(L, 0.01, c, { short: true, k: 0.4 }), skirt(c, 0.52, 0.15), ...shoes([0.25, 0.01, 0.02]), wig(L, [0.05, 0.025, 0.014])]; },
  sweater: (L) => { const g = [0.05, 0.2, 0.09], r = [0.5, 0.05, 0.05], c = (x, y) => { const v = (y * 11) % 1; return v < 0.18 ? WHITE : v < 0.34 && Math.sin((x || 0) * 170) > 0 ? WHITE : v > 0.8 ? r : g; }; return [...top(L, 0.019, c, { hem: 0.9, neck: 1.565, k: 0.8 }), ...sleeves(L, 0.017, g, { cuff: r }), ...trousers(L, 0.012, [0.09, 0.11, 0.18]), ...shoes([0.16, 0.09, 0.05])]; },
  coat: (L) => { const c = [0.2, 0.125, 0.065]; return [...top(L, 0.027, c, { hem: 0.9, neck: 1.56 }), ...sleeves(L, 0.022, c), skirt(c, 0.5, 0.05), ...trousers(L, 0.012, [0.06, 0.055, 0.05]), ...shoes([0.03, 0.022, 0.018]), piece((x, y, z) => { const r = Math.hypot(x, z + 0.0) - 0.076, d = Math.hypot(r, (y - 1.545 - z * 0.12) * 0.8) - 0.03; return smin(d, cap(x, y, z, [0.045, 1.52, 0.1], [0.06, 1.18, 0.135], 0.03, 0.036), 0.02) - 0.004 * Math.sin(y * 120 + x * 60); }, 0, B.spine, [-0.13, 1.12, -0.13], [0.13, 1.62, 0.2], 0.012, (x, y) => (Math.sin(y * 70) > 0.55 ? WHITE : [0.33, 0.03, 0.05]))]; },
  gown: (L) => { const c = [0.02, 0.075, 0.085]; return [...top(L, 0.008, c, { hem: 1.0, neck: 1.44, k: 0.5 }), skirt(c, 0.03, 0.12), wig(L, [0.5, 0.36, 0.16])]; },
  santa: (L) => { const r = [0.5, 0.018, 0.022], w = [0.95, 0.94, 0.92], belt = [0.018, 0.015, 0.014], c = (x, y, z) => (y > 1.02 && y < 1.09 ? (Math.abs(x) < 0.045 && z > 0.1 ? [0.75, 0.52, 0.12] : belt) : Math.abs(x) < 0.028 && z > 0.05 ? w : y < 0.86 ? w : r);
    return [...top(L, 0.024, c, { hem: 0.8, neck: 1.57, belly: 0.045 }), ...sleeves(L, 0.026, r, { cuff: w }), ...trousers(L, 0.018, r), ...shoes(belt),
      piece((x, y, z) => { let d = ell(x, y, z, [0, 1.63, 0.06], [0.07, 0.075, 0.05]); d = smin(d, ell(x, y, z, [0, 1.52, 0.115], [0.075, 0.11, 0.045]), 0.05); d = smin(d, cap(Math.abs(x), y, z, [0, 1.672, 0.1], [0.05, 1.655, 0.085], 0.013, 0.008), 0.012); return d - 0.012 * vn(x * 46, y * 20, z * 46) - 0.003 * Math.sin(x * 150 + y * 40); }, 0, B.head, [-0.12, 1.38, -0.01], [0.12, 1.76, 0.2], L ? 0.018 : 0.0105, w),
      piece((x, y, z) => { const rim = Math.hypot(Math.hypot(x / 0.083, (z + 0.014) / 0.1) - 1, (y - 1.785) / 0.085) * 0.085 - 0.022, up = cap(x, y, z, [0, 1.8, -0.02], [0.03, 1.92, -0.06], 0.078, 0.04), fl = cap(x, y, z, [0.03, 1.92, -0.06], [0.11, 1.86, -0.12], 0.04, 0.02), pom = Math.hypot(x - 0.12, y - 1.83, z + 0.125) - 0.03; return Math.min(smin(smin(up, fl, 0.03), rim - 0.004 * vn(x * 60, y * 60, z * 60), 0.006), pom); }, 0, B.head, [-0.13, 1.74, -0.18], [0.18, 2.0, 0.13], L ? 0.018 : 0.0115, (x, y, z) => (y < 1.812 || Math.hypot(x - 0.12, y - 1.83, z + 0.125) < 0.036 ? w : r))]; },
};
// what the clothes hide needn't be built
const HIDE = { suit: ['head', 'hand'], sweater: ['head', 'hand'], coat: ['head', 'hand', 'shin'], santa: ['head', 'hand'], dress: null, gown: null, bare: null, black: null };
const CACHE = new Map();
function geometry(kind, L) {
  const key = kind + (L ? '-' : ''); if (CACHE.has(key)) return CACHE.get(key); const skin = mergeGeometries(bodyParts(L, HIDE[kind])), cl = OUTFIT[kind](L).map((g) => { g.deleteAttribute; return g; }); let g = skin; if (cl.length) g = mergeGeometries([skin, mergeGeometries(cl)], true); else g.addGroup(0, skin.index.count, 0); g.computeBoundingSphere(); g.boundingSphere.radius = 1.6; g.boundingSphere.center.set(0, 1, 0); CACHE.set(key, g); return g;
}
// a head and shoulders-less neck on a stand, wearing hair (the wig shop)
export function bustGeometry(col, L) { const h = piece(head, 0, 0, [-0.105, 1.5, -0.13], [0.105, 1.85, 0.135], L ? 0.02 : 0.0135), w = wig(true, col), g = mergeGeometries([h, w], true); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.translate(0, -1.545, 0); g.computeBoundingSphere(); return g; }
export const dropMannequinCache = () => { for (const g of CACHE.values()) g.dispose(); CACHE.clear(); };

// ------------------------------------------------------------------ poses: rotations per joint, in radians
// shoulders/hips: −x swings forward; elbows bend with −x, knees with +x
export const POSES = {
  stand: { sL: [0.05, 0, -0.1], sR: [0.02, 0, 0.12], eL: [-0.2, 0, 0], eR: [-0.28, 0, 0], hL: [0, 0, -0.03], hR: [-0.06, 0, 0.05], kR: [0.1, 0, 0], head: [0, 0.25, 0] },
  hip: { sR: [0.35, 0, 0.75], eR: [-0.4, 0, -1.5], sL: [0.05, 0, -0.12], eL: [-0.35, 0, 0], hL: [-0.12, 0, -0.06], kL: [0.2, 0, 0], spine: [0, 0.1, 0.05], head: [0.05, -0.4, 0.05] },
  model: { sR: [-0.5, 0, 0.35], eR: [-1.3, 0.3, 0], wR: [0.4, 0, 0.3], sL: [0.25, 0, -0.35], eL: [-0.15, 0, 0], hR: [-0.25, 0, 0.04], kR: [0.35, 0, 0], hL: [0.12, 0, 0], head: [-0.08, 0.5, 0.08] },
  wave: { sR: [-0.4, 0, 2.3], eR: [-0.7, 0, 0.2], sL: [0.05, 0, -0.14], eL: [-0.3, 0, 0], head: [0, -0.2, -0.12] },
  shop: { sR: [-0.45, 0, 0.15], eR: [-1.1, 0, -0.1], sL: [-0.25, 0, -0.12], eL: [-1.2, 0.2, 0], head: [0.3, 0.1, 0] },
  sit: { dy: -0.44, hL: [-1.5, 0, -0.08], hR: [-1.5, 0, 0.08], kL: [1.5, 0, 0], kR: [1.5, 0, 0], sL: [-0.35, 0, -0.18], sR: [-0.35, 0, 0.18], eL: [-1.05, 0.2, 0], eR: [-1.05, -0.2, 0], head: [0.06, 0.05, 0] },
  give: { dy: -0.44, hL: [-1.5, 0, -0.08], hR: [-1.5, 0, 0.08], kL: [1.5, 0, 0], kR: [1.5, 0, 0], sL: [-0.35, 0, -0.18], eL: [-1.05, 0.2, 0], sR: [-0.95, 0, 0.05], eR: [-0.45, 0, 0], wR: [-0.2, 0, 1.2], head: [0.05, 0.1, 0] },
  // ---- the ones they strike while you aren't looking
  step: { hL: [-0.4, 0, -0.03], kL: [0.3, 0, 0], hR: [0.3, 0, 0.03], kR: [0.35, 0, 0], sL: [0.35, 0, -0.12], eL: [-0.3, 0, 0], sR: [-0.4, 0, 0.12], eR: [-0.45, 0, 0], head: [0.05, 0, 0.12], dy: -0.03 },
  step2: { hR: [-0.45, 0, 0.03], kR: [0.35, 0, 0], hL: [0.32, 0, -0.03], kL: [0.4, 0, 0], sR: [0.3, 0, 0.12], eR: [-0.35, 0, 0], sL: [-0.6, 0, -0.15], eL: [-0.6, 0, 0], head: [0, 0, -0.2], dy: -0.035 },
  reach: { hL: [-0.45, 0, -0.03], kL: [0.35, 0, 0], hR: [0.35, 0, 0.03], kR: [0.4, 0, 0], sR: [-1.35, 0, 0.05], eR: [-0.25, 0, 0], wR: [-0.35, 0, 0], sL: [0.2, 0, -0.2], eL: [-0.5, 0, 0], spine: [0.16, 0.12, 0], head: [-0.1, 0, 0.3], dy: -0.045 },
  reach2: { hR: [-0.5, 0, 0.03], kR: [0.45, 0, 0], hL: [0.35, 0, -0.03], kL: [0.35, 0, 0], sR: [-1.25, 0, 0.12], eR: [-0.45, 0, 0], wR: [-0.5, 0, 0], sL: [-1.45, 0, -0.1], eL: [-0.2, 0, 0], wL: [-0.4, 0, 0], spine: [0.24, 0, 0.05], head: [-0.2, 0, -0.35], dy: -0.055 },
  grab: { hL: [-0.3, 0, -0.05], kL: [0.35, 0, 0], hR: [0.25, 0, 0.05], kR: [0.25, 0, 0], sR: [-1.5, 0, 0.3], eR: [-0.55, 0, -0.35], wR: [-0.6, 0, 0], sL: [-1.5, 0, -0.3], eL: [-0.55, 0, 0.35], wL: [-0.6, 0, 0], spine: [0.2, 0, 0], head: [-0.15, 0, 0.42], dy: -0.03 },
  lean: { spine: [0.12, 0, 0.42], head: [-0.05, 0.1, 0.5], sL: [0.1, 0, -0.35], sR: [-0.05, 0, 0.05], eL: [-0.1, 0, 0], eR: [-0.1, 0, 0], hL: [0.05, 0, -0.08], hR: [0, 0, 0.02] },
};
const JOINTS = Object.keys(B), ZERO = [0, 0, 0];
// what they have been given: eyes and top teeth in the head's space, bottom teeth and a tongue in the jaw's
let BITS = null;
function bits(L) {
  if (BITS) return BITS; const y = -1.555, up = [], lo = [];
  for (const s of [-1, 1]) up.push(move([eyeball(0.0145, { iris: s < 0 ? 0x5b7078 : 0x4c3a22, pupil: 0.15, blood: 1, seg: L ? 10 : 18 }), socket(0.0145, raw(0.55), 0.74)], s * 0.031, 1.7215 + y, 0.0665, 0.04, s * 0.06, 0));
  up.push(teeth({ n: 12, rx: 0.036, rz: 0.05, arc: 2.5, w: 0.0088, len: 0.0165, seed: 5, gum: 0.0052, jit: 0.3, y: 0 }).map((g) => move(g, 0, 1.6625 + y, 0.02))); up.push(tint(move(new THREE.SphereGeometry(1, 16, 10), 0, 1.655 + y, 0.012, 0, 0, 0, [0.04, 0.034, 0.036]), (a, b, c) => raw(0.08 + 0.5 * Math.max(0, (c - 0.01) * 22))(a, b, c)));
  const J = -1.672; lo.push(teeth({ n: 12, rx: 0.034, rz: 0.048, arc: 2.5, up: true, w: 0.0082, len: 0.0145, seed: 6, gum: 0.0052, jit: 0.35, gaps: 0.1 }).map((g) => move(g, 0, 1.6585 + J, 0.0225))); const t = new THREE.SphereGeometry(1, 14, 10), p = t.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - 0.35 * Math.exp(-((p.getX(i) / 0.25) ** 2)))); move(t, 0, 1.6525 + J, 0.034, -0.1, 0, 0, [0.02, 0.009, 0.034]); lo.push(tint(t, raw(1.3)));
  lo.push(sinew({ n: 6, seed: 9, r: 0.0011, sag: 0.006, col: [0.3, 0.2, 0.16], a: (k) => V3(0.034 * (k < 0.5 ? -1 : 1), 1.665 + J, 0.012 + 0.03 * (k * 2 % 1)), b: (k) => V3(0.034 * (k < 0.5 ? -1 : 1), 1.65 + J, 0.012 + 0.03 * (k * 2 % 1)) }));
  return (BITS = { up: fuse(up), lo: fuse(lo) });
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export class Mannequin {
  constructor(M, kind = 'bare', { scale = 1, lite = false } = {}) {
    this.kind = kind; this.root = new THREE.Group(); this.root.scale.setScalar(scale); const bones = (this.bones = PIV.map((p, i) => { const b = new THREE.Bone(), q = PAR[i] < 0 ? ZERO : PIV[PAR[i]]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); b.rotation.order = 'YXZ'; b.name = JOINTS[i]; return b; })); PAR.forEach((p, i) => { if (p >= 0) bones[p].add(bones[i]); });
    const g = geometry(kind, lite), skin = kind === 'black' ? M.dummyBlack : M.dummy; this.mesh = new THREE.SkinnedMesh(g, g.groups.length > 1 ? [skin, M.cloth] : skin); this.mesh.add(bones[0]); this.root.add(this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5); this.hi = g; this.lo = lite ? g : geometry(kind, true); this.far = false; this.head = bones[B.head]; this.jaw = bones[B.jaw]; const G = bits(lite); this.gore = [flesh(G.up), flesh(G.lo)]; this.gore[0].castShadow = this.gore[1].castShadow = false; this.head.add(this.gore[0]); this.jaw.add(this.gore[1]); this.mouth = 0; this.cur = {}; this.set('stand');
  }
  // a coarser body once it is far enough away that nobody could tell
  // how far the jaw has dropped. Nobody ever sees it move
  gape(k) { this.mouth = k; this.jaw.rotation.x = 1.0 * k; this.jaw.position.y = PIV[B.jaw][1] - PIV[B.head][1] - 0.02 * k; }
  lod(dist) { for (const g of this.gore) g.visible = dist < 11; const far = dist > (this.far ? 6.5 : 7.5); if (far !== this.far) { this.far = far; this.mesh.geometry = far ? this.lo : this.hi; } }
  set(name) { this.blend(name, name, 1); this.name = name; }
  // k: 0 = pose a … 1 = pose b
  blend(a, b, k) { const gp = this.mouth; const P = POSES[a] || POSES.stand, Q = POSES[b] || POSES.stand; JOINTS.forEach((j, i) => { const p = P[j] || ZERO, q = Q[j] || ZERO; this.bones[i].rotation.set(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k); }); this.bones[0].position.y = PIV[0][1] + (P.dy || 0) + ((Q.dy || 0) - (P.dy || 0)) * k; this.gape(gp); }
  // turn only the head towards a world position (as far as a neck goes)
  lookAt(x, z, max = 1.35) { const a = Math.atan2(x - this.root.position.x, z - this.root.position.z) - this.root.rotation.y; this.head.rotation.y = Math.max(-max, Math.min(max, Math.atan2(Math.sin(a), Math.cos(a)))); }
  face(v) { this.root.updateMatrixWorld(true); return this.head.localToWorld(v.set(0, 0.155, 0.09)); }
}
