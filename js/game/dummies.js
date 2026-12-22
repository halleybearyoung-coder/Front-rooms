// How the Mannequins behave.
//  · While anybody can see one, it is a mannequin. While nobody can, it walks.
//  · They come for the nearest person and strike a new pose each time they are looked at. Touch from behind is the end.
//  · They can't open doors. The security office is safe.
// Co-op: one client (lowest id on the floor) walks them; everyone reports which ones they can see. One pair of eyes is enough.
import * as THREE from 'three';
import { Mannequin } from '../mall/mannequin.js';
import { OFFICE, zoneAt } from '../mall/mall.js';
import { blocked } from './watchers.js';

const PI = Math.PI, CELL = 0.3, X0 = -14.1, Z0 = -49.2, NX = 93, NZ = 192, TOUCH = 0.8;
// from: the stage at which it stops being furniture. y: height of whatever it stands (or sits) on
export const CAST = [
  { kind: 'bare', at: [-3.7, -12.4, 0.5], pose: 'stand', from: 1 },
  { kind: 'sweater', at: [4.3, -6.7, -1.2], pose: 'wave', from: 1 },
  { kind: 'black', at: [12.6, 2.2, -2.3], pose: 'model', from: 2 },
  { kind: 'dress', at: [-6.3, -21.3, 1.3], y: 0.16, pose: 'hip', from: 3 },
  { kind: 'coat', at: [-6.3, -29.7, 1.8], y: 0.16, pose: 'shop', from: 3 },
  { kind: 'gown', at: [-12.9, -20.2, 0.9], y: 0.16, pose: 'model', from: 4 },
  { kind: 'suit', at: [-9.0, -25.5, 1.5], y: 0.16, pose: 'stand', from: 4 },
  { kind: 'santa', at: [0, -27.32, 0], y: 0.2, pose: 'sit', from: 5, scale: 1.06 },
  { kind: 'suit', at: [-4.05, -44.92, 1.25], y: 0.0, pose: 'give', from: 6 },
  { kind: 'dress', at: [-1.0, -46.52, 0.0], y: 0.0, pose: 'sit', from: 6 },
];
const SPEED = [0, 0.95, 1.1, 1.3, 1.4, 1.6, 1.5], IDLE = ['stand', 'hip', 'lean', 'model'];
export class Dummies {
  constructor(level) {
    this.lv = level; this.g = level.g; this.L = level.L; const q = this.g.gfx.q, lite = !!q.lite || !q.ao; this.walls = level.W.ctx.walls; this.v = new THREE.Vector3(); this.sim = true; this.free = 0; this.hold = 0; this.near = 99; this.behind = 0; this.remoteSeen = [];
    this.list = CAST.map((c, i) => { const m = new Mannequin(level.M, c.kind, { scale: c.scale || 1, lite }); level.scene.add(m.root); return { ...c, i, m, pos: new THREE.Vector3(), rot: 0, seen: false, mine: false, touch: 0, step: 0, moved: 0, home: true, poseT: 0, remote: null, tick: 0 }; }); this.reset(true); this.buildGrid();
  }
  get stage() { return this.lv.menace(); }
  reset(all = false) { for (const d of this.list) { if (!all && d.from > this.stage) continue; this.put(d, d.at[0], d.at[1], d.at[2], d.pose); d.home = true; d.touch = 0; } this.hold = 2.5; }
  put(d, x, z, rot, pose) { d.pos.set(x, 0, z); d.rot = rot; if (d.m.gape) d.m.gape(0); if (pose) d.m.set(pose); this.draw(d); }
  draw(d) { d.m.root.position.set(d.pos.x, d.home ? d.y || 0 : 0, d.pos.z); d.m.root.rotation.y = d.rot; }
  show(vis) { for (const d of this.list) d.m.root.visible = vis.has(zoneAt(d.pos.x, d.pos.z)); }

  // ------------------------------------------------------------ finding the way: one flood from the players, everybody walks downhill
  buildGrid() {
    const g = (this.grid = new Uint8Array(NX * NZ)), cs = this.lv.W.ctx.colliders.filter((c) => !c.off || c === this.lv.P.officeCollider), R = 0.27; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL; let ok = z < 7.6; if (ok) for (const c of cs) { const dx = x - Math.max(c.x0, Math.min(x, c.x1)), dz = z - Math.max(c.z0, Math.min(z, c.z1)); if (dx * dx + dz * dz < R * R) { ok = false; break; } } g[j * NX + i] = ok ? 1 : 0; } this.D = new Int16Array(NX * NZ); this.Q = new Int32Array(NX * NZ); this.floodT = 0;
  }
  cell(x, z) { return [Math.max(0, Math.min(NX - 1, Math.round((x - X0) / CELL))), Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / CELL)))]; }
  open(x, z) { const [i, j] = this.cell(x, z); return this.grid[j * NX + i] === 1; }
  nearest(x, z) { const [ci, cj] = this.cell(x, z); for (let r = 0; r < 9; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < NX && j < NZ && this.grid[j * NX + i]) return j * NX + i; } return -1; }
  flood(targets) {
    const D = this.D.fill(-1), Q = this.Q; let h = 0, n = 0; for (const [x, z] of targets) { const c = this.nearest(x, z); if (c >= 0 && D[c] < 0) { D[c] = 0; Q[n++] = c; } }
    while (h < n) { const c = Q[h++], i = c % NX, j = (c / NX) | 0; if (i > 0 && this.grid[c - 1] && D[c - 1] < 0) { D[c - 1] = D[c] + 1; Q[n++] = c - 1; } if (i < NX - 1 && this.grid[c + 1] && D[c + 1] < 0) { D[c + 1] = D[c] + 1; Q[n++] = c + 1; } if (j > 0 && this.grid[c - NX] && D[c - NX] < 0) { D[c - NX] = D[c] + 1; Q[n++] = c - NX; } if (j < NZ - 1 && this.grid[c + NX] && D[c + NX] < 0) { D[c + NX] = D[c] + 1; Q[n++] = c + NX; } }
  }
  // where to step next: a few cells downhill, so the walk is smooth
  ahead(x, z) { let c = this.nearest(x, z); if (c < 0 || this.D[c] < 0) return null; for (let k = 0; k < 4 && this.D[c] > 0; k++) { const i = c % NX, j = (c / NX) | 0; let b = c, bd = this.D[c]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, e = j + dj; if ((!di && !dj) || a < 0 || e < 0 || a >= NX || e >= NZ) continue; const q = e * NX + a; if (this.D[q] < 0 || this.D[q] >= bd) continue; if (di && dj && (!this.grid[j * NX + a] || !this.grid[e * NX + i])) continue; b = q; bd = this.D[q]; } if (b === c) break; c = b; } return [X0 + (c % NX) * CELL, Z0 + ((c / NX) | 0) * CELL, this.D[c]]; }

  // ------------------------------------------------------------ being looked at
  inView(d, cam, walls) {
    const p = this.v, s = d.scale || 1, y0 = d.home ? d.y || 0 : 0, cp = cam.position, dist = Math.hypot(d.pos.x - cp.x, d.pos.z - cp.z); if (dist > 42) return false; let any = false; const rx = Math.cos(this.g.player.yaw) * 0.26, rz = -Math.sin(this.g.player.yaw) * 0.26;
    for (const [h, k] of [[1.68, 0], [1.05, 0], [0.35, 0], [1.3, 1], [1.3, -1]]) { p.set(d.pos.x + rx * k, y0 + h * s, d.pos.z + rz * k).project(cam); if (p.z < 1 && p.z > -1 && Math.abs(p.x) < 1.0 && Math.abs(p.y) < 1.0) { any = true; break; } } if (!any) return false;
    for (const h of [1.66, 1.0]) if (!blocked({ x: cp.x, y: cp.y, z: cp.z }, { x: d.pos.x, y: y0 + h * s, z: d.pos.z }, walls)) return true; return false;
  }
  targets() { const out = [], me = this.g.player.pos, add = (x, z) => { if (zoneAt(x, z) === 'off') out.push([3.4, OFFICE.doorZ]); else out.push([x, z]); }; if (!this.lv.dying) add(me.x, me.z); if (this.g.net.online) for (const [u, q] of Object.entries(this.g.players)) if (u !== this.g.net.uid && q && q.lvl === 4 && !q.dead) add(q.x || 0, q.z || 0); return out; }

  update(dt, t, live) {
    if (this.g.frozen) live = false;
    const g = this.g, cam = g.gfx.camera, me = g.player.pos, A = g.audio, stage = this.stage; this.hold = Math.max(0, this.hold - dt); this.free = Math.max(0, this.free - dt); cam.updateMatrixWorld(); const walls = this.walls.filter((w) => !w.ref.off); let near = 99, behind = 0;
    if ((this.floodT -= dt) <= 0) { this.floodT = 0.25; this.flood(this.targets()); }
    const awake = this.list.filter((d) => d.from <= stage), rank = awake.map((d) => [d, Math.hypot(d.pos.x - me.x, d.pos.z - me.z)]).sort((a, b) => a[1] - b[1]).slice(0, stage < 3 ? 2 : 4).map((x) => x[0]);
    for (const d of this.list) {
      d.mine = this.inView(d, cam, walls); const others = g.net.online && this.remoteSeen.some((s) => s[d.i] === '1'), seen = d.mine || others, dist = Math.hypot(d.pos.x - me.x, d.pos.z - me.z), active = d.from <= stage; d.seen = seen; if (active && dist < near) near = dist; if (active && !d.mine && dist < 6.5 && live && zoneAt(me.x, me.z) !== 'off' && (d.moved > 0 || dist < 2)) behind = Math.max(behind, 1 - dist / 6.5); d.moved = Math.max(0, d.moved - dt);
      if (!live || this.hold > 0) continue;
      if (!this.sim) { if (seen) d.lag = 1; else d.lag = Math.max(0, (d.lag ?? 0) - dt); // follow whoever is walking them, but never move one you are looking at
        const r = d.remote; if (r && !d.mine && (Math.abs(r.x - d.pos.x) + Math.abs(r.z - d.pos.z) > 0.03 || r.h !== d.home)) { d.moved = 0.8; d.home = r.h; d.pos.set(r.x, 0, r.z); d.rot = r.r; d.m.set(r.p); d.m.lookAt(me.x, me.z, 1.2); this.draw(d); this.sound(d, dist, dt); } this.contact(d, dist, seen, dt, active); continue; }
      const glide = this.free > 0 && active; if (seen) d.lag = 0.8 + Math.random() * 0.5; else d.lag = Math.max(0, (d.lag ?? 0) - dt); if (seen && !glide) { d.touch = 0; if (active && dist < 0.55) this.shove(d, me, dist); continue; }
      if (!active) { // not awake yet. It only turns its head, and never while you could catch it
        if (dist < 16 && stage >= 0 && d.pose !== 'give') d.m.lookAt(me.x, me.z, 1.15); if (d.from < 5 && (d.poseT -= dt) < 0) { d.poseT = 14 + Math.random() * 20; if (d.lookedAt) { d.m.set(IDLE[Math.floor(Math.random() * 4)]); d.m.lookAt(me.x, me.z, 1.15); d.lookedAt = false; } } continue; }
      if (d.lag > 0 && !glide) continue; // it takes one a moment to be sure you have really looked away
      this.walk(d, dt, dist, stage, rank.includes(d), glide, me); this.contact(d, dist, seen, dt, active); if (this.lv.dying) return;
    }
    for (const d of this.list) if (d.mine) d.lookedAt = true; this.near = near; for (const d of this.list) { d.m.lod(Math.hypot(d.pos.x - cam.position.x, d.pos.z - cam.position.z)); if (d.mine && d.dirty) { d.dirty = false; this.L.markShadows(); } } this.behind += (behind - this.behind) * Math.min(1, dt * 6); void A; void t;
  }
  walk(d, dt, dist, stage, hot, glide, me) {
    let sp = SPEED[Math.min(stage, 6)]; if (this.lv.focus) sp *= 0.6; if (dist > 13) sp *= 2.1; else if (dist > 7) sp *= 1.35; else if (dist < 3) sp *= 0.68; if (!hot) sp *= 0.5; const stop = glide ? 2.3 : hot ? 0.62 : 5; if (glide) sp = 2.4; const n = this.ahead(d.pos.x, d.pos.z); if (!n) return; const left = n[2] * CELL; if (left < stop - 0.3 && dist < stop) { this.turn(d, me, dt); return; } if (zoneAt(me.x, me.z) === 'off' && left < 1.5) { this.turn(d, me, dt); return; }
    const dx = n[0] - d.pos.x, dz = n[1] - d.pos.z, l = Math.hypot(dx, dz) || 1, m = Math.min(l, sp * dt); let x = d.pos.x + (dx / l) * m, z = d.pos.z + (dz / l) * m;
    for (const o of this.list) if (o !== d) { const ex = x - o.pos.x, ez = z - o.pos.z, e = Math.hypot(ex, ez); if (e < 0.72 && e > 1e-3) { const px = o.pos.x + (ex / e) * 0.72, pz = o.pos.z + (ez / e) * 0.72; if (this.open(px, pz)) { x = px; z = pz; } } }
    d.pos.set(x, 0, z); d.home = false; d.moved = 1.2; d.dirty = true; this.turn(d, me, dt, Math.atan2(dx, dz)); d.step += m; d.poseT -= dt; if (d.poseT <= 0) { d.poseT = 0.5 + Math.random() * 0.3; d.alt = !d.alt; d.m.mouth = dist < 9 ? Math.max(d.m.mouth, Math.min(1, (9 - dist) / 7.6)) * (dist < 1.7 ? 1.15 : 1) : d.m.mouth * 0.7; const P = dist < 1.7 ? ['grab', 'reach2'] : dist < 4.2 ? ['reach', 'reach2'] : dist < 8 ? ['step', 'reach'] : ['step', 'step2']; d.name = P[d.alt ? 1 : 0]; d.m.set(d.name); } d.m.lookAt(me.x, me.z, 0.9); this.draw(d); this.sound(d, dist, dt);
  }
  sound(d, dist) { if (dist < 6 && !d.mine && this.stage > 0 && Math.random() < 0.02) this.g.audio.mutter('dummy', () => ({ x: d.pos.x, y: 1.6, z: d.pos.z }), { every: 22, mood: 'near', gain: 0.95, ref: 1.6, rev: 0.6 }); const k = Math.floor(d.step / 0.62); if (k !== d.tick && dist < 15) { d.tick = k; this.g.audio.tok(d.pos, 1 - dist / 17); } else if (!this.sim && Math.random() < 0.25 && dist < 15) this.g.audio.tok(d.pos, 1 - dist / 17); }
  turn(d, me, dt, a = null) { const w = Math.hypot(me.x - d.pos.x, me.z - d.pos.z) < 5 || a === null ? Math.atan2(me.x - d.pos.x, me.z - d.pos.z) : a, e = Math.atan2(Math.sin(w - d.rot), Math.cos(w - d.rot)); d.rot += e * Math.min(1, dt * 9); if (a === null) { d.m.lookAt(me.x, me.z, 0.9); this.draw(d); } }
  // you can push past one, as long as you keep your eyes on it
  shove(d, me, dist) { const dx = d.pos.x - me.x, dz = d.pos.z - me.z, l = dist || 1, x = me.x + (dx / l) * 0.56, z = me.z + (dz / l) * 0.56; if (!this.open(x, z)) return; if (Math.hypot(x - d.pos.x, z - d.pos.z) > 0.012 && (d.scrape = (d.scrape || 0) + 1) % 14 === 0) this.g.audio.scrape(d.pos); d.pos.set(x, 0, z); d.home = false; this.draw(d); }
  contact(d, dist, seen, dt, active) { if (active && !this.g.cheat.god && !seen && !(d.lag > 0) && dist < TOUCH && this.free <= 0 && zoneAt(this.g.player.pos.x, this.g.player.pos.z) !== 'off') { d.touch += dt; if (d.touch > (this.lv.focus ? 0.9 : 0.5)) this.lv.die(d); } else d.touch = Math.max(0, d.touch - dt * 2); }

  // ------------------------------------------------------------ co-op
  broadcast() { const o = { sv: this.list.map((d) => (d.mine && !this.lv.dying ? 1 : 0)).join(''), dead: this.lv.dying ? 1 : null }; if (this.sim) o.dm = this.list.map((d) => (d.home ? '' : [d.pos.x.toFixed(2), d.pos.z.toFixed(2), d.rot.toFixed(1), d.m.name].join(','))).join(';'); else o.dm = null; return o; }
  apply(players, me) {
    const here = Object.entries(players || {}).filter(([, q]) => q && q.lvl === 4).map(([u]) => u).sort(); this.sim = !here.length || here[0] === me; this.remoteSeen = Object.entries(players || {}).filter(([u, q]) => u !== me && q && q.lvl === 4 && q.sv).map(([, q]) => String(q.sv)); if (this.sim) return; const s = players[here[0]].dm; if (!s) return;
    s.split(';').forEach((r, i) => { const d = this.list[i]; if (!d) return; if (!r) { d.remote = { x: d.at[0], z: d.at[1], r: d.at[2], p: d.pose, h: true }; return; } const a = r.split(','); d.remote = { x: +a[0], z: +a[1], r: +a[2], p: a[3], h: false }; });
  }
}
void PI;
