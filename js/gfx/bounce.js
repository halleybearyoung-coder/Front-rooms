// Light that has already hit something once. Whatever is bright on the screen lights whatever is next to it, in its own colour: a
// lamp-lit wall spills onto the floorboards, a red carpet warms the skirting, a torch on a tiled wall lights the face beside it. The
// same samples also find out how boxed-in each spot is, which settles things onto the floor. Half resolution, smoothed afterwards
// without crossing edges, and added back by air.js in the same pass that adds the dust, so it costs no extra full-size pass.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const target = (filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: filter, magFilter: filter, depthBuffer: false, generateMipmaps: false });
// how much of it there is on each level (under water it goes everywhere; outdoors there is less to bounce off), and how dark the corners get
export const BOUNCE = { 1: [1.25, 0.8], 2: [0.9, 0.75], 3: [1.3, 0.8], 4: [1.15, 0.8], 5: [1.2, 0.75], 6: [1.0, 0.75], 7: [1.0, 0.8], 8: [1.3, 0.8], 9: [1.3, 0.8], 9.5: [1.25, 0.85], 10: [1.35, 0.85], 11: [0.7, 0.7] };

export class Bounce {
  constructor(cam) {
    this.on = false; this.n = target(THREE.NearestFilter); this.a = target(); this.b = target(); this.k = [1.2, 0.8];
    // which way each thing faces, and how far off it is. Taken from whichever neighbour is on the same surface, so edges stay clean
    this.face = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...cam, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 pInv; uniform vec2 px;
      vec3 at(vec2 u){ vec4 v = pInv*vec4(u*2.0 - 1.0, texture2D(tDepth, u).x*2.0 - 1.0, 1.0); return v.xyz/v.w; }
      void main(){ vec3 p = at(vUv), l = p - at(vUv - vec2(px.x, 0.0)), r = at(vUv + vec2(px.x, 0.0)) - p, d = p - at(vUv - vec2(0.0, px.y)), u = at(vUv + vec2(0.0, px.y)) - p; vec3 x = abs(l.z) < abs(r.z) ? l : r, y = abs(d.z) < abs(u.z) ? d : u; gl_FragColor = vec4(normalize(cross(x, y) + vec3(0.0, 0.0, 1e-9)), -p.z); }` });
    this.gather = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { N: 14 }, uniforms: { tN: { value: null }, tC: { value: null }, pInv: cam.pInv, foc: { value: 1 }, asp: { value: 1.6 }, tick: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tN, tC; uniform mat4 pInv; uniform float foc, asp;
      vec3 at(vec2 u, float z){ return vec3((u*2.0 - 1.0)*vec2(pInv[0][0], pInv[1][1])*z, -z); }
      void main(){ vec4 g = texture2D(tN, vUv); float z = g.w; if (z > 70.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; } vec3 p = at(vUv, z), n = g.xyz; p += n*0.004*z;
        float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), j2 = fract(52.9829189*fract(dot(gl_FragCoord.yx + vec2(31.7, 11.3), vec2(0.06711056, 0.00583715)))), a0 = j*6.2831853, R = clamp(3.2*foc*0.5/z, 0.04, 0.6), occ = 0.0, wo = 0.0; vec3 s = vec3(0.0);
        for (int i = 0; i < N; i++) { float t = (float(i) + 0.35 + 0.65*fract(j2 + float(i)*0.618))/float(N), a = a0 + float(i)*2.3999632; vec2 u = vUv + vec2(cos(a)/asp, sin(a))*R*t*t; if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) continue;
          vec4 q = texture2D(tN, u); vec3 v = at(u, q.w) - p; float d2 = dot(v, v) + 1e-5, d = sqrt(d2), c = dot(n, v)/d;
          occ += max(0.0, c - 0.12)*smoothstep(0.62, 0.05, d); wo += 1.0;
          float e = max(0.0, c)*max(0.0, 0.12 - dot(q.xyz, v)/d); if (e > 0.0) { vec2 b = min(u, 1.0 - u); s += min(texture2D(tC, u).rgb, vec3(2.6))*e*t*t*t*41.0/(0.05 + d2)*smoothstep(5.5, 1.5, d)*smoothstep(0.0, 0.07, min(b.x, b.y)); } }
        s *= min(1.0, z*z*0.35); // (this close to your face the samples only reach a hand's width, and there is that much less out there to light it)
        gl_FragColor = vec4(min(s/float(N)*2.6, vec3(2.2)), 1.0 - clamp(occ/max(wo, 1.0)*2.1, 0.0, 1.0)); }` });
    this.soft = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, tN: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D tA, tN; uniform vec2 dir;
      void main(){ vec4 g = texture2D(tN, vUv), s = texture2D(tA, vUv)*0.22; float w = 0.22; for (int i = 1; i < 5; i++) for (int k = -1; k < 2; k += 2) { vec2 u = vUv + dir*float(i*k); vec4 q = texture2D(tN, u); float e = exp(-float(i*i)*0.09)*0.22*pow(max(0.0, dot(q.xyz, g.xyz)), 6.0)*exp(-abs(q.w - g.w)/(0.03*g.w + 0.03)); s += texture2D(tA, u)*e; w += e; } gl_FragColor = s/w; }` });
  }
  setQuality(q) { this.on = !!q.bounce; if (this.on && this.gather.defines.N !== q.bounce) { this.gather.defines.N = q.bounce; this.gather.needsUpdate = true; } if (!this.on) { this.n.setSize(1, 1); this.a.setSize(1, 1); this.b.setSize(1, 1); } }
  resize(w, h) { if (!this.on) return; const x = Math.max(2, Math.round(w * 0.5)), y = Math.max(2, Math.round(h * 0.5)); this.n.setSize(x, y); this.a.setSize(x, y); this.b.setSize(x, y); this.face.uniforms.px.value.set(1 / x, 1 / y); this.gather.uniforms.asp.value = w / h; }
  // full: how air.js draws a full-screen pass
  render(full, r, scene, cam) {
    const G = this.gather.uniforms, B = this.soft.uniforms; full(r, this.face, this.n); G.tN.value = B.tN.value = this.n.texture; G.tC.value = scene; G.foc.value = cam.projectionMatrix.elements[5]; full(r, this.gather, this.a);
    B.tA.value = this.a.texture; B.dir.value.set(1 / this.a.width, 0); full(r, this.soft, this.b); B.tA.value = this.b.texture; B.dir.value.set(0, 1 / this.a.height); full(r, this.soft, this.a);
  }
}
