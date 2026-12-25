// Lamps for the cannery: sodium on the quay, warm bulbs where people used to sit, cold blue in the store, and rows of green
// tubes over the line that only come on when it runs. The nearest few fittings get a real light.
import * as THREE from 'three';
import { PierLighting } from '../pier/lighting.js';
import { zoneOf } from './cannery.js';

export class CanneryLighting extends PierLighting {
  constructor(ctx, P) {
    super(ctx, { ...P, glow: [] }); this.P = P; this.line = 0; this.wash = 0; this.low = 0; this.cut7 = [false, false, false]; this.big.intensity = 0; this.big.visible = false; for (const h of this.halo) h.visible = false; this.hemi.color.setHex(0x51636a); this.hemi.groundColor.setHex(0x14130f);
    const m = this.moon; m.target.position.set(0, 0, -12); m.position.set(-26, 34, 14); Object.assign(m.shadow.camera, { left: -26, right: 26, top: 28, bottom: -28, near: 5, far: 100 }); m.shadow.camera.updateProjectionMatrix(); m.color.setHex(0x9db4d6); this.torch.color.setHex(0xf4f0e0);
  }
  // wash: metres of the hall lit so far, counted from the front
  level(f) { if (f.off) return 0; if (f.c === 'line') return this.line * (-9 - f.pos.z < this.wash ? 1 : 0) * this.cut; if (f.c === 'jam') return this.cut7[f.jam] ? 0 : 0.55 + 0.45 * Math.sin((this.now || 0) * 7 + f.jam * 2); return this.cut; }
  assignLevel(f) { return f.c === 'jam' ? (this.cut7[f.jam] ? 0 : 1) : this.level(f); }
  assign(p, now) {
    if (this.rooms && this.rooms.inside(p)) { this.rooms.assign(p, now); return; }
    const Z = zoneOf(p); const want = this.fix.filter((f) => this.assignLevel(f) > 0.02).map((f) => [f, f.pos.distanceTo(p) - (this.slots.some((s) => s.f === f) ? 1.2 : 0) - Math.min(f.dist * 0.25, 3) + ((f.zn ||= zoneOf(f.pos)) === Z ? 0 : 5)]).sort((a, b) => a[1] - b[1]).slice(0, this.slots.length).map((x) => x[0]), free = [];
    for (const s of this.slots) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (this.slots.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = now ? 1 : 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist * 1.25; s.l.color.copy(f.color); }
  }
  update(dt, t, cam) {
    this.now = t; const p = this.aimAt ? this.aimAt : cam ? cam.position : this.last || new THREE.Vector3(0, 1.6, 7), sg = this.surge; this.last = p; if (this.rooms && this.rooms.inside(p)) { this.rooms.update(dt, t, p); for (const g of this.glow) g.visible = false; return; } this.assign(p);
    this.fix.forEach((f, i) => { let k = this.level(f); if (f.flick && k) k *= Math.sin(t * 21 + i * 7) * Math.sin(t * 6.7 + i) > 1 - f.flick * 1.7 ? 0.2 : 1; if (sg && f.c === 'line') k *= Math.sin(Math.floor(t * 22) * 12.9 + i * 7.7) * 0.5 + 0.5 < sg * 0.7 ? 0.08 : 1; f.k = k; const g = this.glow[i]; g.visible = !this.lite && k > 0.03; if (g.visible) g.material.opacity = 0.075 * k * Math.min(1, Math.max(0, g.position.distanceTo(p) - 1.5) / 6); });
    for (const s of this.slots) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 8 : 5)); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * 1.6 : 0; }
    this.P.tubes.forEach((q, i) => { let k = q.k === 'line' ? this.line * (-9 - q.z < this.wash ? 1 : 0) : 1; k *= this.cut; if (sg && Math.sin(Math.floor(t * 22) * 12.9 + i * 3.3) * 0.5 + 0.5 < sg * 0.7) k *= 0.1; q.m.color.copy(q.c).multiplyScalar(0.03 + k * (q.g || 3.4)); }); this.P.jams.forEach((j, i) => { const k = this.level(j.f); j.m.color.setRGB(0.12 + 9 * k * k, 0.01 + 0.5 * k * k, 0.01); void i; });
    this.inside = p.z < -9 ? 1 : 0.25; this.hemi.intensity = (this.lite ? 2.0 : 0.9) + 1.15 * this.line * Math.min(1, this.wash / 22) * this.inside + this.low * 1.2; this.moon.intensity = 1.5 + this.low * 4.2;
  }
}
