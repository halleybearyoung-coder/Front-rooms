// Lights for a big place added on to a level. The level's few real lamps are handed to whichever of the hundred or so lamps down there you
// could actually see, and go back to their old jobs when you leave.
import * as THREE from 'three';
import { zoneNo } from './zones.js';

const V = () => new THREE.Vector3();
export class RoomLights {
  // U: { plan, lamps: [{ pos, color, int, dist, zb, sw, bm, flick }], amb: { sky, ground, k } }
  constructor(L, U) { this.L = L; this.U = U; this.sw = {}; this.all = 1; this.dim = 0; this.cold = new THREE.Color(0x9db4e0); this.tmp = new THREE.Color(); this.a = new THREE.Color(U.amb.sky); this.b = new THREE.Color(U.amb.ground); for (const f of U.lamps) { f.zone = zoneNo(f.zb); f.k = 1; f.seed = f.pos.x * 3.1 + f.pos.z; } }
  inside(p) { const q = this.U.plan, r = q.box; return p.x > r[0] && p.x < r[2] && p.z > r[1] && p.z < r[3]; }
  level(f) { return (this.sw[f.sw] ?? this.sw[f.zb] ?? 1) * (f.own ? 1 : this.all); }
  glow(f, t) { let k = this.level(f); if (f.flick) { const n = Math.sin(t * 7.3 + f.seed) * Math.sin(t * 17.9 + f.seed * 2) * Math.sin(t * 2.3 + f.seed); if (n > 0.32) k *= 1 - f.flick * 1.6; } return Math.max(0, k * (1 - this.dim)); }
  assign(p, now) {
    const S = this.L.slots, pl = this.U.plan, here = pl.at(p.x, p.z), vis = pl.vis, want = this.U.lamps.filter((f) => this.level(f) > 0.02).map((f) => { const d = f.pos.distanceTo(p); return [f, f.zb === here ? d * 0.45 : vis.has(f.zb) && d < 26 ? 4 + d : 999]; }).filter((q) => q[1] < 900).sort((a, b) => a[1] - b[1]).slice(0, S.length).map((q) => q[0]), free = [];
    for (const s of S) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03 || !s.f.zone))) { s.f = null; free.push(s); } }
    for (const f of want) { if (S.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = now ? 1 : 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist * 1.35; s.l.decay = 1.5 + 10 * f.zone; s.l.color.copy(f.color); }
  }
  // give the lamps back
  leave() { for (const s of this.L.slots) if (s.f && s.f.zone) { s.f = null; s.k = 0; s.l.intensity = 0; } for (const s of this.L.slots) s.l.decay = 1.6; }
  update(dt, t, p) {
    this.assign(p); const L = this.L, vis = this.U.plan.vis; for (const f of this.U.lamps) { if (!vis.has(f.zb)) continue; f.k = this.glow(f, t); if (f.bm) f.bm.color.copy(f.color).lerp(this.cold, this.dim * 0.8).multiplyScalar(0.02 + 4.5 * f.k); }
    for (const s of L.slots) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 9 : 6)); if (s.f && s.f.zone) { s.l.intensity = s.f.int * s.f.k * s.k * 1.7; s.l.color.copy(s.f.color).lerp(this.cold, this.dim * 0.8); } else s.l.intensity = 0; }
    L.hemi.color.copy(this.a).lerp(this.cold, this.dim * 0.4); L.hemi.groundColor.copy(this.b); L.hemi.intensity = this.U.amb.k * (L.lite ? 1.9 : 1); L.moon.intensity = 0; if (L.big) L.big.intensity = 0;
  }
}
export const lampList = () => { const lamps = [], fix = (zb, x, y, z, col, int, dist, o = {}) => { const f = { pos: V().set(x, y, z), color: new THREE.Color(col), int, dist, zb, ...o }; lamps.push(f); return f; }; return { lamps, fix }; };
