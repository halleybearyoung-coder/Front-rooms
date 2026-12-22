// Lights for the mall. Sixty-odd fittings share six shadow-casting lamps and three neon fills; the number of real lights never
// changes. Everything hangs off a few circuits, so the whole building can go dark, stutter, or come back one shop at a time.
import * as THREE from 'three';
import { flashlightCookie } from '../gfx/textures.js';
import { glowSprite } from '../gfx/reflect.js';
import { TREE, zoneAt } from './mall.js';

// sky, ground, strength: with the power off, and with it on
const HEMI = { hall: [[0x5a6f9c, 0x1d1a20, 0.62], [0x9a7f6c, 0x33262a, 0.72]], arc: [[0x4a3a70, 0x140c20, 0.42], [0x7a3ab0, 0x1c1038, 0.62]], hf: [[0x3e4658, 0x18161a, 0.34], [0x8a8478, 0x2e2a28, 0.42]], off: [[0x5a4040, 0x181214, 0.42], [0x7a8894, 0x22242a, 0.6]], show: [[0x3a3a48, 0x141216, 0.4], [0x9a7450, 0x2c1c12, 0.62]] };
export class MallLighting {
  constructor(ctx, P) {
    const { scene, quality } = ctx; Object.assign(this, { scene, P, fix: P.fixtures, power: 0, hf: 0, cut: 1, wave: 99, surge: 0, zone: 'h0', open: new Set(), shut: true, tree: 0 }); this.c = { emerg: 1, claw: 1, mains: 0, hf: 0, show: 0, cctv: 0 };
    this.hemi = new THREE.HemisphereLight(0x5a6f9c, 0x1d1a20, 0.6); scene.add(this.hemi);
    const M = (this.moon = new THREE.DirectionalLight(0xa9c1f2, 1.9)); M.position.set(2.6, 22, -8); M.target.position.set(0, 0, -16); M.castShadow = true; M.shadow.mapSize.set(quality.lite ? 512 : 1024, quality.lite ? 1024 : 3072); Object.assign(M.shadow.camera, { left: -8, right: 8, top: 27, bottom: -27, near: 4, far: 40 }); M.shadow.bias = -0.0006; M.shadow.normalBias = 0.03; M.shadow.autoUpdate = false; scene.add(M, M.target);
    const pt = (sh) => { const l = new THREE.PointLight(0xffffff, 0, 6, 1.7); if (sh) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = 0.06; l.shadow.camera.far = 9; l.shadow.bias = -0.003; l.shadow.normalBias = 0.02; l.shadow.autoUpdate = false; } scene.add(l); return { l, f: null, k: 0 }; };
    this.slots = Array.from({ length: quality.lite ? 4 : 6 }, () => pt(true)); this.neon = Array.from({ length: quality.lite ? 2 : 3 }, () => pt(false));
    this.treeL = new THREE.PointLight(0xffc070, 0, 13, 1.5); this.treeL.position.copy(P.treeLight); scene.add(this.treeL);
    this.torch = new THREE.SpotLight(0xfff0d8, 0, 20, 0.46, 0.55, 1.7); Object.assign(this.torch, { castShadow: true }); this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.camera.near = 0.08; this.torch.shadow.camera.far = 20; this.torch.shadow.bias = -0.0004; this.torch.shadow.normalBias = 0.02; this.torch.map = this.cookie = flashlightCookie(); scene.add(this.torch, this.torch.target); this.torchPower = 44;
    this.key = new THREE.SpotLight(0xffe9c4, 0, 20, 0.6, 0.6, 1.5); scene.add(this.key, this.key.target); this.remoteTorches = []; for (let i = 0; i < 3; i++) { const r = new THREE.SpotLight(0xfff0d8, 0, 14, 0.42, 0.6, 1.8); scene.add(r, r.target); this.remoteTorches.push(r); }
    this.glow = this.fix.map((f) => glowSprite(scene, f.pos, f.color, 1.7 * f.size)); this.treeGlow = glowSprite(scene, new THREE.Vector3(TREE.x, 3.1, TREE.z), new THREE.Color(1, 0.72, 0.42), 8); this.tmp = new THREE.Color();
  }
  markShadows() { for (const s of this.slots) s.l.shadow.needsUpdate = true; this.moon.shadow.needsUpdate = true; }
  setLite(on) { this.lite = on; for (const l of [...this.slots.map((s) => s.l), this.torch]) l.castShadow = !on; this.torch.map = on ? null : this.cookie; this.markShadows(); }
  level(f) { const k = this.c[f.c] ?? 0; if (f.c === 'emerg' || f.c === 'claw') return f.level; return f.level * k * (f.pos.z > this.wave ? 1 : 0); }
  // which zones can be seen from here
  visible(z, p) {
    if (z === 'off') return this.open.has('off') ? new Set(['off', 'h1', 'h2', 'hf']) : new Set(['off']); const s = new Set(['h0', 'h1', 'h2', 'h3']); s.add(z); if (p.z > -16) s.add('arc'); if (p.z < -8) s.add('hf'); if (this.open.has('off') && p.z < -12) s.add('off'); if (!this.shut && p.z < -8) s.add('show'); if (z === 'arc') { s.delete('h3'); s.delete('hf'); } return s;
  }
  snap(p) { this.last = p.clone(); this.circuits(); this.assign(p, true); for (const s of [...this.slots, ...this.neon]) s.k = s.f ? 1 : 0; this.apply(1, 1); this.setHemi(1); this.markShadows(); }
  circuits() { const m = this.power * this.cut; this.c.mains = this.c.show = this.c.cctv = m; this.c.hf = m * this.hf; }
  assign(p, now) {
    this.zone = zoneAt(p.x, p.z); const vis = (this.vis = this.visible(this.zone, p)), z = this.zone; for (const [pool, sh] of [[this.slots, true], [this.neon, false]]) {
      const want = this.fix.filter((f) => f.int > 0 && f.shadow === sh && vis.has(f.zone) && this.level(f) > 0.02).map((f) => [f, f.pos.distanceTo(p) * (f.zone === z ? 1 : 1.2) - (pool.some((s) => s.f === f) ? 0.8 : 0)]).filter((x) => x[1] < 24).sort((a, b) => a[1] - b[1]).slice(0, pool.length).map((x) => x[0]), free = [];
      for (const s of pool) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (pool.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist; s.l.color.copy(f.color); if (sh) s.l.shadow.needsUpdate = true; }
    }
  }
  setHemi(k) { const z = this.zone, h = HEMI[z] || HEMI.hall, on = z === 'hf' ? this.c.hf : this.c.mains * (this.last && this.last.z > this.wave ? 1 : 0), a = h[0], b = h[1], C = this.tmp; this.hemi.color.lerp(C.set(on > 0.5 ? b[0] : a[0]), k); this.hemi.groundColor.lerp(C.set(on > 0.5 ? b[1] : a[1]), k); const i = (on > 0.5 ? b[2] : a[2]) * (this.lite ? 2.4 : 1); this.hemi.intensity += (i - this.hemi.intensity) * k; }
  apply(dt, t = 0) {
    const sg = this.surge; for (const f of this.fix) { let k = this.level(f); if (f.flick && k > 0) k *= Math.sin(t * 23 + f.i * 7) * Math.sin(t * 7.3 + f.i) > 1 - f.flick * 1.6 ? 0.16 : 1; if (k > 0) k *= 0.97 + 0.03 * Math.sin(t * 90 + f.i * 3); if (sg && f.c !== 'emerg') k *= Math.random() < sg * 0.6 ? 0.08 : 1; f.k = k; for (const [m, g] of f.mats) m.color.setRGB(f.color.r * k * g * f.gain + 0.02, f.color.g * k * g * f.gain + 0.018, f.color.b * k * g * f.gain + 0.016); }
    for (const s of [...this.slots, ...this.neon]) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 9 : 5)); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * 1.7 : 0; }
    for (const g of this.P.glow) { let k = this.c[g.c] ?? 1; if (g.c !== 'emerg' && g.z !== undefined && g.z < this.wave) k = 0; if (g.flick && Math.sin(t * 19 + g.i * 5) * Math.sin(t * 6.1 + g.i) > 1 - g.flick * 1.5) k *= 0.14; if (sg && g.c !== 'emerg') k *= Math.random() < sg * 0.6 ? 0.1 : 1; g.m.color.setScalar(g.dim + k * g.k); }
  }
  update(dt, t, cam) {
    const p = cam ? cam.position : this.last || new THREE.Vector3(0, 1.6, 6); this.last = p; this.circuits(); this.assign(p); this.apply(dt, t); this.setHemi(Math.min(1, dt * 3)); const tr = this.c.mains * (TREE.z > this.wave ? 1 : 0); this.tree += (tr - this.tree) * Math.min(1, dt * 3); this.treeL.intensity = 26 * this.tree * (0.92 + 0.08 * Math.sin(t * 2.3)); this.moon.visible = true; this.moon.intensity += ((/^h/.test(this.zone) || this.zone === 'arc' || this.zone === 'hf' ? 1.9 : 0.0) - this.moon.intensity) * Math.min(1, dt * 4);
    this.fix.forEach((f, i) => { const g = this.glow[i]; g.visible = !this.lite && f.k > 0.03 && this.vis.has(f.zone); if (g.visible) { const d = g.position.distanceTo(p); g.material.opacity = 0.2 * f.glowK * f.k * Math.min(1, Math.max(0, d - 0.5) / 2.5); } }); this.treeGlow.visible = !this.lite && this.tree > 0.02 && this.zone !== 'off'; this.treeGlow.material.opacity = 0.12 * this.tree * Math.min(1, Math.max(0, this.treeGlow.position.distanceTo(p) - 2) / 5);
  }
}
