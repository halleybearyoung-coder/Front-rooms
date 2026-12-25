// Every time it catches you it puts you back on the couch. It doesn't put all of you back. They sit where it left them, in your coat, and
// they only ever move when you aren't looking.
import * as THREE from 'three';
import { body } from '../game/body.js';
import { noMicro } from '../gfx/shading.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// sat down like something with no knees; stood over the back of the couch, where you will be when you wake up; and sat again, for the last time
const SIT = (x, lean, roll = 0) => ({ at: [x, -0.13, 1.42], tip: [0.16, 0, roll], legs: [[1.36, 0.1], [1.3, -0.16]], arms: [[0.32, -0.2, 0.55], [0.22, 0.16, 0.7]], head: [-0.55, lean] });
export const SEAT = { left: SIT(-2.86, 0.1, 0.05), right: SIT(-1.14, -0.12, -0.05), stand: { at: [-1.35, 0, 2.42], tip: [-0.05, 0, 0.02], legs: [[0.03, 0.04], [0.02, -0.03]], arms: [[0.02, -0.06, 0.1], [0.03, 0.05, 0.08]], head: [-0.62, 0.12] } };

export class Yous {
  constructor(lv) { this.lv = lv; this.list = []; this.n = 0; this.v = V(); this.at = new THREE.Group(); lv.scene.add(this.at); this.inv = new THREE.Matrix4(); this.w = V(); }
  // which couch: null is the first one
  base(m) { this.at.matrixAutoUpdate = false; this.at.matrix.identity(); if (m) this.at.matrix.copy(m); this.at.matrixWorldNeedsUpdate = true; this.at.updateMatrixWorld(true); this.inv.copy(this.at.matrixWorld).invert(); }
  make() { const b = body(10, null, !!this.lv.g.gfx.q.lite); this.at.add(noMicro(b.root)); b.root.traverse((o) => { o.userData.dynamic = true; }); const q = { ...b, turn: 0, nod: 0, want: 0 }; this.list.push(q); return q; }
  put(q, s) { q.seat = s; q.root.position.set(...s.at); q.root.rotation.set(s.tip[0], 0, s.tip[2]); q.legs.forEach((l, i) => l.rotation.set(s.legs[i][0], 0, s.legs[i][1])); q.arms.forEach((a, i) => { a.rotation.set(s.arms[i][0], 0, s.arms[i][1]); a.userData.el.rotation.x = s.arms[i][2]; }); q.turn = s.head[1]; q.nod = s.head[0]; q.head.rotation.set(q.nod, q.turn, 0, 'YXZ'); q.root.visible = true; q.root.updateMatrixWorld(true); }
  // how many of you it has. The first is on the couch. The second is standing behind it
  set(n, all = false) { this.n = n; const S = all ? [SEAT.left, SEAT.right] : [SEAT.left, SEAT.stand]; for (let i = 0; i < 2; i++) { const q = this.list[i] || (n > i ? this.make() : null); if (!q) continue; if (n > i) this.put(q, S[i]); else q.root.visible = false; } }
  // look round at you, but not while you can see it happen
  update() {
    if (!this.n || this.lv.dying) return; const cam = this.lv.g.gfx.camera, cw = cam.position, c = this.w.copy(cw).applyMatrix4(this.inv); if (c.x > 4 || c.z < -5.5) { this.far = true; return; }
    for (const q of this.list) { if (!q.root.visible) continue; const h = this.v.set(0, 1.55, 0).applyMatrix4(q.root.matrix), dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz), y = h.y, p = this.v.set(h.x, h.y, h.z).applyMatrix4(this.at.matrixWorld).project(cam), seen = p.z < 1 && Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.3; if (seen && !this.far) continue; q.turn = clamp(wrap(Math.atan2(-dx, -dz)), -1.45, 1.45); q.nod = clamp(Math.atan2(c.y - y, d) - q.seat.tip[0], -0.9, 0.7); q.head.rotation.set(q.nod, q.turn, 0.12 * Math.sin(q.seat.at[0] * 7), 'YXZ'); } this.far = false;
  }
  // for the last time it wakes you up
  look(i, turn, nod = 0) { const q = this.list[i]; if (q) q.head.rotation.set(nod, turn, 0, 'YXZ'); }
}
