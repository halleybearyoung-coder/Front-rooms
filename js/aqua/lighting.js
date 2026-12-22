// Lights for the aquarium. The water does most of the work: each tank has a level, and that level drives the tank itself, the
// moving light it throws on the building, and a soft area light standing in for the glass. Fittings share six shadow lamps.
import * as THREE from 'three';
import { flashlightCookie } from '../gfx/textures.js';
import { glowSprite } from '../gfx/reflect.js';
import { WASHES } from './materials.js';
import { zoneAt, LURES } from './aqua.js';

// sky, ground, strength: with the pumps off, and running
const HEMI = { lobby: [[0x39566e, 0x14181c, 0.5], [0x5d8296, 0x232a2c, 0.72]], jelly: [[0x3a3a78, 0x120e20, 0.5], [0x6a5ab8, 0x241a3c, 0.75]], hall: [[0x2f5f7c, 0x0f1a20, 0.52], [0x4f94b0, 0x1a3038, 0.8]], tun: [[0x2f6f80, 0x10201f, 0.5], [0x58b0bc, 0x1c3c40, 0.8]], staff: [[0x5c4038, 0x1a1412, 0.42], [0x84948c, 0x26282a, 0.6]], pump: [[0x5c4438, 0x1a1412, 0.45], [0x8c9484, 0x2a2a26, 0.6]], off: [[0x74583c, 0x201812, 0.55], [0x94846a, 0x2c241c, 0.7]], dive: [[0x3a5c5c, 0x14201e, 0.5], [0x6a8c84, 0x24302c, 0.7]], deep: [[0x1c5a78, 0x06141c, 0.6], [0x3c94b8, 0x0c2c3c, 1.0]] };
const TANK_OF = { hall: 'deep', jelly: 'jelly', column: 'column', tunnel: 'tunnel', front: 'front', moon: 'moon', touch: 'touch' }, SOAK = { l0: ['column', 'front'], l1: ['jelly'], l2: ['deep'], l3: ['tunnel'] };
export class AquaLighting {
  constructor(ctx, P) {
    const { scene, quality, M } = ctx; Object.assign(this, { scene, P, M, fix: P.fixtures, power: 0, cut: 1, surge: 0, zone: 'lobby', open: new Set(), dim: 1, wave: 1e9 }); this.c = { emerg: 1, mains: 0 }; this.tanks = { deep: 0.2, jelly: 0.3, column: 0.4, tunnel: 0.2, front: 0.3, moon: 0.4, touch: 0.8 }; this.boost = { l0: 0, l1: 0, l2: 0, l3: 0 }; this.extra = {};
    this.hemi = new THREE.HemisphereLight(0x39566e, 0x14181c, 0.5); scene.add(this.hemi);
    const pt = (sh) => { const l = new THREE.PointLight(0xffffff, 0, 6, 1.7); if (sh) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = 0.06; l.shadow.camera.far = 10; l.shadow.bias = -0.003; l.shadow.normalBias = 0.02; l.shadow.autoUpdate = false; } scene.add(l); return { l, f: null, k: 0 }; };
    this.slots = Array.from({ length: quality.lite ? 4 : 6 }, () => pt(true)); this.neon = Array.from({ length: 2 }, () => pt(false));
    // two sheets of light, moved to whichever glass you are near
    this.rects = [0, 1].map(() => { const r = new THREE.RectAreaLight(0x4fc8ff, 0, 4, 3); scene.add(r); return r; });
    this.torch = new THREE.SpotLight(0xfff0d8, 0, 20, 0.46, 0.55, 1.7); this.torch.castShadow = true; this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.camera.near = 0.08; this.torch.shadow.camera.far = 20; this.torch.shadow.bias = -0.0004; this.torch.shadow.normalBias = 0.02; this.torch.map = this.cookie = flashlightCookie(); scene.add(this.torch, this.torch.target); this.torchPower = 90;
    this.key = new THREE.SpotLight(0xffe9c4, 0, 24, 0.6, 0.6, 1.5); scene.add(this.key, this.key.target); this.remoteTorches = []; for (let i = 0; i < 3; i++) { const r = new THREE.SpotLight(0xfff0d8, 0, 14, 0.42, 0.6, 1.8); scene.add(r, r.target); this.remoteTorches.push(r); }
    this.glow = this.fix.map((f) => glowSprite(scene, f.pos, f.color, 1.7 * f.size)); this.tmp = new THREE.Color();
  }
  markShadows() { for (const s of this.slots) s.l.shadow.needsUpdate = true; }
  setLite(on) { this.lite = on; for (const l of [...this.slots.map((s) => s.l), this.torch]) l.castShadow = !on; this.torch.map = on ? null : this.cookie; for (const r of this.rects) r.visible = !on; this.markShadows(); }
  level(f) { return f.level * (this.c[f.c] ?? 0) * (f.c === 'mains' && -f.pos.z > this.wave ? 0 : 1) * (f.off ? 0 : 1); }
  visible(z, p) {
    const o = this.open, s = new Set([z]); if (z === 'deep') return new Set(['deep', 'hall', 'dive']); if (z === 'pump' || z === 'off') { s.add('staff'); return s; } if (z === 'staff') { s.add('pump'); if (o.has('off')) s.add('off'); if (o.has('staff')) s.add('lobby'); if (o.has('staff') && p.z > 2) s.add('jelly'); if (o.has('staff') || p.z < -15) s.add('hall'); return s; }
    if (z === 'dive') { s.add('hall'); s.add('deep'); return s; } for (const k of ['lobby', 'jelly', 'hall']) s.add(k); if (z !== 'jelly' || p.z < -13) s.add('tun'); if (z === 'lobby' && o.has('staff')) s.add('staff'); if (z === 'hall') { s.add('staff'); if (o.has('dive')) s.add('dive'); } if (z !== 'tun') s.add('deep'); return s;
  }
  snap(p) { this.last = p.clone(); this.water(9); this.circuits(); this.assign(p, true); for (const s of [...this.slots, ...this.neon]) s.k = s.f ? 1 : 0; this.apply(1, 1); this.setHemi(1); this.markShadows(); }
  circuits() { this.c.mains = this.power * this.cut; }
  // how brightly each tank burns: a trickle with the pumps off, a show with them on, and more while a viewing light is wound up
  water(dt) {
    const w = this.power * this.cut, T = this.tanks, k = Math.min(1, dt * 2.6), z = { deep: -29, jelly: -8, column: 2.2, tunnel: -8, front: 9, moon: -26.8, touch: -23 }, base = { deep: [0.2, 0.85], jelly: [0.4, 0.95], column: [0.5, 1.0], tunnel: [0.2, 0.85], front: [0.35, 0.6], moon: [0.4, 1.0], touch: [0.9, 1.0] }; for (const n of Object.keys(T)) { const on = w * (-z[n] > this.wave ? 0 : 1); let g = base[n][0] + (base[n][1] - base[n][0]) * on; for (const [l, list] of Object.entries(SOAK)) if (list.includes(n)) g += this.boost[l] * 0.75; g = Math.max(0.015, g * this.dim + (this.extra[n] || 0)); T[n] += (g - T[n]) * k; }
    if (this.P.seas) for (const [n, s] of Object.entries(this.P.seas)) s.u.kPow.value = T[n]; WASHES.forEach((q, i) => { const v = T[TANK_OF[q.id]] * (this.lite ? 0 : 1); this.M.wash.wCol.value[i].setRGB(q.col[0] * v, q.col[1] * v, q.col[2] * v).multiplyScalar(q.id === 'hall' ? 2.3 : q.id === 'tunnel' ? 1.7 : 1.5); });
  }
  assign(p, now) {
    this.zone = zoneAt(p.x, p.z); const vis = (this.vis = this.visible(this.zone, p)), z = this.zone; for (const [pool, sh] of [[this.slots, true], [this.neon, false]]) {
      const want = this.fix.filter((f) => f.int > 0 && f.shadow === sh && vis.has(f.zone) && this.level(f) > 0.02).map((f) => [f, f.pos.distanceTo(p) * (f.zone === z ? 1 : 1.3) - (pool.some((s) => s.f === f) ? 0.8 : 0)]).filter((x) => x[1] < 26).sort((a, b) => a[1] - b[1]).slice(0, pool.length).map((x) => x[0]), free = [];
      for (const s of pool) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (pool.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist; s.l.color.copy(f.color); if (sh) s.l.shadow.needsUpdate = true; }
    }
    // area lights: [x, y, z, look x, look z, width, height, colour, tank, strength]
    const R = z === 'jelly' ? [[-2.05, 1.6, -8, 1, 0, 11, 2.2, 0x9a5aff, 'jelly', 2.2], [2.05, 1.6, -8, -1, 0, 11, 2.2, 0x5a78ff, 'jelly', 2.2]] : z === 'tun' ? [[-12, 2.3, -7.5, 0, 0, 2.2, 18, 0x58e6ff, 'tunnel', 1.6], [-12, 2.3, 1.9, 0, 1, 2, 2, 0x58e6ff, 'tunnel', 1.2]] : z === 'dive' ? [[13.4, -0.1, -26.8, 0, 9, 2.4, 2.4, 0x5affea, 'moon', 5], [13.4, -0.1, -26.8, 0, 9, 1, 1, 0x5affea, 'moon', 0]] : z === 'lobby' ? [[0, 2.7, 1.1, 0, -1, 1.5, 4.2, 0x7aa0ff, 'column', 1.6], [0, 1.6, 8.8, 0, -1, 4.4, 2.7, 0x3a9ac8, 'front', 2.0]] : [[0, 3.5, -28.75, 0, 1, 14.6, 5.4, 0x48c0f4, 'deep', 3.0], [5.4, 0.62, -23.2, 0, 9, 2, 2, 0x4affd8, 'touch', 1.2]];
    if (R[0][0] !== this.rk || R[0][2] !== this.rz) { this.rk = R[0][0]; this.rz = R[0][2]; R.forEach(([x, y, zz, lx, lz, w, h, c], i) => { const r = this.rects[i]; r.position.set(x, y, zz); if (lz === 9) r.lookAt(x, y + 1, zz + 0.001); else if (!lx && !lz) r.lookAt(x + 0.001, y - 1, zz); else r.lookAt(x + lx, y, zz + lz); r.width = w; r.height = h; r.color.set(c); }); if (z === 'lobby') { this.rects[0].position.z = 3.2; this.rects[0].lookAt(0, 2.7, 9); } } R.forEach((q, i) => { this.rects[i].intensity = q[9] * this.tanks[q[8]]; });
  }
  setHemi(k) { const h = HEMI[this.zone] || HEMI.hall, on = this.c.mains, a = h[0], b = h[1], C = this.tmp; this.hemi.color.lerp(C.set(on > 0.5 ? b[0] : a[0]), k); this.hemi.groundColor.lerp(C.set(on > 0.5 ? b[1] : a[1]), k); const i = (on > 0.5 ? b[2] : a[2]) * (this.lite ? 2.8 : 1) * (0.35 + 0.65 * this.dim); this.hemi.intensity += (i - this.hemi.intensity) * k; }
  apply(dt, t = 0) {
    const sg = this.surge; for (const f of this.fix) { let k = this.level(f); if (f.flick && k > 0) k *= Math.sin(t * 23 + f.i * 7) * Math.sin(t * 7.3 + f.i) > 1 - f.flick * 1.6 ? 0.16 : 1; if (k > 0) k *= 0.97 + 0.03 * Math.sin(t * 90 + f.i * 3); if (sg && f.c !== 'emerg') k *= Math.random() < sg * 0.6 ? 0.08 : 1; f.k = k; for (const [m, g] of f.mats) m.color.setRGB(f.color.r * k * g * f.gain + 0.02, f.color.g * k * g * f.gain + 0.018, f.color.b * k * g * f.gain + 0.016); }
    for (const s of [...this.slots, ...this.neon]) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 9 : 5)); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * 1.7 : 0; }
    for (const g of this.P.glow) { let k = this.c[g.c] ?? 1; if (g.flick && Math.sin(t * 19 + g.i * 5) * Math.sin(t * 6.1 + g.i) > 1 - g.flick * 1.5) k *= 0.14; if (sg && g.c !== 'emerg') k *= Math.random() < sg * 0.6 ? 0.1 : 1; g.m.color.setScalar(g.dim + k * g.k); }
  }
  update(dt, t, cam) {
    const p = cam ? cam.position : this.last || new THREE.Vector3(0, 1.6, 6); this.last = p; this.M.wash.wT.value = t; this.water(dt); this.circuits(); this.assign(p); this.apply(dt, t); this.setHemi(Math.min(1, dt * 3));
    this.fix.forEach((f, i) => { const g = this.glow[i]; g.visible = !this.lite && f.k > 0.03 && f.size > 0.05 && this.vis.has(f.zone); if (g.visible) { const d = g.position.distanceTo(p); g.material.opacity = 0.18 * f.glowK * f.k * Math.min(1, Math.max(0, d - 0.5) / 2.5); } }); void LURES;
  }
}
