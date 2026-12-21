// Two dozen light fittings share six real lights: the nearest ones you could possibly see get them, with a quick fade when
// they change hands. The number of lights never changes, so nothing recompiles.
import * as THREE from 'three';
import { flashlightCookie } from '../gfx/textures.js';
import { glowSprite } from '../gfx/reflect.js';
import { zoneAt } from './motel.js';

const HEMI = { lobby: [0x7a6a54, 0x2a1c12, 0.55], hall: [0x5c4a40, 0x241410, 0.42], pool: [0x2c6e6c, 0x0a2e30, 0.5], pass: [0x5c6654, 0x1c1c16, 0.42], pump: [0x6a4c38, 0x1c1410, 0.45], room: [0x5c4a38, 0x20160e, 0.4], out: [0x50648c, 0x201c18, 1.35] };
export class MotelLighting {
  constructor(ctx, P) {
    const { scene, quality } = ctx; this.scene = scene; this.P = P; this.fix = P.fixtures; this.power = 1; this.open = new Set(); this.zone = 'lobby'; this.surge = 0;
    this.hemi = new THREE.HemisphereLight(0x7a6a54, 0x2a1c12, 0.5); scene.add(this.hemi); this.moon = new THREE.DirectionalLight(0x8fa6d4, 0.9); this.moon.position.set(-10, 30, 40); scene.add(this.moon, this.moon.target);
    const N = quality.lite ? 4 : 6; this.slots = Array.from({ length: N }, () => { const l = new THREE.PointLight(0xffffff, 0, 6, 1.7); l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = 0.06; l.shadow.camera.far = 9; l.shadow.bias = -0.003; l.shadow.normalBias = 0.02; l.shadow.radius = 3; l.shadow.autoUpdate = false; scene.add(l); return { l, f: null, k: 0 }; });
    this.pool = new THREE.PointLight(0x4af0e0, 0, 15, 1.5); this.pool.position.set(9.8, 0.75, -24.5); scene.add(this.pool); this.poolLevel = 1;
    this.sign = new THREE.PointLight(0xff4a7a, 0, 26, 1.4); this.sign.position.copy(P.signPos).add(new THREE.Vector3(0, -0.6, 1.2)); scene.add(this.sign);
    const spot = (c, dist, ang, pen, near) => { const s = new THREE.SpotLight(c, 0, dist, ang, pen, 1.7); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.camera.near = near; s.shadow.camera.far = dist; s.shadow.bias = -0.0003; s.shadow.normalBias = 0.02; scene.add(s, s.target); return s; };
    this.torch = spot(0xfff0d8, 18, 0.46, 0.55, 0.08); this.torch.map = this.cookie = flashlightCookie(); this.torchPower = 15; this.cart = spot(0xffe2b0, 13, 0.62, 0.7, 0.12); this.cartLevel = 0;
    this.key = new THREE.SpotLight(0xffe9c4, 0, 20, 0.6, 0.6, 1.5); scene.add(this.key, this.key.target); this.remoteTorches = []; for (let i = 0; i < 3; i++) { const r = new THREE.SpotLight(0xfff0d8, 0, 14, 0.42, 0.6, 1.8); scene.add(r, r.target); this.remoteTorches.push(r); }
    this.glow = this.fix.map((f) => glowSprite(scene, f.pos, f.color, 1.7 * f.size));
  }
  markShadows() { for (const s of this.slots) s.l.shadow.needsUpdate = true; }
  setLite(on) { this.lite = on; for (const l of [...this.slots.map((s) => s.l), this.torch, this.cart]) l.castShadow = !on; this.torch.map = on ? null : this.cookie; this.markShadows(); }
  // which zones can be seen from here
  visible(z, p) {
    const s = new Set([z]), o = (r) => this.open.has(r); if (z === 'lobby') { s.add('hall'); s.add('pass'); } if (z === 'pass') { s.add('lobby'); s.add('pool'); } if (z === 'pool') { s.add('hall'); s.add('pass'); }
    if (z === 'hall') { if (p.z > -12) s.add('lobby'); if (p.z < -10) s.add('pool'); for (const r of this.open) s.add(r); } if (/^r1|pump/.test(z) && o(z)) s.add('hall'); if (z === 'out') { s.add('lobby'); } return s;
  }
  // jump straight to the final state around a point (used before environment captures and after cuts)
  snap(p) { this.assign(p, true); for (const s of this.slots) { s.k = s.f ? 1 : 0; } this.apply(1); this.setHemi(this.zone, 1); this.markShadows(); }
  assign(p, now) {
    this.zone = zoneAt(p.x, p.z); const vis = this.visible(this.zone, p); this.vis = vis;
    const want = this.fix.filter((f) => vis.has(f.zone) && f.level * this.power > 0.02).map((f) => [f, f.pos.distanceTo(p) * (f.zone === this.zone ? 1 : 1.25) - (this.slots.some((s) => s.f === f) ? 0.7 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, this.slots.length).map((x) => x[0]);
    const free = []; for (const s of this.slots) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (this.slots.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist; s.l.color.copy(f.color); s.l.shadow.needsUpdate = true; }
  }
  setHemi(z, k) { const h = HEMI[/^r1/.test(z) ? 'room' : z] || HEMI.hall; this.hemi.color.lerp(new THREE.Color(h[0]), k); this.hemi.groundColor.lerp(new THREE.Color(h[1]), k); const i = h[2] * (this.lite ? 2.6 : 1) * (0.35 + 0.65 * this.power); this.hemi.intensity += (i - this.hemi.intensity) * k; this.moon.intensity += ((z === 'out' ? 1.1 : 0) - this.moon.intensity) * k; }
  apply(dt, t = 0) {
    for (const f of this.fix) { let k = f.level * this.power; if (f.flick) k *= Math.sin(t * 23 + f.i * 7) * Math.sin(t * 7.3 + f.i) > 1 - f.flick * 1.6 ? 0.18 : 1; k *= 0.97 + 0.03 * Math.sin(t * 90 + f.i * 3); if (this.surge) k *= Math.random() < this.surge * 0.6 ? 0.1 : 1; f.k = k; for (const [m, g, tex] of f.mats) { if (tex) m.color.setScalar(0.02 + k * g * 1.9 * f.gain); else m.color.setRGB(f.color.r * k * g * f.gain + 0.02, (f.green ? 0.9 : f.color.g) * k * g * f.gain * (f.green ? 0.9 : 1) + 0.016, f.color.b * k * g * f.gain * (f.green ? 0.45 : 1) + 0.012); } }
    for (const s of this.slots) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 9 : 5)); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * 1.7 : 0; }
  }
  update(dt, t, cam) {
    const p = cam ? cam.position : this.last || new THREE.Vector3(0, 1.6, 4); this.last = p; this.assign(p); this.apply(dt, t); this.setHemi(this.zone, Math.min(1, dt * 3)); const near = this.vis.has('pool');
    this.pool.intensity = near ? 17 * this.poolLevel * (0.94 + 0.06 * Math.sin(t * 3.1)) : 0; const out = this.zone === 'out' || this.zone === 'lobby'; const nk = Math.sin(t * 2.1) > 0.97 || Math.sin(t * 37) > 0.985 ? 0.35 : 1; this.neonK = nk; this.sign.intensity = out ? 60 * nk : 0; this.cart.intensity = 34 * this.cartLevel * (Math.sin(t * 19) > 0.96 ? 0.5 : 1);
    this.fix.forEach((f, i) => { const g = this.glow[i]; g.visible = !this.lite && this.vis.has(f.zone) && f.k > 0.03; if (g.visible) { const d = g.position.distanceTo(p); g.material.opacity = 0.22 * f.glowK * f.k * Math.min(1, Math.max(0, d - 0.5) / 2); } });
  }
}
