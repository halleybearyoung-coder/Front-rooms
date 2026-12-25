// Lamps on the night train: every one of them goes out in a tunnel. A low moon on the left, chopped up by the trees going past,
// lays the shape of the windows on the floor. In a tunnel the only light is what sweeps by outside, and the fire in the engine.
import * as THREE from 'three';
import { PierLighting } from '../pier/lighting.js';
import { zoneOf } from './train.js';

export const MOON = new THREE.Vector3(-0.80, 0.40, -0.44).normalize();
const COLD = new THREE.Color(0x54688c), WARM = new THREE.Color(0xa8845c), GCOLD = new THREE.Color(0x1c1510), GWARM = new THREE.Color(0x4a3220); // Chromebook mode has three lamps to go round, so the rest of the lamplight is in the air
export class TrainLighting extends PierLighting {
  constructor(ctx, P) {
    super(ctx, { ...P, glow: [] }); this.P = P; this.big.intensity = 0; this.big.visible = false; for (const h of this.halo) h.visible = false; Object.assign(this, { moonK: 1, station: 0, dark: 0, rear: 1, fireK: 1, headK: 1 }); this.hemi.color.setHex(0x54688c); this.hemi.groundColor.setHex(0x1c1510);
    const m = this.moon; m.target.position.set(0, 0, -25); m.position.copy(MOON).multiplyScalar(40).add(m.target.position); m.color.setHex(0xa8c2ff); m.shadow.mapSize.set(ctx.quality.lite ? 1024 : 4096, ctx.quality.lite ? 256 : 1024); Object.assign(m.shadow.camera, { left: -44, right: 44, top: 9, bottom: -7, near: 4, far: 80 }); m.shadow.camera.updateProjectionMatrix(); m.shadow.normalBias = 0.03; this.torch.color.setHex(0xfff0d6);
  }
  level(f) { if (f.off) return 0; const c = f.c; if (c === 'fire') return this.fireK; if (c === 'head') return this.headK; if (c === 'station') return this.station; return this.cut * (c === 'berth' || c === 'hall' ? this.rear : 1); }
  assign(p, now) {
    if (this.rooms && this.rooms.inside(p)) { this.rooms.assign(p, now); return; }
    const Z = zoneOf(p); const want = this.fix.filter((f) => (f.c === 'station' ? this.station > 0.02 : this.level(f) > 0.02 || f.c !== 'fire')).map((f) => { const q = f.st !== undefined ? (f.pos.z = f.st + this.P.station.position.z) && f.pos : f.pos; return [f, q.distanceTo(p) - (this.slots.some((s) => s.f === f) ? 1.0 : 0) - Math.min(f.dist * 0.25, 3) + ((f.zn ||= zoneOf(f.pos)) === Z ? 0 : 3) - (this.lite ? f.int * 1.5 : 0)]; }).sort((a, b) => a[1] - b[1]).slice(0, this.slots.length).map((x) => x[0]), free = [];
    for (const s of this.slots) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (this.slots.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = now ? 1 : 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist * (this.lite ? 1.9 : 1.3); s.l.color.copy(f.color); }
  }
  update(dt, t, cam) {
    const p = this.aimAt ? this.aimAt : cam ? cam.position : this.last || new THREE.Vector3(0, 1.6, 0), sg = this.surge; this.last = p; if (this.rooms && this.rooms.inside(p)) { const b = this.big.intensity; this.rooms.all = this.cut * (sg && Math.sin(Math.floor(t * 22) * 12.9) > 0.1 ? 1 - 0.9 * sg : 1); this.rooms.update(dt, t, p); this.big.intensity = b; this.hemi.intensity *= 0.3 + 0.7 * this.cut; for (const g of this.glow) g.visible = false; return; } this.assign(p);
    this.fix.forEach((f, i) => { let k = this.level(f); if (f.c === 'fire') k *= 0.82 + 0.12 * Math.sin(t * 13 + i) * Math.sin(t * 7.3) + 0.1 * Math.sin(t * 23.7); else { if (f.flick && k) k *= Math.sin(t * 21 + i * 7) * Math.sin(t * 6.7 + i) > 1 - f.flick * 1.7 ? 0.2 : 1; if (sg && f.c !== 'station') k *= Math.sin(Math.floor(t * 22) * 12.9 + i * 7.7) * 0.5 + 0.5 < sg * 0.7 ? 0.08 : 1; k *= 0.97 + 0.03 * Math.sin(t * 17 + i * 3); } f.k = k; const g = this.glow[i]; g.visible = !this.lite && k > 0.03; if (f.st !== undefined) g.position.copy(f.pos); if (g.visible) g.material.opacity = 0.07 * k * Math.min(1, Math.max(0, g.position.distanceTo(p) - 1.2) / 5); });
    for (const s of this.slots) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 9 : 6)); if (s.f && s.f.st !== undefined) s.l.position.copy(s.f.pos); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * (this.lite ? 2.3 : 1.5) * (this.oc && s.f.c !== 'station' ? 0.25 : 1) : 0; }
    this.P.tubes.forEach((q, i) => { let k = this.level({ c: q.k }); if (sg && q.k !== 'head' && Math.sin(Math.floor(t * 22) * 12.9 + i * 3.3) * 0.5 + 0.5 < sg * 0.7) k *= 0.1; q.m.color.copy(q.c).multiplyScalar(0.015 + k * q.g); });
    const Z = zoneOf(p), out = Z === 'gap' || Z === 'platform' || Math.abs(p.x) > 2.1; this.outK = (this.outK || 0) + ((out ? 1 : 0) - (this.outK || 0)) * Math.min(1, dt * 4); if (this.lite) { const w = (1 - this.outK) * (1 - this.dark) * this.cut * (Z === 'cab' ? 0.4 : 1); this.hemi.color.lerpColors(COLD, WARM, w); this.hemi.groundColor.lerpColors(GCOLD, GWARM, w); } this.hemi.intensity = ((this.lite ? 1.9 : 0.62) + 0.55 * this.outK) * (1 - 0.82 * this.dark); this.moon.intensity = 3.4 * this.moonK * (1 - this.dark);
  }
}
