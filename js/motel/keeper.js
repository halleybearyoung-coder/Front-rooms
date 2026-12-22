// The Housekeeper. Two and a third metres of grey uniform and wet apron, a towel wound where a face should be, rubber gloves.
// She faces +z. There is nothing under the towel that can see. She has been collecting ears, and she has sewn them on wherever there was
// room. When she hears you the towel splits.
import * as THREE from 'three';
import { mesh, rbox } from '../gfx/builder.js';
import { fbm } from '../gfx/textures.js';
import { fuse, tint, move, raw, dead, teeth, hair, ear, sinew, cord, finger, flesh as meat, dice, vn } from '../gfx/flesh.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
// surface of revolution with an elliptical section and a displacement function
function skin(prof, A, R, fn) {
  const pos = [], uv = [], idx = [], y0 = prof[0][0], y1 = prof[prof.length - 1][0], at = (y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0] + 1e-6) { const [a, ra, za] = prof[i - 1], [b, rb, zb] = prof[i], k = (y - a) / (b - a || 1), s = k * k * (3 - 2 * k); return [ra + (rb - ra) * s, za + (zb - za) * s]; } return [prof[prof.length - 1][1], prof[prof.length - 1][2]]; };
  for (let j = 0; j <= R; j++) { const y = y0 + ((y1 - y0) * j) / R, [rx, rz] = at(y); for (let i = 0; i <= A; i++) { const a = (i / A) * PI * 2, d = fn(a, y, i % A); pos.push(Math.sin(a) * rx * (1 + d), y, Math.cos(a) * rz * (1 + d)); uv.push((i / A) * 3, y * 2); } }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tube = (pts, r0, r1, seg = 12, rs = 12) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, rs), p = g.attributes.position, q = V(0, 0, 0); for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, q); const r = r0 + ((r1 - r0) * i) / seg; for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } } g.computeVertexNormals(); return g; };

export class Keeper {
  constructor(M, lite) {
    const A = lite ? 28 : 72, R = lite ? 24 : 64, root = (this.root = new THREE.Group()), body = (this.body = new THREE.Group()); root.add(body);
    const flesh = new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.7 }), shoe = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.3 }), add = (m, p = body) => { p.add(m); return m; };
    // ---- dress
    const folds = (a, y) => { const k = Math.max(0, 1 - y / 1.2); return k * (0.085 * Math.sin(a * 12 + y * 2.2) + 0.045 * Math.sin(a * 23 - y * 3)) + (fbm((a / (PI * 2)) * 8, y * 2 + 3, 8, 3, 5) - 0.5) * 0.09
      // the bodice hangs off her: gathers above the waist, drag lines from the shoulders
      + (y > 1.2 ? 0.05 * Math.sin(a * 15 + y * 5) * Math.exp(-(((y - 1.3) / 0.1) ** 2)) + 0.035 * Math.sin(y * 34 + Math.sin(a * 3) * 2.4) * Math.exp(-(((y - 1.55) / 0.16) ** 2)) * (0.5 + 0.5 * Math.abs(Math.sin(a))) + (fbm((a / (PI * 2)) * 14, y * 9, 14, 3, 12) - 0.5) * 0.075 : 0); };
    // years of it: wet to the knee, splashed down the front
    const soil = (g, fn) => { const q = g.attributes.position, c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const [k, r] = fn(q.getX(i), q.getY(i), q.getZ(i)); c.set([k, k * (1 - 0.35 * r), k * (1 - 0.5 * r)], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }, dirty = (m, hex) => { const c = m.clone(); c.vertexColors = true; c.color.setHex(hex); return c; };
    this.dress = add(mesh(soil(skin([[0.1, 0.36, 0.33], [0.45, 0.3, 0.28], [0.95, 0.2, 0.18], [1.24, 0.142, 0.118], [1.38, 0.16, 0.128], [1.62, 0.2, 0.135], [1.76, 0.19, 0.12], [1.86, 0.1, 0.085], [1.93, 0.062, 0.062]], A, R, folds), (x, y, z) => { const a = Math.atan2(x, z), n = fbm(a * 3 + 20, y * 4 + 9, 64, 4, 31); return [(0.42 + 0.5 * Math.min(1, Math.max(0, (y - 0.25 - n * 0.7) / 0.35))) * (0.7 + n * 0.5), 0]; }), dirty(M.uniform, 0xb4b8bc)));
    // ---- apron: skirt and bib, tied behind, stained at the front
    const ap = skin([[0.42, 0.312, 0.302], [0.95, 0.214, 0.2], [1.24, 0.15, 0.134], [1.3, 0.16, 0.142], [1.6, 0.192, 0.156], [1.66, 0.19, 0.152]], A, R, folds), p = ap.attributes.position, keep = []; const ix = ap.index.array, okV = (i) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(Math.atan2(x, z)); return z > 0 && a < (y < 1.26 ? 1.12 : 0.62); }; for (let i = 0; i < ix.length; i += 3) if (okV(ix[i]) && okV(ix[i + 1]) && okV(ix[i + 2])) keep.push(ix[i], ix[i + 1], ix[i + 2]); ap.setIndex(keep); soil(ap, (x, y, z) => { const a = Math.atan2(x, z), n = fbm(a * 5 + 30, y * 5 + 3, 64, 5, 44), s = Math.min(1, Math.max(0, (fbm(a * 2.4 + 11, y * 2.2 + 6, 64, 4, 52) - 0.5 + 0.22 * Math.exp(-(((y - 0.95) / 0.34) ** 2) - (a / 0.5) ** 2)) * 7)), hem = Math.min(1, Math.max(0, (y - 0.4) / 0.4 + n * 0.5)); return [(0.86 - 0.66 * s) * (0.42 + 0.58 * hem) * (0.75 + n * 0.4), s]; }); add(mesh(ap, dirty(M.apron, 0xb8ad98))); add(mesh(new THREE.TorusGeometry(0.146, 0.013, 10, 44), M.apron, 0, 1.25, 0, PI / 2, 0, 0)).scale.set(1.02, 0.86, 1.6); for (const s of [-1, 1]) add(mesh(tube([V(s * 0.05, 1.25, -0.125), V(s * 0.13, 1.2, -0.2), V(s * 0.1, 1.05, -0.2), V(s * 0.12, 0.85, -0.19)], 0.018, 0.01), M.apron)); add(mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 30), M.apron, 0, 1.885, 0, PI / 2, 0, 0)); // collar
    for (let i = 0; i < 3; i++) add(mesh(new THREE.SphereGeometry(0.009, 10, 8), shoe, 0, 1.7 + i * 0.05, 0.128 - i * 0.012));
    // ---- neck, too long
    this.neck = new THREE.Group(); this.neck.position.set(0, 1.88, 0); body.add(this.neck); add(mesh(tube([V(0, -0.04, 0), V(0, 0.1, 0.012), V(0, 0.2, 0.02)], 0.052, 0.043, 8, 16), flesh), this.neck); for (const s of [-1, 1]) add(mesh(tube([V(s * 0.03, -0.02, 0.03), V(s * 0.034, 0.18, 0.045)], 0.009, 0.006, 6, 8), flesh), this.neck);
    // ---- head: a towel wound tight. The folds spiral; where the mouth was, the cloth is sucked in
    const head = (this.head = new THREE.Group()); head.position.set(0, 0.2, 0.02); this.neck.add(head);
    const hg = new THREE.SphereGeometry(1, lite ? 30 : 110, lite ? 24 : 90), hp = hg.attributes.position, col = new Float32Array(hp.count * 3), hollow = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), a = Math.atan2(x, z), f = z > 0 ? Math.min(1, z * 2.2) : 0;
      // three broad windings that climb as they go round, each lapping over the one below, and creases pulled towards the mouth
      const sp = y * 1.75 + a * 0.2 + 0.16 * Math.sin(a * 2 + 0.6) + 5, w = sp - Math.floor(sp), lap = 0.075 * Math.pow(w, 1.3) * (w > 0.9 ? (1 - w) / 0.1 : 1), dm = Math.hypot(x / 0.9, y + 0.42), rays = f * 0.022 * Math.sin(Math.atan2(y + 0.42, x) * 13) * Math.exp(-dm * 2.1) * Math.min(1, dm * 5);
      const mouth = f * hollow(x, y, 0, -0.42, 0.21, 0.27), eyes = f * (hollow(x, y, -0.35, 0.14, 0.19, 0.14) + hollow(x, y, 0.35, 0.14, 0.19, 0.14)), nose = f * hollow(x, y, 0, -0.04, 0.1, 0.22), brow = f * hollow(x, y, 0, 0.36, 0.6, 0.12), cr = (fbm(a * 4 + 20, y * 6 + 9, 64, 4, 8) - 0.5) * 0.07;
      const r = 1 + lap + rays + cr - 0.36 * mouth - 0.17 * eyes + 0.13 * nose + 0.05 * brow; hp.setXYZ(i, x * r * 0.122, y * r * 0.172 + 0.135, z * r * 0.138);
      const wet = Math.min(1, mouth * 1.5 + f * 0.5 * hollow(x, y, 0.03, -0.75, 0.13, 0.3)), dk = 1 - 0.62 * eyes - 0.25 * (w > 0.86 ? (w - 0.86) / 0.14 : 0) - 0.12 * Math.max(0, cr * 14), t = [0.93 * dk, 0.9 * dk, 0.82 * dk]; col.set([t[0] * (1 - wet * 0.72), t[1] * (1 - wet * 0.94), t[2] * (1 - wet * 0.95)], i * 3);
    }
    hg.setAttribute('color', new THREE.BufferAttribute(col, 3)); hg.computeVertexNormals(); const wm = M.towel.clone(); wm.vertexColors = true; wm.color.setHex(0xffffff); wm.sheen = 0.3; for (const k of ['map', 'normalMap']) { wm[k] = wm[k].clone(); wm[k].repeat.set(5, 3.4); wm[k].needsUpdate = true; } wm.normalScale.set(0.7, 0.7); this.wrap = add(mesh(hg, wm), head); void hg;
    add(mesh(tube([V(-0.08, 0.16, -0.09), V(-0.1, 0.05, -0.13), V(-0.07, -0.12, -0.14), V(-0.09, -0.3, -0.13)], 0.032, 0.014, 14, 12), M.towel), head); // loose end
    { // a starched cap pinned on top, bent to the head
      const g = new THREE.CylinderGeometry(0.088, 0.114, 0.045, 60, 3, true, -1.0, 2.0), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), a = Math.atan2(q.getX(i), q.getZ(i)), t = (y + 0.0225) / 0.045, r = 1 + t * 0.014 * Math.sin(a * 30); q.setXYZ(i, q.getX(i) * r, y * (1 + 0.5 * Math.cos(a * 1.2)) + 0, q.getZ(i) * r * 1.08); } g.computeVertexNormals(); const cap = M.linen.clone(); cap.side = THREE.DoubleSide; cap.color.setHex(0x4a463d); add(mesh(g, cap, 0, 0.268, 0.0, -0.2, 0, 0), head); }
    this.horrors(lite);
    // ---- arms: puffed sleeve, thin arm, rubber glove from the elbow down
    this.arms = [-1, 1].map((s) => {
      const sh = new THREE.Group(); sh.position.set(s * 0.205, 1.69, 0.01); body.add(sh); const pf = add(mesh(new THREE.SphereGeometry(0.082, 26, 18), M.uniform, s * 0.02, -0.03, 0), sh); pf.scale.set(0.8, 1.05, 0.82); add(mesh(new THREE.TorusGeometry(0.052, 0.011, 8, 26), M.apron, s * 0.025, -0.115, 0, PI / 2, 0, 0), sh); add(mesh(tube([V(s * 0.022, -0.08, 0), V(s * 0.03, -0.3, 0.004), V(s * 0.028, -0.46, 0)], 0.031, 0.024, 10, 14), flesh), sh);
      const el = new THREE.Group(); el.position.set(s * 0.028, -0.46, 0); sh.add(el); add(mesh(tube([V(0, 0.035, 0), V(0, -0.03, 0), V(0, -0.2, 0), V(0, -0.4, 0)], 0.04, 0.025, 14, 18), M.glove), el); add(mesh(new THREE.TorusGeometry(0.041, 0.0065, 8, 30), M.glove, 0, 0.033, 0, PI / 2, 0, 0), el);
      const hd = new THREE.Group(); hd.position.set(0, -0.42, 0); hd.scale.setScalar(1.22); el.add(hd); const pm = add(mesh(new THREE.SphereGeometry(1, 24, 18), M.glove, 0, -0.035, 0), hd); pm.scale.set(0.04, 0.058, 0.023); const fingers = []; for (let f = 0; f < 4; f++) { const fg = new THREE.Group(), L = 0.115 + (f === 1 || f === 2 ? 0.022 : 0) - (f === 3 ? 0.018 : 0); fg.position.set((f - 1.5) * 0.0195, -0.08, 0); add(mesh(tube([V(0, 0.01, 0), V(0, -L * 0.5, 0.008), V(0, -L, 0.004)], 0.0112, 0.0072, 10, 12), M.glove), fg); fg.add(meat(fuse(finger(0.1, 0.0068, { curl: 0.35, claw: 0.03, col: dead([0.4, 0.34, 0.28], [0.14, 0.05, 0.05], 60), seg: 9 }).map((g) => move(g, 0, -L + 0.012, 0.004))))); hd.add(fg); fingers.push(fg); } const th = new THREE.Group(); th.position.set(-s * 0.034, -0.025, 0.008); th.rotation.z = -s * 0.7; add(mesh(tube([V(0, 0.01, 0), V(0, -0.05, 0.012), V(0, -0.09, 0.014)], 0.0125, 0.0085, 8, 12), M.glove), th); hd.add(th);
      return { sh, el, hd, fingers, s };
    });
    this.shoes = [-1, 1].map((s) => { const q = add(mesh(new THREE.SphereGeometry(1, 20, 14), shoe, s * 0.1, 0.045, 0.06), root); q.scale.set(0.048, 0.045, 0.13); return q; });
    this.st = { push: 1, hunt: 0, listen: 0, yaw: 0, tilt: 0, bend: 0, shh: 0 };
  }
  horrors(lite) {
    const r = dice(23), put = [], neck = [], chest = [];
    // ears on the towel: one great big one each side, and a cluster where the temples would be
    for (const s of [-1, 1]) { put.push(ear(0.125, s).map((g) => move(g, s * 0.118, 0.135, 0.02, 0, s * 1.15, s * -0.12))); for (const [y, z, h, rz] of [[0.24, 0.05, 0.05, 0.6], [0.05, 0.06, 0.055, -0.5], [0.2, -0.05, 0.06, 0.2], [0.075, -0.04, 0.05, 1.4]]) put.push(ear(h, s).map((g) => move(g, s * (0.112 - Math.abs(y - 0.14) * 0.24), y, z, 0, s * (1.45 - z * 4), rz * s))); }
    // down the neck
    for (let i = 0; i < (lite ? 7 : 13); i++) { const a = (r() - 0.5) * 4.2, y = 0.02 + r() * 0.15, h = 0.036 + r() * 0.02; neck.push(ear(h, r() < 0.5 ? -1 : 1).map((g) => move(g, Math.sin(a) * 0.05, y, 0.012 + Math.cos(a) * 0.05, 0, a, (r() - 0.5) * 2))); }
    // and across her front, pinned in rows like brooches
    for (let i = 0; i < (lite ? 6 : 12); i++) { const a = (r() - 0.5) * 1.15, y = 1.42 + (i % 4) * 0.075 + r() * 0.02, h = 0.045 + r() * 0.02, R = 0.17 + 0.03 * (y - 1.4); chest.push(ear(h, i % 2 ? -1 : 1).map((g) => move(g, Math.sin(a) * (R + 0.035), y, Math.cos(a) * R * 0.94, 0.05, a, (r() - 0.5) * 1.2))); chest.push(cord([V(Math.sin(a) * (R + 0.035), y - h * 0.3, Math.cos(a) * R * 0.94), V(Math.sin(a) * (R + 0.04) + 0.004, y - h * 0.3 - 0.05, Math.cos(a) * R * 0.95), V(Math.sin(a) * (R + 0.03), y - h * 0.3 - 0.09 - r() * 0.05, Math.cos(a) * R * 0.95)], 0.0035, 0.0008, { seg: 5, rs: 4, col: raw(0.6) })); }
    this.head.add(meat(fuse(put))); this.neck.add(meat(fuse(neck))); this.body.add(meat(fuse(chest)));
    // hair, out from under the towel, wet to the waist
    this.hair = meat(hair({ n: lite ? 60 : 170, rx: 0.122, ry: 0.06, rz: 0.128, y: 0.2, z: -0.012, len: 0.95, w: 0.009, front: 0.1, out: 0.03, seed: 31, sway: 0.18, cling: 0.4 })); this.head.add(this.hair);
    // the mouth. It is behind the cloth, and it is a good deal wider than the towel is
    const m = (this.maw = new THREE.Group()); m.position.set(0, 0.055, 0.098); this.head.add(m); const oval = (R, z, k = 1) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * PI * 2; return V(Math.sin(a) * R * k, Math.cos(a) * R, z - 0.35 * Math.abs(Math.sin(a)) * R); });
    const dark = tint(move(new THREE.SphereGeometry(1, 22, 14), 0, 0, -0.02, 0, 0, 0, [0.056, 0.056, 0.035]), (x, y, z) => raw(0.12 + 0.5 * Math.max(0, z * 12))(x, y, z)), lip = cord(oval(0.06, 0.012, 1.02), 0.009, 0.009, { seg: 44, rs: 7, col: raw(0.9) }), rags = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 + r() * 0.2, L = 0.022 + r() * 0.034, t = new THREE.PlaneGeometry(0.027, L, 2, 4), p = t.attributes.position; for (let q = 0; q < p.count; q++) { const v = p.getY(q) / L + 0.5; p.setX(q, p.getX(q) * (1 - 0.86 * v) + 0.004 * Math.sin(v * 5 + i)); p.setZ(q, 0.02 * v * v + 0.003 * Math.sin(q * 3 + i)); } t.computeVertexNormals(); tint(t, (x, y) => { const v = y / L + 0.5, n = vn(x * 90 + i, y * 60, 3); return [0.1 + 0.24 * v * n, 0.02 + 0.2 * v * v * n, 0.018 + 0.15 * v * v * n]; }); move(t, 0, L * 0.5 + 0.052, 0.004, 0, 0, 0); rags.push(move(t, 0, 0, 0, 0, 0, a)); }
    m.add(meat(fuse([dark, lip, ...rags, sinew({ n: 7, seed: 4, sag: 0.02, a: (k) => V((k - 0.5) * 0.085, 0.045 - (k - 0.5) ** 2 * 0.12, 0.012), b: (k) => V((k - 0.5) * 0.085, -0.045 + (k - 0.5) ** 2 * 0.12, 0.012), r: 0.0014, col: [0.32, 0.22, 0.18] })])));
    // two sets: hers, and the ones behind them
    this.bite = [0, 1].map((k) => { const g = meat(fuse([teeth({ n: 13, rx: 0.05, rz: 0.03, arc: 2.5, up: !!k, w: 0.0115, len: 0.026, seed: 12 + k, lean: 0.05, gum: 0.0085, jit: 0.4 }), move(teeth({ n: 9, rx: 0.036, rz: 0.018, arc: 2.3, up: !!k, w: 0.01, len: 0.021, seed: 17 + k, gum: 0.006, jit: 0.5 }).flat(), 0, k ? -0.004 : 0.004, -0.014)])); m.add(g); return g; });
    this.gape = 0;
  }
  // targets: push (hands on the cart), hunt (arms out, feeling for you), listen (frozen, head cocked), yaw (head), bend (leaning into a doorway)
  pose(dt, t, walk, target) {
    const s = this.st, k = Math.min(1, dt * 6); for (const n of ['push', 'hunt', 'listen', 'yaw', 'tilt', 'bend', 'shh']) s[n] += ((target[n] ?? 0) - s[n]) * k; const q = Math.floor(t * 11) / 11, st = s.hunt * (1 - s.listen), w = Math.sin(walk * 5.2), w2 = Math.cos(walk * 5.2);
    this.body.position.y = Math.abs(w2) * 0.018 * (1 - s.listen) + Math.sin(t * 1.1) * 0.003; this.body.rotation.set(0.07 * s.push + 0.4 * st + 0.2 * s.bend + 0.05, 0, w * 0.022 + Math.sin(q * 37) * 0.035 * st);
    this.neck.rotation.set(0.24 * s.push + 0.42 * st - 0.1 * s.listen + 0.1, s.yaw * 0.45, s.tilt * 0.5 + Math.sin(q * 29) * 0.08 * st); this.head.rotation.set(0.14 * s.push - 0.62 * st - 0.08, s.yaw * 0.6, s.tilt * 0.85 + Math.sin(q * 43) * 0.16 * st);
    { // the towel splits as she starts to run, and it works, all the time she is running
      this.hair.rotation.set(-(this.body.rotation.x + this.neck.rotation.x + this.head.rotation.x) * 0.82, 0, -(this.body.rotation.z + this.neck.rotation.z + this.head.rotation.z) * 0.86); const chew = 0.5 + 0.5 * Math.sin(q * 19) * Math.sin(q * 7.3), g = Math.max(0.05 + 0.03 * Math.sin(t * 1.3), Math.max(st * (0.8 + 0.45 * chew), (target.scream || 0) * 1.5)); this.gape += (g - this.gape) * Math.min(1, dt * 14); const m = this.gape; this.maw.scale.set(1.12 - 0.1 * m, 0.1 + 1.38 * m, 0.55 + 0.45 * Math.min(1, m * 2)); this.maw.position.y = 0.062 - 0.03 * m; this.bite[0].position.set(0, 0.042, 0.008); this.bite[1].position.set(0, -0.042, 0.008); for (const b of this.bite) b.scale.y = 1 / Math.max(0.55, 0.3 + 0.8 * m); }
    this.arms.forEach((a, i) => { const d = i ? 1 : -1, reach = Math.sin(q * (13 + i * 4) + i * 2) * 0.3 * st; a.sh.rotation.set(0.1 * s.push - (1.42 + reach) * st - 0.1 * w * d * (1 - s.push) * (1 - st), d * 0.14 * st, d * (0.05 + 0.26 * st * Math.abs(Math.sin(q * 7 + i)))); a.el.rotation.x = -1.4 * s.push - (0.22 - reach * 0.5) * st - 0.1 * (1 - s.push); a.hd.rotation.x = 0.1 * s.push + 0.42 * st; a.fingers.forEach((f, n) => { f.rotation.x = 1.45 * s.push * (1 - st) + 0.14 + st * (0.22 + Math.sin(q * 23 + n * 1.7 + i) * 0.34); f.rotation.z = (n - 1.5) * 0.14 * st; }); });
    if (s.shh > 0.01) { const a = this.arms[1], h = s.shh, mix = (u, v) => u + (v - u) * h; a.sh.rotation.set(mix(a.sh.rotation.x, -0.95), mix(a.sh.rotation.y, 0), mix(a.sh.rotation.z, 0.12)); a.el.rotation.set(mix(a.el.rotation.x, -2.25), 0, mix(0, -0.42)); a.hd.rotation.x = mix(a.hd.rotation.x, 0.15); a.fingers.forEach((f, n) => { f.rotation.x = mix(f.rotation.x, n === 1 ? 0 : 1.9); f.rotation.z = 0; }); } else this.arms[1].el.rotation.z = 0;
    this.shoes[0].position.z = 0.05 + w * 0.17 * (1 - s.listen); this.shoes[1].position.z = 0.05 - w * 0.17 * (1 - s.listen);
  }
}
