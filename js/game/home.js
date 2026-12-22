// LEVEL 1, AGAIN — THE HOST
// You wake up on the couch. It is the same house, and there is one lamp too many in it. Turn off everything that is lit: the TV, the
// fire, the living room, the hall, the dining room. The lamp by the couch gets up after the first one and goes about the house, and he
// sees whatever there is light on. When his is the only light left, come up behind him and pull the cord. Then follow the paint.
import * as THREE from 'three';
import { LevelBase } from './levelbase.js';
import { Habit } from './habit.js';
import { blocked } from './watchers.js';
import { areaAt } from '../world/house.js';
import { Host } from '../home/host.js';
import { boxMesh, mesh, rbox, canvasMat } from '../gfx/builder.js';
import * as jump from './jump.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CELL = 0.25, X0 = -7, Z0 = -7, NX = 69, NZ = 45, COUCH = [-3.55, 1.95, 2.35], DOORS = [[3, 1.8], [3, -2.5], [4.2, -1]];
const ROUND = [[-4.6, -2.7], [-0.4, -1.7], [0.9, 0.9], [-4.9, 2.5], [5, 1.9], [5.2, 0.3], [3.9, -2.2], [8.9, -2.1], [9.1, -5.4], [6.4, -6.0]];
// where a floor lamp could stand: x, z, and which way it would be facing if it were him
const STANDS = [[-6.42, 2.62, 1.7], [2.55, 3.5, -2.4], [6.42, -0.5, -0.5], [3.62, -6.5, 0.8], [9.45, -6.45, -0.8], [2.55, -3.5, -0.7]];
const LIGHTS = [['hTv', 'TV'], ['hFire', 'fire'], ['hFan', 'living room light'], ['hHall', 'hall light'], ['hDin', 'dining room light']], KEYS = LIGHTS.map((q) => q[0]);
const DEFAULTS = { hTv: false, hFire: false, hFan: false, hHall: false, hDin: false, hCord: false, hGone: false };

class HostAI {
  constructor(lv) {
    this.lv = lv; this.g = lv.g; this.m = new Host(lv.M.wallLiving, !!this.g.gfx.q.lite); lv.scene.add(this.m.root, this.m.flex); this.pos = V(COUCH[0], 0, COUCH[1]); this.rot = COUCH[2]; this.state = 'off'; this.t = 0; this.path = []; this.walk = 0; this.speed = 0; this.seen = 0; this.near = 99; this.habit = new Habit(); this.P = {}; this.b = { go: 0, reach: 0, bare: 0, lamp: 1, low: 0, blind: 0, look: 0, stoop: 0.1, scream: 0 }; this.bulb = 1; this.last = -1; this.hide();
    this.walls = lv.W.ctx.colliders.filter((k) => k.h > 1.9);
  }
  reset() { if (this.lv.dark) { this.b.scream = this.b.bare = 0; this.start([9, -2.1]); } else this.start(); }
  hide() { this.state = 'off'; this.m.root.visible = this.m.flex.visible = false; }
  set(s) { if (this.state !== s) { this.state = s; this.t = 0; } }
  get hunting() { return this.state === 'hunt' && !this.g.frozen; }
  // ------------------------------------------------------------ getting around
  buildGrid() {
    const g = (this.grid = new Uint8Array(NX * NZ)), r = 0.29, cs = this.lv.W.ctx.colliders.filter((c) => !c.off); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL; let ok = x > -6.7 && x < 9.75 && z > -6.75 && z < 3.75; if (ok) for (const c of cs) { const dx = x - clamp(x, c.x0, c.x1), dz = z - clamp(z, c.z0, c.z1); if (dx * dx + dz * dz < r * r) { ok = false; break; } } g[j * NX + i] = ok ? 1 : 0; }
  }
  cellOf(x, z) { return [clamp(Math.round((x - X0) / CELL), 0, NX - 1), clamp(Math.round((z - Z0) / CELL), 0, NZ - 1)]; }
  free1(x, z) { const [i, j] = this.cellOf(x, z); return this.grid[j * NX + i] === 1; }
  nearest(x, z) { const [ci, cj] = this.cellOf(x, z); for (let r = 0; r < 16; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < NX && j < NZ && this.grid[j * NX + i]) return [i, j]; } return [ci, cj]; }
  route(tx, tz) {
    const [si, sj] = this.nearest(this.pos.x, this.pos.z), [ti, tj] = this.nearest(tx, tz), D = new Int32Array(NX * NZ).fill(-1), q = new Int32Array(NX * NZ), S = sj * NX + si; let h = 0, n = 0; D[tj * NX + ti] = 0; q[n++] = tj * NX + ti; while (h < n) { const c = q[h++]; if (c === S) break; const i = c % NX, j = (c / NX) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (D[k] >= 0 || !this.grid[k]) continue; D[k] = D[c] + 1; q[n++] = k; } }
    this.path = []; if (D[S] < 0) return false; let c = S, guard = 0; while (D[c] > 0 && guard++ < 900) { const i = c % NX, j = (c / NX) | 0; let best = c, bd = D[c]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if ((!di && !dj) || a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (D[k] < 0 || D[k] >= bd || (di && dj && (!this.grid[j * NX + a] || !this.grid[b * NX + i]))) continue; best = k; bd = D[k]; } if (best === c) break; c = best; this.path.push([X0 + (c % NX) * CELL, Z0 + ((c / NX) | 0) * CELL]); } return true;
  }
  clear(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12); for (let i = 1; i <= n; i++) if (!this.free1(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; }
  face(a, dt, k = 6) { this.rot += wrap(a - this.rot) * Math.min(1, dt * k); }
  go(dt, sp, turn = 5) {
    while (this.path.length > 1 && Math.hypot(this.path[1][0] - this.pos.x, this.path[1][1] - this.pos.z) < 3 && this.clear(this.pos.x, this.pos.z, ...this.path[1])) this.path.shift(); const p = this.path[0]; if (!p) { this.speed += (0 - this.speed) * Math.min(1, dt * 8); return true; }
    const dx = p[0] - this.pos.x, dz = p[1] - this.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); if (d > 0.05) this.face(a, dt, turn); const want = sp * (Math.abs(wrap(a - this.rot)) > 1.2 ? 0.25 : 1); this.speed += (want - this.speed) * Math.min(1, dt * 4); const m = Math.min(d, this.speed * dt); if (d > 1e-4) { this.pos.x += (dx / d) * m; this.pos.z += (dz / d) * m; } this.walk += m; if (d - m < 0.12) this.path.shift(); return !this.path.length;
  }

  // ------------------------------------------------------------ what he notices
  // he sees whatever there is light on: a lit room, your torch, or you in the light he carries. Never behind him
  look(dt) {
    const g = this.g, p = g.player.pos, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), low = g.player.crouch > 0.5, front = (dx * Math.sin(this.rot) + dz * Math.cos(this.rot)) / (d || 1), torch = g.player.torch.on && this.lv.hasTorch, on = this.bulb > 0.4; this.near = d; this.front = front; let v = 0;
    this.open = d < 14 && !blocked({ x: this.pos.x, y: 2, z: this.pos.z }, { x: p.x, y: low ? 1 : 1.5, z: p.z }, this.walls);
    if (this.open && front > -0.15) { const lit = this.lv.litAt(p.x, p.z), nr = low ? 1.7 : 2.8; if (lit > 0.3) v = 1.15 * lit * clamp(1.5 - d / 9, 0.45, 1.3); if (torch) v = Math.max(v, 1.25); if (on && d < nr) v = Math.max(v, 0.7 + 1.4 * (1 - d / nr)); } else if (this.open && torch && d < 4) v = 0.3;
    this.sees = v > 0; this.seen = clamp(this.seen + (v > 0 ? v * dt * 1.25 : -dt * 0.45)); if (v > 0) this.at = [p.x, p.z]; return v;
  }
  hear(x, z, loud) {
    if (['off', 'cut', 'lamp', 'blind'].includes(this.state) || this.g.frozen) return; const d = Math.hypot(x - this.pos.x, z - this.pos.z), r = loud * (blocked({ x: this.pos.x, y: 2, z: this.pos.z }, { x, y: 1, z }, this.walls) ? 0.6 : 1); if (d > r) return; if (this.state === 'hunt') { this.at = [x, z]; return; } this.at = [x, z]; if (this.state === 'dim') { if (d < 2.8) this.wake(); return; } if (d < r * 0.45 && loud > 4) { this.hunt(); return; } this.set('look'); this.route(x, z);
  }
  // a light has gone out. He comes to see to it
  called(x, z) { if (['hunt', 'cut', 'off', 'lamp'].includes(this.state)) return; if (this.bulb0 === 0) this.bulb0 = 1; this.at = [x, z]; this.set('look'); this.route(x, z); }
  hunt() { if (this.state === 'hunt' || this.state === 'cut') return; this.bulb0 = 1; this.set('hunt'); this.seen = 1; this.lost = 0; this.lv.onHunt(); if (this.at) this.route(...this.at); }
  // the first light has gone out, and there is a gap by the couch where the lamp was
  leave() {
    const p = this.g.player.pos, far = ROUND.map((q) => [Math.hypot(q[0] - p.x, q[1] - p.z) + (blocked({ x: p.x, y: 1.6, z: p.z }, { x: q[0], y: 1.9, z: q[1] }, this.walls) ? 6 : 0), q]).sort((a, b) => b[0] - a[0])[0][1]; this.lv.P.lamp.collider.off = true; this.buildGrid(); this.pos.set(COUCH[0], 0, COUCH[1]); this.route(...far); this.m.trail.length = 0; let [x, z] = [COUCH[0], COUCH[1]]; for (const [a, b] of this.path) { const n = Math.max(1, Math.round(Math.hypot(a - x, b - z) / this.m.STEP)); for (let i = 1; i <= n; i++) this.m.trail.push([x + ((a - x) * i) / n, z + ((b - z) * i) / n]); x = a; z = b; } while (this.m.trail.length > this.m.n + 1) this.m.trail.shift(); this.m.dirty = true; this.pos.set(x, 0, z); this.path = []; this.b.lamp = 0; this.set('stand'); this.hold = 2.5; this.nextDim = 34 + R() * 20;
  }
  start(where = null) { this.m.root.visible = this.m.flex.visible = true; this.seen = 0; this.path = []; this.speed = 0; this.bulb0 = 1; this.nextDim = 30 + R() * 25; if (where) { this.pos.set(where[0], 0, where[1]); this.m.trail.length = 0; this.set('stand'); this.hold = 3; } else { this.pos.set(COUCH[0], 0, COUCH[1]); this.rot = COUCH[2]; this.m.trail.length = 0; this.b.lamp = 1; this.set('lamp'); } }

  // ------------------------------------------------------------ what he does about it
  think(dt) {
    const s = this.state, n = this.lv.dark, p = this.g.player.pos, cordOn = this.lv.phase === 'cord'; if (s !== 'dim' && s !== 'blind') this.look(dt); else { this.near = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); this.sees = false; }
    if (s !== 'hunt' && s !== 'dim' && s !== 'blind' && this.seen >= 1) { this.hunt(); return; }
    if (s === 'stand') { this.speed += (0 - this.speed) * Math.min(1, dt * 6); if (this.seen > 0.3 && this.at) this.face(Math.atan2(this.at[0] - this.pos.x, this.at[1] - this.pos.z), dt, 1.6); if (this.t > this.hold) this.next(); }
    else if (s === 'walk') { if (this.go(dt, cordOn ? 0.66 : 0.92 + 0.1 * n, 3)) { this.set('stand'); this.hold = cordOn ? 4 + R() * 2.5 : 1.6 + R() * 2; } }
    else if (s === 'look') { if (this.go(dt, 1.35 + 0.1 * n, 4) || this.t > 16) { this.set('search'); } }
    else if (s === 'search') { this.speed += (0 - this.speed) * Math.min(1, dt * 6); if (this.t > 0.8 && this.t < 3.4) this.rot += Math.sin(this.t * 1.7) * dt * 1.3; if (this.t > 4.2) this.next(); }
    else if (s === 'hunt') {
      if (this.sees || (this.open && this.near < 3.4 && this.lv.g.player.crouch < 0.5)) { this.lost = 0; this.at = [p.x, p.z]; if ((this.re = (this.re || 0) - dt) <= 0) { this.re = 0.18; if (this.clear(this.pos.x, this.pos.z, p.x, p.z)) this.path = [[p.x, p.z]]; else this.route(p.x, p.z); } } else this.lost += dt;
      const there = this.go(dt, (2.35 + 0.13 * n) * Math.min(1, 0.2 + this.t * 0.9), 8); if ((there && this.lost > 0.8) || this.lost > 7) { this.seen = 0.35; this.lv.onLost(); const q = this.habit.lost(p.x, p.z); if (q && this.route(q.x, q.z)) this.set('look'); else this.set('search'); }
    }
    else if (s === 'dim') { // he has turned himself off. There are a lot of lamps in this house now
      if (this.path.length) { if (this.go(dt, 1.7, 5)) { this.stood = 0; } } else { this.speed = 0; this.stood = (this.stood || 0) + dt; this.face(this.spot[2], dt, 3); if (this.near < 2.3 && this.stood > 1.2) { const c = this.g.gfx.camera, a = Math.abs(wrap(Math.atan2(-(this.pos.x - p.x), -(this.pos.z - p.z)) - this.g.player.yaw)); void c; if (a < 1.1 || this.near < 1.5) this.wake(); } if (this.stood > 26) { this.bulb0 = 1; this.set('stand'); this.hold = 0.6; this.nextDim = 40 + R() * 30; } }
    }
    else if (s === 'blind') { // nobody has ever turned him off before
      if (this.t < 2.6) { this.speed = 0; this.rot += Math.sin(this.t * 9) * dt * 5; } else { if ((this.re = (this.re || 0) - dt) <= 0) { this.re = 1.1; this.route(p.x + (R() - 0.5) * 2.4, p.z + (R() - 0.5) * 2.4); } this.go(dt, 1.15, 4); }
      if (this.t > this.relight) { this.bulb0 = 1; this.at = [p.x, p.z]; this.state = 'stand'; this.lv.relit(); this.hunt(); }
    }
    if (s !== 'dim' && s !== 'blind' && s !== 'hunt' && !cordOn && n >= 2 && n < 5 && this.seen < 0.1 && (this.nextDim -= dt) <= 0 && this.near > 4.5) this.douse();
  }
  next() { const cordOn = this.lv.phase === 'cord', p = this.g.player.pos, L = ROUND.map((q, i) => ({ q, i, w: (i === this.last ? 0 : 1) * (0.5 + R()) * (areaAt(q[0], q[1]) === areaAt(p.x, p.z) ? 1.5 : 1) * (areaAt(q[0], q[1]) === areaAt(this.pos.x, this.pos.z) ? 0.8 : 1.15) * (cordOn ? 1 : 0.7 + 0.5 * this.lv.litAt(...q)) })).sort((a, b) => b.w - a.w)[0]; this.last = L.i; this.route(...L.q); this.set('walk'); }
  douse() { const p = this.g.player.pos, S = this.lv.stands.filter((s) => !s.used && !this.lv.onScreen(s.at[0], s.at[1])).map((s) => [Math.hypot(s.at[0] - p.x, s.at[1] - p.z), s]).filter((q) => q[0] > 2.6).sort((a, b) => a[0] - b[0])[0]; this.nextDim = 25; if (!S) return; this.spot = S[1].at; this.route(this.spot[0], this.spot[1]); this.path.push([this.spot[0], this.spot[1]]); this.stood = 0; this.bulb0 = 0; this.set('dim'); this.g.audio.hit('tick', { pos: this.mouthAt(), gain: 1.1, rate: 0.6, rev: 0.8, ref: 4 }); }
  wake() { const p = this.g.player.pos; this.bulb0 = 1; this.bulb = 1; this.b.bare = 1; this.at = [p.x, p.z]; this.nextDim = 50 + R() * 30; this.b.lamp = 0; const A = this.g.audio; A.hit('tick', { pos: this.mouthAt(), gain: 1.3, rate: 0.7 }); A.stinger(0.55); this.g.player.shake = Math.max(this.g.player.shake, 1.2); this.state = 'stand'; this.hunt(); }
  mouthAt() { return { x: this.pos.x, y: 1.9, z: this.pos.z }; }

  update(dt, t, live) {
    if (this.state === 'off') return; const g = this.g, A = g.audio, L = this.lv.L, cut = this.state === 'cut'; if (g.frozen && !cut) { live = false; this.speed = 0; } else this.t += dt; if (live && this.state !== 'lamp') this.think(dt); else if (this.state === 'lamp') this.near = Math.hypot(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z);
    if (live && !g.cheat.god && this.state !== 'lamp' && this.state !== 'off') { const p = g.player.pos, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), f = ((p.x - this.pos.x) * Math.sin(this.rot) + (p.z - this.pos.z) * Math.cos(this.rot)) / (d || 1); if ((this.state === 'hunt' && d < 0.8 && this.t > 0.35) || (this.state === 'blind' && this.t > 2.6 && d < 0.55 && f > 0.2) || (d < 0.5 && f > 0.3 && this.state !== 'dim')) { this.lv.die(); return; } }
    this.draw(dt, t);
    if (A.ok && !cut && this.speed > 0.15 && Math.floor(this.walk * 1.35) !== this._st) { this._st = Math.floor(this.walk * 1.35); const k = this.state === 'hunt' ? 1.05 : 0.6, f = A.tread(this.pos, k, null, this.near); if (this.state === 'hunt') g.player.shake = Math.max(g.player.shake, f || 0); if (this._st % 2) A.hit('drag', { pos: { x: this.pos.x, y: 0.1, z: this.pos.z }, gain: 0.5 * k, rate: 1.35, rev: 0.5, ref: 2.6 }); if (R() < 0.4) A.hit('tick', { pos: this.mouthAt(), gain: 0.35, rate: 1.7, rev: 0.4, ref: 2.4 }); }
    void L;
  }
  draw(dt, t, o = null) {
    const m = this.m, s = this.state, b = this.b, e = (k, v, r) => { b[k] += (v - b[k]) * Math.min(1, dt * r); }, dd = Math.min(...DOORS.map(([x, z]) => Math.hypot(this.pos.x - x, this.pos.z - z))), hunt = s === 'hunt', still = s === 'lamp' || (s === 'dim' && !this.path.length); e('go', clamp(this.speed / 1.3, 0, 1.15), 6); e('reach', hunt ? 0.55 + 0.45 * clamp(1.6 - this.near / 2.4) : 0, 4); e('bare', hunt ? 1 : this.seen > 0.35 ? 0.45 : s === 'blind' ? 0.8 : 0, 7); e('lamp', still ? 1 : 0, still ? 2.4 : 5); e('low', still ? 0 : clamp(1.7 - dd / 0.75), 7); e('blind', s === 'blind' ? 1 : 0, 6); e('stoop', still ? 0 : hunt ? 0.34 : 0.14, 3); e('scream', s === 'blind' && this.t < 2.6 ? 1 : 0, 9);
    const p = this.g.player.pos, w = wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.rot); e('look', s === 'search' ? 0.9 * Math.sin(this.t * 1.7) : s === 'stand' ? (this.seen > 0.2 ? clamp(w, -1, 1) : 0.7 * Math.sin(this.t * 0.9)) : hunt ? clamp(w, -0.7, 0.7) : s === 'lamp' && this.near < 2.1 && this.lv.peek ? clamp(w, -0.8, 0.8) * 0.5 : 0, s === 'lamp' ? 0.5 : 3.5);
    m.root.position.set(this.pos.x, 0, this.pos.z); m.root.rotation.y = this.rot; m.pose({ walk: this.walk / 1.25, go: b.go, reach: b.reach, stoop: b.stoop, look: b.look, bare: b.bare, lamp: b.lamp, low: b.low, blind: b.blind, scream: b.scream, tilt: s === 'search' ? 0.4 * Math.sin(this.t * 1.1) : 0, t, ...(o || {}) }); m.tail(dt, this.pos.x - Math.sin(this.rot) * 0.34, this.pos.z - Math.cos(this.rot) * 0.34);
    // the light is his
    const want = o && o.light !== undefined ? o.light : this.bulb0 ?? 1; this.bulb += (want - this.bulb) * Math.min(1, dt * (want > this.bulb ? 30 : 16)); const L = this.lv.L, st = this.state === 'hunt' ? 1.12 : 1; const c = o && o.cand ? o.cand : 1; L.targets.lamp = L.levels.lamp = this.bulb * st * c; m.light(clamp(L.lamp.intensity / 5.5 / c, 0, 1.3)); m.root.updateMatrixWorld(true); m.mouth.getWorldPosition(L.lamp.position); L.lampFill.position.copy(L.lamp.position).y += 0.06; const h = this.lv.fx.halos && this.lv.fx.halos[0]; if (h) h.s.position.copy(L.lamp.position);
    if (this.bulb > 0.02 && !(this._sk = ((this._sk || 0) + 1) % (this.g.gfx.q.shadowRes > 1024 ? 1 : 2))) L.lamp.shadow.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ the house, not quite as you left it
function arrowTex(txt = null) {
  const c = document.createElement('canvas'), S = (c.width = c.height = 256), x = c.getContext('2d'), j = (k = 7) => (R() - 0.5) * k; x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; if (txt) { x.font = 'bold 118px "Special Elite", "Courier New", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, S / 2, 112); } else { x.lineWidth = 25; x.beginPath(); x.moveTo(26, 128 + j()); x.quadraticCurveTo(110, 122 + j(20), 214, 128 + j()); x.stroke(); x.beginPath(); x.moveTo(150 + j(), 62 + j()); x.lineTo(222, 128); x.lineTo(148 + j(), 196 + j()); x.stroke(); }
  x.lineWidth = 4; for (let i = 0; i < 7; i++) { const a = 30 + R() * 196, b = 132 + R() * 30; x.beginPath(); x.moveTo(a, b); x.lineTo(a + j(4), b + 24 + R() * 58); x.stroke(); } for (let i = 0; i < 26; i++) { x.globalAlpha = 0.5; x.beginPath(); x.arc(R() * S, R() * S, R() * 3, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function chair(M) {
  const g = new THREE.Group(), add = (x0, x1, y0, y1, z0, z1) => { const m = boxMesh(M.cherry, x0, x1, y0, y1, z0, z1); m.castShadow = m.receiveShadow = true; g.add(m); }; add(-0.22, 0.22, 0.43, 0.47, -0.21, 0.21); for (const x of [-0.2, 0.165]) { add(x, x + 0.035, 0, 0.43, 0.165, 0.2); add(x, x + 0.035, 0, 1.0, -0.21, -0.175); } add(-0.2, 0.2, 0.92, 1.0, -0.208, -0.178); add(-0.2, 0.2, 0.62, 0.66, -0.205, -0.18); for (const x of [-0.115, -0.015, 0.085]) add(x, x + 0.03, 0.66, 0.92, -0.2, -0.185); return g;
}

export class Home extends LevelBase {
  constructor(game, W) {
    super(game, { scene: W.scene, items: {}, defaults: DEFAULTS, label: 'LEVEL 1 · THE FRONT ROOM' }); this.W = W; this.P = W.P; this.L = W.lights; this.fx = W.fx; this.M = W.M; this.deaths = 0; this.dark = 0; this.phase = 'lights'; this.hasTorch = true; this.noSag = true; this.fanSpeed = 0.5; this.stands = []; this.dress(); this.ai = new HostAI(this); this.build();
  }
  // everything here is taken away again by leave(): the house is on loan
  dress() {
    const M = this.M, P = this.P, L = this.L, H = (this.set2 = new THREE.Group()); this.scene.add(H); const add = (m) => { m.receiveShadow = true; H.add(m); return m; };
    for (const [x0, x1] of [[-5.3, -3.5], [-0.6, 1.2]]) add(boxMesh(M.brick, x0 - 0.02, x1 + 0.02, 0.83, 2.32, 3.9, 3.99)); add(boxMesh(M.brick, 5.58, 7.42, 0.83, 2.32, -6.99, -6.9));
    // where he has been standing, all this time
    for (const [x, z, a] of [[4.95, -3.15, PI], [6.5, -3.15, PI], [8.05, -3.15, PI], [5.3, -4.85, 0], [6.6, -4.85, 0], [7.9, -4.85, 0]]) { const c = chair(M); c.position.set(x, 2.9, z); c.rotation.set(PI, a, 0); H.add(c); }
    // two switches nobody ever noticed, because they have never been needed
    this.sw = {}; for (const [k, x, z, ry] of [['hFan', 2.913, 0.42, -PI / 2], ['hDin', 4.98, -1.087, PI]]) { const g = new THREE.Group(); g.position.set(x, 1.25, z); g.rotation.y = ry; g.add(mesh(rbox(0.078, 0.122, 0.008, 0.004, 2), M.ceramic, 0, 0, 0.004)); const t = new THREE.Group(); t.position.z = 0.01; t.add(mesh(new THREE.BoxGeometry(0.012, 0.032, 0.012), M.ceramic, 0, 0.012, 0.006)); t.rotation.x = -0.45; g.add(t); H.add(g); this.sw[k] = t; } this.sw.hHall = P.switch.toggle;
    // more lamps than there were
    const shade = new THREE.MeshStandardMaterial({ color: 0x5a4a36, roughness: 0.95, side: THREE.DoubleSide }); this.stands = STANDS.map((at) => { const g = new THREE.Group(), q = P.lamp.root.clone(true); q.position.set(-COUCH[0], 0, -COUCH[1]); q.visible = true; q.traverse((o) => { if (o.isMesh && o.material === M.lampshade) o.material = shade; if (o.isMesh && (o.material === M.bulb || o.geometry.type === 'SphereGeometry')) o.material = M.bulbOff; }); g.add(q); g.position.set(at[0], 0, at[1]); g.visible = false; H.add(g); const col = { x0: at[0] - 0.17, x1: at[0] + 0.17, z0: at[1] - 0.17, z1: at[1] + 0.17, off: true }; this.W.ctx.colliders.push(col); return { at, g, col, used: false }; });
    // the way out, in paint you can only see when there is nothing else to see by
    const AT = arrowTex(), OT = arrowTex('OUT'); this.paint = []; const put = (tex, p, n, d, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.8, 3.2, 1.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), y = V().crossVectors(n, d).normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().normalize(), y, n)); m.position.copy(p).addScaledVector(n, 0.012); m.renderOrder = 4; m.visible = false; H.add(m); this.paint.push(m); }, up = V(0, 1, 0);
    for (const [x, z, dx, dz] of [[-5.2, 0.2, 1, -0.3], [-4.3, 2.9, 1, -0.6], [-4.4, -2.6, 1, 0.35], [-3.2, -1.3, 1, 0.25], [-0.6, -1.5, 1, 0.8], [-0.2, 0.3, 1, 0.4], [1.6, 1.3, 1, 0.3], [2.0, -2.6, 0, 1], [3.9, 1.9, 1, 0.45], [8.9, -5.9, 0.1, 1], [9.0, -2.0, -1, 0.05], [6.6, -2.0, -1, 0.05], [3.9, -3.6, 0.1, 1], [4.3, -1.6, 0, 1], [4.4, 0.2, 0.3, 1], [5.0, 2.3, 0, 1]]) put(AT, V(x, 0, z), up, V(dx, 0, dz), 0.7);
    put(AT, V(2.915, 1.75, 3.4), V(-1, 0, 0), V(0, 0, -1), 0.7); put(AT, V(2.915, 1.75, -1.0), V(-1, 0, 0), V(0, 0, 1), 0.7); put(AT, V(3.3, 1.75, -1.085), V(0, 0, -1), V(1, 0, 0), 0.6); put(AT, V(6.1, 1.75, -1.085), V(0, 0, -1), V(-1, 0, 0), 0.7); put(AT, V(-2.0, 1.9, -3.915), V(0, 0, 1), V(1, 0, 0), 0.8); put(OT, V(5.0, 1.62, 3.93), V(0, 0, -1), V(-1, 0, 0), 0.72);
    this.was = { mats: ['wallLiving', 'wallFoyer', 'wallDining', 'wallHall', 'carpet', 'ceiling', 'rug', 'curtain', 'curtainGreen'].filter((k) => M[k] && M[k].color).map((k) => [M[k], M[k].color.clone()]), moon: L.moon.intensity, hemi: L.hemi.intensity, lampPos: L.lamp.position.clone(), fillPos: L.lampFill.position.clone(), fan: L.fan.position.clone(), fanCol: L.fan.color.clone(), halo: this.fx.halos ? this.fx.halos[0].s.position.clone() : null, near: this.W.ctx.neighborLit ? this.W.ctx.neighborLit.color.clone() : null };
  }
  tint(on) { for (const [m, c] of this.was.mats) { m.color.copy(c); if (on) m.color.multiply(new THREE.Color(0.7, 0.55, 0.46)); } }
  // give the house back
  leave() {
    const L = this.L, W = this.was, P = this.P; this.set2.visible = false; this.tint(false); this.ai.hide(); for (const s of this.stands) s.col.off = true; P.lamp.root.visible = true; P.lamp.collider.off = false; L.moon.intensity = W.moon; L.lamp.position.copy(W.lampPos); L.lampFill.position.copy(W.fillPos); L.fan.position.copy(W.fan); L.fan.color.copy(W.fanCol); L.fanAt = undefined; L.kitchenOff = false; L.fireLevel = 1; L.key = null; if (W.halo) this.fx.halos[0].s.position.copy(W.halo); this.fx.emberPts.visible = true; if (P.tv.smat.uniforms.power) P.tv.smat.uniforms.power.value = 1; P.tv.smat.uniforms.staticAmt.value = 1; P.door.pivot.rotation.y = 0; if (this.kept) { [this.g.gun.have, this.g.knife.have] = this.kept; this.kept = null; } L.lampOn = true; L.setPower(0); L.snap(); L.markShadows(); this.g.audio.fireLevel = 1;
  }

  build() {
    const P = this.P; this.hit('tv', V(-2.0, 0.6, -3.35), V(1.2, 0.9, 0.3), () => (this.S.hTv ? null : 'Turn off the TV'), () => this.off('hTv')); this.hit('fire', V(-6.3, 0.5, 0), V(0.6, 1.1, 1.1), () => (this.S.hFire ? null : 'Put out the fire'), () => this.off('hFire')); this.hit('fan', V(2.9, 1.25, 0.42), V(0.12, 0.3, 0.3), () => (this.S.hFan ? null : 'Turn off the living room light'), () => this.off('hFan')); this.hit('hall', V(3.12, 1.25, 3.35), V(0.12, 0.3, 0.3), () => (this.S.hHall ? null : 'Turn off the hall light'), () => this.off('hHall')); this.hit('din', V(4.98, 1.25, -1.1), V(0.3, 0.3, 0.12), () => (this.S.hDin ? null : 'Turn off the dining room light'), () => this.off('hDin'));
    this.hit('lamp', V(COUCH[0], 1.4, COUCH[1]), V(0.6, 2.2, 0.6), () => (this.ai.state === 'lamp' ? 'Turn off the lamp' : null), () => { this.g.audio.hit('tick', { gain: 0.8, rate: 0.6 }); this.peek = true; this.say(this.tried ? 'It won\'t turn off. It has moved its head.' : 'There is no switch on it. It is warm.', 3200); this.tried = true; });
    this.hit('door', V(5.0, 1.1, 3.95), V(1.0, 2.2, 0.15), () => (this.phase === 'dark' ? 'GET OUT' : 'Front door'), () => this.useDoor()); this.hit('photo', V(5.0, 1.55, -0.88), V(0.5, 0.6, 0.08), () => (this.phase === 'dark' ? null : 'Look at the photo'), () => this.say('This house, from the street. Every window is bricked up. Somebody is standing on the lawn with a lampshade on.')); for (const [x0, x1] of [[-5.3, -3.5], [-0.6, 1.2]]) this.hit('window', V((x0 + x1) / 2, 1.55, 3.88), V(x1 - x0, 1.45, 0.2), () => (this.phase === 'dark' ? null : 'Look outside'), () => this.say('Bricks. The mortar is still wet.'));
    // the cord is on his back, and it only counts from behind
    this.hit('cord', V(0, -0.42, 0), V(0.62, 1.3, 0.62), () => (this.phase === 'cord' && this.behind() ? 'PULL THE CORD' : null), () => this.pull(), this.ai.m.pull); void P;
  }
  behind() { const a = this.ai, p = this.g.player.pos; if (['hunt', 'cut', 'off'].includes(a.state)) return false; const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz); return d < 1.65 && (dx * Math.sin(a.rot) + dz * Math.cos(a.rot)) / (d || 1) < -0.05; }
  setup(seed) {
    this.seed = seed; const L = this.L, g = this.g, P = this.P, one = g.stage && g.house1; for (const k of Object.keys(DEFAULTS)) this.S[k] = false; this.dark = 0; this.phase = 'lights'; this.deaths = 0; this.dying = false; this.hasTorch = true; this.tried = this.peek = false; this.tweens = []; this.time = 0; this.set2.visible = true; this.tint(true); void one; if (!this.kept) this.kept = [g.gun.have, g.knife.have]; g.gun.have = g.gun.drawn = g.knife.have = false; g.gun.hud();
    for (const q of this.fx.glows || []) q.material.opacity = 0; for (const q of this.paint) q.visible = false; for (const s of this.stands) { s.used = false; s.g.visible = false; s.col.off = true; } if (this.sw.hHall) this.sw.hHall.rotation.x = -0.45; this.sw.hFan.rotation.x = this.sw.hDin.rotation.x = -0.45; P.lamp.root.visible = false; P.lamp.collider.off = false; P.door.pivot.rotation.y = 0; P.door.chain.rotation.z = 0; P.door.chain.position.y = 0;
    L.power = 1; L.moon.intensity = 0; L.hemi.intensity = g.gfx.q.lite ? 0.9 : 0.16; L.kitchenOff = true; L.fireLevel = 1; L.fanAt = undefined; L.key = null; L.flick = 0; if (this.W.ctx.neighborLit) this.W.ctx.neighborLit.color.setRGB(0.01, 0.01, 0.015); this.fx.emberPts.visible = true; if (P.tv.smat.uniforms.power) P.tv.smat.uniforms.power.value = 1; this.light(true); this.ai.buildGrid(); this.ai.start(); this.drawTV('WELCOME HOME'); g.audio.fireLevel = 1; L.markShadows();
  }
  drawTV(txt) { const tv = this.P.tv, c = tv.ctx; c.fillStyle = '#000'; c.fillRect(0, 0, 320, 240); c.fillStyle = '#ffe8c8'; c.font = '46px VT323'; c.textAlign = 'center'; c.fillText(txt, 160, 132); c.textAlign = 'left'; tv.smat.uniforms.staticAmt.value = 0.3; tv.tex.needsUpdate = true; }
  light(now) { const S = this.S, T = this.L.targets; T.fan = S.hFan ? 0 : 1; T.pendant = S.hHall ? 0 : 1; T.chand = S.hDin ? 0 : 1; T.closet = 0; if (now) for (const k of ['fan', 'pendant', 'chand', 'closet']) this.L.levels[k] = T[k]; }
  // how well lit it is where you are standing, not counting him
  litAt(x, z) { const S = this.S, a = areaAt(x, z), D = (px, pz, r) => clamp(1.25 - Math.hypot(x - px, z - pz) / r); if (a === 'foyer') return S.hHall ? 0 : 1; if (a === 'dining') return S.hDin ? 0 : 1; return Math.max(S.hFan ? 0 : 1, S.hFire ? 0 : 0.85 * D(-6.2, 0, 3.4), S.hTv ? 0 : 0.8 * D(-2, -3, 2.8)); }
  onScreen(x, z, y = 1.2) { const c = this.g.gfx.camera, v = (this._v ||= V()).set(x, y, z).project(c); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.1) return false; return !blocked(c.position, { x, y, z }, this.ai.walls); }

  // ------------------------------------------------------------ turning things off
  off(k) { if (this.S[k] || this.dying) return; this.g.player.tap = 1; this.set(k, true); }
  react(k, v, prev, local) {
    if (k === 'hCord' && v) { this.goDark(); return; } if (k === 'hGone' && v && !local) { this.g.onEscape(false); return; } if (!KEYS.includes(k) || !v) return; const A = this.g.audio, P = this.P, L = this.L, at = { hTv: [-2, -3.0], hFire: [-5.7, 0], hFan: [2.6, 0.42], hHall: [3.5, 3.2], hDin: [4.9, -1.5] }[k], first = this.dark === 0; this.dark = KEYS.filter((q) => this.S[q]).length; this.light(!local);
    if (k === 'hTv') { if (local) A.hit('tick', { gain: 1, rate: 0.7 }); this.tween(local ? 0.35 : 0.01, (e) => { const u = P.tv.smat.uniforms; if (u.power) u.power.value = 1 - e; }); } else if (k === 'hFire') { if (local) { A.hit('stone', { gain: 0.9, rate: 0.7 }); A.burst({ pos: V(-6.4, 0.4, 0), type: 'white', f: 5200, q: 0.5, d: 2.2, gain: 0.5, rev: 0.4 }); } this.tween(local ? 1.6 : 0.01, (e) => { L.fireLevel = 1 - e; }); setTimeout(() => { if (this.S.hFire) this.fx.emberPts.visible = false; }, local ? 1200 : 0); } else { const s = this.sw[k]; if (s) s.rotation.x = 0.45; if (local) { A.hit('tick', { gain: 1.2, rate: 0.55, rev: 0.6 }); if (A.powerDown && this.dark > 3) A.powerDown(); } }
    if (this.dark >= 5) this.phase = 'cord'; if (!local) { if (first && this.running) this.ai.leave(); return; } this.g.reprobe && setTimeout(() => this.running && this.g.reprobe(), 900);
    if (first) { this.ai.leave(); setTimeout(() => { if (!this.running) return; A.hit('fardrag', { pos: { x: this.ai.pos.x, y: 0.4, z: this.ai.pos.z }, gain: 1.5, rev: 0.7, ref: 5 }); }, 700); setTimeout(() => { if (this.running && !this.dying) this.say('The lamp by the couch has gone.', 3200); }, 2600); } else setTimeout(() => { if (this.running && !this.dying) this.ai.called(...at); }, 1300 + R() * 700);
    this.spare(); if (this.dark === 5) { A.stinger(0.4); setTimeout(() => this.running && this.say('One light left. It is the one he carries.', 4200), 1200); } this.g.player.shake = Math.max(this.g.player.shake, 0.25);
  }
  // there are more floor lamps each time you count them. None of them is lit
  spare() { const want = [0, 0, 1, 2, 3, 3][this.dark], S = this.stands; for (const s of S.filter((q) => !q.used && !this.onScreen(...q.at) && Math.hypot(q.at[0] - this.g.player.pos.x, q.at[1] - this.g.player.pos.z) > 1.2)) { if (S.filter((q) => q.used).length >= want) break; s.used = true; s.g.visible = true; s.col.off = false; this.ai.buildGrid(); } }
  voice(k) { const p = this.g.player.pos; this.ai.hear(p.x, p.z, 2.5 + 9 * k); if (!this.heardYou && Math.hypot(p.x - this.ai.pos.x, p.z - this.ai.pos.z) < 9 && this.dark) { this.heardYou = true; this.say('He knows your voice now.', 3600); } }
  onStep(surface, run) { const p = this.g.player, q = this.phase === 'cord'; this.ai.hear(p.pos.x, p.pos.z, p.crouch > 0.5 ? 0 : run ? 6 : q ? 1.1 : 1.9); }
  onHunt() { const A = this.g.audio; if (A.ok) A.howl('host', 'scr_host', () => this.ai.mouthAt(), { gain: 1.7, ref: 7, cut: true }); this.g.player.shake = Math.max(this.g.player.shake, 0.6); }
  onLost() {}
  pull() {
    if (this.phase !== 'cord' || !this.behind()) return; this.g.player.tap = 1; this.set('hCord', true);
  }
  goDark() {
    const A = this.g.audio, a = this.ai, p = this.g.player; this.phase = 'dark'; a.bulb0 = 0; a.bulb = 0; a.relight = 12.5; a.state = 'blind'; a.t = 0; a.path = []; p.torch.on = false; this.hasTorch = false; A.hit('tick', { gain: 1.5, rate: 0.5 }); A.duckAll(0, 0.01); setTimeout(() => { A.duckAll(1, 0.004); A.wail('host', 'scr_host', () => a.mouthAt(), { gain: 1.8, choir: 2 }); A.stinger(0.5); p.shake = Math.max(p.shake, 2.2); }, 850); this.glow = 0; for (const q of this.paint) q.visible = true; this.say('<b>RUN.</b>', 2200);
  }
  relit() { this.g.audio.hit('tick', { pos: this.ai.mouthAt(), gain: 1.5, rate: 0.6 }); this.g.audio.stinger(0.5); }
  useDoor() { if (this.phase !== 'dark') { this.g.audio.rattle(V(5.4, 1, 3.95)); this.ai.hear(5, 3.4, 7); this.say(this.phase === 'cord' ? 'It won\'t open. There is still a light on.' : 'It won\'t open while there is a light on.', 3200); return; } if (this.S.hGone) return; this.S.hGone = true; this.g.onEscape(true); }

  threats() { const a = this.ai; return ['off', 'cut', 'lamp'].includes(a.state) ? [] : [{ x: a.pos.x, z: a.pos.z, k: a.state === 'dim' ? 0.3 : Math.max(0.8, a.seen), r: a.state === 'dim' ? 5 : 11, hot: a.hunting || a.state === 'blind' }]; }
  danger() { const a = this.ai, s = a.state; return s === 'hunt' || s === 'blind' ? 1 : ['off', 'cut', 'lamp'].includes(s) ? 0.12 : s === 'dim' ? 0.05 : Math.max(a.seen * 0.8, s === 'look' || s === 'search' ? 0.5 : 0, 0.4 * clamp(1 - a.near / 11), 0.15); }
  stage() { return this.phase === 'lights' ? KEYS.find((k) => !this.S[k]) || 'cord' : this.phase; }
  objective() { if (this.phase === 'dark') return 'GET OUT.<br>Follow the paint to the front door.'; if (this.phase === 'cord') return 'One light left: his.<br>Get behind him and pull the cord.'; const n = 5 - this.dark; return `Turn off every light · ${n} left${LIGHTS.map(([k, w]) => `<br>${this.S[k] ? '☒' : '☐'} ${w}`).join('')}${this.dark ? '<br>He sees what is lit. Stay in the dark.' : ''}`; }
  hint() { const how = ['He only sees what there is light on. Dark rooms are safe, if your torch is off.', 'Crouch when he is near. Running and switches can be heard.']; this.hintFrom({ hTv: [...how, 'The TV is at the end of the living room. Look at it and press E.'], hFire: [...how, 'The fireplace is in the living room. Look at it and press E.'], hFan: [...how, 'The living room switch is on the wall by the way into the hall.'], hHall: [...how, 'The hall switch is on the wall to the left of the front door.'], hDin: [...how, 'The dining room switch is on the wall next to the way into the hall.'], cord: ['His cord hangs down his back.', 'He stops for a few seconds in every room. Crouch, and come up behind him.', 'Torch off, crouch, wait until he is facing away from you, get right behind him and press E on the cord.'], dark: ['Run.', 'The painted arrows point to the front door.', 'Front door, press E.'] }); }
  inventoryList() { return []; }
  restore(d) { const S = { ...d.S, hCord: false, hGone: false }; super.restore({ ...d, S }); if (this.dark) { this.ai.b.lamp = 0; this.P.lamp.collider.off = true; this.ai.buildGrid(); this.ai.start([8.9, -2.1]); } this.spare(); }
  resumePose() { this.startPose(); }
  startPose() { const p = this.g.player; p.pos.set(-2.2, 0, 0.5); p.gy = 0; p.vel.set(0, 0, 0); p.setView(0.04, -0.1); p.torch.on = false; }

  // ------------------------------------------------------------ when he finds you
  lampKey() { const L = this.L, T = { position: V() }; return { color: L.fan.color, position: L.fan.position, target: T, shadow: L.fan.shadow, castShadow: false, angle: 1, get intensity() { return L.fanAt || 0; }, set intensity(v) { L.fanAt = v; } }; }
  unkey() { const L = this.L; L.key = null; L.fanAt = undefined; L.fan.position.copy(this.was.fan); L.fan.color.copy(this.was.fanCol); L.fan.shadow.needsUpdate = true; }
  async die() {
    if (this.g.cheat.god || this.dying || this.S.hGone) return; this.dying = true; this.deaths++; const g = this.g, A = g.audio, D = g.director, ply = g.player, film = g.gfx.film.uniforms, ai = this.ai; if (this.focus) this.leaveFocusSilently(); ai.set('cut'); this.L.key = this.lampKey();
    await D.play(async (d) => {
      await jump.host(this, d); film.fade.value = 1; film.glitch.value = 0; g.gfx._ov = null; A.tension(0); await d.wait(1); A.hit('tick', { gain: 0.7, rate: 0.6 }); g.ui.titlecard('LIGHTS OUT.', this.deaths > 1 ? `${this.deaths} TIMES NOW` : 'HE SAW YOU'); await d.wait(2.6); g.ui.titlecard(null); this.respawn(); d.fov = 72; d.setShot(V(ply.pos.x, 1.62, ply.pos.z), V(ply.pos.x - Math.sin(ply.yaw) * 3, 1.5, ply.pos.z - Math.cos(ply.yaw) * 3)); await d.wait(0.4); await d.fade(0, 1);
    }, { skippable: false, letterbox: false }); film.fade.value = 0; this.unkey(); this.dying = false; this.say(this.deaths === 1 ? 'The couch again. The lights you put out are still out. He can only see what is <b>lit</b>.' : 'Somebody has carried you back to the couch.', 4800);
  }
  respawn() { const p = this.g.player; if (this.phase === 'dark') { this.S.hCord = false; this.phase = 'cord'; this.hasTorch = true; for (const q of this.paint) q.visible = false; } this.startPose(); this.ai.reset(); void p; }

  // ------------------------------------------------------------ cutscenes
  async intro() {
    const g = this.g, D = g.director, A = g.audio, ui = g.ui, film = g.gfx.film.uniforms, ai = this.ai, eye = V(-2.4, 0.9, 1.36); this.startPose(); film.fade.value = 1; ui.vhs('on'); ui.eyes('closed'); ai.set('cut'); ai.pos.set(COUCH[0], 0, COUCH[1]); const pose = (o) => { this.cutPose = o; }, up = V(-2.6, 1.6, 1.3), bent = { lamp: 0, low: 1, stoop: 1, stroke: 1, bare: 0.7, look: 0, nod: 0.25, light: 0.7, cand: 0.3 }; ai.bulb = 0.7; ai.rot = 0.12; ai.draw(0, this.time, bent); { const q = ai.m.head.getWorldPosition(V()); ai.pos.x += eye.x + 0.06 - q.x; ai.pos.z += eye.z - 0.16 - q.z; ai.draw(0, this.time, bent); ai.m.head.getWorldPosition(up); }
    await D.play(async (d) => {
      d.fov = 62; ai.b.lamp = 0; pose(bent); d.setShot(eye, up, 0.3); A.duckAll(0.25, 0.05); await d.wait(1.6); A.hit('hum', { gain: 0.9, rev: 0.2 }); await d.wait(1.2); d.fade(0, 0.1); ui.eyes('half'); await d.move({ path: [eye], look: [up, up.clone().add(V(0.05, -0.05, 0))], dur: 2.6, ez: 'sine' }); ui.eyes('closed'); await d.wait(0.9); A.hit('creak', { gain: 0.8, rate: 0.6 });
      A.duckAll(1, 0.4); ui.eyes('half'); await d.task(1.5, (k) => { pose({ lamp: 0, low: 1 - k, stoop: 1 - 0.8 * k, stroke: 1 - k, bare: 0.7 * (1 - k), look: 0, nod: 0.25 * (1 - k), light: 0.7, cand: 0.3 + 0.5 * k }); ai.m.head.getWorldPosition(d.look); }, 'inOut'); ui.eyes('closed'); await d.wait(0.55); ai.pos.set(COUCH[0], 0, COUCH[1]); pose({ lamp: 1, low: 0, stoop: 0, bare: 0, look: 0, light: 1 }); ai.rot = COUCH[2]; ai.b.lamp = 1; ui.eyes('open'); await d.move({ path: [eye], look: [V(-3.35, 1.9, 1.85), V(-3.3, 2.0, 1.75), V(-2.0, 2.7, 0.2), V(-1.8, 2.4, -0.6)], dur: 4, ez: 'sine' }); await d.blink(1);
      await d.move({ path: [eye, V(-2.35, 1.15, 1.1), V(-2.2, 1.62, 0.5)], look: [V(-1.8, 2.4, -0.6), V(-2.0, 1.2, -2.5), V(-2, 0.75, -3.5)], dur: 3.2, ez: 'inOut', roll: 0 }); ui.titlecard('LEVEL ONE', 'THE FRONT ROOM'); await d.move({ path: [V(-2.2, 1.62, 0.5), V(-2.15, 1.55, -0.9)], look: [V(-2, 0.6, -3.5)], dur: 3.6, ez: 'sine' }); ui.titlecard(null); this.drawTV('LIGHTS OUT'); A.stinger(0.3); d.glitch(0.6, 0.6); await d.wait(1.5);
    }, { skippable: true });
    this.cutPose = null; film.fade.value = 0; ui.eyes('open'); ui.titlecard(null); A.tension(0.1); A.duckAll(1, 0.3); ai.start(); this.startPose(); this.drawTV('LIGHTS OUT'); this.say('Turn off every light in the house.', 4200);
  }
  async ending() {
    const g = this.g, D = g.director, A = g.audio, ui = g.ui, L = this.L, P = this.P, ai = this.ai, film = g.gfx.film.uniforms, O = new THREE.Group(), M = this.M; this.scene.add(O); L.key = this.lampKey(); ai.set('cut'); ai.m.root.visible = ai.m.flex.visible = false; for (const q of this.paint) q.visible = false; ai.bulb0 = 0; const Z = 7.6, black = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }), wall = (x0, x1, y0, y1, z0, z1) => O.add(boxMesh(black, x0, x1, y0, y1, z0, z1)); wall(3.2, 3.3, -0.6, 4, 4.15, 8.4); wall(6.7, 6.8, -0.6, 4, 4.15, 8.4); wall(3.2, 6.8, 3.4, 3.5, 4.15, 8.4); wall(3.2, 6.8, -0.6, 4, Z + 0.25, Z + 0.35);
    const fl = boxMesh(M.floorWood2 || M.woodDark, 3.3, 6.7, -0.05, 0.02, 4.1, Z + 0.25); fl.receiveShadow = true; O.add(fl); const slab = mesh(rbox(0.94, 2.12, 0.05, 0.008, 2), M.cherry, 5, 1.08, Z + 0.02), fr = [boxMesh(M.trim, 4.42, 4.53, 0, 2.26, Z - 0.02, Z + 0.1), boxMesh(M.trim, 5.47, 5.58, 0, 2.26, Z - 0.02, Z + 0.1), boxMesh(M.trim, 4.42, 5.58, 2.15, 2.26, Z - 0.02, Z + 0.1)]; for (const m of [slab, ...fr]) { m.castShadow = m.receiveShadow = true; O.add(m); } for (const [y0, y1] of [[0.18, 0.95], [1.12, 1.98]]) for (const [x0, x1] of [[4.63, 4.95], [5.05, 5.37]]) O.add(boxMesh(M.woodDark, x0, x1, y0, y1, Z - 0.012, Z)); O.add(mesh(new THREE.SphereGeometry(0.034, 18, 12), M.brass, 5.38, 1.03, Z - 0.05)); const num = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), canvasMat(256, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#d9b45a'; c.font = 'bold 140px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('10', w / 2, h / 2 + 6); }, { rough: 0.4 })); num.material.transparent = true; num.position.set(5, 1.56, Z - 0.02); num.rotation.y = PI; O.add(num);
    const leak = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.35, 0.16), fog: false })); leak.position.set(5, 0.03, Z - 0.03); leak.rotation.y = PI; O.add(leak); O.add(mesh(rbox(0.9, 0.014, 0.52, 0.005, 2), M.rug || M.carpet, 5, 0.03, Z - 0.42)); const gun = g.gun.model.clone(true), kn = g.knife.model ? g.knife.model.clone(true) : null; gun.visible = true; gun.traverse((o) => { o.visible = true; o.frustumCulled = false; }); gun.position.set(4.86, 0.062, Z - 0.42); gun.rotation.set(0, 0.7, PI / 2); gun.scale.setScalar(1.15); O.add(gun); if (kn) { kn.visible = true; kn.traverse((o) => { o.visible = true; o.frustumCulled = false; }); kn.position.set(5.2, 0.052, Z - 0.44); kn.rotation.set(0, -0.5, PI / 2); kn.scale.setScalar(1.15); O.add(kn); }
    const key = (x, y, z, i, c = 0xff6a4a) => { const k = L.key; k.color.setHex(c); k.position.set(x, y, z); k.intensity = i; L.fan.shadow.needsUpdate = true; }; key(5, 2.6, 6.2, 0);
    await D.play(async (d) => {
      d.fov = 62; film.fade.value = 0; d.setShot(V(5, 1.6, 2.5), V(5, 1.3, 4)); key(5, 1.5, 6.9, 1.2); A.unlock(V(5.4, 1, 3.95)); A.rattle(V(5.3, 1.3, 3.95)); await d.wait(0.35); A.creak(V(5, 1, 3.95), 2, 0.2, 80); d.task(1.5, (k) => { P.door.pivot.rotation.y = 1.5 * k; P.door.chain.rotation.z = -0.9 * k; L.fan.shadow.needsUpdate = true; }, 'out'); await d.move({ path: [V(5, 1.6, 2.5), V(5, 1.58, 3.7), V(5, 1.62, 5.0)], look: [V(5, 1.3, 4), V(5, 1.3, 7.6)], dur: 2.3, ez: 'inOut' }); A.duckAll(0.12, 0.3); await d.wait(0.7);
      d.fov = 50; key(4.4, 2.1, 6.3, 3.4, 0xffb27a); await d.move({ path: [V(5, 1.62, 5.0), V(5, 1.5, 5.9)], look: [V(5, 1.3, 7.6), V(5, 1.5, 7.6)], dur: 2.6, ez: 'sine' }); d.task(2.4, (k) => { key(4.4 + 0.25 * k, 2.1 - 1.3 * k, 6.3 + 0.45 * k, 3.4 - 1.9 * k, 0xffb27a); }, 'inOut'); await d.move({ path: [V(5, 1.5, 5.9), V(5.02, 0.95, 6.45)], look: [V(5, 1.5, 7.6), V(5.02, 0.05, 7.2)], dur: 2.6, ez: 'inOut' }); await d.wait(1.7);
      // and behind you, in the doorway, somebody finds the switch
      A.duckAll(0, 0.1); key(5, 2.4, 6.2, 0.12, 0xffb27a); d.fov = 62; ai.m.root.visible = true; ai.pos.set(5, 0, 2.9); ai.rot = 0; Object.assign(ai.b, { lamp: 1, go: 0, reach: 0, bare: 0, low: 0, blind: 0, scream: 0 }); this.cutPose = { lamp: 1, low: 0, stoop: 0, light: 0 }; await d.task(0.7, (k) => { const a = PI * k; d.look.set(5 + Math.sin(a) * 1.6, 1.3 + 0.2 * k, 6.45 + Math.cos(a) * 1.6); d.pos.y = 0.95 + 0.6 * k; }, 'inOut'); await d.wait(1.3); A.duckAll(1, 0.01); A.hit('tick', { gain: 1.6, rate: 0.6 }); this.cutPose = { lamp: 1, low: 0, stoop: 0, light: 1 }; await d.wait(1.6); d.task(1.7, (k) => { this.cutPose = { lamp: 1 - k, low: 0.5 * k, stoop: 0.4 * k, bare: k, light: 1, look: 0, nod: 0.12 * k }; }, 'inOut'); A.hit('croak', { gain: 1.1 }); await d.wait(2.1);
      this.cutPose = { lamp: 0, low: 0.5, stoop: 0.4, bare: 1, light: 0 }; A.hit('tick', { gain: 1.6, rate: 0.5 }); await d.wait(0.15); key(5, 2, 6, 0); await d.wait(0.9); A.wail('host', 'scr_host', null, { gain: 1.4, choir: 2 }); d.shake(1.5); film.fade.value = 1; await d.wait(1.6); ui.titlecard('ONE DOOR LEFT', ''); A.tension(0); await d.wait(3); ui.titlecard(null);
    }, { skippable: true }); this.cutPose = null; film.fade.value = 1; ui.titlecard(null); A.duckAll(1, 0.3); O.removeFromParent(); this.unkey(); ai.hide();
  }

  // ------------------------------------------------------------ per frame
  update(dt, t) {
    const g = this.g, P = this.P, L = this.L, S = this.S, A = g.audio; this.time += dt; if (this.updateTweens(dt)) L.markShadows(); const u = P.tv.smat.uniforms; u.time.value = t; L.tvLevel = S.hTv ? 0 : 0.8 + 0.2 * Math.sin(t * 9); L.tvColor.setRGB(1, 0.8, 0.6); this.fanSpeed += ((S.hFan ? 0 : 1.7) - this.fanSpeed) * Math.min(1, dt * 0.4); P.fan.rotor.rotation.y += dt * this.fanSpeed; for (const c of P.curtains) c.rotation.z = Math.sin(t * 0.45 + c.userData.phase) * 0.006;
    for (const s of this.fx.shafts) s.mesh.visible = false; // no moon gets past bricks
    const live = this.running && !g.director.active && !this.dying, a = this.ai; if (this.cutPose) { a.t += dt; a.draw(dt, t, this.cutPose); } else a.update(dt, t, live);
    if (this.phase === 'dark') { this.glow = Math.min(1, (this.glow || 0) + dt * 1.4); for (let i = 0; i < this.paint.length; i++) this.paint[i].material.opacity = this.glow * (0.8 + 0.2 * Math.sin(t * 2 + i)); }
    if (live) { this.spareT = (this.spareT || 0) - dt; if (this.spareT <= 0) { this.spareT = 1.5; this.spare(); } }
    if (!this.inspecting) this.inspectLight.intensity = 0; this.updateCommon(dt, t); A.fireLevel = S.hFire ? 0 : L.fireLevel ?? 1; if (A.setLoopGain) A.setLoopGain('static', S.hTv ? 0 : 0.03);
  }
}
