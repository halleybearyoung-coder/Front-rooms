// How the Housekeeper behaves.
//  · She can't see. She hears: every step, door, valve and bell in the building is a sound with a size.
//  · Undisturbed she pushes her cart around the loop, stopping to knock on doors. While she does, the cart is unattended.
//  · Hear something faint and she stops to listen, then walks over. Hear it again, or hear it well, and she runs at it.
//  · She runs to where the sound WAS. Step aside quietly and she goes past you.
// In co-op exactly one client simulates her (the lowest id on the floor); everyone else follows its broadcast.
import * as THREE from 'three';
import { Keeper } from '../motel/keeper.js';
import { ROOMS } from '../motel/motel.js';
import { blocked } from './watchers.js';
import { noMicro } from '../gfx/shading.js';
import { Habit } from './habit.js';

const CELL = 0.3, X0 = -7.2, Z0 = -31.2, NX = 82, NZ = 134, SPEED = { push: 0.92, walk: 1.5, hunt: 3.85, answer: 2.1, back: 1.35 }, KILL = 0.72;
export class KeeperAI {
  constructor(level) {
    this.lv = level; this.g = level.g; this.P = level.P; this.L = level.L; this.model = new Keeper(level.M, !!this.g.gfx.q.lite); level.scene.add(this.model.root); noMicro(this.model.root);
    this.pos = new THREE.Vector3(0, 0, -26); this.rot = 0; this.cartPos = new THREE.Vector3(0, 0, 90); this.cartRot = 0; this.state = 'off'; this.t = 0; this.path = []; this.walk = 0; this.stop = 0; this.fear = 0; this.speed = 0; this.v = new THREE.Vector3(); this.remote = null; this.free = false; this.seq = 0; this.habit = new Habit();
    // stops on her round: where she stands, and what she faces there
    this.round = [...[1, 2, 3, 4, 0, 5].map((i) => ({ x: ROOMS[i].s * 0.62, z: ROOMS[i].doorZ, face: ROOMS[i].s > 0 ? Math.PI / 2 : -Math.PI / 2, door: ROOMS[i].n, wait: 8 }))]; const [r102, r103, r104, r105, r101, r106] = this.round;
    this.round = [r106, r105, r104, r103, r102, r101, { x: 0.4, z: 3.6, face: -Math.PI / 2, wait: 4 }, { x: 4.6, z: 2.0, face: 0, wait: 2 }, { x: 7.5, z: -3.4, face: Math.PI / 2, wait: 7 }, { x: 7.5, z: -13.6, face: Math.PI / 2, wait: 7 }, { x: 9.6, z: -19.0, face: Math.PI, wait: 5 }, { x: 3.3, z: -24.6, face: Math.PI / 2, wait: 8 }, { x: 0, z: -20.8, face: Math.PI, wait: 3 }];
    this.buildGrid(); this.hide();
  }
  hide() { this.model.root.visible = false; this.state = 'off'; this.L.cartLevel = 0; this.cartPos.set(0, 0, 90); this.P.cart.root.position.copy(this.cartPos); this.P.cart.collider.off = true; }
  // ------------------------------------------------------------ getting around
  buildGrid() {
    const g = (this.grid = new Uint8Array(NX * NZ)), R = 0.3, cs = this.lv.W.ctx.colliders.filter((c) => !c.off && c !== this.P.cart.collider); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL; let ok = z < 7.7 && x < 16.9; if (ok) for (const c of cs) { const dx = x - Math.max(c.x0, Math.min(x, c.x1)), dz = z - Math.max(c.z0, Math.min(z, c.z1)); if (dx * dx + dz * dz < R * R) { ok = false; break; } } g[j * NX + i] = ok ? 1 : 0; }
  }
  cellOf(x, z) { return [Math.max(0, Math.min(NX - 1, Math.round((x - X0) / CELL))), Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / CELL)))]; }
  free1(x, z) { const [i, j] = this.cellOf(x, z); return this.grid[j * NX + i] === 1; }
  nearest(x, z) { const [ci, cj] = this.cellOf(x, z); for (let r = 0; r < 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < NX && j < NZ && this.grid[j * NX + i]) return [i, j]; } return [ci, cj]; }
  route(tx, tz) { // breadth-first from the target back to her, then walk downhill
    const [si, sj] = this.nearest(this.pos.x, this.pos.z), [ti, tj] = this.nearest(tx, tz), D = new Int32Array(NX * NZ).fill(-1), q = new Int32Array(NX * NZ); let h = 0, n = 0; D[tj * NX + ti] = 0; q[n++] = tj * NX + ti; const S = sj * NX + si; while (h < n) { const c = q[h++]; if (c === S) break; const i = c % NX, j = (c / NX) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (D[k] >= 0 || !this.grid[k]) continue; D[k] = D[c] + 1; q[n++] = k; } }
    const out = []; if (D[S] < 0) { this.path = []; return false; } let c = S, guard = 0; while (D[c] > 0 && guard++ < 2000) { const i = c % NX, j = (c / NX) | 0; let best = c, bd = D[c]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (D[k] < 0 || D[k] >= bd) continue; if (di && dj && (!this.grid[j * NX + a] || !this.grid[b * NX + i])) continue; best = k; bd = D[k]; } if (best === c) break; c = best; out.push([X0 + (c % NX) * CELL, Z0 + ((c / NX) | 0) * CELL]); }
    this.path = out; return true;
  }
  clearLine(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.15); for (let i = 1; i <= n; i++) if (!this.free1(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; }
  // move along the path; returns true when there
  go(dt, sp, turn = 6) {
    while (this.path.length > 1 && this.state !== 'leave' && this.clearLine(this.pos.x, this.pos.z, ...this.path[1]) && Math.hypot(this.path[1][0] - this.pos.x, this.path[1][1] - this.pos.z) < 3) this.path.shift(); const p = this.path[0]; if (!p) { this.speed += (0 - this.speed) * Math.min(1, dt * 8); return true; }
    const dx = p[0] - this.pos.x, dz = p[1] - this.pos.z, d = Math.hypot(dx, dz); this.face(Math.atan2(dx, dz), dt, turn); this.speed += (sp - this.speed) * Math.min(1, dt * 4); const m = Math.min(d, this.speed * dt); if (d > 1e-4) { this.pos.x += (dx / d) * m; this.pos.z += (dz / d) * m; } this.walk += m; if (d - m < 0.12) this.path.shift(); return !this.path.length;
  }
  face(a, dt, k = 6) { const d = Math.atan2(Math.sin(a - this.rot), Math.cos(a - this.rot)); this.rot += d * Math.min(1, dt * k); }

  // ------------------------------------------------------------ hearing
  hear(x, z, loud, who = 'player') {
    if (this.state === 'off' || this.state === 'cut' || !this.sim || this.g.frozen) return; const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); let r = loud * (this.free ? 1.25 : 1); if (d > r) return; if (blocked({ x: this.pos.x, y: 1.9, z: this.pos.z }, { x, y: 1, z }, this.lv.W.ctx.walls.filter((w) => !w.ref.off))) r *= 0.55; if (d > r) return;
    const k = 1 - d / r, hot = this.state === 'listen' || this.state === 'look' || this.state === 'search' || this.state === 'hunt'; this.target = [x, z]; this.heardT = 0;
    if (this.state === 'hunt') { this.retarget = true; return; } if (hot || k > 0.5) { this.set('hunt'); this.route(x, z); this.lv.onHunt(who); return; } if (this.state === 'answer') return; this.set('listen'); this.lv.onListen();
  }
  set(s) { if (this.state !== s) { this.prev = this.state; this.state = s; this.t = 0; } }
  call(x, z) { if (this.sim && this.state !== 'off' && this.state !== 'hunt' && this.state !== 'cut') { this.answerAt = [x, z]; this.set('answer'); this.route(x, z); } }
  get away() { return this.state !== 'push' && this.state !== 'off' && Math.hypot(this.pos.x - this.cartPos.x, this.pos.z - this.cartPos.z) > 1.25; }
  get hunting() { return this.state === 'hunt' && !this.g.frozen; }

  start(at = null) { this.model.root.visible = true; this.free = !!this.lv.S.mDrain; this.pos.set(...(at || [0, 0, -24.3])); this.rot = 0; this.stop = 0; this.path = []; this.speed = 0; this.L.cartLevel = 1; if (this.free) { this.set('search'); } else { this.cartPos.set(this.pos.x, 0, this.pos.z + 0.95); this.cartRot = 0; this.set('push'); this.toStop(); } }
  toStop() { const s = this.round[this.stop]; if (!this.route(s.x, s.z)) this.stop = (this.stop + 1) % this.round.length; }
  steerCart(dt) { // the cart is always just ahead of her hands
    const f = this.v.set(Math.sin(this.rot), 0, Math.cos(this.rot)); this.cartPos.set(this.pos.x + f.x * 0.94, 0, this.pos.z + f.z * 0.94); this.cartRot = this.rot; void dt;
  }
  update(dt, t, live) {
    const p = this.g.player.pos, P = this.P; if (this.state === 'off') return; const frozen = this.g.frozen && this.state !== 'cut'; if (frozen) { live = false; this.speed = 0; } else this.t += dt; const m = { push: 0, hunt: 0, listen: 0, yaw: 0, tilt: 0, bend: 0 };
    if (this.state !== 'cut') {
      if (frozen) { /* paused from the dev panel */ } else if (!this.sim) this.follow(dt); else if (live) this.think(dt, t);
      if (live && !this.g.cheat.god && this.state !== 'answer' && !this.g.net?.dead) { const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), touch = this.state === 'hunt' ? KILL : 0.52; if (d < touch && Math.abs((this.g.player.gy || 0) - this.y()) < 1) { this.lv.die(); return; } }
    }
    const s = this.state, near = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); m.push = s === 'push' || s === 'cut' && this.cutPush ? 1 : 0; m.hunt = s === 'hunt' ? 1 : s === 'look' ? 0.25 : this.cutHunt || 0; m.listen = s === 'listen' || s === 'search' ? 1 : 0; m.tilt = s === 'listen' ? 0.55 * Math.sin(this.t * 2.2) + 0.4 : s === 'search' ? Math.sin(this.t * 1.7) * 0.6 : 0; m.yaw = s === 'search' ? Math.sin(this.t * 1.1) * 1.2 : 0; m.bend = s === 'clean' && this.t > 2.2 ? 0.5 : 0;
    m.tilt += 0.2 * this.g.audio.speaking('housekeeper'); m.shh = this.cutShh || 0; Object.assign(m, this.cutHead || null); this.model.pose(dt, t, this.walk, m); this.model.root.position.set(this.pos.x, this.y(), this.pos.z); this.model.root.rotation.y = this.rot;
    const c = P.cart, cs = s === 'push' ? this.speed : this.cutPush ? this.speed : 0; c.root.position.copy(this.cartPos); c.root.rotation.y = this.cartRot + Math.PI; for (const w of c.wheels) w.rotation.x -= (cs * dt) / 0.062; const h = 0.3, a = Math.abs(Math.sin(this.cartRot)), b = Math.abs(Math.cos(this.cartRot)), hx = h * b + 0.46 * a, hz = h * a + 0.46 * b; Object.assign(c.collider, { x0: this.cartPos.x - hx, x1: this.cartPos.x + hx, z0: this.cartPos.z - hz, z1: this.cartPos.z + hz, off: s === 'off' });
    const f = this.v.set(Math.sin(this.cartRot), 0, Math.cos(this.cartRot)), L = this.L.cart; c.lamp.updateWorldMatrix(true, false); L.position.setFromMatrixPosition(c.lamp.matrixWorld).addScaledVector(f, 0.12); L.target.position.copy(L.position).addScaledVector(f, 4).setY(0.5); c.lamp.material.color.setRGB(7 * this.L.cartLevel, 5.4 * this.L.cartLevel, 3 * this.L.cartLevel);
    const A = this.g.audio; if (A.ok) { A.cart(this.cartPos, cs); A.breath(this.pos, (s === 'hunt' ? 0.9 : 0.35) * Math.max(0, 1 - near / 7)); A.warp = Math.max(0, 1 - near / 6); } this.near = near;
    if (!this.lv.dying && s !== 'cut' && this.speed !== 0 && Math.floor(this.walk * 1.4) !== this._st) { this._st = Math.floor(this.walk * 1.4); const k = s === 'hunt' ? 1 : 0.5, f = A.tread(this.pos, k, s === 'hunt' ? 'drag' : null, near); if (s === 'hunt') this.g.player.shake = Math.max(this.g.player.shake, f); }
  }
  y() { return this.lv.groundAt(this.pos.x, this.pos.z); }
  think(dt) {
    const s = this.state; this.heardT = (this.heardT ?? 9) + dt;
    if (s === 'push') { // the cart stays a couple of metres short of each stop; she walks the rest without it
      const r = this.round[this.stop], end = this.go(dt, SPEED.push, 2.6); this.steerCart(dt); if (end || (Math.hypot(r.x - this.pos.x, r.z - this.pos.z) < 2.5 && this.clearLine(this.pos.x, this.pos.z, r.x, r.z))) this.leave(); }
    else if (s === 'leave') { if (this.go(dt, SPEED.back)) { this.set('clean'); this.lv.onStop(this.round[this.stop]); } }
    else if (s === 'clean') { const r = this.round[this.stop]; this.face(r.face, dt, 3); this.speed = 0; if (this.t > r.wait) { this.stop = (this.stop + 1) % this.round.length; const n = this.round[this.stop]; if (Math.hypot(n.x - this.pos.x, n.z - this.pos.z) < 1.8) { this.set('leave'); this.route(n.x, n.z); } else { this.set('back'); this.route(...this.behindCart()); } } }
    else if (s === 'back') { // return to the handle, then push off
      if (this.free) { this.set('search'); return; } if (this.go(dt, SPEED.back)) { this.face(this.cartRot, dt, 5); if (this.t > 0.6 && Math.abs(Math.sin(this.cartRot - this.rot)) < 0.12) { this.set('push'); this.toStop(); } } }
    else if (s === 'listen') { this.speed = 0; if (this.target) this.face(Math.atan2(this.target[0] - this.pos.x, this.target[1] - this.pos.z), dt, 2.4); if (this.t > 1.5) { this.set('look'); this.route(...this.target); } }
    else if (s === 'look') { if (this.go(dt, SPEED.walk) || this.t > 14) this.set('search'); }
    else if (s === 'hunt') { if (this.retarget) { this.retarget = false; this.route(...this.target); } const there = this.go(dt, SPEED.hunt * (this.free ? 1.06 : 1) * Math.min(1, 0.35 + this.t * 1.1), 9); if ((there && this.heardT > 0.9) || this.heardT > 9) { this.set('search'); this.lv.onLost(); this.try1(); } }
    else if (s === 'search') { this.speed = 0; if (this.t > (this.free ? 3.2 : 4.6)) { if (this.free) this.prowl(); else { this.set('back'); this.route(...this.behindCart()); this.lv.onLost(true); } } }
    else if (s === 'answer') { if (this.go(dt, SPEED.answer)) { this.face(-2.6, dt, 4); this.speed = 0; if (!this.picked) { this.picked = this.t; this.lv.onAnswer(); } if (this.t - this.picked > 7) { this.picked = 0; this.set('back'); this.route(...this.behindCart()); } } }
    else if (s === 'prowl') { if (this.go(dt, 1.2)) this.set('search'); }
  }
  // she remembers where you went last time, and the time before
  try1() { const p = this.g.player.pos, q = this.habit.lost(p.x, p.z); if (q && this.route(q.x, q.z)) this.set('look'); }
  leave() { // step round the cart, then on to the stop
    const r = this.round[this.stop], f = [Math.sin(this.cartRot), Math.cos(this.cartRot)]; this.set('leave'); this.route(r.x, r.z); for (const k of [0.72, -0.72, 0.6, -0.6]) { const a = this.pos.x + f[1] * k, b = this.pos.z - f[0] * k, c = this.cartPos.x + f[0] * 0.75 + f[1] * k, d = this.cartPos.z + f[1] * 0.75 - f[0] * k; if (this.free1(a, b) && this.free1(c, d)) { this.path = [[a, b], [c, d], [r.x, r.z]]; this.pin = 2; return; } }
  }
  prowl() { const spots = [[3.2, -19.0], [3.2, -29.6], [9.5, -19.2], [15.8, -22], [0, -18], [0, -12], [7.5, -14], [10, -29.8]]; const s = spots[Math.floor(Math.random() * spots.length)]; this.set('prowl'); this.route(...s); }
  behindCart() { return [this.cartPos.x - Math.sin(this.cartRot) * 0.94, this.cartPos.z - Math.cos(this.cartRot) * 0.94]; }
  // ------------------------------------------------------------ co-op
  broadcast() { return this.sim && this.state !== 'off' ? { hk: [+this.pos.x.toFixed(2), +this.pos.z.toFixed(2), +this.rot.toFixed(2), this.state, +this.cartPos.x.toFixed(2), +this.cartPos.z.toFixed(2), +this.cartRot.toFixed(2)].join('|') } : { hk: null }; }
  apply(str) { const a = str.split('|'); this.remote = { x: +a[0], z: +a[1], r: +a[2], s: a[3], cx: +a[4], cz: +a[5], cr: +a[6] }; }
  follow(dt) { const r = this.remote; if (!r) return; const k = 1 - Math.exp(-dt * 9), ox = this.pos.x, oz = this.pos.z; this.pos.x += (r.x - this.pos.x) * k; this.pos.z += (r.z - this.pos.z) * k; const m = Math.hypot(this.pos.x - ox, this.pos.z - oz); this.walk += m; this.speed = m / Math.max(dt, 1e-3); this.face(r.r, dt, 9); this.cartPos.x += (r.cx - this.cartPos.x) * k; this.cartPos.z += (r.cz - this.cartPos.z) * k; this.cartRot = r.cr; if (r.s !== this.state && r.s !== 'cut') { this.set(r.s); if (r.s === 'hunt') this.lv.onHunt('someone'); } }
}
