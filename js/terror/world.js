// Builds the last level as its own scene and lights it. A lamp only lights the room it is in (walls would leak otherwise: there are
// six rooms side by side and only a few real lamps to share between them). The giant's television does most of the work in his room.
import * as THREE from 'three';
import { Batcher, V } from '../gfx/builder.js';
import { PierLighting } from '../pier/lighting.js';
import { PierFX } from '../pier/fx.js';
import { register, buildTerror, makeTerrorMaterials, zoneOf, ROOMS, to } from './house.js';
import { upPlan } from './upplan.js';
import { buildUpstairs } from './upstairs.js';
import { stPlan } from './stplan.js';
import { buildStreet } from './street.js';
import { ZN } from '../gfx/zones.js';

const tick = () => new Promise((r) => setTimeout(r, 0)), PI = Math.PI, R = Math.random, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export class TerrorLighting extends PierLighting {
  constructor(ctx, P) {
    super(ctx, { ...P, glow: [] }); this.P = P; for (const h of this.halo) h.visible = false; this.moon.castShadow = false; this.moon.intensity = 0; this.moon.visible = false; this.hemi.color.setHex(0x54586a); this.hemi.groundColor.setHex(0x14100c); this.torch.color.setHex(0xfff0d8); this.torchPower = 58;
    Object.assign(this, { hall: [1, 1, 1, 1], up: {}, upK: 1, back: 1, startK: 1, lowK: 1, flipK: 1, fireK: 1, gK: 1, redK: 1, cabK: 0, tvK: { start: 1, low: 1, flip: 1, giant: 1, x_a: 1, x_b: 1, x_c: 1, x_d: 1 }, sky: 0, all: 1, dieT: 0, jit: 0 }); this.big.position.copy(to('giant', -2.17, 0.75, -2.6)); this.big.distance = 34; this.big.decay = 1.2 + 10 * 6; this.big.color.setHex(0x9db4e0); this.big.visible = true;
    this.fix.forEach((f) => { f.zn = ZN.indexOf(f.lb && f.c !== 'upcab' ? f.lb : f.c === 'red' ? 'hall' : f.c === 'back' ? 'back' : zoneOf(f.pos)) + 1; }); this.tvAim = to('giant', -2.17, 0.2, 3.5); this.tvAt = to('giant', -2.17, 0.62, -3.2); this.key.shadow.camera.far = 40; this.tvHold = false;
    if (!ctx.quality.lite) this.glow.forEach((g, i) => { if (this.fix[i].c === 'red') g.scale.setScalar(4.2); });
  }
  level(f) { const a = this.all; switch (f.c) { case 'hall': return this.hall[f.i] * a; case 'back': return this.back * a; case 'start': return this.startK * a; case 'low': return this.lowK * a; case 'flip': return this.flipK * a; case 'fire': return this.fireK; case 'gfire': return this.gK; case 'red': case 'upred': return this.redK; case 'up': return (this.up[f.sw] ?? 1) * this.upK * a; case 'upcab': return this.cabK; case 'cab': return this.cabK; case 'tv': return this.tvK[f.room]; default: return 0; } }
  assign(p, now) {
    const Z = zoneOf(p), near = { hall: ['start', 'low', 'flip', 'giant', 'lift', 'pass'], start: ['hall'], low: ['hall', 'back'], flip: ['hall', 'back'], back: ['low', 'flip', 'pass'], pass: ['back', 'hall'], giant: ['hall'], lift: ['hall'] }[Z] || [], far = p.z < -45 && this.P.plans ? this.P.plans.find((q) => Z in q.rooms || (Z === 'ulift' && q.cab !== undefined)) : null, open = far ? (Z === 'ulift' ? new Set(['u_land', 'ulift', 'u_c1']) : far.vis.size ? new Set([...far.vis, 'ulift']) : new Set(far.near(Z, 2).keys())) : null, want = this.fix.filter((f) => this.level(f) > 0.02).map((f) => { const z = ZN[f.zn - 1], d = f.pos.distanceTo(p); return [f, z === Z || (Z === 'pass' && z === 'back') ? d * 0.45 : open ? (open.has(z) && d < 24 ? 5 + d : 999) : near.includes(z) && d < 26 ? 9 + d : 999]; }).filter((q) => q[1] < 900).sort((a, b) => a[1] - b[1]).slice(0, this.slots.length).map((x) => x[0]), free = [];
    for (const s of this.slots) { s.out = s.f && !want.includes(s.f); if (!s.f || (s.out && (now || s.k < 0.03))) { s.f = null; free.push(s); } } for (const f of want) { if (this.slots.some((s) => s.f === f)) continue; const s = free.shift(); if (!s) break; s.f = f; s.k = now ? 1 : 0; s.out = false; s.l.position.copy(f.pos); s.l.distance = f.dist * 1.35; s.l.decay = 1.5 + 10 * f.zn; s.l.color.copy(f.color); }
  }
  tvFlick(t, s = 0) { return 0.72 + 0.16 * Math.sin(t * 11 + s) * Math.sin(t * 6.3 + s) + 0.12 * Math.sin(t * 27 + s); }
  update(dt, t, cam) {
    const p = this.aimAt ? this.aimAt : cam ? cam.position : this.last || V(0, 1.6, 0); this.last = p; this.assign(p); const Z = zoneOf(p), jit = this.jit;
    this.fix.forEach((f, i) => { let k = this.level(f); if (f.c === 'tv') k *= this.tvFlick(t, i); else if (f.c === 'fire' || f.c === 'gfire') k *= 0.72 + 0.2 * Math.sin(t * 5.1 + i) * Math.sin(t * 3.3) + 0.08 * Math.sin(t * 17); else if (f.flick && k) { const w = Math.sin(t * 23 + i * 7) * Math.sin(t * 7.1 + i * 3) * Math.sin(t * 1.3 + i); if (w > 1 - f.flick * 1.15) k *= 0.12; } if (jit && f.c !== 'red' && f.c !== 'cab') k *= Math.sin(Math.floor(t * 24) * 12.9 + i * 7.7) * 0.5 + 0.5 < jit ? 0.05 : 1; if (f.c === 'red') k *= 0.82 + 0.18 * Math.sin(t * 1.7); f.k = k; const g = this.glow[i]; g.visible = !this.lite && k > 0.03 && !f.ng; if (g.visible) { const d = g.position.distanceTo(p); g.material.opacity = (f.far || 0.07) * k * clamp((d - 1.2) / 6); } });
    for (const s of this.slots) { s.k += ((s.out ? 0 : s.f ? 1 : 0) - s.k) * Math.min(1, dt * (s.out ? 9 : 6)); s.l.intensity = s.f ? s.f.int * s.f.k * s.k * 1.5 : 0; const L = s.f && s.f.lamp; if (L) s.l.position.copy(s.f.pos); }
    for (const g of this.P.glow) { const k = g.f.k || 0; if (g.e) g.e.emissiveIntensity = g.k * k; else g.m.color.copy(g.c).multiplyScalar(0.02 + k * g.k); }
    // the giant's television
    const tv = this.tvK.giant * this.tvFlick(t) * (Z === 'giant' ? 1 : 0.0); this.big.intensity = tv * 9; if (!this.tvHold) { const K = this.key, on = Z === 'giant' && !this.lite && this.tvK.giant > 0.02; if (on) { K.position.copy(this.tvAt); K.target.position.copy(this.tvAim); K.target.updateMatrixWorld(); K.angle = 1.15; K.penumbra = 0.7; K.distance = 46; K.decay = 1.0; K.color.setHex(0x9db4e0); K.intensity = tv * 46; } else K.intensity = 0; }
    this.hemi.intensity = (this.lite ? 1.6 : 0.42) * (0.55 + 0.45 * this.all) + this.sky;
  }
}

export class TerrorFX extends PierFX {
  constructor(ctx, P, lights) {
    super(ctx, P, lights); const s = this.scene, lite = this.lite, n = lite ? 160 : 900, p = new Float32Array(n * 3), r = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = R() * 9; p[i * 3 + 1] = R() * 5; p[i * 3 + 2] = R() * 9; r[i] = R(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('r', new THREE.BufferAttribute(r, 1)); this.dustU = { uT: { value: 0 }, tp: { value: V(0, 0, 0) }, td: { value: V(0, 0, 1) }, tk: { value: 0 }, amb: { value: 0.05 } };
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.dustU, vertexShader: `attribute float r; uniform float uT, amb, tk; uniform vec3 tp, td; varying float vK;
      void main(){ vec3 p = position; float a = uT*(0.03 + 0.05*r) + r*40.0; p += vec3(sin(a*3.1 + r*9.0)*0.5, -uT*(0.015 + 0.03*r), cos(a*2.3 + r*17.0)*0.5); vec3 box = vec3(9.0, 5.0, 9.0), o = cameraPosition - box*0.5; p = o + mod(p - o, box); float k = amb; vec3 q = p - tp; float d = dot(q, td); if (d > 0.15) k += tk*smoothstep(1.0, 0.6, length(q - td*d)/(d*0.44))/(1.0 + d*d*0.12); vK = k*(0.45 + 0.55*sin(uT*(1.0 + r*3.0) + r*60.0)); vec4 mv = modelViewMatrix*vec4(p, 1.0); gl_PointSize = min((1.2 + 2.6*r*r)*5.0/max(0.4, -mv.z), 7.0); gl_Position = projectionMatrix*mv; }`, fragmentShader: 'varying float vK; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.05, length(q)); if (vK <= 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.93, 0.82)*vK*a, 1.0); }' })); this.dust.frustumCulled = false; Object.assign(this.dust.userData, { noAO: true, always: true }); s.add(this.dust);
  }
  buildSky() { this.skyMat = { uniforms: { uT: { value: 0 }, glow: { value: 0 }, bolt: { value: 0 } } }; this.sky = new THREE.Object3D(); } buildSea() { this.sea = new THREE.Object3D(); this.seaL = []; this.seaU = { bolt: { value: 0 } }; }
  buildMist() { super.buildMist(); this.mist.forEach((m, i) => { if (i > 1) m.s.removeFromParent(); }); this.mist = this.mist.slice(0, 2); this.mist.forEach((m) => { m.s.visible = false; m.a = 0; }); } buildGulls() { this.gulls = { instanceMatrix: {}, setMatrixAt() {} }; }
  setQuality(q) { this.lite = !!q.lite; this.q = q; this.refl.off(); this.mist.forEach((m) => { m.s.visible = false; }); } renderReflection() {}
  // plaster dust and torn paper, out of a wall
  crumble(p, n, k = 1) { this.scatter(p, Math.round(26 * k), 'straw', n, 1.2); this.scatter(p, Math.round(18 * k), 'wood', n, 1); for (let i = 0; i < 4 * k; i++) this.puff(V(p.x + (R() - 0.5) * 0.7, p.y + (R() - 0.5) * 0.8, p.z + (R() - 0.5) * 0.7), { size: 0.35, grow: 2.4, life: 2.2, a: 0.16, v: V(n.x * 0.5, 0.05, n.z * 0.5), col: 0x8a7c66 }); }
  update(dt, t, cam, torch) {
    const P = this.P, U = this.dustU, L = this.L; this.beam.visible = torch.on && !this.lite; this.beam.position.copy(torch.pos); this.beam.lookAt(this._v3.copy(torch.pos).add(torch.dir)); this.beamMat.uniforms.time.value = t; this.beamMat.uniforms.strength.value = torch.on ? 0.022 * (torch.k ?? 1) : 0; U.uT.value = t; U.tp.value.copy(torch.pos); U.td.value.copy(torch.dir); U.tk.value = torch.on ? 0.5 * (torch.k ?? 1) : 0; U.amb.value = 0.012;
    for (const k in P.tvs) { const u = P.tvs[k].smat.uniforms; u.time.value = t; u.power.value = L.tvK[k] * (0.9 + 0.1 * L.tvFlick(t)); } P.fans.forEach((f, i) => { f.rotor.rotation.y += dt * [0.5, 1.4, -2.4, 0.16][i]; }); for (const e of P.embers) if (e.userData.shader) e.userData.shader.uniforms.time.value = t;
    P.clocks.forEach((c, i) => { c.pend.rotation.z = this.stopped ? 0 : Math.sin(t * (i === 3 ? 1.7 : PI)) * 0.09; }); for (const l of P.lamps) { l.v += (-l.a * 6 - l.v * 0.35 + (l.push || 0)) * dt; l.a += l.v * dt; l.push = 0; l.g.rotation.set(l.a * 0.4 + 0.008 * Math.sin(t * 0.8 + l.i), 0, l.a + 0.01 * Math.sin(t * 0.7 + l.i * 2)); l.f.lamp = true; const d = l.g.position.y - l.f.y0; l.f.pos.set(l.x + Math.sin(l.g.rotation.z) * d, l.f.y0, l.z - Math.sin(l.g.rotation.x) * d); }
    this.bitsUpdate(dt, t, cam);
  }
}

export async function buildTerrorWorld(gfx, M0, progress = () => {}) {
  register(upPlan()); register(stPlan()); const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010101); scene.fog = new THREE.FogExp2(0x040303, 0.03); const M = makeTerrorMaterials(M0), ctx = { scene, M, b: new Batcher((x, z, w) => (w > 12 ? 900 + Math.floor((z + 40) / 14) * 3 + Math.floor((x + 10) / 18) : Math.floor((z + 40) / 4.6) * 14 + Math.floor((x + 9.9) / 4.1))), colliders: [], walls: [], quality: gfx.q }; progress('the front room'); await tick();
  // each floor is in a group of its own, and only the one you are on is there at all
  ctx.scene = new THREE.Group(); const P = buildTerror(ctx); P.house = ctx.scene; scene.add(P.house); ctx.hides = ctx.colliders.slice(); P.base = { rooms: ['start', 'hall', 'low', 'flip', 'back', 'giant', 'pass'], colliders: ctx.colliders.slice(), hides: P.hides, walls: P.walls }; ctx.b.build(P.house); ctx.scene = scene; for (const l of P.lamps) l.f.y0 = l.f.pos.y; progress('upstairs'); await tick(); const n0 = ctx.colliders.length; P.up = buildUpstairs(ctx, P, P.fix); P.up.colliders = ctx.colliders.slice(n0); progress('the street'); await tick(); P.st = buildStreet(ctx, P, P.fix, P.up); P.plans = [P.up.plan, P.st.plan]; Object.assign(P.tvs, P.st.tvs); await tick(); progress('the lamps'); await tick(); const lights = new TerrorLighting(ctx, P), fx = new TerrorFX(ctx, P, lights); progress('nobody'); await tick();
  const setQuality = (q) => { fx.setQuality(q); lights.setLite(!!q.lite); }, probe = () => { if (gfx.q.lite) return; gfx.captureEnvironment(V(5, 1.8, -4), [fx.beam, fx.straw, fx.sparkPts, fx.dust]); scene.environmentIntensity = 0.4; }, dispose = () => { fx.refl.off(); }; return { scene, ctx, P, M, lights, fx, setQuality, probe, dispose };
}
