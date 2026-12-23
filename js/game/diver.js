// How the Diver behaves.
//  · The helmet is full of water. All he can make out is light: a torch anywhere in the open brings him over.
//  · Close up he can also feel you move. Walk softly within a couple of metres, never run past him.
//  · Turn the light off and he goes to where it last was, looks around, and gives up.
//  · A viewing light wound up in another room is brighter than you are. He will go and stand in front of it.
// In co-op exactly one client simulates him (the lowest id in the building); everyone else follows its broadcast.
import * as THREE from 'three';
import { Diver } from '../aqua/diver.js';
import { washed } from '../aqua/materials.js';
import { CASE, OFFICE, zoneAt } from '../aqua/aqua.js';
import { blocked } from './watchers.js';
import { Habit } from './habit.js';

const CELL = 0.3, X0 = -14, Z0 = -30.3, NX = 106, NZ = 134, PI = Math.PI;
export class DiverAI {
  constructor(level) {
    this.lv = level; this.g = level.g; this.L = level.L; const lite = !!this.g.gfx.q.lite; this.model = new Diver(lite, (m) => washed(m, level.M.wash, 0.9)); level.scene.add(this.model.root);
    // his lamp stays in the scene for good: adding or removing a light would rebuild every shader
    this.lamp = new THREE.PointLight(0x7dffd0, 0, 5, 1.8); level.scene.add(this.lamp); this.pos = new THREE.Vector3(CASE.x, 0, CASE.z); this.rot = PI / 2; this.y = 0.32; this.state = 'case'; this.t = 0; this.path = []; this.speed = 0; this.walk = 0; this.seen = 0; this.hold = 0; this.near = 99; this.sees = false; this.remote = null; this.sim = true; this.v = new THREE.Vector3(); this.pv = new THREE.Vector3(); this.others = {}; this.yaw = 0; this.habit = new Habit(); this.buildGrid(); this.draw(0, 0);
  }
  // ------------------------------------------------------------ getting around
  buildGrid() {
    const g = (this.grid = new Uint8Array(NX * NZ)), R = 0.34, P = this.lv.P, S = this.lv.S, free = new Set(); if (S.uStaff) { free.add(P.staffDoor.col); free.add(P.hallDoor.col); } if (S.uFeed) free.add(P.diveDoor.col); const cs = this.lv.W.ctx.colliders.filter((c) => c === P.officeDoor.col || (!c.off && !free.has(c)));
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL; let ok = z < 8.7 && z > -29.6; if (ok) for (const c of cs) { const dx = x - Math.max(c.x0, Math.min(x, c.x1)), dz = z - Math.max(c.z0, Math.min(z, c.z1)); if (dx * dx + dz * dz < R * R) { ok = false; break; } } g[j * NX + i] = ok ? 1 : 0; }
  }
  cellOf(x, z) { return [Math.max(0, Math.min(NX - 1, Math.round((x - X0) / CELL))), Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / CELL)))]; }
  free1(x, z) { const [i, j] = this.cellOf(x, z); return this.grid[j * NX + i] === 1; }
  nearest(x, z) { const [ci, cj] = this.cellOf(x, z); for (let r = 0; r < 16; r++) { let best = null, bd = 1e9; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < NX && j < NZ && this.grid[j * NX + i]) { const d = di * di + dj * dj; if (d < bd) { bd = d; best = [i, j]; } } } if (best) return best; } return [ci, cj]; }
  route(tx, tz) { // breadth-first from the target back to him, then walk downhill
    const [si, sj] = this.nearest(this.pos.x, this.pos.z), [ti, tj] = this.nearest(tx, tz), D = (this._D || (this._D = new Int32Array(NX * NZ))).fill(-1), q = this._q || (this._q = new Int32Array(NX * NZ)); let h = 0, n = 0; D[tj * NX + ti] = 0; q[n++] = tj * NX + ti; const S = sj * NX + si; while (h < n) { const c = q[h++]; if (c === S) break; const i = c % NX, j = (c / NX) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (D[k] >= 0 || !this.grid[k]) continue; D[k] = D[c] + 1; q[n++] = k; } }
    const out = []; this.path = out; if (D[S] < 0) return false; let c = S, guard = 0; while (D[c] > 0 && guard++ < 2500) { const i = c % NX, j = (c / NX) | 0; let best = c, bd = D[c]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (D[k] < 0 || D[k] >= bd) continue; if (di && dj && (!this.grid[j * NX + a] || !this.grid[b * NX + i])) continue; best = k; bd = D[k]; } if (best === c) break; c = best; out.push([X0 + (c % NX) * CELL, Z0 + ((c / NX) | 0) * CELL]); } return true;
  }
  clearLine(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.15); for (let i = 1; i <= n; i++) if (!this.free1(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; }
  go(dt, sp, turn = 3.4) {
    while (this.path.length > 1 && this.clearLine(this.pos.x, this.pos.z, ...this.path[1]) && Math.hypot(this.path[1][0] - this.pos.x, this.path[1][1] - this.pos.z) < 4) this.path.shift(); const p = this.path[0]; if (!p) { this.speed += (0 - this.speed) * Math.min(1, dt * 6); return true; }
    const dx = p[0] - this.pos.x, dz = p[1] - this.pos.z, d = Math.hypot(dx, dz); this.face(Math.atan2(dx, dz), dt, turn); const off = Math.max(0.25, Math.cos(Math.atan2(dx, dz) - this.rot)); this.speed += (sp * off - this.speed) * Math.min(1, dt * 2.4); const m = Math.min(d, this.speed * dt); if (d > 1e-4) { this.pos.x += (dx / d) * m; this.pos.z += (dz / d) * m; } this.walk += m; if (d - m < 0.12) this.path.shift(); return !this.path.length;
  }
  face(a, dt, k = 3.4) { const d = Math.atan2(Math.sin(a - this.rot), Math.cos(a - this.rot)); this.rot += d * Math.min(1, dt * k); return Math.abs(d); }
  set(s) { if (this.state !== s) { this.state = s; this.t = 0; } }
  get awake() { return this.state !== 'case' && this.state !== 'off'; }
  get hunting() { return this.state === 'hunt' && !this.g.frozen; }
  get rage() { const S = this.lv.S; return (S.uPump ? 1 : 0) + (S.uFeed ? 1 : 0) + (S.uFit ? 1 : 0); }

  // ------------------------------------------------------------ where he starts
  reset(far = true) {
    this.model.mend();
    if (this.lv.S.uKey === 'none') { this.state = 'case'; this.pos.set(CASE.x, 0, CASE.z); this.y = 0.32; this.rot = PI / 2; this.seen = 0; this.draw(0, 0); return; } this.y = 0; this.seen = 0; this.path = []; this.speed = 0; this.hold = 2.5; const p = this.g.player.pos; if (far) { const spots = [[0, -21], [-12, -8], [-4.6, 2.6], [0, -8], [6.4, -18.4]].sort((a, b) => Math.hypot(b[0] - p.x, b[1] - p.z) - Math.hypot(a[0] - p.x, a[1] - p.z)); this.pos.set(spots[1][0], 0, spots[1][1]); } this.set('patrol'); this.pick();
  }
  place(x, z, rot, y = 0) { this.pos.set(x, 0, z); this.rot = rot; this.y = y; this.path = []; this.speed = 0; }
  // the next place to walk to: any of them, but he tends to end up where you are
  pick() {
    const S = this.lv.S, p = this.g.player.pos, all = [[0, -22.6], [-7.6, -19], [-12, -8.6], [-12, 4], [-4.4, 3.2], [4.8, 1.2], [0, -7.4], [6.6, -18.4], [3.0, -25.6], [-7.8, -27]]; if (S.uStaff) all.push([10.2, -14], [10.2, 3.6], [10.2, -4.7]); if (S.uFeed) all.push([10.4, -25]); const far = all.filter(([x, z]) => Math.hypot(x - this.pos.x, z - this.pos.z) > 4), a = far[Math.floor(Math.random() * far.length)], b = far[Math.floor(Math.random() * far.length)], d = (q) => Math.hypot(q[0] - p.x, q[1] - p.z); const t = Math.random() < 0.55 ? (d(a) < d(b) ? a : b) : a; if (!this.route(...t)) this.path = [];
  }
  // something bright: a viewing light, or the lamp on the winch
  attract(x, z, face, secs) { if (!this.sim || !this.awake || this.state === 'cut' || this.state === 'hunt') return; this.bait = { x, z, face, until: secs }; if (this.state !== 'lure') { this.set('lure'); this.route(x, z); } else { this.t = Math.min(this.t, 1); if (Math.hypot(this.goal[0] - x, this.goal[1] - z) > 0.5) this.route(x, z); } this.goal = [x, z]; }

  // ------------------------------------------------------------ seeing
  // how strongly he makes somebody out: 0 not at all
  sight(p, flash, speed, low) {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), R = flash ? 17 : speed > 2.4 ? 6 : speed > 0.6 ? (low ? 1.5 : 2.7) : 0; if (d > R) return 0; const ahead = (dx * Math.sin(this.rot + this.yaw) + dz * Math.cos(this.rot + this.yaw)) / (d || 1); if (ahead < -0.1 && d > (flash ? 4.5 : 1.3)) return 0;
    const n = this.lv.W.ctx.walls; if (!this._w || this._wn !== n.length || (this._wt = (this._wt || 0) + 1) > 20) { this._wt = 0; this._wn = n.length; this._w = n.filter((w) => !w.ref.off); } if (blocked({ x: this.pos.x, y: 1.75, z: this.pos.z }, { x: p.x, y: 1.35, z: p.z }, this._w)) return 0; return flash ? 0.3 + 1.15 * (1 - d / R) : 0.65 + 0.5 * (1 - d / R);
  }
  think(dt) {
    // everybody he might notice
    const g = this.g, me = g.player, list = [{ x: me.pos.x, z: me.pos.z, f: me.torch.on && this.lv.hasTorch, v: Math.hypot(me.vel.x, me.vel.z), c: me.crouch > 0.5, me: true }]; for (const [u, q] of Object.entries(this.others)) list.push({ x: q.x, z: q.z, f: q.f, v: q.v || 0, u }); let best = 0, who = null; for (const q of list) { if (q.me && g.cheat.god) continue; if (zoneAt(q.x, q.z) === 'off') continue; const k = this.sight(q, q.f, q.v, q.c); if (k > best) { best = k; who = q; } } this.sees = best > 0;
    this.seen = Math.max(0, Math.min(1, this.seen + (best ? best * (this.state === 'search' ? 1.7 : 1) * (1 + this.rage * 0.12) : -0.38) * dt)); if (who) this.target = [who.x, who.z]; const s = this.state;
    if (this.seen >= 1 && s !== 'hunt') { this.set('hunt'); this.lost = 0; this.route(...this.target); this.lv.onHunt(who && who.me); return; }
    if (s === 'patrol') { if (this.seen > 0.3 && this.sees) { this.set('notice'); return; } if (this.go(dt, 0.95)) this.set('look'); }
    else if (s === 'look') { this.speed += -this.speed * Math.min(1, dt * 5); this.yaw = Math.sin(this.t * 1.1) * 0.9; if (this.seen > 0.3 && this.sees) { this.set('notice'); return; } if (this.t > 3.4) { this.yaw = 0; this.set('patrol'); this.pick(); } }
    else if (s === 'notice') { this.speed += -this.speed * Math.min(1, dt * 6); this.yaw *= 1 - Math.min(1, dt * 5); this.face(Math.atan2(this.target[0] - this.pos.x, this.target[1] - this.pos.z), dt, 2.2); if (!this.sees && this.seen < 0.12) { this.set('drift'); this.route(...this.target); } if (this.t > 5) this.set('patrol'); }
    else if (s === 'drift') { if (this.seen > 0.35 && this.sees) { this.set('notice'); return; } if (this.go(dt, 1.2)) this.set('search'); }
    else if (s === 'hunt') { if (this.sees) { this.lost = 0; if ((this.rt = (this.rt || 0) - dt) <= 0) { this.rt = 0.25; this.route(...this.target); } } else this.lost += dt; const there = this.go(dt, (2.75 + this.rage * 0.1) * Math.min(1, 0.4 + this.t * 0.8), 6); if ((there && this.lost > 0.6) || this.lost > 7) { this.seen = 0.45; this.set('search'); this.lv.onLost(); const q = this.habit.lost(me.pos.x, me.pos.z); if (q && this.route(q.x, q.z)) this.set('drift'); } }
    else if (s === 'search') { this.speed += -this.speed * Math.min(1, dt * 6); this.yaw = Math.sin(this.t * 1.5) * 1.15; if (this.t > 5.2) { this.yaw = 0; this.set('patrol'); this.pick(); } }
    else if (s === 'lure') { const b = this.bait; if (this.sees && this.seen > 0.55) { this.set('notice'); return; } b.until -= dt; if (this.go(dt, 1.75)) this.face(b.face, dt, 2.4); if (b.until <= 0) { this.set('look'); } }
  }
  update(dt, t, live) {
    const g = this.g, p = g.player.pos, s0 = this.state; this.t += g.frozen ? 0 : dt; if (this.hold > 0) this.hold -= dt; if (this.awake && this.state !== 'cut') {
      if (g.frozen) this.speed = 0; else if (!this.sim) this.follow(dt); else if (live && this.hold <= 0) this.think(dt); else this.speed += -this.speed * Math.min(1, dt * 6);
      const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (live && !g.frozen && !g.cheat.god && this.hold <= 0 && zoneAt(p.x, p.z) !== 'off' && d < (this.state === 'hunt' ? 0.86 : 0.6)) { this.lv.die(); return; }
    }
    this.near = this.awake ? Math.hypot(p.x - this.pos.x, p.z - this.pos.z) : 99; this.draw(dt, t); void s0;
    const A = g.audio; if (A.ok) { A.regulator(this.pos, this.awake && this.state !== 'cut' ? Math.max(0, 1 - this.near / 13) * (this.state === 'hunt' ? 1 : 0.6) : 0, this.state === 'hunt'); const st = Math.floor(this.walk / 0.56); if (st !== this._st) { this._st = st; if (this.near < 22) A.boot(this.pos, this.state === 'hunt' ? 1.1 : 0.75); if (Math.random() < 0.4) A.hit('metal', { pos: this.pos, gain: 0.3, rate: 0.55, ref: 3, rev: 0.8, at: 0.06 }); if (this.state === 'hunt') g.player.shake = Math.max(g.player.shake, 0.4 * Math.max(0, 1 - this.near / 9)); } }
  }
  draw(dt, t) {
    const s = this.state, k = Math.min(1, this.speed / 1.5), h = s === 'hunt', c = this.cut || {}, U = this.model, on = c.glow ?? (s === 'case' || s === 'off' ? 0 : h ? 1.0 : s === 'notice' ? 0.85 : 0.55), said = this.g.audio.speaking('diver'), p = this.g.player.pos; this.glow = (this.glow ?? 0) + (on - (this.glow ?? 0)) * Math.min(1, (dt || 1) * 5); U.root.position.set(this.pos.x, this.y, this.pos.z); U.root.rotation.y = this.rot;
    // when he has seen you he looks at you. The rest of the time he looks at everything
    const a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.rot - this.yaw, eye = c.eye ?? (h || s === 'notice' || (s === 'case' && this.near < 3) ? [Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(a), Math.cos(a)))), -0.12] : null), talk = c.jaw ?? said;
    U.pose(dt || 0.016, s === 'case' ? 0 : t, { walk: c.walk ?? k, reach: c.reach ?? (h ? (this.near < 3.4 ? 1 : 0.3) : 0), stoop: c.stoop ?? (h ? 0.55 : s === 'case' ? 0 : 0.18), yaw: c.yaw ?? (s === 'case' ? 0 : this.yaw), pitch: c.pitch ?? (s === 'case' ? 0.12 : 0.06 - 0.14 * said), phase: this.walk * 5.6, snap: !dt, glow: this.glow, eye, burst: c.burst ?? (h ? 0.2 + 0.32 * Math.max(0, 1 - this.near / 5) : 0), gape: talk > 0.04 ? talk : null, squash: c.squash ?? 0 });
    const f = this.v.set(Math.sin(this.rot + this.yaw), 0, Math.cos(this.rot + this.yaw)); this.lamp.position.set(this.pos.x + f.x * 0.72, this.y + 1.66, this.pos.z + f.z * 0.72); this.lamp.intensity = this.glow * 1.3 * (c.lamp ?? 1); U.root.visible = s !== 'off' && (!this.L.vis || this.L.vis.has(zoneAt(this.pos.x, this.pos.z)) || s === 'cut');
  }
  // ------------------------------------------------------------ co-op
  broadcast() { return this.sim && this.awake ? { dv: [this.pos.x.toFixed(2), this.pos.z.toFixed(2), this.rot.toFixed(2), this.state === 'cut' ? 'patrol' : this.state, this.seen.toFixed(2)].join('|') } : { dv: null }; }
  apply(players, me) {
    const now = performance.now() / 1000, here = Object.entries(players).filter(([, q]) => q && q.lvl === 5), ids = here.map(([u]) => u).sort(); this.sim = !this.g.net.online || !ids.length || ids[0] === me; const o = {}; for (const [u, q] of here) { if (u === me) continue; const w = this.others[u], n = (o[u] = { x: q.x || 0, z: q.z || 0, f: !!q.flash, v: 0, at: now }); if (w) { const m = Math.hypot(n.x - w.x, n.z - w.z), e = now - w.at; if (m < 0.001 && e < 0.4) { n.at = w.at; n.v = w.v; } else n.v = e > 0.02 ? Math.min(5, m / e) : w.v; } if (u === ids[0] && q.dv) { const a = q.dv.split('|'); this.remote = { x: +a[0], z: +a[1], r: +a[2], s: a[3], k: +a[4] }; } } this.others = o;
  }
  follow(dt) { const r = this.remote; if (!r) return; const k = 1 - Math.exp(-dt * 8), ox = this.pos.x, oz = this.pos.z; if (Math.hypot(r.x - ox, r.z - oz) > 6) this.pos.set(r.x, 0, r.z); else { this.pos.x += (r.x - this.pos.x) * k; this.pos.z += (r.z - this.pos.z) * k; } const m = Math.hypot(this.pos.x - ox, this.pos.z - oz); this.walk += m; this.speed = m / Math.max(dt, 1e-3); this.face(r.r, dt, 8); this.seen = r.k; if (r.s !== this.state && this.hold <= 0) { const was = this.state; this.set(r.s); if (r.s === 'hunt') this.lv.onHunt(false); else if (was === 'hunt') this.lv.onLost(); } this.yaw = r.s === 'search' ? Math.sin(this.t * 1.5) * 1.15 : r.s === 'look' ? Math.sin(this.t * 1.1) * 0.9 : 0; }
}
void OFFICE;
