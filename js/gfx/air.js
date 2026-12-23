// Air you can see. Half-resolution ray march through dusty air lit by the torch and the nearest big lamps, using their real
// shadow maps (so a chair leg cuts a dark slot in the beam), plus an exact glow around every room lamp that stops at whatever
// is in front of it. Also measures where the torch lands: that drives a soft bounce light, and eases the torch off up close.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Bounce, BOUNCE } from './bounce.js';

const SPOTS = 3, POINTS = 10, HALF = THREE.HalfFloatType;
// how thick the air is on each level: torch and lamps, room-lamp glow, how clumpy, how far to march
export const AIR = {
  1: { spot: 0.05, torch: 0.011, point: 0.0045, clump: 0.9, far: 12 },   // an attic's worth of dust
  2: { spot: 0.0014, torch: 0.006, point: 0.004, clump: 0.45, far: 26 },  // drizzle
  3: { spot: 0.02, torch: 0.006, point: 0.0042, clump: 0.7, far: 15 },   // chlorine and damp carpet
  4: { spot: 0.02, torch: 0.005, point: 0.0018, clump: 0.6, far: 18 },
  5: { spot: 0.02, torch: 0.0045, point: 0.0055, clump: 0.7, far: 16 },
  6: { spot: 0.0045, torch: 0.0040, point: 0.0011, clump: 0.6, far: 26 },
  7: { spot: 0.0050, torch: 0.0060, point: 0.0046, clump: 0.6, far: 28 },
  8: { spot: 0.0100, torch: 0.0050, point: 0.0030, clump: 0.6, far: 18 },  // pipe smoke and lamp oil
  9: { spot: 0.0120, torch: 0.0045, point: 0.0022, clump: 0.7, far: 34 },  // a hundred years of velvet
  10: { spot: 0.0110, torch: 0.0060, point: 0.0030, clump: 0.9, far: 14 },  // plaster dust. Thin enough to see what is coming
  11: { spot: 0.0080, torch: 0.0040, point: 0.0016, clump: 0.7, far: 34 },  // the valley (valley/teaser.js)
};
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NOISE = `float ah(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
  float an(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(ah(i),ah(i+vec3(1,0,0)),f.x),mix(ah(i+vec3(0,1,0)),ah(i+vec3(1,1,0)),f.x),f.y),mix(mix(ah(i+vec3(0,0,1)),ah(i+vec3(1,0,1)),f.x),mix(ah(i+vec3(0,1,1)),ah(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

const blank = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
const target = (type = HALF, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(1, 1, { type, minFilter: filter, magFilter: filter, depthBuffer: false, generateMipmaps: false });

export class Air {
  constructor(gfx) {
    this.gfx = gfx; this.on = false; this.no = 1; this.nearK = 1; this.torchOn = false; this.white = blank(); this.fades = new Map(); this.quad = new FullScreenQuad(); this.t = 0;
    this.a = target(); this.b = target(); this.dot = target(THREE.FloatType, THREE.NearestFilter); this.dot.setSize(2, 1); this.buf = new Float32Array(8); this.hit = { d: 3, n: new THREE.Vector3(0, 0, 1), c: new THREE.Color(0, 0, 0), ok: false, p: new THREE.Vector3() };
    const arr = (n, f) => Array.from({ length: n }, f), cam = { tDepth: { value: null }, pInv: { value: new THREE.Matrix4() }, cW: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() } }; this.cam = cam; this.fill = new Bounce(cam);
    this.march = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { STEPS: 20 }, uniforms: { ...cam, time: { value: 0 }, far: { value: 14 }, clump: { value: 0.7 }, sP: { value: arr(SPOTS, () => new THREE.Vector3()) }, sD: { value: arr(SPOTS, () => new THREE.Vector3(0, -1, 0)) }, sC: { value: arr(SPOTS, () => new THREE.Vector3()) }, sA: { value: arr(SPOTS, () => new THREE.Vector4(1, 1, 2, 1)) }, sM: { value: arr(SPOTS, () => new THREE.Matrix4()) }, sS: { value: arr(SPOTS, () => 0) }, sT0: { value: this.white }, sT1: { value: this.white }, sT2: { value: this.white }, cookie: { value: this.white }, pP: { value: arr(POINTS, () => new THREE.Vector4()) }, pC: { value: arr(POINTS, () => new THREE.Vector3()) } }, vertexShader: VS, fragmentShader: `
      #include <packing>
      varying vec2 vUv; uniform sampler2D tDepth, sT0, sT1, sT2, cookie; uniform mat4 pInv, cW, sM[${SPOTS}]; uniform vec3 eye, sP[${SPOTS}], sD[${SPOTS}], sC[${SPOTS}], pC[${POINTS}]; uniform vec4 sA[${SPOTS}], pP[${POINTS}]; uniform float sS[${SPOTS}], time, far, clump; ${NOISE}
      float sh(sampler2D m, vec3 q){ return q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 ? 1.0 : step(q.z - 0.0006, unpackRGBAToDepth(texture2D(m, q.xy))); }
      vec3 lit(int k, sampler2D m, vec3 p){ vec3 l = p - sP[k]; float d = length(l), c = dot(l, sD[k])/d; vec4 A = sA[k]; float a = smoothstep(A.x, A.y, c); if (a <= 0.0 || d > A.w) return vec3(0.0);
        float q = d/A.w; q *= q; float f = 1.0 - q*q; a *= f*f/(pow(d, A.z) + 0.35)*smoothstep(0.25, 3.2, d); vec3 col = sC[k]*a; if (sS[k] > 0.5) { vec4 w = sM[k]*vec4(p, 1.0); vec3 s = w.xyz/w.w; col *= sh(m, s); if (sS[k] > 1.5) col *= 0.35 + 0.9*texture2D(cookie, s.xy).rgb; } return col; }
      void main(){
        vec4 v = pInv*vec4(vUv*2.0 - 1.0, texture2D(tDepth, vUv).x*2.0 - 1.0, 1.0); v.xyz /= v.w; float len = length(v.xyz), L = min(len, far); vec3 rd = mat3(cW)*(v.xyz/len), acc = vec3(0.0); float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float t0 = 0.0; for (int i = 0; i < STEPS; i++) { float s = (float(i) + 1.0)/float(STEPS), t1 = L*s*sqrt(s), t = mix(t0, t1, j), dt = t1 - t0; t0 = t1; vec3 p = eye + rd*t, c = vec3(0.0);
          if (sC[0].x > 0.0) c += lit(0, sT0, p); if (sC[1].x > 0.0) c += lit(1, sT1, p); if (sC[2].x > 0.0) c += lit(2, sT2, p); if (c.x + c.z <= 0.0) continue;
          float n = an(p*1.5 + vec3(time*0.05, -time*0.03, time*0.04))*0.65 + an(p*4.3 - vec3(0.0, time*0.06, time*0.05))*0.35; acc += c*dt*mix(1.0, n*n*3.4, clump); }
        for (int i = 0; i < ${POINTS}; i++) { if (pC[i].x + pC[i].y + pC[i].z <= 0.0) continue; vec3 q = eye - pP[i].xyz; float b = dot(rd, q), h2 = max(dot(q, q) - b*b, 0.0), e = 0.02, g = 1.0/sqrt(h2 + e), k = max(0.0, 1.0 - sqrt(h2)/pP[i].w); acc += pC[i]*g*(atan((len + b)*g) - atan(b*g))*k*k; }
        gl_FragColor = vec4(min(acc, vec3(6.0)), len);
      }` });
    // the march is noisy on purpose; smooth it without crossing the edges of things
    this.blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tA; uniform vec2 dir;
      void main(){ vec4 c = texture2D(tA, vUv); vec3 s = c.rgb*0.2; float w = 0.2; for (int i = 1; i < 5; i++) for (int k = -1; k < 2; k += 2) { vec4 q = texture2D(tA, vUv + dir*float(i*k)); float g = exp(-float(i*i)*0.11)*0.2*exp(-abs(q.a - c.a)/(0.06*c.a + 0.04)*1.5); s += q.rgb*g; w += g; } gl_FragColor = vec4(s/w, c.a); }` });
    const comp = (copy) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: !copy, blending: copy ? THREE.NoBlending : THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, uniforms: { ...cam, tA: { value: null }, tC: { value: null }, tG: { value: null }, gK: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tA, tC, tG, tDepth; uniform mat4 pInv; uniform vec2 px, gK;
      void main(){ vec4 v = pInv*vec4(vUv*2.0 - 1.0, texture2D(tDepth, vUv).x*2.0 - 1.0, 1.0); float d = length(v.xyz/v.w); vec3 s = vec3(0.0); vec4 B = vec4(0.0); float w = 0.0; vec2 g = vUv/px - 0.5, f = fract(g), b = (floor(g) + 0.5)*px;
        for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i%2), float(i/2)); vec4 q = texture2D(tA, b + o*px); float k = (0.02 + mix(1.0-f.x, f.x, o.x)*mix(1.0-f.y, f.y, o.y))/(0.004 + abs(q.a - d)/(d + 0.1)); s += q.rgb*k; if (gK.x > 0.0) B += texture2D(tG, b + o*px)*k; w += k; } s /= w; float ao = 1.0;
        if (gK.x > 0.0) { B /= w; vec3 c = texture2D(tC, vUv).rgb; float m = max(c.r, max(c.g, c.b)), lit = m/(m + 0.05); vec3 al = mix(vec3(0.30), c/max(m, 1e-3)*0.55, 0.25 + 0.6*lit)*(0.55 + 0.6*min(1.0, m*3.0)); s += al*B.rgb*gK.x; ao = 1.0 - gK.y*(1.0 - B.a)*(1.0 - 0.75*smoothstep(0.5, 2.0, m)); } // what colour it is, going by what light there already is on it
        ${copy ? 'gl_FragColor = vec4(texture2D(tC, vUv).rgb*ao + s, 1.0);' : 'gl_FragColor = vec4(s, ao);'} }` });
    this.add = comp(false); this.copy = comp(true);
    // two pixels: how far away the middle of the beam lands and which way that surface faces; and what colour comes back off it
    this.probe = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...cam, tC: { value: null }, aim: { value: new THREE.Vector2(0.5, 0.5) }, asp: { value: 1.6 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tDepth, tC; uniform mat4 pInv, cW; uniform vec2 aim; uniform float asp;
      vec3 at(vec2 u){ vec4 v = pInv*vec4(u*2.0 - 1.0, texture2D(tDepth, u).x*2.0 - 1.0, 1.0); return v.xyz/v.w; }
      void main(){ if (vUv.x < 0.5) { vec3 c = at(aim), n = cross(at(aim + vec2(0.012, 0.0)) - at(aim - vec2(0.012, 0.0)), at(aim + vec2(0.0, 0.02)) - at(aim - vec2(0.0, 0.02))); gl_FragColor = vec4(mat3(cW)*normalize(n + vec3(0.0,0.0,1e-6)), length(c)); }
        else { vec3 s = vec3(0.0); float k = 0.0; for (int i = 0; i < 12; i++) { float a = float(i)*2.39996, r = sqrt((float(i)+0.5)/12.0)*0.16; vec2 u = aim + vec2(cos(a)/asp, sin(a))*r; s += min(texture2D(tC, u).rgb, vec3(4.0)); k += 1.0/max(length(at(u)), 0.2); } gl_FragColor = vec4(s/12.0, 12.0/k); } }` });
    const self = this;
    this.first = new (class extends Pass { constructor() { super(); this.needsSwap = false; } render(r, w, rd) { self.scatter(r, rd); } })();
    this.last = new (class extends Pass { render(r, w, rd) { self.combine(r, w, rd, this); } })();
    this.bounce = null;
  }
  // every scene gets one extra lamp for light coming back off whatever the torch is pointed at
  adopt(scene, no) {
    if (!scene.userData.bounce) { const l = new THREE.PointLight(0xffffff, 0, 6.5, 1.5); l.userData.bounce = true; scene.add(l); scene.userData.bounce = l; } this.bounce = scene.userData.bounce; this.bounce.visible = this.on; this.no = no || this.no; this.fades.clear(); this.list = null; this.scene = scene;
  }
  setQuality(q) {
    this.fill.setQuality(q); this.on = !!q.air; this.first.enabled = this.last.enabled = this.on; if (this.on && this.march.defines.STEPS !== q.air) { this.march.defines.STEPS = q.air; this.march.needsUpdate = true; } if (this.scene) this.adopt(this.scene, this.no); if (!this.on) { this.a.setSize(1, 1); this.b.setSize(1, 1); this.nearK = 1; }
    const rt = this.gfx.composer.renderTarget2; if (this.on && !rt.depthTexture) { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType); rt.dispose(); } this.cam.tDepth.value = rt.depthTexture;
  }
  resize(w, h) { this.fill.resize(w, h); if (!this.on) return; const x = Math.max(2, Math.round(w * 0.5)), y = Math.max(2, Math.round(h * 0.5)); this.a.setSize(x, y); this.b.setSize(x, y); this.add.uniforms.px.value.set(1 / x, 1 / y); this.copy.uniforms.px.value.set(1 / x, 1 / y); this.probe.uniforms.asp.value = w / h; }
  // the lamps that matter from here. Lights: a level's lighting object (torch, key, lamps, cart, street, remoteTorches)
  update(dt, t, lights, cam, torch) {
    this.t = t; if (!this.on || !this.scene) { this.nearK = 1; return; } const K = AIR[this.no] || AIR[1], U = this.march.uniforms; U.time.value = t; U.far.value = K.far; U.clump.value = K.clump; this.torch = torch;
    if (!this.list) { this.list = []; this.scene.traverse((o) => { if (o.isPointLight && !o.userData.bounce && !o.userData.noAir) this.list.push(o); }); }
    const put = (i, l, k, mesh) => { const C = U.sC.value[i]; if (!l || l.intensity * k < 0.01) { C.set(0, 0, 0); return; } const isT = l === lights.torch; C.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * k * (isT ? K.torch * 0.36 : K.spot)); U.sP.value[i].copy(l.position); U.sD.value[i].copy(l.target.position).sub(l.position).normalize(); U.sA.value[i].set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), l.decay, l.distance || 60); const m = l.castShadow && l.shadow.map; U.sS.value[i] = m ? (isT && l.map ? 2 : 1) : 0; U[`sT${i}`].value = m ? l.shadow.map.texture : this.white; if (m) U.sM.value[i].copy(l.shadow.matrix); if (isT && l.map) U.cookie.value = l.map; void mesh; };
    put(0, lights.torch, 1);
    const c = cam.position, cand = []; const offer = (l, mat) => { if (l && l.visible && l.intensity > 0.05) cand.push([l, l.position.distanceTo(c) - (this.fades.has(l) ? 2 : 0), mat]); }; for (const L of lights.lamps || []) offer(L.spot, L.beamMat); offer(lights.cart); offer(lights.street); if (lights.key && lights.key.castShadow) offer(lights.key); for (const r of lights.remoteTorches || []) offer(r);
    cand.sort((a, b) => a[1] - b[1]); const want = cand.slice(0, SPOTS - 1).map((x) => x[0]); for (const l of want) if (!this.fades.has(l) && this.fades.size < SPOTS - 1) this.fades.set(l, 0); let i = 1;
    for (const [l, f] of this.fades) { const k = Math.max(0, Math.min(1, f + (want.includes(l) ? 1 : -1) * dt * 2.5)); if (k <= 0 && !want.includes(l)) { this.fades.delete(l); continue; } this.fades.set(l, k); put(i++, l, k); const e = cand.find((x) => x[0] === l); if (e && e[2]) e[2].uniforms.strength.value *= 1 - k; } for (; i < SPOTS; i++) put(i, null, 0);
    const near = this.list.filter((l) => l.visible && l.intensity > 0.05).map((l) => [l, l.position.distanceTo(c)]).filter((x) => x[1] < 28).sort((a, b) => a[1] - b[1]); for (let n = 0; n < POINTS; n++) { const e = near[n], C = U.pC.value[n]; if (!e) { C.set(0, 0, 0); continue; } const l = e[0]; C.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * K.point * Math.min(1, (28 - e[1]) / 4) * Math.min(1, Math.max(0, e[1] - 0.25))); U.pP.value[n].set(l.position.x, l.position.y, l.position.z, Math.min(5, l.distance || 5)); }
    // what the torch is resting on
    const H = this.hit, B = this.bounce, on = torch.on && H.ok, k = Math.min(1, dt * 9), want2 = torch.on && H.ok ? Math.min(1, Math.max(0.24, Math.pow(Math.min(H.near, H.d) / 4.2, 1.15))) : 1; this.nearK += (want2 - this.nearK) * k;
    const lum = H.c.r * 0.3 + H.c.g * 0.59 + H.c.b * 0.11, go = on ? Math.min(5.5, lum * Math.min(H.d, 7) * Math.min(H.d, 7) * 0.75) : 0; B.intensity += (go - B.intensity) * k; if (on) { const m = Math.max(H.c.r, H.c.g, H.c.b, 1e-3); B.color.lerp(this._c || (this._c = new THREE.Color()), 0); B.color.r += (H.c.r / m - B.color.r) * k; B.color.g += (H.c.g / m - B.color.g) * k; B.color.b += (H.c.b / m - B.color.b) * k; const d = Math.max(0.15, H.d - 0.3); B.position.lerp(H.p.copy(torch.dir).multiplyScalar(d).add(torch.pos).addScaledVector(H.n, 0.3), Math.min(1, dt * 14)); }
  }
  full(r, m, rt) { this.quad.material = m; r.setRenderTarget(rt); this.quad.render(r); }
  scatter(r, rd) {
    const c = this.gfx.camera, U = this.cam; U.tDepth.value = this.gfx.composer.renderTarget2.depthTexture; U.pInv.value.copy(c.projectionMatrixInverse); U.cW.value.copy(c.matrixWorld); U.eye.value.setFromMatrixPosition(c.matrixWorld); const ac = r.autoClear; r.autoClear = false;
    this.full(r, this.march, this.a); const D = this.blur.uniforms; D.tA.value = this.a.texture; D.dir.value.set(1 / this.a.width, 0); this.full(r, this.blur, this.b); D.tA.value = this.b.texture; D.dir.value.set(0, 1 / this.a.height); this.full(r, this.blur, this.a);
    if (this.torch && this.torch.on && !this.reading) { const P = this.probe.uniforms, v = this.v || (this.v = new THREE.Vector3()); v.copy(this.torch.dir).multiplyScalar(Math.max(0.6, this.hit.d)).add(this.torch.pos).project(c); P.aim.value.set(Math.min(0.92, Math.max(0.08, v.x * 0.5 + 0.5)), Math.min(0.92, Math.max(0.08, v.y * 0.5 + 0.5))); P.tC.value = rd.texture; this.full(r, this.probe, this.dot); this.read(r); } else if (this.torch && !this.torch.on) this.hit.ok = false;
    if (this.fill.on) this.fill.render((...a) => this.full(...a), r, rd.texture, c); r.autoClear = ac;
  }
  read(r) { this.reading = true; r.readRenderTargetPixelsAsync(this.dot, 0, 0, 2, 1, this.buf).then((b) => { const H = this.hit; if (b.every(Number.isFinite)) { H.n.set(b[0], b[1], b[2]); H.d = b[3]; H.c.setRGB(b[4], b[5], b[6]); H.near = b[7]; H.ok = true; } this.reading = false; }).catch(() => { this.reading = false; this.fails = (this.fails || 0) + 1; if (this.fails > 3) this.reading = true; }); }
  combine(r, w, rd, pass) {
    const own = rd !== this.gfx.composer.renderTarget2, m = own ? this.add : this.copy, ac = r.autoClear; pass.needsSwap = !own; m.uniforms.tA.value = this.a.texture; m.uniforms.tC.value = this.gfx.composer.renderTarget2.texture; { const F = this.fill, K = BOUNCE[this.no] || BOUNCE[1]; m.uniforms.tG.value = F.a.texture; m.uniforms.gK.value.set(F.on ? K[0] : 0, F.on ? K[1] * (own ? 0.45 : 1) : 0); } r.autoClear = false; this.full(r, m, own ? rd : w); r.autoClear = ac; // never read the depth of the buffer being drawn into
  }
}
