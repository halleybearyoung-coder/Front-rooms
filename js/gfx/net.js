// Cloth on a net of bones with nothing in them, so many across and so many down. Every bit of the cloth goes with the four nearest, and each of those knows
// which way the net runs at that spot, so the cloth can be pulled into any shape at all and there is nowhere for it to come apart.
import * as THREE from 'three';
export class Net {
  // at(i, j): where a knot is when nothing is happening. loop: the last column is next to the first, like a skirt
  constructor(cols, rows, at, { loop = false, tag = 'k' } = {}) {
    this.C = cols; this.R = rows; this.loop = loop; this.names = []; this.rest = new Float64Array(cols * rows * 3); this.undo = []; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { this.rest.set(at(i, j), this.id(i, j) * 3); this.names.push(`${tag}${i}_${j}`); } for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) this.undo.push(inverse(this.run(this.rest, i, j, [])));
  }
  id(i, j) { return i * this.R + j; }
  at(k) { return [...this.rest.slice(k * 3, k * 3 + 3)]; }
  // the bones, for a list of joints. They hang from nothing: whoever moves them says where they are
  joints(J) { this.names.forEach((n, k) => { J[n] = [null, this.at(k)]; }); }
  // what a spot hangs from: u columns across, v rows down
  share(u, v) { const { C, R, loop } = this, i = loop ? ((Math.floor(u) % C) + C) % C : Math.max(0, Math.min(C - 2, Math.floor(u))), j = Math.max(0, Math.min(R - 2, Math.floor(v))), x = soft(loop ? u - Math.floor(u) : u - i), y = soft(v - j), i2 = (i + 1) % C; return [[this.id(i, j), (1 - x) * (1 - y)], [this.id(i2, j), x * (1 - y)], [this.id(i, j + 1), (1 - x) * y], [this.id(i2, j + 1), x * y]]; }
  // which way it runs across, down and out at one knot: nine numbers, a column each
  run(P, i, j, o) {
    const { C, R, loop } = this, g = (a, b, c) => P[this.id(loop ? (a + C) % C : a, b) * 3 + c]; for (let c = 0; c < 3; c++) { o[c] = loop || (i > 0 && i < C - 1) ? (g(i + 1, j, c) - g(i - 1, j, c)) / 2 : i === 0 ? (4 * g(1, j, c) - 3 * g(0, j, c) - g(2, j, c)) / 2 : (3 * g(i, j, c) - 4 * g(i - 1, j, c) + g(i - 2, j, c)) / 2; o[3 + c] = j === 0 ? g(i, 1, c) - g(i, 0, c) : j === R - 1 ? g(i, j, c) - g(i, j - 1, c) : (g(i, j + 1, c) - g(i, j - 1, c)) / 2; }
    const x = o[1] * o[5] - o[2] * o[4], y = o[2] * o[3] - o[0] * o[5], z = o[0] * o[4] - o[1] * o[3], l = Math.hypot(x, y, z) || 1; o[6] = x / l; o[7] = y / l; o[8] = z / l; return o;
  }
  // put it where P says. flat: how much of the depth of its folds is left
  write(bones, P, flat = 1) { for (let i = 0; i < this.C; i++) for (let j = 0; j < this.R; j++) { const n = this.id(i, j), U = this.undo[n], D = this.run(P, i, j, TMP), g = (r, c) => D[r] * U[c * 3] + D[3 + r] * U[c * 3 + 1] + D[6 + r] * U[c * 3 + 2] * flat, b = bones[n]; b.matrixAutoUpdate = false; b.matrix.set(g(0, 0), g(0, 1), g(0, 2), P[n * 3], g(1, 0), g(1, 1), g(1, 2), P[n * 3 + 1], g(2, 0), g(2, 1), g(2, 2), P[n * 3 + 2], 0, 0, 0, 1); b.matrixWorldNeedsUpdate = true; } }
  // where a spot on the cloth has got to
  on(bones, p, share, o) { const Q = this.rest; o.set(0, 0, 0); for (const [n, w] of share) { const m = bones[n].matrix.elements, x = p.x - Q[n * 3], y = p.y - Q[n * 3 + 1], z = p.z - Q[n * 3 + 2]; o.x += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); o.y += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); o.z += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); } return o; }
}
const TMP = [], soft = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const inverse = (m) => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = 1 / (a * A + b * B + c * C); return [A * D, (c * h - b * i) * D, (b * f - c * e) * D, B * D, (a * i - c * g) * D, (c * d - a * f) * D, C * D, (b * g - a * h) * D, (a * e - b * d) * D]; };
// Something that hangs all the way round a pair of legs: a skirt, a coat, a dressing gown. It hangs from the hips, whatever is underneath pushes it
// out, and below that it falls straight. angles: the way each column faces. at(a, y): how far out the cloth is that way. base: where the hips are
export class Skirt {
  constructor({ angles, rows, loop = true, base, at, tag = 'sk' }) { this.A = angles; this.Y = rows; this.loop = loop; this.base = base; this.net = new Net(angles.length, rows.length, (i, j) => { const r = at(angles[i], rows[j]); return [base[0] + Math.sin(angles[i]) * r, rows[j], base[2] + Math.cos(angles[i]) * r]; }, { loop, tag }); this.names = this.net.names; }
  joints(J) { this.net.joints(J); }
  // what a spot on it hangs from
  share(x, y, z) { const { A, Y, loop } = this, n = A.length, W = Math.PI * 2; let a = Math.atan2(x - this.base[0], z - this.base[2]), u, j = 0; if (loop) { const s = W / n; u = (((a - A[0]) % W) + W) % W / s; } else { const g = (W - A[n - 1] + A[0]) / 2; a = A[0] - g + ((((a - A[0] + g) % W) + W) % W); u = ((a - A[0]) / (A[n - 1] - A[0])) * (n - 1); } while (j < Y.length - 2 && y < Y[j + 1]) j++; return this.net.share(u, j + (Y[j] - y) / (Y[j] - Y[j + 1])).filter((q) => q[1] > 0).map(([k, w]) => [this.names[k], w]); }
  // how far out it is just now, that way and that high up
  wide(o, a, y) { const { A, Y, base, net } = this, n = A.length, W = Math.PI * 2, u = ((((a - A[0]) % W) + W) % W) / (W / n), i = Math.floor(u) % n, k = u - Math.floor(u); let j = 0; y += base[1]; while (j < Y.length - 2 && y < Y[j + 1]) j++; const v = Math.max(0, Math.min(1, (Y[j] - y) / (Y[j] - Y[j + 1]))), g = (c) => o.R[net.id(c, j)] * (1 - v) + o.R[net.id(c, j + 1)] * v; return g(i) * (1 - k) + g((i + 1) % n) * k; }
  // legs: [[bone, bone, radius, radius, [x, y, z] off the end of the last one], …]. follow(x, y, z): which bones it goes with when he sits down
  wear(B, J, legs, follow) { const n = this.net; return { K: n.names.map((q) => B[q]), P: new Float64Array(n.rest.length), R: new Float64Array(n.names.length), L: Array.from({ length: legs.length * 6 }, () => new THREE.Vector4()), legs: legs.map(([a, b, r, q, o]) => [B[a], B[b], r, q, o]), F: follow ? n.names.map((_, k) => { const p = n.at(k), f = follow(...p), t = f.reduce((q, e) => q + e[1], 0); return f.map(([b, w]) => [B[b], w / t, new THREE.Vector3(p[0] - J[b][1][0], p[1] - J[b][1][1], p[2] - J[b][1][2])]); }) : null }; }
  // hip: the bone it hangs from. sit: 0 standing … 1 it lies on the lap. sway(i, j): how much further out it is just now. slack: how near a leg has to be, up or down
  drape(o, root, hip, { sit = 0, sway = null, slack = 0.1, gap = 0.02 } = {}) {
    const { A, Y, base, net } = this, n = A.length, m = Y.length, { P, R, L } = o; M1.copy(hip.matrixWorld).invert(); let q = 0; for (const [a, b, r0, r1, off] of o.legs) { V1.setFromMatrixPosition(a.matrixWorld).applyMatrix4(M1); if (off) V2.set(...off).applyMatrix4(b.matrixWorld); else V2.setFromMatrixPosition(b.matrixWorld); V2.applyMatrix4(M1); for (let i = 0; i < 6; i++) { const k = i / 5, e = L[q++]; e.set(V1.x + (V2.x - V1.x) * k, V1.y + (V2.y - V1.y) * k, V1.z + (V2.z - V1.z) * k, r0 + (r1 - r0) * k + gap); } }
    for (let i = 0; i < n; i++) { const dx = Math.sin(A[i]), dz = Math.cos(A[i]); for (let j = 0; j < m; j++) { const id = net.id(i, j), k = id * 3, r0 = Math.hypot(net.rest[k] - base[0], net.rest[k + 2] - base[2]), y = Y[j] - base[1]; let r = r0 * (1 + (sway && j ? sway(i, j) : 0)); if (j) { for (const p of L) { const s = Math.abs(p.x * dz - p.z * dx) - 0.05, h = p.x * dx + p.z * dz; if (h < 0 || s > p.w) continue; r = Math.max(r, h + (s > 0 ? Math.sqrt(p.w * p.w - s * s) : p.w) - Math.max(0, Math.abs(p.y - y) - slack) * 0.9); } if (j > 1) r = Math.max(r, R[net.id(i, j - 1)] * 0.965); } R[id] = r; } }
    M2.copy(root.matrixWorld).invert().multiply(hip.matrixWorld); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const id = net.id(i, j), k = id * 3, l = this.loop ? (i + n - 1) % n : Math.max(0, i - 1), g = this.loop ? (i + 1) % n : Math.min(n - 1, i + 1), r = j ? Math.max(R[id], 0.487 * (R[net.id(l, j)] + R[net.id(g, j)])) : R[id]; V1.set(Math.sin(A[i]) * r, Y[j] - base[1], Math.cos(A[i]) * r);
      if (sit > 0 && o.F) { V3.set(0, 0, 0); for (const [b, w, p] of o.F[id]) V3.addScaledVector(V2.copy(p).applyMatrix4(b.matrixWorld).applyMatrix4(M1), w); if (j) for (const p of L) { V2.set(V3.x - p.x, V3.y - p.y, V3.z - p.z); const d = V2.length(); if (d < p.w && d > 1e-4) V3.addScaledVector(V2, p.w / d - 1); } V1.lerp(V3, sit); }
      V1.applyMatrix4(M2); P[k] = V1.x; P[k + 1] = V1.y; P[k + 2] = V1.z;
    }
    net.write(o.K, P);
  }
}
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
