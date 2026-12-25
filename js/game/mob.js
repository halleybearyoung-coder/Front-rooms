// What every crowd of enemies needs: a map of where they can walk, the way to the nearest person, who can see whom, and staying out
// of the furniture. The levels' own files decide what they do with it.
import * as THREE from 'three';
import { Habit } from './habit.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Mob {
  // the map covers x0 … x0 + nx·cell, and the same for z
  constructor(level, { x0, z0, nx, nz, cell = 0.5 }) { Object.assign(this, { lv: level, g: level.g, sim: true, near: 99, kills: 0, others: [], X0: x0, Z0: z0, NX: nx, NZ: nz, C: cell, list: [], tF: 0, habit: new Habit() }); }
  get walls() { return this.cols || this.lv.W.ctx.colliders; }
  // the same crowd, somewhere else: far is a place added on to the level (see annex.js), or null for the level itself
  use(far) {
    if ((this.far || null) === far) return false; this.home ||= { X0: this.X0, Z0: this.Z0, NX: this.NX, NZ: this.NZ, C: this.C }; this.far = far; Object.assign(this, far ? far.grid : this.home); this.cols = far ? far.colliders : this.lv.homeWalls || null; this.F = null; if (this.B) this.B.F = null; for (const d of this.list) if (d.state !== 'cut') this.off(d); this.buildGrid(); if (this.moved) this.moved(far); return true;
  }
  // somebody in the other half of the level can't be walked to
  inHere(p) { const A = this.lv.annex; return !A || !!this.far === A.inside(p); }
  // doors: whoever wants to come through leans on it, and then it opens. who: [{ pos, k }], k is how quickly
  doors(dt, who) { if (!this.far || !this.lv.annex) return; for (const d of this.far.plan.leaves) { if (d.want || d.locked) continue; let by = null; for (const w of who) { const a = Math.abs(d.X ? w.pos.x - d.at.x : w.pos.z - d.at.z), b = Math.abs(d.X ? w.pos.z - d.at.z : w.pos.x - d.at.x); if (a < 0.55 && b < 0.6 && (!by || w.k > by.k)) by = w; } if (!by) { d.lean = 0; continue; } d.lean = (d.lean || 0) + dt * by.k; if (!d.jolt && Math.random() < dt * 3) { d.jolt = 0.02; this.g.audio.hit('knock', { pos: d.at, gain: 0.5, ref: 3 }); } if (d.lean > 1) { d.lean = 0; this.lv.annex.shove(d, by.pos, by.hot); } } }
  cx(x) { return clamp(Math.floor((x - this.X0) / this.C), 0, this.NX - 1) | 0; } cz(z) { return clamp(Math.floor((z - this.Z0) / this.C), 0, this.NZ - 1) | 0; } px(i) { return this.X0 + (i + 0.5) * this.C; } pz(j) { return this.Z0 + (j + 0.5) * this.C; }
  // which squares somebody r wide can't stand on
  make(r) { const { NX, NZ, C } = this, G = new Uint8Array(NX * NZ); for (const c of this.walls) { if (c.off || (c.door && !c.door.locked)) continue; const i0 = Math.max(0, Math.floor((c.x0 - r - this.X0) / C - 0.5)), i1 = Math.min(NX - 1, Math.ceil((c.x1 + r - this.X0) / C)), j0 = Math.max(0, Math.floor((c.z0 - r - this.Z0) / C - 0.5)), j1 = Math.min(NZ - 1, Math.ceil((c.z1 + r - this.Z0) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = this.px(i), z = this.pz(j); if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) G[j * NX + i] = 1; } } return G; }
  // steps to walk from every square to the nearest of the points
  field(G, pts) { const { NX, NZ } = this, F = new Int16Array(NX * NZ).fill(-1), q = []; for (const [x, z] of pts) { let bi = -1, bd = 9; const ci = this.cx(x), cj = this.cz(z); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= NX || j >= NZ || G[j * NX + i]) continue; const d = Math.hypot(a, b); if (d < bd) { bd = d; bi = j * NX + i; } } if (bi >= 0) { F[bi] = 0; q.push(bi); } } for (let h = 0; h < q.length; h++) { const k = q[h], i = k % NX, j = (k / NX) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, n = y * NX + x; if (x < 0 || y < 0 || x >= NX || y >= NZ || G[n] || F[n] >= 0) continue; F[n] = F[k] + 1; q.push(n); } } return F; }
  at(F, p) { return F[this.cz(p.z) * this.NX + this.cx(p.x)]; }
  down(F, G, p) { const { NX, NZ } = this, i = this.cx(p.x), j = this.cz(p.z); let best = F[j * NX + i], o = null; if (best < 0) best = 1e4; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = i + a, y = j + b; if ((!a && !b) || x < 0 || y < 0 || x >= NX || y >= NZ) continue; const v = F[y * NX + x]; if (v < 0 || (a && b && (G[j * NX + x] || G[y * NX + i]))) continue; if (v < best) { best = v; o = [this.px(x), this.pz(y)]; } } return o; }
  sight(ax, az, bx, bz, y = 1.7) { const L = this.walls, d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.15); for (let k = 1; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (const c of L) if (!c.off && (c.h ?? 1) > y && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return false; } return true; }
  clear(G, ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (this.C * 0.5)); for (let k = 1; k < n - 1; k++) if (G[this.cz(az + (bz - az) * k / n) * this.NX + this.cx(ax + (bx - ax) * k / n)]) return false; return true; }
  me() { const p = this.g.player.pos; return { x: p.x, z: p.z, me: true, sit: this.g.player.seat ? 1 : 0 }; }
  people() { const L = []; if (!this.lv.dying && !(this.g.director.active && this.g.net.online)) L.push(this.me()); for (const o of this.others) L.push(o); return this.lv.annex ? L.filter((p) => this.inHere(p)) : L; }
  shove(p, r) { for (const c of this.walls) { if (c.off) continue; const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1), dx = p.x - cx, dz = p.z - cz, q = dx * dx + dz * dz; if (q < r * r && q > 1e-8) { const m = Math.sqrt(q), k = (r - m) / m; p.x += dx * k; p.z += dz * k; } } }
  set(d, s) { if (d.state !== s) d.was = d.state; d.state = s; d.t = 0; d.struck = false; }
  off(d) { d.state = 'off'; d.t = 0; d.m.root.visible = false; }
  // walk one step down a field. True once there
  step(dt, G, F, B, v, turn = 5) { const n = this.down(F, G, B.pos); if (!n) { B.sp = 0; return true; } const dx = n[0] - B.pos.x, dz = n[1] - B.pos.z, m = Math.hypot(dx, dz) || 1; B.yaw += wrap(Math.atan2(dx, dz) - B.yaw) * Math.min(1, dt * turn); B.pos.x += dx / m * v * dt; B.pos.z += dz / m * v * dt; B.sp = v; return false; }
  // who is simulating: whoever's id sorts first
  hosts(players, me) { const here = Object.entries(players || {}).filter(([, q]) => q && q.lvl === this.lv.no).sort((a, b) => (a[0] < b[0] ? -1 : 1)); this.sim = !here.length || here[0][0] === me; this.others = here.filter(([u, q]) => u !== me && !q.dd && typeof q.x === 'number').map(([, q]) => ({ x: q.x, z: q.z, sit: q.st ? 1 : 0, frock: q.fr ? 1 : 0 })); return this.sim ? null : here[0][1]; }
}
