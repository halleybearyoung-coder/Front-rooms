// Small things that make the house feel lived in, and then not lived in: a dead tree in the front yard whose branches
// lie across the moonlight on the carpet, and cobwebs in the corners nobody looks at.
import * as THREE from 'three';
import { WINDOWS, H } from './house.js';
import { MOON_DIR } from './lighting.js';
import { mulberry } from './house.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function buildDetails({ scene, M, b, quality }) {
  const rnd = mulberry(90210), bark = M.tree;
  // ---- branches, placed where the moon has to shine through them to reach each window
  const limb = (from, dir, len, r, depth, wild = 0.42) => {
    const pts = [from.clone()], d = dir.clone().normalize(); for (let i = 1; i <= 5; i++) { d.add(V((rnd() - 0.5) * 0.5, (rnd() - 0.45) * wild, (rnd() - 0.5) * 0.3)).normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / 5)); }
    const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 10, 1, 6), p = g.attributes.position, q = V(0, 0, 0); for (let i = 0; i <= 10; i++) { c.getPointAt(i / 10, q); const k = r * (1 - (i / 10) * 0.78); for (let j = 0; j <= 6; j++) { const n = i * 7 + j; p.setXYZ(n, q.x + (p.getX(n) - q.x) * k, q.y + (p.getY(n) - q.y) * k, q.z + (p.getZ(n) - q.z) * k); } } g.computeVertexNormals();
    const m = new THREE.Mesh(g, bark); m.castShadow = true; b.add(m); limb.last = c;
    if (depth > 0) for (let i = 0; i < (depth > 1 ? 5 : 3); i++) { const t = 0.25 + rnd() * 0.7; c.getPointAt(t, q); const e = c.getTangentAt(t).add(V((rnd() - 0.5) * 1.6, (rnd() - 0.3) * 1.5, (rnd() - 0.5) * 0.6)); limb(q.clone(), e, len * (0.34 + rnd() * 0.24), r * 0.5, depth - 1); }
  };
  const roots = []; for (const [i, w] of WINDOWS.front.entries()) { const c = V((w.a + w.b) / 2, (WINDOWS.y0 + WINDOWS.y1) / 2, 4).addScaledVector(MOON_DIR, -2.6); const s = i ? 1 : -1; for (const [dx, dy, r, l] of [[-1.7, 0.62, 0.06, 3.2], [-1.4, 0.12, 0.042, 2.7], [-1.6, -0.42, 0.05, 2.9]]) { const at = c.clone().add(V(dx * s, dy, 0.1 + dy * 0.3)); roots.push([at, r]); limb(at, V(s, -dy * 0.22, 0), l, r, quality.lite ? 0 : 2, 0.2); } }
  limb(V(-2.3, -0.1, 7.4), V(-0.05, 1, 0), 5.2, 0.19, 0); { const T = new THREE.CatmullRomCurve3(limb.last.points); for (const [p, r] of roots) { let best = null, bd = 99; for (let u = 0.25; u <= 0.97; u += 0.03) { const q = T.getPointAt(u), d = Math.abs(q.y - (p.y - 0.35 * Math.abs(q.x - p.x))) + 0.3 * q.distanceTo(p); if (d < bd) { bd = d; best = q; } } const mid = best.clone().lerp(p, 0.5); mid.y -= 0.12; const c = new THREE.CatmullRomCurve3([best, mid, p]), g = new THREE.TubeGeometry(c, 8, 1, 7), a = g.attributes.position, q = V(0, 0, 0); for (let i = 0; i <= 8; i++) { c.getPointAt(i / 8, q); const k = r * (1.5 - 0.5 * i / 8); for (let j = 0; j <= 7; j++) { const n = i * 8 + j; a.setXYZ(n, q.x + (a.getX(n) - q.x) * k, q.y + (a.getY(n) - q.y) * k, q.z + (a.getZ(n) - q.z) * k); } } g.computeVertexNormals(); const o = new THREE.Mesh(g, bark); o.castShadow = true; b.add(o); } } // the trunk, between the windows, and every branch joined to it
  // ---- cobwebs
  if (quality.lite) return;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); x.strokeStyle = 'rgba(235,235,225,.8)'; x.lineCap = 'round'; const spokes = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2), l = S * (0.72 + rnd() * 0.26); spokes.push([Math.cos(a), Math.sin(a), l]); x.lineWidth = 1.3; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.stroke(); }
  for (let r = 0.12; r < 0.95; r += 0.075 + rnd() * 0.03) for (let i = 0; i < 6; i++) { if (rnd() < 0.12) continue; const A = spokes[i], B = spokes[i + 1], p = [A[0] * A[2] * r, A[1] * A[2] * r], q = [B[0] * B[2] * r, B[1] * B[2] * r]; x.lineWidth = 0.8; x.beginPath(); x.moveTo(...p); x.quadraticCurveTo((p[0] + q[0]) * 0.46, (p[1] + q[1]) * 0.46, ...q); x.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1, color: 0xb8b4a8 });
  const tri = (p, u, v, s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([p, p.clone().addScaledVector(u, s), p.clone().addScaledVector(v, s)].flatMap((q) => q.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0], 2)); g.setIndex([0, 1, 2]); g.computeVertexNormals(); const e = new THREE.Mesh(g, m); e.renderOrder = 2; e.userData.noAO = true; scene.add(e); };
  const Y = H - 0.13; for (const [px, pz, sx, sz, s] of [[-6.9, -3.9, 1, 1, 0.8], [2.9, -3.9, -1, 1, 0.55], [-6.9, 3.9, 1, -1, 0.65], [9.9, -6.9, -1, 1, 0.8], [3.1, -6.9, 1, 1, 0.6], [7.9, 3.9, -1, -1, 0.5]]) { const p = V(px + sx * 0.02, Y, pz + sz * 0.02); tri(p, V(sx, -0.12, 0.05 * sz).normalize(), V(0.05 * sx, -0.75, sz * 0.7).normalize(), s); tri(p, V(sx * 0.75, -0.65, 0.1 * sz).normalize(), V(0, -0.1, sz).normalize(), s * 0.8); }
}
