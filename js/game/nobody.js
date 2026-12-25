// How the last one hunts. It has no face, so it listens. It walks bent double with its arms hanging, and when it has found you it goes
// down on all fours. It never needs a door: it climbs into the nearest wall and comes out of the one beside you. If you hide it looks for
// you, gives up, and walks away. Sometimes it really has. (The clocks stop while it is about. If they don't start again, it hasn't.)
import * as THREE from 'three';
import { Nobody, SC } from '../terror/nobody.js';
import { Breach } from '../terror/breach.js';
import { ROOMS, zoneOf } from '../terror/house.js';
import { blocked } from './watchers.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, R = Math.random, r = (a, b) => a + R() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot;
export const OUT = 1.14 * SC;
const CELL = 0.25, X0 = -9, Z0 = -38.5, NX = 200, NZ = 190;
const NEXT = { start: ['hall'], low: ['hall', 'back'], flip: ['hall', 'back'], back: ['low', 'flip', 'pass'], pass: ['back', 'hall'], giant: ['hall'], hall: ['start', 'low', 'flip', 'giant', 'pass'], lift: ['hall'] };
// places it likes to walk to
const HAUNTS = [[5, 4.6], [5, -3], [5, -10.5], [5, -18.4], [5, -24], [5, -31], [-1, 1.4], [-4.6, -1.8], [-0.2, -8.2], [-5.2, -11.8], [0.6, -22], [-4.9, -25.5], [-7.8, -14], [-7.8, -27], [-2.6, -33.2], [11, -10], [15.5, -20], [22, -26], [31, -22], [29, -9.5]];

export class NobodyAI {
  constructor(lv) {
    this.lv = lv; this.g = lv.g; this.lite = !!this.g.gfx.q.lite; const m = (this.m = new Nobody(this.lite)); lv.scene.add(m.root); this.br = [new Breach(lv.scene, this.lite), new Breach(lv.scene, this.lite)]; this.bi = 0; this.pos = V(5, 0, 5); this.rot = Math.PI; this.o = {}; this.path = []; this.walls = lv.W.ctx.colliders.filter((c) => c.h > 1.2); this.fade = 0; this.reset(); m.onPlant = (f, x, z) => this.plant(f, x, z); this.build(); this.spots = this.findSpots(); this.show(false);
  }
  reset() { this.state = 'off'; this.t = 0; this.speed = 0; this.aware = 0; this.near = 99; this.crawl = 0; this.path = []; this.lost = 0; this.lastSeen = -99; this.dived = -99; this.at = null; this.legs = 0; this.maw = 0; this.press = 0; this.cur = null; this.o = {}; this.drop = 0; this.goal = null; this.ov = null; this.show(false); for (const b of this.br) b.close(); }
  show(v) { this.m.visible = this.m.root.visible = v; if (v && !this.up) this.m.settle(); this.up = v; }
  set(s) { this.state = s; this.t = 0; }
  // it is somewhere you could see it
  get out() { return this.up && this.state !== 'off'; }
  get hunting() { return ['hunt', 'drop', 'grab', 'fall'].includes(this.state) || (this.state === 'out' && this.goal === 'hunt'); }
  get about() { return !['off', 'away', 'cut'].includes(this.state); }

  // ------------------------------------------------------------ the floor
  build() {
    const g = (this.grid = new Uint8Array(NX * NZ)); for (const k in ROOMS) { if (k === 'lift') continue; const q = ROOMS[k], i0 = Math.max(0, Math.ceil((q.x0 - 0.18 - X0) / CELL)), i1 = Math.min(NX - 1, Math.floor((q.x1 + 0.18 - X0) / CELL)), j0 = Math.max(0, Math.ceil((q.z0 - 0.18 - Z0) / CELL)), j1 = Math.min(NZ - 1, Math.floor((q.z1 + 0.18 - Z0) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * NX + i] = 1; }
    const rad = 0.29; for (const c of this.lv.W.ctx.colliders) { if (c.off && c !== this.lv.P.table && c !== this.lv.P.lift.col) continue; const i0 = Math.max(0, Math.ceil((c.x0 - rad - X0) / CELL)), i1 = Math.min(NX - 1, Math.floor((c.x1 + rad - X0) / CELL)), j0 = Math.max(0, Math.ceil((c.z0 - rad - Z0) / CELL)), j1 = Math.min(NZ - 1, Math.floor((c.z1 + rad - Z0) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, dx = x - clamp(x, c.x0, c.x1), dz = z - clamp(z, c.z0, c.z1); if (dx * dx + dz * dz < rad * rad) g[j * NX + i] = 0; } }
    this.D = new Int32Array(NX * NZ); this.Q = new Int32Array(NX * NZ);
  }
  cellOf(x, z) { return [clamp(Math.round((x - X0) / CELL), 0, NX - 1), clamp(Math.round((z - Z0) / CELL), 0, NZ - 1)]; }
  free(x, z) { const [i, j] = this.cellOf(x, z); return this.grid[j * NX + i] === 1; }
  nearest(x, z) { const [ci, cj] = this.cellOf(x, z); for (let q = 0; q < 14; q++) { let best = null, bd = 1e9; for (let dj = -q; dj <= q; dj++) for (let di = -q; di <= q; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== q) continue; const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < NX && j < NZ && this.grid[j * NX + i]) { const e = di * di + dj * dj; if (e < bd) { bd = e; best = [i, j]; } } } if (best) return best; } return [ci, cj]; }
  // the way there on foot. Returns how far it is, or Infinity
  route(tx, tz, from = this.pos, keep = true) {
    const [si, sj] = this.nearest(from.x, from.z), [ti, tj] = this.nearest(tx, tz), D = this.D.fill(-1), q = this.Q, S = sj * NX + si, G = this.grid; let h = 0, n = 0; D[tj * NX + ti] = 0; q[n++] = tj * NX + ti; while (h < n) { const c = q[h++]; if (c === S) break; const i = c % NX, v = D[c] + 1; if (i > 0 && D[c - 1] < 0 && G[c - 1]) { D[c - 1] = v; q[n++] = c - 1; } if (i < NX - 1 && D[c + 1] < 0 && G[c + 1]) { D[c + 1] = v; q[n++] = c + 1; } if (c >= NX && D[c - NX] < 0 && G[c - NX]) { D[c - NX] = v; q[n++] = c - NX; } if (c < NX * (NZ - 1) && D[c + NX] < 0 && G[c + NX]) { D[c + NX] = v; q[n++] = c + NX; } }
    if (D[S] < 0) { if (keep) this.path = []; return Infinity; } const P = []; let c = S, guard = 0, len = 0; while (D[c] > 0 && guard++ < 1500) { const i = c % NX, j = (c / NX) | 0; let best = c, bd = D[c], bl = 1; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if ((!di && !dj) || a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (D[k] < 0 || D[k] >= bd || (di && dj && (!G[j * NX + a] || !G[b * NX + i]))) continue; best = k; bd = D[k]; bl = di && dj ? 1.414 : 1; } if (best === c) break; c = best; len += bl * CELL; P.push([X0 + (c % NX) * CELL, Z0 + ((c / NX) | 0) * CELL]); } if (keep) this.path = P; return len;
  }
  clear(ax, az, bx, bz) { const n = Math.ceil(hyp(bx - ax, bz - az) / 0.12); for (let i = 1; i <= n; i++) if (!this.free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; }
  face(a, dt, k = 6) { const d = wrap(a - this.rot), m = clamp(d * Math.min(1, dt * k), -dt * k * 1.4, dt * k * 1.4); this.rot += m; }
  go(dt, sp, turn = 5) {
    while (this.path.length > 1 && hyp(this.path[1][0] - this.pos.x, this.path[1][1] - this.pos.z) < 4 && this.clear(this.pos.x, this.pos.z, ...this.path[1])) this.path.shift(); const p = this.path[0]; if (!p) { this.speed += (0 - this.speed) * Math.min(1, dt * 8); return true; }
    const dx = p[0] - this.pos.x, dz = p[1] - this.pos.z, d = hyp(dx, dz), a = Math.atan2(dx, dz), off = Math.abs(wrap(a - this.rot)); if (d > 0.05) this.face(a, dt, turn); const want = sp * (off > 1.3 ? 0.3 : off > 0.6 ? 0.68 : 1); this.speed += (want - this.speed) * Math.min(1, dt * (want < this.speed ? 7 : 3.2)); const m = Math.min(d, this.speed * dt); if (d > 1e-4) { this.pos.x += (dx / d) * m; this.pos.z += (dz / d) * m; } if (d - m < 0.12) this.path.shift(); return !this.path.length;
  }

  // ------------------------------------------------------------ the walls
  // every place there is room to come out of one
  findSpots() {
    const L = [], P = this.lv.P; for (const w of P.walls) { if ((w.k === 'flip' && w.side === 'n') || (w.k === 'giant' && w.side === 'n') || ((w.k === 'start' || w.k === 'low') && w.side === 's') || w.k === 'pass') continue; for (let a = w.a0 + 0.95; a <= w.a1 - 0.95; a += 0.55) { const q = w.X ? V(w.at, 0, a) : V(a, 0, w.at), n = w.n, side = V(n.z, 0, -n.x); if (![0.5, 0.95, 1.4].every((d) => this.free(q.x + n.x * d, q.z + n.z * d))) continue; if ([-0.8, -0.4, 0, 0.4, 0.8].some((s) => this.free(q.x - n.x * 0.08 + side.x * s, q.z - n.z * 0.08 + side.z * s))) continue; if ((P.hung || []).some(([x, z, s = 1]) => hyp(x - q.x, z - q.z) < 0.35 + 0.55 * s)) continue; L.push({ q, n, k: w.k, mat: w.mat, top: w.h, h: w.k === 'low' ? 0.6 : 1.35, x: q.x + n.x * OUT, z: q.z + n.z * OUT }); } } return L;
  }
  sees(ax, az, bx, bz, h = 1.1) { return !blocked({ x: ax, y: h, z: az }, { x: bx, y: h, z: bz }, this.walls); }
  // would you be looking at it?
  onScreen(x, y, z) { const v = (this._v ||= V()).set(x, y, z).project(this.g.gfx.camera), c = this.g.gfx.camera.position; return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 1.1 && this.sees(c.x, c.z, x, z); }
  pick(score) { let b = null, bs = -1e9; for (const s of this.spots) { const v = score(s); if (v > bs) { bs = v; b = s; } } return bs > -1e8 ? b : null; }
  // into the nearest wall, and out of `s`. After that: goal
  dive(s, goal, wait = 0) {
    const e = this.pick((q) => { const d = hyp(q.x - this.pos.x, q.z - this.pos.z); return d > 9 || q.k !== zoneOf(this.pos) ? -1e9 : -d - (this.clear(this.pos.x, this.pos.z, q.x, q.z) ? 0 : 3); }); if (!e || !s) return false; if (!Number.isFinite(this.route(e.q.x + e.n.x * 0.9, e.q.z + e.n.z * 0.9))) return false; this.ent = e; this.ext = s; this.goal = goal; this.hold = wait; this.set('to'); this.dived = this.lv.time; return true;
  }
  inside(s, goal, wait = 0) { this.show(false); this.ext = s; this.goal = goal; this.hold = wait; this.from = this.from || V(s.q.x, 1.2, s.q.z); this.set('wall'); this.wt = 0.5 + Math.min(1.5, hyp(this.from.x - s.q.x, this.from.z - s.q.z) / 14) + wait; }
  breach(s) { const b = (this.cur = this.br[(this.bi ^= 1)]); b.open(s.q, s.n, s.h, s.mat, s.top); return b; }
  scratch(dt, p, k = 1) { if ((this.sc = (this.sc || 0) - dt) > 0) return; this.sc = r(0.09, 0.2); this.g.audio.hit('scratch', { pos: p, gain: 0.75 * k, rate: r(0.75, 1.25), rev: 0.35, ref: 2.6 }); if (R() < 0.16) this.g.audio.hit('bones', { pos: p, gain: 0.6 * k, rate: r(0.8, 1.2), ref: 2.4 }); }
  begin(s, D) { this.P = { q: s.q, n: s.n, h: s.h, k: 0 }; this.took = D; this.breach(s); this.rot = Math.atan2(s.n.x, s.n.z); this.pos.set(s.x, 0, s.z); this.show(true); this.m.settle(); this.crawl = 1; this.speed = 0; this.torn = false; this.set('out'); this.g.audio.hit('paperstretch', { pos: this.pAt(s), gain: 1.3, ref: 3.4, rev: 0.4 }); }
  pAt(s) { return { x: s.q.x + s.n.x * 0.2, y: s.h, z: s.q.z + s.n.z * 0.2 }; }

  // ------------------------------------------------------------ what it knows
  sense(dt) {
    const g = this.g, p = g.player, x = p.pos.x, z = p.pos.z, dx = x - this.pos.x, dz = z - this.pos.z, d = hyp(dx, dz), hid = this.lv.hid; this.near = d; let v = 0; this.los = !hid && d < 26 && this.sees(this.pos.x, this.pos.z, x, z, 1.0);
    if (this.los) { const f = (dx * Math.sin(this.rot) + dz * Math.cos(this.rot)) / (d || 1), mv = hyp(p.vel.x, p.vel.z), low = p.crouch > 0.5; v = clamp(1.75 - d / 12, 0.22, 1.7) * (f > 0 ? 1 : d < 3 ? 0.8 : 0.3) * (low ? 0.5 : 1) * (mv < 0.2 ? 0.6 : mv > 2.4 ? 1.5 : 1); if (p.torch.on && f > -0.2) v = Math.max(v, 0.55) * 1.35; this.lastSeen = this.lv.time; this.at = [x, z]; } this.aware = clamp(this.aware + (v > 0 ? v * dt * (0.75 + 0.12 * this.lv.fuses) : -dt * 0.2)); return v;
  }
  // something made a noise
  hear(x, z, loud) {
    if (['off', 'cut', 'grab', 'fall'].includes(this.state) || this.g.frozen) return; if (this.state === 'over') { if (loud > 5 && !this.ov.hang && hyp(x - this.pos.x, z - this.pos.z) < 9) this.ov.spot = 1; return; } const d = hyp(x - this.pos.x, z - this.pos.z), w = this.sees(this.pos.x, this.pos.z, x, z, 1) ? 1 : 0.72, k = loud * w; if (this.state === 'away') { if (loud > 5) this.rest -= 0.5; this.at = [x, z]; return; } if (d > k) return; this.at = [x, z]; if (this.state === 'hunt') { if (!this.lv.hid) this.lost = Math.min(this.lost, 1.4); return; } if (this.lv.hid && ['peer', 'search', 'leave'].includes(this.state)) { if (d < 3.4) this.found = true; return; } if (['walk', 'idle', 'watch', 'look', 'search'].includes(this.state)) { if (d < k * 0.42 || (loud > 5 && d < 7)) this.hunt(); else if (this.state !== 'look' || this.t > 1) { this.route(x, z); this.set('look'); } }
  }
  hunt() { if (this.hunting || this.state === 'cut' || !this.up) return; const s = this.state; this.lost = 0; this.aware = 1; if (s === 'out') { this.goal = 'hunt'; return; } this.set('drop'); this.lv.onHunt(); }

  // ------------------------------------------------------------ what it does
  think(dt) {
    const g = this.g, A = g.audio, lv = this.lv, p = g.player.pos, s = this.state, n = lv.fuses; this.sense(dt); const low = zoneOf(this.pos) === 'low';
    if (s === 'away') { if ((this.rest -= dt) <= 0) this.choose(); else if ((this.sctT = (this.sctT ?? 6) - dt) < 0) { if (this.sctT < -1.6) this.sctT = r(9, 20); const q = this.sct || (this.sct = this.pick((w) => { const d = hyp(w.x - p.x, w.z - p.z); return d < 2 || d > 9 ? -1e9 : R(); })); if (q) this.scratch(dt, { x: q.q.x, y: 1.4 + Math.sin(this.t * 3), z: q.q.z }, 0.6); if (this.sctT > 0) this.sct = null; } return; }
    if (['walk', 'idle', 'watch', 'look', 'search'].includes(s) && this.aware >= 1) { this.hunt(); return; }
    if (s === 'walk') { if (this.go(dt, 0.95 + 0.06 * n, 3)) { this.set('idle'); this.hold = r(1.4, 3.6); this.legs++; } }
    else if (s === 'idle') { this.speed *= Math.exp(-dt * 6); if (this.aware > 0.35 && this.at) this.face(Math.atan2(this.at[0] - this.pos.x, this.at[1] - this.pos.z), dt, 1.5); if (this.t > this.hold) { if (this.legs > 2 + R() * 2) this.vanish(); else this.stroll(); } }
    else if (s === 'look') { if (this.go(dt, 1.5, 4) || this.t > 18) { this.set('search'); this.sites = null; } }
    else if (s === 'watch') { this.speed = 0; const c = this.onScreen(this.pos.x, 1.6, this.pos.z); this.face(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt, 0.9); this.watched = (this.watched || 0) + (c ? dt : 0); this.aware = Math.min(this.aware, 0.6); if (this.near < 7.5 || this.watched > this.hold || this.t > 26) { if (this.near > 5 && R() < 0.62 - 0.1 * n && !lv.siege) { lv.blink(0.5); setTimeout(() => { if (this.state === 'watch') { this.show(false); this.rest = r(7, 14); this.set('away'); } }, 220); this.hold = 99; this.watched = 0; } else { this.aware = 1; this.hunt(); } } }
    else if (s === 'drop') { this.speed = 0; this.face(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt, 9); if (this.t > 0.95) { this.set('hunt'); this.re = 0; } }
    else if (s === 'hunt') this.chase(dt, low);
    else if (s === 'to') { this.go(dt, this.goal === 'hunt' ? 3.6 : 1.3, 7); const e = this.ent; if (!this.path.length || hyp(this.pos.x - e.x, this.pos.z - e.z) < 0.3) { this.set('in'); this.a0 = this.rot; this.p0 = this.pos.clone(); const b = this.breach(e); b.push([], 0.05); A.hit('rip', { pos: this.pAt(e), gain: 1.2, ref: 3.4, rev: 0.4 }); lv.fx.crumble(V(e.q.x + e.n.x * 0.1, e.h, e.q.z + e.n.z * 0.1), e.n, 0.7); this.from = V(e.q.x, 1.2, e.q.z); } else if (this.t > 7) this.set('idle'); }
    else if (s === 'in') { const e = this.ent, k = this.t / 0.85, a = Math.atan2(-e.n.x, -e.n.z); this.rot = this.a0 + wrap(a - this.a0) * ss(k * 3); const u = ss(k), q = V(e.q.x - e.n.x * 1.3, 0, e.q.z - e.n.z * 1.3); this.pos.lerpVectors(this.p0, q, u); this.speed = 2.6; this.cur.push([], 0.05 + 0.7 * ss(k * 1.6)); if (k > 0.2 && !this._d) { this._d = 1; A.hit('drag', { pos: this.pAt(e), gain: 1.1, rate: 1.2, ref: 3 }); A.hit('bones', { pos: this.pAt(e), gain: 1.1, ref: 3 }); } if (k >= 1) { this._d = 0; if (this.goal === 'away') { this.show(false); this.rest = this.hold; this.set('away'); } else this.inside(this.ext, this.goal, this.hold); } }
    else if (s === 'wall') { const k = clamp(this.t / this.wt), e = this.ext, f = this.from; this.scratch(dt, { x: f.x + (e.q.x - f.x) * k, y: 1.3 + 0.5 * Math.sin(this.t * 7), z: f.z + (e.q.z - f.z) * k }); if (this.t > this.wt) { this.from = null; this.begin(e, this.goal === 'hunt' ? 1.75 - 0.08 * n : 2.8); } }
    else if (s === 'out') this.pull(dt);
    else if (s === 'press') { const w = this.t / 4.2, k = 0.205 * Math.sin(Math.PI * clamp(w)) ** 0.6 * (0.93 + 0.07 * Math.sin(this.t * 9)); this.P.k = Math.min(0.196, k); this.scratch(dt, this.pAt(this.P), 0.7); if (w >= 1) { this.cur.close(); this.show(false); this.set('away'); this.rest = r(9, 18) - n; } }
    else if (s === 'search') this.search(dt);
    else if (s === 'over') this.crawlOver(dt);
    else if (s === 'fall') this.falling(dt);
    else if (s === 'peer') this.peer(dt);
    else if (s === 'leave') { this.go(dt, 1.15, 3); if (this.los && this.aware > 0.6) { this.hunt(); return; } if (!this.path.length || this.t > 14) this.gone(); }
    else if (s === 'quiet') this.quiet(dt);
    else if (s === 'grab') { this.speed = 0; }
  }
  chase(dt, low) {
    const lv = this.lv, p = this.g.player.pos, n = lv.fuses, hid = lv.hid; if (this.los) { this.lost = 0; } else this.lost += dt;
    if (hid) { const since = lv.time - this.lastSeen, h = hid; if (!this.after) this.after = since < 0.9 + 0.1 * n && hyp(this.pos.x - h.at.x, this.pos.z - h.at.z) < 9 ? 'rip' : 'look'; if (this.after === 'rip') { if ((this.re -= dt) <= 0) { this.re = 0.4; this.route(...h.view.out); } if (this.go(dt, 3.4, 8) || hyp(this.pos.x - h.view.out[0], this.pos.z - h.view.out[1]) < 0.9) { lv.die('hide'); } return; } } else this.after = null;
    if (!hid && this.los) this.at = [p.x, p.z]; if ((this.re = (this.re || 0) - dt) <= 0 && this.at) { this.re = 0.2; const d = hyp(this.at[0] - this.pos.x, this.at[1] - this.pos.z); if (this.clear(this.pos.x, this.pos.z, ...this.at)) { this.path = [[...this.at]]; this.len = d; } else this.len = this.route(...this.at); // too far round? Through, then
      if (!hid && (this.len > d * 1.5 + 4 || (this.len > 9 && !this.los) || this.len === Infinity) && lv.time - this.dived > 6.5 - n * 0.6 && this.t > 1.2) { const s = this.ahead(); if (s && this.dive(s, 'hunt')) return; } }
    const sp = (low ? 1.42 : 3.42 + 0.11 * n) * Math.min(1, 0.35 + this.t * 0.9), there = this.go(dt, sp, 7.5); if (!hid && this.near < (low ? 0.95 : 1.12) && this.los) { lv.die('hunt'); return; }
    if ((there && this.lost > 1.2) || this.lost > (hid ? 2.4 : 6)) { this.aware = 0.4; lv.onLost(); this.sites = null; this.set('search'); }
  }
  // along the ceiling, over your head and on past you. It is on its way somewhere. It comes down if you run, or if you put a light on it
  overhead() {
    const p = this.g.player, q = p.pos, s = Math.cos(p.yaw) > 0 ? -1 : 1, z0 = clamp(q.z - s * 11, -34.5, 7), z1 = clamp(q.z + s * 17, -34.5, 7); if (zoneOf(q) !== 'hall' || Math.abs(z0 - q.z) < 6 || Math.abs(z1 - q.z) < 6) return false;
    this.from = null; this.ov = { s, x: 5 + (q.x > 5 ? -0.6 : 0.6), z1, y: ROOMS.hall.h, spot: 0, drip: 1.5 }; this.pos.set(this.ov.x, 0, z0); this.rot = s > 0 ? 0 : Math.PI; this.crawl = 1; this.speed = 0; this.show(true); this.m.settle(); this.set('over'); return true;
  }
  // it is already up there, looking down at you. Then it lets go; or, the first time, it doesn't
  hangAt(x, z, y, secs, real) { this.show(false); this.from = null; const p = this.g.player.pos, [i, j] = this.nearest(x, z); this.ov = { hang: secs, real, x: X0 + i * CELL, y, spot: 0, drip: 0.4 }; this.pos.set(this.ov.x, 0, Z0 + j * CELL); this.rot = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.crawl = 1; this.speed = 0; this.show(true); this.m.settle(); this.set('over'); }
  crawlOver(dt) {
    const o = this.ov, g = this.g, A = g.audio, p = g.player, T = p.torch, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = hyp(dx, dz), lv = this.lv; this.near = d; if ((o.drip -= dt) < 0) { o.drip = r(0.5, 1.6); A.drip({ x: this.pos.x, y: 0.1, z: this.pos.z }, 1.3); if (R() < 0.4) lv.fx.puff(V(this.pos.x, o.y - 0.5, this.pos.z), { size: 0.12, grow: 1.6, life: 1.9, a: 0.22, v: V(0, -0.6, 0), col: 0x8a7c66 }); if (R() < 0.3) A.hit('bones', { pos: { x: this.pos.x, y: o.y - 0.6, z: this.pos.z }, gain: 0.7, rate: r(0.7, 1.1), ref: 3 }); }
    if (o.hang) { this.speed = 0; this.face(Math.atan2(dx, dz), dt, 1.6); if (this.t > o.hang) { if (o.real) this.letGo(); else { lv.blink(0.7, 0.9); this.show(false); this.set('away'); this.rest = r(10, 16); A.hit('scratch', { pos: { x: this.pos.x, y: o.y, z: this.pos.z }, gain: 1.2 }); } } return; }
    // slower when it is right above you. It can tell that there is something
    const v = d < 3 ? 0.75 : 1.75 + 0.1 * lv.fuses; this.speed += (v - this.speed) * Math.min(1, dt * 2); this.pos.z += o.s * this.speed * dt; for (const l of lv.P.lamps) if (Math.abs(l.z - this.pos.z) < 1) l.push = 1.4 * o.s;
    const ex = this.pos.x - T.pos.x, ey = o.y - 0.7 - T.pos.y, ez = this.pos.z - T.pos.z, e = hyp(ex, ey, ez) || 1, lit = T.on && e < 13 && (ex * T.dir.x + ey * T.dir.y + ez * T.dir.z) / e > 0.93; o.spot = Math.max(0, o.spot + (lit ? dt : -dt * 0.5)); if (o.spot > 0.5 && !lv.hid) { this.letGo(); return; }
    if ((this.pos.z - o.z1) * o.s > 0) { this.show(false); this.set('away'); this.rest = r(7, 14) - lv.fuses; A.hit('scratch', { pos: { x: this.pos.x, y: o.y, z: this.pos.z }, gain: 0.8 }); }
  }
  letGo() { const p = this.g.player.pos, o = this.ov, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = hyp(dx, dz) || 1, k = Math.max(d, 2.9), [i, j] = this.nearest(p.x + (dx / d) * k, p.z + (dz / d) * k); o.a = [this.pos.x, this.pos.z]; o.b = [X0 + i * CELL, Z0 + j * CELL]; o.y0 = o.y; this.set('fall'); this.g.audio.hit('inhale', { pos: { x: this.pos.x, y: o.y - 1, z: this.pos.z }, gain: 1.4, rate: 1.1, ref: 4 }); }
  falling() {
    const o = this.ov, k = clamp((this.t - 0.25) / 0.42), p = this.g.player, A = this.g.audio; this.speed = 0; this.pos.x = o.a[0] + (o.b[0] - o.a[0]) * k; this.pos.z = o.a[1] + (o.b[1] - o.a[1]) * k; o.y = o.y0 + (1.25 - o.y0) * k * k; if (k < 1) return;
    this.ov = null; this.m.settle(); this.crawl = 1; const up0 = o.hang ? -0.5 : 0.3; this.rot = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z); const at = { x: this.pos.x, y: 0.2, z: this.pos.z }; A.hit('slam', { pos: at, gain: 1.9, rate: 0.7, ref: 6 }); A.hit('slap', { pos: at, gain: 1.8, ref: 5 }); A.hit('bones', { pos: at, gain: 1.4, ref: 5 }); p.shake = 2; for (let i = 0; i < 6; i++) this.lv.fx.puff(V(this.pos.x + r(-0.6, 0.6), 0.2, this.pos.z + r(-0.6, 0.6)), { size: 0.4, grow: 2.6, life: 1.4, a: 0.16, v: V(r(-0.6, 0.6), 0.2, r(-0.6, 0.6)), col: 0x8a7c66 }); this.lost = 0; this.aware = 1; this.at = [p.pos.x, p.pos.z]; this.set('drop'); this.t = up0; this.lv.onHunt();
  }
  // where you are about to be
  ahead() { const pl = this.g.player, p = pl.pos, v = pl.vel, z = zoneOf(p), sp = hyp(v.x, v.z) || 1, fx = v.x / sp, fz = v.z / sp; return this.pick((s) => { if (s.k !== z) return -1e9; const dx = s.x - p.x, dz = s.z - p.z, d = hyp(dx, dz); if (d < 2.6 || d > 9 || !this.sees(p.x, p.z, s.x, s.z)) return -1e9; return -Math.abs(d - 4.6) + 2.2 * ((dx * fx + dz * fz) / d) + R(); }); }
  pull(dt) {
    const P = this.P, lv = this.lv, A = this.g.audio, p = this.g.player.pos, k = (P.k = Math.min(1, this.t / this.took + (this.k0 || 0))), at = this.pAt({ ...P, q: P.q, n: P.n, h: P.h }); this.cur.push(k < 0.6 ? this.m.lumps() : [], k); this.maw = k > 0.3 ? 0.5 + 0.5 * Math.sin(k * 26) : 0; if (k > 0.21 && !this.torn) { this.torn = true; A.hit('rip', { pos: at, gain: 1.7, ref: 4.5, rev: 0.5 }); A.howl('nobody', 'scr_nobody', at, { gain: 1.5, ref: 7, cut: true }); lv.fx.crumble(V(at.x, at.y, at.z), P.n, 1.6); const d = hyp(p.x - at.x, p.z - at.z); this.g.player.shake = Math.max(this.g.player.shake, clamp(2 - d / 5)); } if (k > 0.35 && k < 0.95 && (this.cr = (this.cr || 0) - dt) <= 0) { this.cr = r(0.12, 0.3); A.hit(R() < 0.6 ? 'bones' : 'drag', { pos: at, gain: 0.9, rate: r(0.8, 1.3), ref: 3.2 }); }
    if (k > 0.25 && k < 0.98 && !lv.hid) { const dx = p.x - P.q.x, dz = p.z - P.q.z, f = dx * P.n.x + dz * P.n.z, w = Math.abs(dx * P.n.z - dz * P.n.x); if (f < 1.25 + k * 0.5 && w < 0.85) { lv.die('wall', P); return; } }
    if (k >= 1) { const [x, z] = this.m.freed(P); this.pos.set(x, 0, z); this.P = null; this.k0 = 0; this.speed = 0; this.m.clip(null); this.crawl = 1; if (this.goal === 'hunt' && !lv.hid) { this.at = [p.x, p.z]; this.aware = 1; this.lost = 0; this.re = 0; this.set('hunt'); this.t = 0.4; } else if (this.goal === 'hunt') { this.sites = null; this.set('search'); } else { this.legs = 0; this.set('idle'); this.hold = 1.6; } this.goal = null; }
  }
  // out of the way: which hiding place would you have picked?
  search(dt) {
    const lv = this.lv, p = this.g.player.pos, hid = lv.hid; if (!this.sites) { const c = this.at || [this.pos.x, this.pos.z], L = lv.P.hides.filter((h) => !h.broken).map((h) => [hyp(h.at.x - c[0], h.at.z - c[1]) - (h === hid ? 4 : 0) - (h.used || 0) * 1.5, h]).filter((q) => q[0] < 11).sort((a, b) => a[0] - b[0]).map((q) => q[1]); this.sites = L.slice(0, hid ? 2 : 1); if (hid && !this.sites.includes(hid) && R() < 0.7) this.sites.push(hid); if (hid && this.sites[0] === hid && this.sites.length > 1 && R() < 0.4) this.sites.reverse(); this.found = false; }
    const h = this.sites[0]; if (!h) { this.walkOff(); return; } const o = h.kind === 'under' ? h.outs.slice().sort((a, b) => hyp(a[0] - this.pos.x, a[1] - this.pos.z) - hyp(b[0] - this.pos.x, b[1] - this.pos.z))[0] : [h.at.x + h.n.x * Math.min(1.5, 0.3 + h.room) + h.n.z * 0.42, h.at.z + h.n.z * Math.min(1.5, 0.3 + h.room) - h.n.x * 0.42]; if (this.goal !== h) { this.goal = h; this.route(...o); } if (this.go(dt, 1.15, 3) || this.t > 22) { this.goal = null; this.sites.shift(); this.site = h; this.set('peer'); this.hold = h === hid ? r(4.2, 5.8) + 0.25 * this.lv.fuses + Math.min(2.2, 1.1 * Math.max(0, h.used - 1)) : r(1.6, 2.6); this.found = false; } void p;
  }
  peer(dt) { const h = this.site, lv = this.lv, A = this.g.audio, mine = lv.hid === h; this.speed *= Math.exp(-dt * 6); this.face(Math.atan2(-h.n.x, -h.n.z), dt, 2.4); // its face goes past the slats, slowly, from one side to the other
    if (h.kind === 'box') { const q = 0.42 - 0.84 * ss((this.t - this.hold * 0.42) / (this.hold * 0.3)), u = 1 - Math.exp(-dt * 3), D = Math.min(1.5, 0.3 + h.room); this.pos.x += (h.at.x + h.n.x * D + h.n.z * q - this.pos.x) * u; this.pos.z += (h.at.z + h.n.z * D - h.n.x * q - this.pos.z) * u; } if (this.t > 1.1 && !this._sn) { this._sn = 1; A.hit('inhale', { pos: this.m.headPos, gain: mine ? 1.5 : 0.9, rate: 0.72, ref: 2.4 }); } if (this.t > this.hold * 0.62 && this._sn === 1) { this._sn = 2; A.hit(mine ? 'croak' : 'breathnear', { pos: this.m.headPos, gain: 1.1, rate: 0.8, ref: 2.2 }); } if (mine && (this.found || (this.t > this.hold * 0.8 && lv.tooKnown(h)))) { this._sn = 0; lv.die('hide'); return; } if (this.t > this.hold) { this._sn = 0; this.found = false; if (this.sites.length) this.set('search'); else this.walkOff(); } }
  // it has had enough. You can hear it go
  walkOff() { const h = this.lv.hid, p = this.g.player.pos, z = zoneOf(p), T = HAUNTS.map((q) => [hyp(q[0] - p.x, q[1] - p.z), q]).filter((q) => q[0] > 7 && q[0] < 17).sort(() => R() - 0.5)[0]; void h; void z; if (!T || !Number.isFinite(this.route(...T[1]))) { this.gone(); return; } this.set('leave'); }
  gone() { this.show(false); for (const b of this.br) if (b !== this.cur) b.close(); this.from = V(this.pos.x, 1.2, this.pos.z); this.set('quiet'); const h = this.lv.hid; this.fake = h ? this.lv.willFake(h) : false; this.hold = this.fake ? r(5.2, 8.5) : r(2.2, 3.4); this.trap = h; this.g.audio.hit('farslam', { pos: this.from, gain: 0.5, rate: 0.6, rev: 1 }); }
  quiet() { if (this.t < this.hold) return; const lv = this.lv; if (this.fake && this.trap) { this.fake = false; lv.burst(this.trap); return; } this.set('away'); this.rest = lv.siege ? r(3, 5) : r(16, 28) - 3 * lv.fuses; lv.allClear(); }
  // the wall behind the wardrobe. k0: how far through it already is
  emerge(h, k0 = 0.26, D = 2.6) { const s = { q: V(h.wall.x, 0, h.wall.z), n: h.n, h: Math.min(1.2, h.h * 0.62), mat: null, x: h.wall.x + h.n.x * OUT, z: h.wall.z + h.n.z * OUT }; this.P = { q: s.q, n: s.n, h: s.h, k: k0 }; this.k0 = k0; this.took = D; this.rot = Math.atan2(s.n.x, s.n.z); this.pos.set(s.x, 0, s.z); this.show(true); this.m.settle(); this.crawl = 1; this.speed = 0; this.torn = true; this.cur = { push() {}, close() {} }; this.goal = 'hunt'; this.set('out'); }

  // nothing is going on. That won't do
  choose() {
    const lv = this.lv, g = this.g, p = g.player.pos, n = lv.fuses, z = zoneOf(p), w = R(); this.from = null; if (g.director.active || lv.hid || lv.busy || lv.big.awake) { this.rest = 2; return; }
    if (lv.siege) { const s = this.ahead() || this.pick((q) => (q.k === 'hall' && hyp(q.x - p.x, q.z - p.z) > 5 ? R() : -1e9)); if (s) this.inside(s, 'hunt', 0.4); else this.rest = 2; return; }
    if (z === 'hall' && n && lv.time - (this.lastOver ?? -99) > 60 && R() < 0.6 && this.overhead()) { this.lastOver = lv.time; return; }
    if (w < 0.34 && !this.lastPress) { const s = this.pick((q) => { const d = hyp(q.x - p.x, q.z - p.z); return q.k !== z || d < 1.2 || d > 6 || !this.onScreen(q.x, q.h, q.z) ? -1e9 : -Math.abs(d - 2.6) + R(); }); if (s) { this.lastPress = true; this.P = { q: s.q, n: s.n, h: s.h, k: 0 }; this.breach(s); this.rot = Math.atan2(s.n.x, s.n.z); this.pos.set(s.x, 0, s.z); this.crawl = 1; this.speed = 0; this.show(true); this.m.settle(); this.set('press'); if (g.player.torch.on && g.gloom) g.gloom.fail(2.9); g.audio.hit('paperstretch', { pos: this.pAt(s), gain: 1.2, ref: 3, rev: 0.4 }); return; } }
    this.lastPress = false; if (w < 0.62 && z === 'hall') { const L = [[5, 5.6], [5, -4.4], [5, -14.4], [5, -24.4], [5, -34.4]].map((q) => [hyp(q[0] - p.x, q[1] - p.z), q]).filter((q) => q[0] > 13 && q[0] < 30); if (L.length) { const q = L[Math.floor(R() * L.length)][1]; lv.blink(0.45); setTimeout(() => { if (this.state !== 'away' || g.director.active) return; this.pos.set(q[0], 0, q[1]); this.rot = Math.atan2(p.x - q[0], p.z - q[1]) + r(-0.6, 0.6); this.crawl = 0; this.show(true); this.m.settle(); this.watched = 0; this.hold = r(2.2, 4.2); this.set('watch'); }, 260); this.rest = 1.5; return; } }
    // or simply out of a wall you aren't looking at, and off for a walk
    const s = this.pick((q) => { const d = hyp(q.x - p.x, q.z - p.z); if (d < 7 || d > 20 || (q.k !== z && !(NEXT[z] || []).includes(q.k)) || this.onScreen(q.x, q.h, q.z)) return -1e9; return R() * 4 - Math.abs(d - 11) * 0.3; }); if (!s) { this.rest = 4; return; } this.inside(s, 'walk', 0);
  }
  stroll() { const p = this.g.player.pos, z = zoneOf(p), L = HAUNTS.map((q) => { const k = zoneOf({ x: q[0], z: q[1] }), d = hyp(q[0] - this.pos.x, q[1] - this.pos.z); return [d < 2 || d > 24 ? -1e9 : R() + (k === z ? 0.55 : (NEXT[z] || []).includes(k) ? 0.3 : 0) - d * 0.015, q]; }).sort((a, b) => b[0] - a[0]); for (const [v, q] of L.slice(0, 4)) if (v > -1e8 && Number.isFinite(this.route(...q))) { this.set('walk'); return; } this.vanish(); }
  vanish() { const s = this.spots[0]; if (!this.dive(s, 'away', r(12, 22) - 2 * this.lv.fuses)) { this.set('idle'); this.hold = 2; this.legs = 0; } }
  // where you can watch it happen
  reveal(dmin = 4, dmax = 9) { const p = this.g.player.pos, z = zoneOf(p); if (this.up) this.show(false); this.from = null; const f = (q) => { const d = hyp(q.x - p.x, q.z - p.z); return q.k !== z || d < dmin || d > dmax || !this.sees(p.x, p.z, q.x, q.z) ? -1e9 : (this.onScreen(q.x, q.h, q.z) ? 4 : 0) - Math.abs(d - (dmin + dmax) / 2) * 0.4 + R(); }, s = this.pick(f) || this.ahead(); if (!s) return false; this.inside(s, 'hunt', 0.6); return true; }

  // ------------------------------------------------------------ per frame
  plant(f, x, z) { const A = this.g.audio, h = this.hunting, d = this.near, k = h ? 1 : 0.62; if (!A.ok || this.state === 'press') return; const at = { x, y: this.ov ? this.ov.y - 0.1 : 0.05, z }; if (f.hand) A.hit('slap', { pos: at, gain: 0.8 * k, rate: r(0.85, 1.15), ref: 3, rev: 0.5 }); else if (h) { const q = A.tread(at, 0.62, null, d); this.g.player.shake = Math.max(this.g.player.shake, q || 0); } else { A.tread(at, 0.6, null, d); A.hit('drag', { pos: at, gain: 0.34, rate: 1.3, rev: 0.5, ref: 2.6 }); } if (R() < (h ? 0.35 : 0.22)) A.hit('bones', { pos: { x, y: 1, z }, gain: 0.5 * k, rate: r(0.8, 1.4), ref: 2.6 }); }
  headroom() { const x = this.pos.x, z = this.pos.z, k = zoneOf(this.pos), D = this.lv.P.doors; if (k === 'low') return 1.36; for (const [q, X] of [['arch', 3], ['low', 3], ['flip', 3], ['pass', 3], ['g1', 7], ['g2', 7], ['lowB', -7], ['flipB', -7]]) if (Math.abs(x - X) < 0.8 && z > D[q].a - 0.2 && z < D[q].b + 0.2) return D[q].y; return ROOMS[k].h; }
  update(dt, t, live) {
    if (this.state === 'off') return; const g = this.g; if (this.state === 'cut') { this.draw(dt); return; } if (g.frozen) { this.draw(0.0001); return; } if (live) { this.t += dt; this.think(dt); } else this.speed *= Math.exp(-dt * 5); if (this.state !== 'off' && this.state !== 'cut') this.draw(dt); void t;
  }
  draw(dt) {
    if (!this.up) return; const s = this.state, p = this.g.player, m = this.m, head = this.headroom(), peer = s === 'peer', under = peer && this.site && this.site.kind === 'under', wantC = head < 1.5 || under || this.ov ? 1 : ['hunt', 'drop', 'in', 'to', 'grab'].includes(s) && !(s === 'to' && this.goal !== 'hunt' && this.t < 0.2) ? (s === 'drop' ? ss((this.t - 0.42) / 0.45) : 1) : this.crawl; if (['walk', 'idle', 'look', 'search', 'peer', 'leave', 'watch'].includes(s) && head > 1.5 && !under) this.crawl += (0 - this.crawl) * Math.min(1, dt * 1.6); else this.crawl += (wantC - this.crawl) * Math.min(1, dt * (s === 'drop' ? 14 : 5)); if (this.crawl < 0.01) this.crawl = 0;
    const eye = this._e || (this._e = V()), cut = s === 'cut', hunt = this.hunting, near = this.near; if (peer && this.lv.hid !== this.site) eye.set(this.site.at.x, 1.2, this.site.at.z); else if (this.lv.hid) eye.set(this.lv.hid.view.x, this.lv.hid.view.y, this.lv.hid.view.z); else eye.set(p.pos.x, 1.62 - 0.55 * p.crouch, p.pos.z); const looks = hunt || this.aware > 0.3 || peer || s === 'watch' || (s === 'over' && (this.ov.hang || near < 5.5)), after = hunt || (this.goal === 'hunt' && (s === 'to' || s === 'in' || s === 'out')), /* it only keeps its face shut while nothing is bothering it. A noise, and the lines in it start to part; seen, it comes open and stays open */ mw = s === 'drop' ? ss((this.t - 0.08) / 0.3) : s === 'out' ? Math.max(this.maw, after ? 0.9 * clamp((this.P ? this.P.k : 1) * 4 - 1) : 0) : after || s === 'grab' ? Math.min(1, 0.74 + 0.4 * clamp(1.5 - near / 4)) * (1 - 0.3 * Math.max(0, Math.sin(this.t * 2.6)) ** 10) + 0.04 * Math.sin(this.t * 19) : s === 'look' || (this.aware > 0.4 && !peer) ? 0.1 + 0.12 * clamp(this.aware) + 0.04 * Math.sin(this.t * 6.3) : 0; this.mw = (this.mw || 0) + (mw - (this.mw || 0)) * Math.min(1, dt * 14); this.pr = (this.pr || 0) + ((peer ? 0.8 : s === 'watch' ? 0.35 : 0) - (this.pr || 0)) * Math.min(1, dt * 2);
    m.pose(dt, { x: this.pos.x, z: this.pos.z, yaw: this.rot, speed: this.speed, crawl: this.crawl, quick: s === 'drop' ? 30 : 9, tall: s === 'watch' ? 0.15 : 0, low: peer && !under && this.t > 0.2 ? 1.45 : head < 2.4 && !this.ov ? head : 0, ceil: this.ov && s !== 'cut' ? this.ov.y : 0, look: looks ? eye : null, turn: s === 'drop' ? 22 : hunt ? 9 : 3, twitch: hunt ? 0.9 : s === 'watch' ? 0.9 : 0.5, tilt: peer ? 0.5 * Math.sin(this.t * 0.9) : 0, maw: this.mw, press: this.pr, pull: (s === 'out' || s === 'press') && this.P ? this.P : null, ...(cut ? this.o : null) }); if (cut) { const c = this.o.clip; if (!this.o.pull) m.clip(c ? c[0] : null, c && c[1]); return; }
    if (s === 'press' && this.cur) this.cur.push(m.lumps(), this.P.k); if (s === 'in') m.clip(this.ent.q, this.ent.n); else if (s !== 'out' && s !== 'press') m.clip(null);
  }
}
