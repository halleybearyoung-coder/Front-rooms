// Hands. Each one is a single solid thing from the wrist to the ends of the fingers: long bones in the palm, knuckles, three joints to a finger, the
// skin between them, and claws that grow out of the tips. They used to be a ball with five tubes stuck to it, and it showed.
import * as THREE from 'three';
import { skin, tube, smin, cap, ell } from './rig.js';
import { tint, dead, rgb } from './flesh.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const LONG = [0.92, 1.06, 1, 0.8, 0.72], BONES = [0.42, 0.32, 0.26];

// Where the joints are. The wrist is at the origin, the fingers point down and close towards +z. s: which side the thumb is on (1: −x, −1: +x).
// hold: how thick the thing in it is. A hand that is holding something closes on it, with the thumb over the top
function plan({ s, L, r, palm, spread, curl, n, hold }) {
  const F = [], up = hold ? held({ L, r, palm, hold }) : null;
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) - 0.5 : 0, l = L * LONG[i % 5], lean = s * k * spread * (hold ? 0.25 : 2), P = [V(s * k * palm[0] * 2, -palm[1] * (1.62 - 0.5 * k * k), -palm[2] * (0.22 - 0.7 * k * k))]; let a = 0; const c = curl * (0.8 + 0.12 * i), b = [0.45 * c, 0.8 * c, 0.6 * c];
    if (hold) { const D = hold + r * 0.95, x = clamp(-P[0].y + l * BONES[0] + up.y, 0.2 * D, l * BONES[1] * 0.95); b[0] = 0; b[1] = 2 * Math.atan(x / D); b[2] = 1.5 * Math.atan(Math.max(0.3 * D, l * BONES[1] - x) / D); }
    for (let j = 0; j < 3; j++) { a += b[j]; const m = l * BONES[j], q = P[j]; P.push(V(q.x + Math.sin(lean) * Math.cos(a) * m, q.y - Math.cos(lean) * Math.cos(a) * m, q.z + Math.sin(a) * m)); } F.push({ P, r, n: a });
  }
  if (hold) { const z = up.z + hold + r, x = -s * palm[0]; F.push({ thumb: true, r: r * 1.08, n: 0, P: [V(x * 0.8, -palm[1] * 0.5, palm[2] * 0.5), V(x * 1.22, lerp(-palm[1] * 0.5, up.y, 0.5), z * 0.62), V(x * 1.02, up.y + hold * 0.8, z + r * 1.1), V(x * 0.3, up.y - hold * 0.3, z + r * 2.35)] }); } else {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.25, 0, -s * 0.75, 'YXZ')), o = V(-s * palm[0] * 0.8, -palm[1] * 0.55, palm[2] * 0.4), P = [o]; let a = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { a += curl * 0.8 * [0.45, 0.8, 0.6][j]; y -= Math.cos(a) * L * LONG[4] * BONES[j]; z += Math.sin(a) * L * LONG[4] * BONES[j]; P.push(V(0, y, z).applyMatrix4(m).add(o)); } F.push({ thumb: true, r: r * 1.08, n: a, P });
  }
  return F;
}
const lerp = (a, b, k) => a + (b - a) * k;
// the middle of whatever it is holding: it runs from side to side across the bottom of the fingers
export const held = ({ L, r = 0.0095, palm = [0.036, 0.055, 0.017], hold }) => V(0, -palm[1] * 1.55 - L * BONES[0] + (hold + r * 0.95) * 1.7, hold + r * 0.9);

// how far a spot is from the hand. bony: 0 for something with a glove on
export function shape(F, { s = 1, r, palm, wrist = palm[0] * 0.5, bony = 1 }) {
  const w = palm[1], A = F.map((f) => f.P.map((p) => p.toArray())), kn = (k) => 1 + k * bony; return (x, y, z) => {
    let d = cap(x, y, z, [0, w * 0.3, 0], [0, -w * 0.12, 0], wrist, wrist * 0.96); d = smin(d, ell(x, y, z, [s * wrist * 0.75, w * 0.12, -wrist * 0.4], [r * 0.85, r * 1.2, r * 0.85]), r * 0.8); d = smin(d, ell(x, y, z, [0, -w * 0.86, palm[2] * 0.12], [palm[0] * 0.98, w * 0.86, palm[2] * 0.74]), r * 1.6);
    for (let i = 0; i < F.length; i++) { const P = A[i], th = F[i].thumb, R = F[i].r; d = smin(d, cap(x, y, z, th ? [P[0][0] * 0.25, -w * 0.08, palm[2] * 0.1] : [P[0][0] * 0.36, -w * 0.06, -palm[2] * 0.2], P[0], R * 0.98, R * 1.02), r * (1.25 - 0.3 * bony)); let q = ell(x, y, z, [P[0][0], P[0][1], P[0][2] - R * 0.16], [R * kn(0.22), R * kn(0.32), R * kn(0.24)]);
      for (let j = 0; j < 3; j++) { const e = R * (0.97 - 0.03 * bony - (0.05 + 0.08 * bony) * j); q = smin(q, cap(x, y, z, P[j], P[j + 1], e * (1 - 0.06 * bony), e * (j === 2 ? 0.86 - 0.2 * bony : 0.95 - 0.13 * bony)), r * 0.4); if (j) q = smin(q, ell(x, y, z, P[j], [e * kn(0.18), e * kn(0.26), e * kn(0.2)]), r * 0.5); } d = smin(d, q, r * 0.55); }
    return d;
  };
}
// a hand whose fingers work. Where its joints are, for a list of them, and what each bone of it has hold of. q: which one it is, c: where the wrist is
export const fingers = (o) => plan({ s: 1, spread: 0.05, curl: 0, n: 4, hold: 0, ...o });
export const handJoints = (J, q, c, F) => F.forEach((f, i) => { let up = 'wr' + q; ['f', 'g', 'h'].forEach((k, n) => { const p = f.P[n]; J[k + i + q] = [up, [c[0] + p.x, c[1] + p.y, c[2] + p.z]]; up = k + i + q; }); });
export const handBones = (q, c, F, r) => F.flatMap((f, i) => { const at = (p, k = 1) => [c[0] + p.x * k, c[1] + p.y * k, c[2] + p.z * k]; return [['wr' + q, at(f.P[0], 0.1), at(f.P[0]), r * 1.1], ...['f', 'g', 'h'].map((k, n) => [k + i + q, at(f.P[n]), at(f.P[n + 1]), r])]; });
export const farHand = (F, c, r, seg = 8) => F.map((q) => { const g = tube([V(c[0] + q.P[0].x * 0.2, c[1] + 0.02, c[2]), ...q.P.map((p) => V(c[0] + p.x, c[1] + p.y, c[2] + p.z))], (t) => lerp(r * 1.5, r * 0.8, t), { seg, rs: 4 }); g.userData.r = r; g.userData.only = [2]; return g; });

// lite: for slow machines. one: everything in one piece, for something that has no simpler skin for a long way off
export function hand({ s = 1, L = 0.13, r = 0.0095, palm = [0.036, 0.055, 0.017], spread = 0.16, curl = 0.45, claw = 0.022, col = dead(), nail = 0x2a1c14, n = 4, hold = 0, wrist = palm[0] * 0.5, lite = false, one = false } = {}) {
  const F = plan({ s, L, r, palm, spread, curl, n, hold }), w = palm[1], all = F.flatMap((f) => f.P), lo = [0, 1, 2].map((k) => Math.min(-wrist * 1.4, -palm[k === 2 ? 2 : 0] * (k === 1 ? 0 : 1.25), ...all.map((p) => p.getComponent(k) - r * 1.8))), hi = [0, 1, 2].map((k) => Math.max(k === 1 ? w * 0.62 : wrist * 1.4, palm[k === 2 ? 2 : 0] * (k === 1 ? 0 : 1.25), ...all.map((p) => p.getComponent(k) + r * 1.8)));
  const f = shape(F, { s, r, palm, wrist });
  // the colour was always given for one finger, measured from its own knuckle
  const off = w * 1.6, c = typeof col === 'function' ? (x, y, z) => col(x, y + off * step(0, off, -y), z) : col, out = [], add = (g, only) => { g.userData.r = r; if (!one) g.userData.only = only; out.push(tint(g, c)); return g; };
  add(skin(f, lo, hi, r * (lite ? 0.72 : 0.44)), lite ? [0, 1] : [0]); if (!lite && !one) add(skin(f, lo, hi, r * 0.78), [1]);
  if (!one) for (const q of F) add(tube([V(q.P[0].x * 0.2, w * 0.3, 0), ...q.P], (t) => lerp(q.thumb ? r : wrist * 0.95, r * 0.55, Math.min(1, t * 1.6)), { seg: 8, rs: 4 }), [2]);
  if (claw) for (const q of F) { const e = q.P[3], d = e.clone().sub(q.P[2]).normalize(), b = V(0, 0, 1).addScaledVector(d, -d.z), R = q.r * 0.6; b.addScaledVector(V(0, 1, 0), hold ? 0.6 : 0).normalize(); const at = (k, h) => e.clone().addScaledVector(d, claw * k).addScaledVector(b, claw * h), g = tube([at(-0.3, 0), at(0.35, -0.02), at(0.75, 0.06), at(1.05, 0.22)], (t) => R * (1 - t) ** 0.72 + r * 0.03, { seg: lite ? 5 : 9, rs: lite ? 5 : 8 }); g.userData.r = r; out.push(tint(g, typeof nail === 'number' ? rgb(nail) : nail)); }
  return out;
}
