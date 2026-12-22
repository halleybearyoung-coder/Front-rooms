// Places don't stay the way you left them. Walk back the way you came and there is one more door in the wall than there was. It only
// ever changes while you aren't looking: shut, then ajar with somebody's fingers round the edge, then gone. The next one is open. In
// the parking lot there is only one door, so it is the door that moves. Only you see yours, and nothing here can hurt you.
import * as THREE from 'three';
import { canvasMat, rbox, mesh } from '../gfx/builder.js';
import { cord, dead, flesh, fuse, move, tint, eyeball } from '../gfx/flesh.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, E = PI / 2, R = Math.random, r = (a, b) => a + R() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), LW = 0.86, LH = 2.02, T = 0.04;
// where there is wall enough for a door: x, z, which way you face to look at it, and the floor there. leaf, trim: materials by name
const WALLS = {
  1: { leaf: 'doorPaint', trim: 'trim', at: [[-4.3, -3.92, 0], [-1.6, 3.92, PI], [3.08, 0, E], [-0.3, -3.92, 0]] },
  3: { leaf: 'oak', trim: 'trimDark', out: 0.056, plate: ['107', '108', '109'], at: [[-1.43, -16.5, E], [-1.43, -11.4, E], [1.43, -16.5, -E], [-1.43, -5.8, E], [1.43, -10.95, -E]] },
  4: { leaf: 'metalGrey', trim: 'steel', plain: true, plate: ['STAFF', 'STAFF', 'STAFF'], at: [[5.08, 4.4, E], [-4.9, -14.2, E], [4.9, -15.6, -E], [4.92, -26, -E]] },
  5: { leaf: 'metalGrey', trim: 'steel', plain: true, plate: ['STAFF', 'STAFF', 'STAFF'], at: [[8.896, -18.4, -E], [4.6, -15.104, PI], [-9.5, 5.92, PI], [-13.62, 4, E]] },
  7: { leaf: 'rust', trim: 'iron', plain: true, plate: ['4', '5', '6'], at: [[12, -20.6, -E], [-12, -26.6, E], [12, -14.2, -E], [-12, -22, E]] },
  9: { leaf: 'woodDark', trim: 'cherry', out: 0.062, plate: ['13', '14', '15'], at: [[7, 15.9, -E], [-2.1, 17.2, PI], [2.3, 17.2, PI], [-3.6, -24.35, 0, 1.1], [3.4, -24.35, 0, 1.1]] },
};
const BLACK = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });

class Door {
  constructor(g, L, S) {
    const M = L.W.M || g.W.M, H = g.W.M, leafM = M[S.leaf] || H[S.leaf] || H.woodDark, trim = M[S.trim] || H[S.trim] || H.trimDark, knob = M.brass || H.brass, root = (this.root = new THREE.Group()), pv = (this.pivot = new THREE.Group()), add = (o, m, ...q) => o.add(mesh(m, ...q)), o = S.out || 0.032, fd = o + 0.052; // past the skirting
    // the frame stands on the wall, and what is inside it is black
    const hole = (this.hole = new THREE.Mesh(new THREE.PlaneGeometry(LW + 0.02, LH + 0.01), BLACK)); hole.position.set(0, LH / 2, o); root.add(hole); for (const s of [-1, 1]) add(root, rbox(0.09, LH + 0.1, fd, 0.008, 2), trim, s * (LW / 2 + 0.05), LH / 2 + 0.045, fd / 2); add(root, rbox(LW + 0.24, 0.1, fd + 0.012, 0.008, 2), trim, 0, LH + 0.06, fd / 2 + 0.006); add(root, rbox(LW + 0.02, 0.014, fd, 0.004, 1), trim, 0, 0.007, fd / 2);
    pv.position.set(-LW / 2, 0, o + 0.004); root.add(pv); add(pv, rbox(LW - 0.006, LH - 0.018, T, 0.005, 2), leafM, LW / 2, LH / 2 + 0.006, T / 2);
    if (!S.plain) for (const [y0, y1] of [[0.2, 0.86], [1.02, 1.86]]) for (const u of [0.25, 0.61]) { const w = 0.27, h = y1 - y0, y = (y0 + y1) / 2; for (const s of [-1, 1]) { add(pv, rbox(0.022, h, 0.014, 0.005, 2), trim, u + s * w / 2, y, T + 0.004); add(pv, rbox(w + 0.022, 0.022, 0.014, 0.005, 2), trim, u, y + s * h / 2, T + 0.004); } } else { add(pv, rbox(LW - 0.09, 0.26, 0.006, 0.002, 1), trim, LW / 2, 0.2, T + 0.002); for (const y of [0.42, 1.62]) add(pv, rbox(0.05, 0.12, 0.012, 0.004, 1), trim, 0.03, y, T + 0.004); }
    add(pv, new THREE.CylinderGeometry(0.029, 0.029, 0.01, 22), knob, LW - 0.075, 0.98, T + 0.005, E, 0, 0); add(pv, new THREE.CylinderGeometry(0.01, 0.01, 0.05, 10), knob, LW - 0.075, 0.98, T + 0.03, E, 0, 0); add(pv, new THREE.SphereGeometry(0.029, 20, 14), knob, LW - 0.075, 0.98, T + 0.066);
    if (S.plate) { const w = S.plate[0].length > 3 ? 0.3 : 0.18; this.plates = S.plate.map((t) => canvasMat(w > 0.2 ? 384 : 256, 128, (c, W, h) => { c.fillStyle = S.plain ? '#8f8f86' : '#a8802f'; c.fillRect(0, 0, W, h); c.strokeStyle = 'rgba(20,14,6,.7)'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, h - 16); c.fillStyle = '#19120a'; c.font = `bold 78px ${S.plain ? 'Impact, sans-serif' : 'Georgia, serif'}`; c.textAlign = 'center'; c.fillText(t, W / 2, 92); }, { rough: 0.4 })); this.plate = new THREE.Mesh(rbox(w, 0.09, 0.006, 0.002, 1), this.plates[0]); this.plate.position.set(LW / 2, 1.6, T + 0.018); pv.add(this.plate); }
    // four fingers, round the edge from behind
    const col = dead([0.4, 0.38, 0.33], [0.2, 0.11, 0.12], 34), x = LW, out = []; for (let i = 0; i < 4; i++) { const y = 1.36 - i * 0.027, l = [0.085, 0.105, 0.1, 0.075][i], a = (i - 1.5) * 0.007; out.push(cord([V(x - 0.05, y, -0.02), V(x + 0.006, y + a * 0.3, -0.012), V(x + 0.014, y + a, 0.016), V(x + 0.002, y + a, T + 0.012), V(x - l * 0.55, y + a * 1.6, T + 0.017), V(x - l, y + a * 2.2, T + 0.008)], 0.0115, 0.0072, { seg: 26, rs: 8, col })); const n = new THREE.ConeGeometry(0.006, 0.03, 6); out.push(tint(move(n, x - l - 0.008, y + a * 2.3, T + 0.008, 0, 0, E + 0.05), [0.05, 0.035, 0.025])); } this.fingers = flesh(fuse(out)); pv.add(this.fingers);
    // and, further in, something that has been waiting for you to look
    this.eyes = new THREE.Group(); for (const s of [-1, 1]) this.eyes.add(flesh(fuse([move(eyeball(0.017, { iris: 0x8a7a30, blood: 0.8, pupil: 0.3 }), s * 0.037, 0, 0)]), 'wet')); this.eyes.position.set(0.02, 1.66, o + 0.012); root.add(this.eyes); root.traverse((o) => { o.userData.dynamic = true; if (o.isMesh && o !== hole) o.castShadow = o.receiveShadow = true; }); root.visible = false; L.scene.add(root);
  }
  put(q, n) { const [x, z, yaw, y = 0] = q; this.root.position.set(x + Math.sin(yaw) * 0.002, y, z + Math.cos(yaw) * 0.002); this.root.rotation.y = yaw; if (this.plates) this.plate.material = this.plates[n % this.plates.length]; this.root.visible = true; this.open(0); this.fingers.visible = this.eyes.visible = false; this.root.updateMatrixWorld(true); }
  open(a) { this.pivot.rotation.y = -a; this.a = a; }
}

export class Extra {
  constructor(g) { this.g = g; this.d = null; }
  begin(no, L) {
    this.end(); this.no = no; this.L = L; this.i = -1; this.stage = 0; this.wait = r(28, 50); this.away = 0; this.seen = 0; this.round = 0; this.been = new Set(); this.v = V(0, 0, 0); const S = WALLS[no]; if (!S || !L || !L.scene) return; this.S = S;
    try { this.d = new Door(this.g, L, S); this.hit = L.hit('extra', V(0, 1.05, 0.06), V(LW, 2, 0.14), () => (this.d && this.d.root.visible && this.stage === 1 ? 'Try the door' : null), () => this.knock(), this.d.root); } catch (e) { console.error('extra', e); this.d = null; }
  }
  // the lot is put back as it was: the way in has to be where you come in
  home() { if (!this.o0) return; const D = this.L.P.arrive; this.move(D, 0, 1.2, 0, true); this.o0 = null; this.wait = r(40, 70); }
  end() { if (this.L && this.no === 2) this.home(); if (this.d) { this.d.root.removeFromParent(); this.d = null; } this.L = null; }
  sees(x, y, z) { const v = this.v.set(x, y, z).project(this.g.gfx.camera); if (v.z >= 1 || Math.abs(v.x) > 1.25 || Math.abs(v.y) > 1.3) return false; const c = this.g.gfx.camera.position, b = this.g.audio.block; return !(b && b(c, { x, y, z })); }
  far(q) { return Math.hypot(this.g.player.pos.x - q[0], this.g.player.pos.z - q[1]); }
  // it is in front of you, or it might be: a little off the wall, so that the wall itself isn't in the way
  on(q) { const [x, z, a, y = 0] = q, sx = Math.sin(a) * 0.35, sz = Math.cos(a) * 0.35, ux = Math.cos(a) * 0.5, uz = -Math.sin(a) * 0.5; return [[0, 1.2], [1, 1.2], [-1, 1.2], [0, 1.9]].some(([u, h]) => this.sees(x + sx + ux * u, y + h, z + sz + uz * u)); }
  knock() { const A = this.g.audio, q = this.S.at[this.i], at = V(q[0], 1.2, q[1]); A.rattle(at); if (!this.tried) { this.tried = true; this.L.wait ? this.L.wait(1.3).then(() => A.knock(at, 3)) : setTimeout(() => A.knock(at, 3), 1300); } }
  shut() { const q = this.S.at[this.i], A = this.g.audio, at = V(q[0], 1.2, q[1]); this.bang = 0.001; this.a0 = this.d.a; A.hit('slam', { pos: at, gain: 1.7, ref: 3 }); A.hit('stinger', { gain: 0.5 }); this.g.player.shake = Math.max(this.g.player.shake, 1.1); }
  update(dt, live, calm) {
    if (this.no === 2) return this.lot(dt, live, calm); const d = this.d; if (!d || !this.L) return; const p = this.g.player.pos, at = this.S.at;
    if (this.bang) { this.bang += dt; const k = clamp((this.bang - 0.02) / 0.09); d.open(this.a0 * (1 - k)); if (k > 0.35) d.fingers.visible = d.eyes.visible = false; if (k >= 1) { this.bang = 0; this.stage = 3; this.away = 0; } return; }
    if (!live) return; at.forEach((q, i) => { if (this.far(q) < 5.5) this.been.add(i); });
    if (this.stage === 0) { if (!calm || (this.wait -= dt) > 0) return; const c = at.map((q, i) => i).filter((i) => i !== this.i && this.been.has(i) && this.far(at[i]) > 4 && this.far(at[i]) < 22 && !this.on(at[i])); if (!c.length) { this.wait = 0.6; return; } this.i = c.sort((a, b) => this.far(at[a]) - this.far(at[b]))[0]; d.put(at[this.i], this.round); this.stage = 1; this.seen = this.away = 0; this.tried = false; if (this.round % 2) this.ajar(1.75, true); return; }
    const q = at[this.i], near = this.far(q), on = this.on(q); if (on && near < 9) this.seen += dt; this.away = on ? 0 : this.away + dt;
    if (this.stage === 1) { if (this.seen > 0.7 && this.away > 2.2 && near > 2.6) this.ajar(0.24, false); }
    else if (this.stage === 2) { if (on && near < 6) this.look = (this.look || 0) + dt; if (this.wide) { d.eyes.visible = this.look > 1.0 || near < 3.4; d.eyes.position.x = 0.02 + 0.012 * Math.sin(this.look * 0.7); if (on && (near < 2.3 || this.look > 5)) this.shut(); } else { d.open(0.24 + 0.012 * Math.sin(this.look * 1.4)); if (near < 2.1 && on) this.shut(); } }
    else if (this.stage === 3 && this.away > 2.5 && near > 3) { d.root.visible = false; this.stage = 0; this.round++; this.wait = r(50, 95); }
  }
  ajar(a, wide) { const d = this.d, q = this.S.at[this.i]; d.open(a); this.wide = wide; d.fingers.visible = !wide; d.eyes.visible = false; this.stage = 2; this.look = 0; if (!wide) this.g.audio.hit('creak', { pos: V(q[0], 1.2, q[1]), gain: 0.7, rate: 0.75, ref: 2.5 }); }
  // the door you came out of. It is never where you left it, and it is always nearer than it was
  lot(dt, live, calm) {
    const L = this.L, D = L && L.P && L.P.arrive; if (!D) return; if (L.dying || this.g.director.active) this.home(); if (!live) return; const o = D.root.position, p = this.g.player.pos, S = L.S, d = Math.hypot(o.x - p.x, o.z - p.z); if (!calm || (this.wait -= dt) > 0) return; const y = this.g.player.yaw, sees = (x, z) => [0.4, 1.2, 2.1].some((h) => this.sees(x, h, z)); if (d < 9 || sees(o.x, o.z) || L.gateOpen || (S && S.gateOpen)) { this.wait = 0.7; return; }
    const cs = L.W.ctx.colliders, solid = (x, z, k) => cs.some((c) => c !== D.collider && !c.off && x > c.x0 - k && x < c.x1 + k && z > c.z0 - k && z < c.z1 + k); for (let i = 0; i < 20; i++) { const a = y + PI + r(-1.1, 1.1), m = r(5.5, 8), x = p.x - Math.sin(a) * m, z = p.z - Math.cos(a) * m; if (Math.abs(x) > 17 || Math.abs(z) > 18 || solid(x, z, 1.0) || sees(x, z)) continue; this.move(D, x, z, Math.atan2(p.x - x, p.z - z)); this.wait = r(45, 90); return; } this.wait = 1;
  }
  move(D, x, z, yaw, quiet = false) { const L = this.L; this.o0 = true; D.root.traverse((o) => { o.matrixAutoUpdate = true; o.matrixWorldAutoUpdate = true; }); D.root.position.x = x; D.root.position.z = z; D.root.rotation.y = yaw; D.root.updateMatrixWorld(true); const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = 0.66 * c + 0.15 * s, hz = 0.66 * s + 0.15 * c; Object.assign(D.collider, { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz }); D.pos.set(x, 1.1, z); const h = L.hits.find((q) => q.userData.inter.id === 'frontdoor'); if (h) { h.position.set(x, 1.1, z); h.rotation.y = yaw; } if (!quiet) this.g.audio.hit('drag', { pos: V(x, 0.1, z), gain: 0.7, rate: 0.6, ref: 3 }); }
}
