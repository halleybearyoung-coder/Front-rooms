// Lights for the theatre. While the music plays everything is warm; when it stops the gas goes down and it is moonlight, from very
// high up, with nobody working it. Three limelights and a follow spot do the rest.
import * as THREE from 'three';
import { PierLighting } from '../pier/lighting.js';
import { beamMaterial } from '../gfx/shaders.js';
import { zoneOf, SY } from './theatre.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), WARM = [new THREE.Color(0x8a5644), new THREE.Color(0x261410)], COLD = [new THREE.Color(0x3c5a92), new THREE.Color(0x0c0e18)];
export class TheatreLighting extends PierLighting {
  constructor(ctx, P) {
    super(ctx, { ...P, glow: [] }); this.P = P; Object.assign(this, { mood: 0, stageK: 0, exitK: 0, houseK: 1, storeK: 0, gasK: 1, boxK: 0, flash9: 0, followK: 0 }); for (const h of this.halo) h.visible = false; if (!ctx.quality.lite) for (const s of this.slots.splice(6)) s.l.removeFromParent();
    const m = this.moon; m.position.set(-15, 24, -4); m.target.position.set(1, 0, -10.5); Object.assign(m.shadow.camera, { left: -21, right: 21, top: 22, bottom: -22, near: 4, far: 60 }); m.shadow.camera.updateProjectionMatrix(); m.shadow.bias = -0.0006; this.torch.color.setHex(0xfff0d8); this.big.position.set(0, 7.6, -14.6); this.big.distance = 19; this.big.decay = 1.3; this.torchPower = 54;
    this.lamps = P.lamps.map((q) => { const l = new THREE.SpotLight(0xf4fff0, 0, 34, 0.115, 0.42, 0.62); l.position.set(q.x, q.y, q.z); l.target.position.copy(q.aim); ctx.scene.add(l, l.target); const bm = beamMaterial(); bm.uniforms.color.value.setRGB(0.92, 1.0, 0.9); return { spot: l, beamMat: bm, q }; }); this.key.shadow.camera.far = 40;
  }
  setLite(on) { super.setLite(on); }
  level(f) { const m = this.mood; switch (f.c) { case 'foyer': return (0.9 - 0.45 * m) * this.gasK; case 'house': return (1.0 - 0.72 * m) * this.houseK * this.gasK; case 'box': return this.boxK; case 'ghost': return 1; case 'foot': return this.stageK * (1 - 0.75 * m) * this.gasK; case 'wing': return 0.55 + 0.45 * m; case 'dress': return 1; case 'store': return this.storeK; case 'exit': return this.exitK; case 'chase': return 0.9; default: return 0; } }
  assignLevel(f) { return this.level(f); }
  assign(p, now) {
    if (this.rooms && this.rooms.inside(p)) { this.rooms.assign(p, now); return; }
    const Z = zoneOf(p); const want = this.fix.filter((f) => this.level(f) > 0.02).map((f) => [f, f.pos.distanceTo(p) - (this.slots.some((s) => s.f === f) ? 1.2 : 0) - Math.min(f.dist * 0.3, 5) + ((f.zn ||= zoneOf(f.pos)) === Z ? 0 : (Z === 'foyer') !== (f.zn === 'foyer') ? 9 : 4)]).sort((a, b) => a[1] - b[1]).slice(0, this.slots.length).map((x) => x[0]), free = [];
    for (const s of this.slots) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (this.slots.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = now ? 1 : 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist * 1.25; s.l.color.copy(f.color); }
  }
  update(dt, t, cam) {
    this.now = t; const p = this.aimAt ? this.aimAt : cam ? cam.position : this.last || V(0, 1.6, 7), m = this.mood; this.last = p; if (this.rooms && this.rooms.inside(p)) { this.rooms.dim = 0.55 * m + (1 - this.gasK) * 0.8; this.rooms.update(dt, t, p); for (const L of this.lamps) L.spot.intensity = 0; return; } this.assign(p); const gas = (i) => 0.93 + 0.07 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i);
    this.fix.forEach((f, i) => { const k = this.level(f) * (f.c === 'dress' || f.c === 'wing' ? 1 : gas(i)); f.k = k; const g = this.glow[i]; g.visible = !this.lite && k > 0.03 && !f.ng; if (g.visible) g.material.opacity = 0.06 * k * Math.min(1, Math.max(0, g.position.distanceTo(p) - 1.5) / 6); });
    for (const s of this.slots) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 8 : 5)); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * 1.7 : 0; }
    for (let i = 0; i < this.P.bulbs.length; i++) { const b = this.P.bulbs[i]; let k = this.level({ c: b.cls }); if (b.cls === 'chase') k = 0.12 + 0.88 * Math.pow(clamp(0.5 + 0.5 * Math.sin(t * 5 - b.i * 1.15)), 1.5); else if (b.cls === 'foot') k *= 0.8 + 0.2 * Math.sin(t * 13 + b.i * 2.7) * Math.sin(t * 7 + b.i); b.m.color.copy(b.c).multiplyScalar(0.025 + k * b.k); }
    const ch = this.level({ c: 'house' }), cf = this.level({ c: 'foyer' }); this.P.chand.userData.bulbM.color.setRGB(1, 0.66, 0.32).multiplyScalar(0.05 + 7 * ch); this.P.chandF.userData.bulbM.color.setRGB(1, 0.66, 0.32).multiplyScalar(0.05 + 5 * cf); if (this.M.crystal) this.M.crystal.emissiveIntensity = 0.10 + 0.5 * ch;
    const lit = 0.65 + 0.35 * this.lamps.reduce((a, L) => a + L.q.k, 0); for (const L of this.lamps) { const q = L.q; q.k += ((q.on ? 1 : 0) - q.k) * Math.min(1, dt * 3); const fl = q.k * (0.96 + 0.04 * Math.sin(t * 31 + q.i * 5)); L.spot.position.set(q.x, q.y, q.z); L.spot.target.position.copy(q.aim); L.spot.intensity = 13.5 * fl / lit; L.beamMat.uniforms.time.value = t; L.beamMat.uniforms.strength.value = 0.34 * fl / lit; q.lens.material.emissive.setRGB(6 * fl, 6.6 * fl, 5.8 * fl); }
    this.hemi.color.lerpColors(WARM[0], COLD[0], m); this.hemi.groundColor.lerpColors(WARM[1], COLD[1], m); this.hemi.intensity = (this.lite ? 3.2 : 1.75) * (1 - 0.2 * m) + this.flash9 * 2; this.moon.color.setHex(0x9db8ff); this.moon.intensity = 0.3 + 2.9 * m + this.flash9 * 5; this.big.visible = true; this.big.color.setRGB(1, 0.62 + 0.1 * m, 0.42 + 0.7 * m); this.big.intensity = this.stageK * (44 * (1 - m) + 5) * this.gasK; this.scatter9 = SY;
  }
}
