// THE ROOM THAT IS FAR TOO BIG belongs to somebody. It stands in the corner by the fireplace with its back to you, in the dark, ten metres
// tall, and you can walk right past without knowing what those are. When you take the fuse out of its fire it turns round. You have as long
// as it takes to cross the carpet. Then it gets down and looks in, and you had better not be breathing.
import * as THREE from 'three';
import { Nobody } from './nobody.js';
import { BIG, zoneOf } from './house.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot, R = Math.random;
const CORNER = [37.7, -7.5, 0.75], IN = [[37.0, -9.6], [36.3, -14.4], [33.9, -17.6]], OUT = [[29, -20], [15, -20]], O = V(36, 0, -16), MOUTH = V(37.55, 1.3, -18);
export const inNook = (p) => p.x > 37.9 && Math.abs(p.z + 18) < 1.75;

export class Big {
  constructor(lv, at = O) {
    this.O = at; this.lv = lv; this.g = lv.g; const m = (this.m = new Nobody(!!lv.g.gfx.q.lite)); this.hold = new THREE.Group(); this.hold.position.copy(at); this.hold.scale.setScalar(BIG); this.hold.add(m.root); lv.scene.add(this.hold); this.hold.traverse((o) => { o.userData.dynamic = true; }); this.pos = V(); this.head = V(); this.o = {}; m.onPlant = (f) => this.plant(f); m.U.rim.value = 0.02; this.reset();
  }
  reset() { this.state = 'corner'; this.t = 0; this.pos.set(CORNER[0], 0, CORNER[1]); this.rot = CORNER[2]; this.crawl = 0; this.speed = 0; this.path = []; this.seen = 0; this.felt = 0; this.maw = 0; this.duck = 0; this.o = {}; this.show(false); this.m.settle(); }
  show(v) { if (v && !this.up) this.m.settle(); this.up = this.hold.visible = this.m.root.visible = v; }
  set(s) { this.state = s; this.t = 0; }
  // it is up, and it is looking for whoever did that
  get awake() { return !['corner', 'gone', 'cut'].includes(this.state); }
  // it is listening at the hole
  get near() { return this.state === 'sniff' || (this.state === 'stoop' && this.t > 0.7); }
  wake() { if (this.awake || this.state === 'gone') return false; this.show(true); this.set('stir'); const lv = this.lv, A = this.g.audio; lv.L.tvK.giant = 0; lv.L.gK = 0.35; if (lv.ply.torch.on) { lv.ply.torch.on = false; A.click(lv.ply.pos); } A.duckAll(0.05, 0.15); return true; }
  leave() { this.set('gone'); this.show(false); this.lv.L.tvK.giant = this.lv.L.gK = 1; }

  // a foot the length of a door
  plant(f) {
    const A = this.g.audio, O = this.O, x = O.x + f.at.x * 1.2 * BIG, z = O.z + f.at.z * 1.2 * BIG, p = this.g.player.pos, d = hyp(x - p.x, z - p.z); if (!A.ok || !this.awake) return; const at = { x, y: 0.1, z };
    A.hit('stone', { pos: at, gain: f.hand ? 2.2 : 3.2, rate: f.hand ? 0.6 : 0.42, rev: 1, ref: 11 }); A.hit('thud', { pos: at, gain: 2.2, rate: 0.5, rev: 0.8, ref: 9 }); if (R() < 0.5) A.hit('creak', { pos: { x, y: 6, z }, gain: 0.8, rate: 0.4, ref: 8 });
    this.g.player.shake = Math.max(this.g.player.shake, clamp(2.4 - d / 8, 0.2, 1.8)); this.lv.fx.puff(V(x, 0.15, z), { size: 0.9, grow: 3, life: 1.6, a: 0.12, v: V(0, 0.1, 0), col: 0x7a6f60 }); if (d < 9) for (let i = 0; i < 2; i++) this.lv.fx.puff(V(p.x + R() - 0.5, 2.2, p.z + R() - 0.5), { size: 0.12, grow: 1.4, life: 1.8, a: 0.2, v: V(0, -0.5, 0), col: 0x4a4038 });
  }
  go(dt, sp) { const q = this.path[0]; if (!q) { this.speed *= Math.exp(-dt * 5); return true; } const dx = q[0] - this.pos.x, dz = q[1] - this.pos.z, d = hyp(dx, dz), a = Math.atan2(dx, dz); this.rot += clamp(wrap(a - this.rot) * Math.min(1, dt * 2.2), -dt * 1.5, dt * 1.5); this.speed += (sp - this.speed) * Math.min(1, dt * 2); const m = Math.min(d, this.speed * dt); this.pos.x += (dx / (d || 1)) * m; this.pos.z += (dz / (d || 1)) * m; if (d - m < 0.35) this.path.shift(); return !this.path.length; }
  face(a, dt, k = 2.2) { this.rot += clamp(wrap(a - this.rot) * Math.min(1, dt * k), -dt * 1.6, dt * 1.6); }

  // can it tell that you are there, out on the carpet
  notice(dt) {
    const p = this.g.player, q = p.pos, lv = this.lv; if (lv.hid || inNook(q) || zoneOf(q) !== 'giant') { this.seen = Math.max(0, this.seen - dt * 0.6); return; } const d = hyp(q.x - this.pos.x, q.z - this.pos.z), v = hyp(p.vel.x, p.vel.z), f = ((q.x - this.pos.x) * Math.sin(this.rot) + (q.z - this.pos.z) * Math.cos(this.rot)) / (d || 1);
    let k = v > 2.4 && d < 20 ? 1.1 : v > 1.2 && d < 9 ? 0.6 : 0; if (d < 5) k = Math.max(k, 1.6); if (p.torch.on && f > -0.2) k = Math.max(k, 1.2); if (['go', 'rise'].includes(this.state)) k *= 0.55; this.seen = clamp(this.seen + (k ? k * dt : -dt * 0.4), 0, 1.2); if (this.seen > 0.9 && this.state !== 'after') { this.set('after'); this.g.audio.howl('nobody', 'scr_nobody', this.head, { gain: 2, ref: 14, rate: 0.5, cut: true, choir: 2 }); lv.say('<b>RUN. GET OUT OF THE ROOM.</b>', 2600); }
  }
  update(dt, live) {
    const lv = this.lv, A = this.g.audio, L = lv.L, p = this.g.player.pos, s = this.state, here = zoneOf(p) === 'giant'; if (s === 'cut') { this.draw(dt); return; } if (s === 'gone') return; if (s === 'corner') { const v = here && lv.S.tG === 'none'; if (v !== this.up) this.show(v); if (!v) return; }
    if (live && !this.g.frozen) this.t += dt; const t = this.t;
    if (s === 'corner') { // shine a light on it for long enough and it knows
      const T = this.g.player.torch, h = this.head, dx = h.x - T.pos.x, dy = h.y * 0.5 - T.pos.y, dz = h.z - T.pos.z, d = hyp(dx, dy, dz) || 1, on = T.on && d < 20 && (dx * T.dir.x + dy * T.dir.y + dz * T.dir.z) / d > 0.9; this.felt = clamp(this.felt + (on ? dt : -dt * 0.3), 0, 2.4); if (this.felt > 1.6 && !this.told && live) { this.told = true; A.hit('bones', { pos: h, gain: 1.6, rate: 0.4, ref: 9, rev: 0.8 }); A.hit('fargroan', { pos: h, gain: 1.2, rate: 0.7, ref: 9 }); }
    } else if (s === 'stir') {
      if (t > 1.5 && !this._a) { this._a = 1; A.duckAll(1, 0.1); L.tvK.giant = 1; A.hit('bones', { pos: this.head, gain: 2, rate: 0.36, ref: 12, rev: 1 }); A.hit('fargroan', { pos: this.head, gain: 1.8, rate: 0.6, ref: 12, rev: 1 }); this.g.player.shake = 1; if (live) { if (inNook(p)) lv.say('Something in the corner has turned round. <b>Get to the back. Keep your light off.</b>', 4200); else lv.say('That wasn\'t part of the room. <b>Hide.</b>', 3600); } }
      if (t > 1.5) this.face(-PI * 0.93, dt, 1.4); if (t > 3.3) { this._a = 0; this.path = IN.map((q) => [...q]); this.set('come'); }
    } else if (s === 'come') { if (this.go(dt, 2.7) && t > 1) this.set('stoop'); }
    else if (s === 'stoop') { this.speed *= Math.exp(-dt * 5); this.face(PI / 2, dt, 3); this.crawl = ss((t - 0.5) / 1.9); this.duck = ss((t - 1.4) / 1.2); this.fit(dt, ss((t - 0.8) / 1.6)); if (t > 0.6 && !this._a) { this._a = 1; A.hit('bones', { pos: this.head, gain: 2, rate: 0.4, ref: 8, rev: 0.7 }); A.hit('creak', { pos: this.head, gain: 1.4, rate: 0.35, ref: 8 }); } if (t > 2.6) { this._a = 0; this.set('sniff'); } }
    else if (s === 'sniff') {
      this.speed = 0; this.crawl = 1; this.face(PI / 2, dt, 3); this.fit(dt, 1); L.gK = (0.55 + 0.4 * Math.sin(t * 2.1)) * (this.g.gfx.q.lite ? 2 : 1); for (const [i, w] of [0.3, 2.7, 5.0].entries()) if (t > w && (this._b || 0) === i) { this._b = i + 1; A.hit(i === 1 ? 'croak' : 'inhale', { pos: this.head, gain: 2.3, rate: 0.46, ref: 5, rev: 0.4 }); }
      this.maw = 0.12 * ss((t - 2.6) / 0.6) * (1 - ss((t - 4.4) / 0.6)); if (live && !lv.hid && !inNook(p) && here && hyp(p.x - this.head.x, p.z - this.head.z) < 6) this.seen = 1; if (t > 6.6) { this._b = 0; this.maw = 0; this.set('rise'); }
    } else if (s === 'rise') { this.duck = 0; this.crawl = 1 - ss(t / 2); if (t > 0.3 && !this._a) { this._a = 1; A.hit('bones', { pos: this.head, gain: 1.8, rate: 0.42, ref: 8, rev: 0.7 }); } if (t > 2.1) { this._a = 0; this.path = OUT.map((q) => [...q]); this.set('go'); } }
    else if (s === 'go') { const done = this.go(dt, 3.0); if (done || t > 14 || !here) { lv.blink(1.1, 0.95); L.tvK.giant = 0; A.hit('farslam', { gain: 1.4, rate: 0.5, rev: 1 }); this.show(false); this.set('gone'); L.gK = 1; lv.tween(1.6, () => {}).then(() => { L.tvK.giant = 1; if (lv.running && !lv.dying && zoneOf(p) === 'giant') lv.say('It has gone back into the dark. <b>Now go.</b>', 3600); }); } }
    else if (s === 'after') { this.duck = 0; this.crawl = Math.max(0, this.crawl - dt * 1.2); this.maw = Math.min(1, this.maw + dt * 2); this.path = [[p.x, p.z]]; const d = hyp(p.x - this.pos.x, p.z - this.pos.z); if (!here || lv.hid) { if (t > 1.2) { this.maw = 0; this.path = OUT.map((q) => [...q]); this.set('go'); } } else { this.go(dt, 4.3); if (live && d < 3.6) { lv.die('big'); return; } } }
    if (live && ['come', 'stoop', 'rise', 'go'].includes(this.state)) this.notice(dt); else if (live && this.state === 'sniff' && this.seen >= 1) { lv.die('big'); return; } this.draw(dt);
  }
  // slides along until its face is exactly in the opening
  fit(dt, k) { const u = Math.min(1, dt * 4) * k; this.pos.x += (MOUTH.x - this.head.x) * u; this.pos.z += (MOUTH.z + 0.45 * Math.sin(this.t * 0.7) - this.head.z) * u; }
  local(v) { const O = this.O; return V((v.x - O.x) / BIG, v.y / BIG, (v.z - O.z) / BIG); }
  draw(dt) {
    if (!this.up) return; const s = this.state, p = this.g.player.pos, hid = this.lv.hid, eye = this.local(hid ? V(38.4, 1, -18) : V(p.x, 1.3, p.z)), looks = ['stoop', 'sniff', 'after', 'cut'].includes(s) || (s === 'come' && this.path.length < 2) || (s === 'corner' && this.told);
    const O = this.O, o = { x: (this.pos.x - O.x) / BIG, z: (this.pos.z - O.z) / BIG, yaw: this.rot, speed: this.speed, crawl: this.crawl, quick: 3, tall: s === 'corner' ? 0.35 : 0, look: looks ? eye : null, turn: s === 'corner' ? 0.7 : 3, twitch: s === 'corner' ? 0.15 : 0.45, duck: this.duck, tilt: s === 'sniff' ? 0.5 * Math.sin(this.t * 0.8) : 0, maw: this.maw, press: s === 'sniff' ? 0.6 : 0, ...this.o }; if (this.o.look) o.look = this.local(this.o.look); if (this.o.arms) o.arms = this.o.arms.map((a) => a && { ...a, ...(() => { const q = this.local(a); return { x: q.x, y: q.y, z: q.z }; })() });
    this.hold.updateMatrixWorld(true); this.m.pose(Math.max(dt, 1e-4), o); this.head.copy(this.m.headPos).multiplyScalar(BIG).add(O);
  }
  dispose() { this.hold.removeFromParent(); this.m.dispose(); }
}
