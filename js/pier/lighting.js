// Lights for the pier. Hundreds of bulbs are only bright paint; seven real lamps follow you about and stand in for whichever are
// nearest. A low moon out at sea does the rest. Power spreads both ways from the generator hut.
import * as THREE from 'three';
import { flashlightCookie } from '../gfx/textures.js';
import { glowSprite } from '../gfx/reflect.js';
import { HUT, WHEEL } from './pier.js';

export const MOON = new THREE.Vector3(-0.42, 0.40, -0.81).normalize();
export class PierLighting {
  constructor(ctx, P) {
    const { scene, quality, M } = ctx; Object.assign(this, { scene, P, M, fix: P.fixtures, power: 0, wave: 0, cut: 1, surge: 0, hut: 0, heat: 0, bolt: 0 });
    this.hemi = new THREE.HemisphereLight(0x4a5f8c, 0x1a181c, 0.95); scene.add(this.hemi);
    const m = (this.moon = new THREE.DirectionalLight(0xa8bcec, 2.1)); m.position.copy(MOON).multiplyScalar(60).add(new THREE.Vector3(0, 0, -27)); m.target.position.set(0, 0, -27); m.castShadow = true; m.shadow.mapSize.set(quality.lite ? 512 : 1536, quality.lite ? 1024 : 3072); Object.assign(m.shadow.camera, { left: -21, right: 21, top: 30, bottom: -24, near: 5, far: 130 }); m.shadow.bias = -0.0005; m.shadow.normalBias = 0.05; m.shadow.autoUpdate = false; scene.add(m, m.target);
    this.slots = Array.from({ length: quality.lite ? 3 : 7 }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 1.6); scene.add(l); return { l, f: null, k: 0 }; });
    this.big = new THREE.PointLight(0xffa050, 0, 60, 1.25); this.big.position.set(WHEEL.x, WHEEL.y - 2, WHEEL.z + 5); this.big.userData.noAir = true; scene.add(this.big);
    this.torch = new THREE.SpotLight(0xfff0d8, 0, 26, 0.46, 0.55, 1.75); this.torch.castShadow = true; this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.camera.near = 0.08; this.torch.shadow.camera.far = 24; this.torch.shadow.bias = -0.0003; this.torch.shadow.normalBias = 0.02; this.torch.map = this.cookie = flashlightCookie(); scene.add(this.torch, this.torch.target); this.torchPower = 62;
    this.key = new THREE.SpotLight(0xffe9c4, 0, 60, 0.4, 0.5, 1.3); this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.camera.near = 0.3; this.key.shadow.camera.far = 60; this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.03; scene.add(this.key, this.key.target);
    this.remoteTorches = []; for (let i = 0; i < 3; i++) { const r = new THREE.SpotLight(0xfff0d8, 0, 18, 0.42, 0.6, 1.8); scene.add(r, r.target); this.remoteTorches.push(r); }
    this.glow = this.fix.map((f) => glowSprite(scene, f.pos, f.color, f.int > 18 ? 5 : 2.6)); this.halo = [glowSprite(scene, new THREE.Vector3(WHEEL.x, WHEEL.y, WHEEL.z - 1), new THREE.Color(1, 0.5, 0.25), 40), glowSprite(scene, new THREE.Vector3(2.3, 3.0, -17), new THREE.Color(1, 0.62, 0.3), 17)]; this.tmp = new THREE.Color();
  }
  markShadows() { this.moon.shadow.needsUpdate = true; }
  setLite(on) { this.lite = on; this.torch.castShadow = this.key.castShadow = !on; this.torch.map = on ? null : this.cookie; for (const r of this.remoteTorches) r.visible = !on; this.markShadows(); }
  lit(z) { return this.power * this.cut * (Math.abs(z - HUT.doorZ) < this.wave ? 1 : 0); }
  level(f) { return f.off ? 0 : f.c === 'emerg' ? this.cut : f.c === 'hut' ? this.hut * this.cut : f.c === 'tent' ? 1 - 0.7 * this.lit(f.pos.z) : this.lit(f.pos.z); }
  snap(p) { this.last = p.clone(); this.assign(p, true); for (const s of this.slots) s.k = s.f ? 1 : 0; this.markShadows(); }
  assign(p, now) {
    if (this.rooms && this.rooms.inside(p)) { this.rooms.assign(p, now); return; }
    const want = this.fix.filter((f) => this.level(f) > 0.02).map((f) => [f, f.pos.distanceTo(p) - (this.slots.some((s) => s.f === f) ? 1.2 : 0) - f.dist * 0.25]).sort((a, b) => a[1] - b[1]).slice(0, this.slots.length).map((x) => x[0]), free = [];
    for (const s of this.slots) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (this.slots.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = now ? 1 : 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist * 1.25; s.l.color.copy(f.color); }
  }
  update(dt, t, cam) {
    const p = this.aimAt ? this.aimAt : cam ? cam.position : this.last || new THREE.Vector3(0, 1.6, 7), sg = this.surge; this.last = p; if (this.rooms && this.rooms.inside(p)) { this.rooms.update(dt, t, p); return; } this.assign(p); const rnd = (i) => (sg ? (Math.sin(Math.floor(t * 22) * 12.9 + i * 7.7) * 0.5 + 0.5 < sg * 0.7 ? 0.08 : 1) : 1);
    this.fix.forEach((f, i) => { let k = this.level(f); if (f.flick && k) k *= Math.sin(t * 21 + i * 7) * Math.sin(t * 6.7 + i) > 1 - f.flick * 1.7 ? 0.2 : 1; if (f.c !== 'emerg' && f.c !== 'tent') k *= rnd(i); f.k = k * (0.97 + 0.03 * Math.sin(t * 17 + i * 3)); const g = this.glow[i]; g.visible = !this.lite && f.k > 0.03; if (g.visible) { const d = g.position.distanceTo(p); g.material.opacity = 0.055 * f.k * Math.min(1, Math.max(0, d - 1.5) / 6); } });
    for (const s of this.slots) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 8 : 4)); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * 1.5 : 0; }
    this.P.glow.forEach((g, i) => { let k = g.always ? this.cut : this.lit(g.z) * rnd(i + 40); if (g.flick && Math.sin(t * 19 + i * 5) * Math.sin(t * 6.1 + i) > 1 - g.flick * 1.6) k *= 0.15; if (g.red) k *= Math.sin(t * 3) > -0.2 ? 1 : 0.12; g.m.color.copy(g.c).multiplyScalar(0.02 + k * g.k); });
    const w = this.lit(WHEEL.z), c = this.lit(-17); this.wheelK = (this.wheelK || 0) + (w - (this.wheelK || 0)) * Math.min(1, dt * 3); this.roundK = (this.roundK || 0) + (c - (this.roundK || 0)) * Math.min(1, dt * 3); this.big.intensity = 60 * this.wheelK * (0.9 + 0.1 * Math.sin(t * 5)) * rnd(3); this.big.color.setHSL(0.06 + 0.03 * Math.sin(t * 0.7), 0.9, 0.62);
    for (const [g, k, o] of [[this.halo[0], this.wheelK, 0.05], [this.halo[1], this.roundK, 0.045]]) { g.visible = !this.lite && k > 0.02; g.material.opacity = o * k * Math.min(1, Math.max(0, g.position.distanceTo(p) - 5) / 12); }
    this.hemi.intensity = (this.lite ? 2.3 : 0.95) + 0.35 * this.power * this.cut + this.bolt * 3; this.moon.intensity = 2.1 + this.bolt * 4; const U = this.M.bulb; U.uT.value = t; U.uPow.value = this.power * this.cut; U.uWave.value = this.wave; U.uSurge.value = sg; this.M.tent.emissiveIntensity = 0.03 + 0.10 * this.lit(-38) * rnd(9);
  }
}
