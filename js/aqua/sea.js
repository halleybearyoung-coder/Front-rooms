// Everything that is under water. One shader lights it all: daylight from a surface far above, moving caustics, colour that
// drains away with distance, and your torch if you point it through the glass. Fish, kelp and jellyfish move on the GPU.
import * as THREE from 'three';
import { CAUSTIC } from '../motel/materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
// shared by every tank: time, the torch, and where the Diver is (fish keep away from him)
export const seaUniforms = () => ({ sT: { value: 0 }, tOn: { value: 0 }, tP: { value: V(0, 0, 0) }, tD: { value: V(0, 0, -1) }, dZ: { value: 99 } });
// kind: where the glass is, so only the stretch of the view that is really in water gets hazy
// 0 all round you (the tunnel) · 1 beyond a plane in −z · 2 beyond |x| · 3 beyond a plane in +z · 4 a small column
export const tank = (kind, o = {}) => ({ kind, u: { kPow: { value: 0 }, kDens: { value: o.dens ?? 0.07 }, kDeep: { value: new THREE.Color(...(o.deep || [0.002, 0.012, 0.03])) }, kMid: { value: new THREE.Color(...(o.mid || [0.012, 0.11, 0.17])) }, kSurf: { value: o.surf ?? 7 }, kPlane: { value: o.plane ?? 0 }, kSun: { value: new THREE.Color(...(o.sun || [0.55, 0.95, 1.0])) }, sC: { value: o.sC || [] }, sR: { value: o.sR || [] } } });

const VERT = /* glsl */`
uniform float sT, dZ; varying vec3 vW, vN, vC, vL; varying float vE;
#ifdef FISH
  attribute vec4 aA, aB; uniform vec4 sC[SCHOOLS]; uniform vec4 sR[SCHOOLS];
  vec3 fpath(float a, vec4 C, vec4 R){ return C.xyz + vec3(cos(a)*R.x, sin(a*2.0 + R.w)*R.y, sin(a)*R.z); }
#endif
#if defined( GLOW )
  attribute float glow;
#endif
void main(){
  vec3 p = position, n = normal; vC = vec3(1.0); vE = 0.0;
  #ifdef USE_COLOR
    vC = color;
  #endif
  #ifdef GLOW
    vE = glow;
  #endif
  vL = position;
  #ifdef FISH
    int k = int(aB.x + 0.5); vec4 C = sC[k], R = sR[k]; float dir = sign(C.w), ph = aA.w*6.283, a = aB.w + sT*C.w*(0.94 + 0.12*fract(aA.w*7.3));
    vec3 off = aA.xyz + 0.16*vec3(sin(sT*0.7 + ph), sin(sT*0.9 + ph*2.0), cos(sT*0.6 + ph*3.0)); vec3 p0 = fpath(a, C, R) + off, p1 = fpath(a + 0.03*dir, C, R) + off;
    #if KIND == 0
      for (int q = 0; q < 2; q++) { vec3 s = q == 0 ? p0 : p1; vec2 d = s.xy - vec2(-12.0, 0.9); float l = length(d) + 1e-3, need = 2.05 + aB.y*0.35 + 1.5*exp(-(s.z - dZ)*(s.z - dZ)*0.16); if (l < need) s.xy = vec2(-12.0, 0.9) + d*need/l; if (q == 0) p0 = s; else p1 = s; }
    #endif
    vec3 f = normalize(p1 - p0 + vec3(0.0, 0.02*sin(sT + ph)*length(p1-p0), 0.0)), sd = normalize(cross(vec3(0.0,1.0,0.0), f)), up = cross(f, sd);
    #ifdef RAY
      float fl = sin(sT*1.5 + ph - abs(p.x)*2.6); p.y += fl*p.x*p.x*0.85; n.x -= sign(p.x)*fl*abs(p.x)*1.7*sign(n.y); p.x *= 1.0 - 0.12*abs(fl)*abs(p.x);
    #else
      float w = smoothstep(0.32, -0.55, p.z), bz = p.z*5.5 + sT*(FLAP)*(0.8 + 0.4*fract(aA.w*3.1)) + ph; p.x += sin(bz)*0.105*w; n.z -= n.x*cos(bz)*0.55*w;
    #endif
    vW = p0 + (sd*p.x + up*p.y + f*p.z)*aB.y; vN = normalize(sd*n.x + up*n.y + f*n.z); vC *= mix(vec3(1.0), vec3(0.72 + 0.56*fract(aA.w*11.0)), 0.7);
  #else
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix*instanceMatrix;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC *= instanceColor;
    #endif
    vec4 w = m*vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(m)*n);
    #ifdef SWAY
      float h = max(0.0, p.y), am = pow(max(h, 0.0), 1.4)*SWAY; vec3 o = (m*vec4(0.0,0.0,0.0,1.0)).xyz; float s1 = sin(sT*0.55 + o.x*0.35 + o.z*0.5 + h*2.2), s2 = cos(sT*0.42 + o.z*0.4 - o.x*0.2 + h*1.7); vW.x += s1*am; vW.z += s2*am*0.7; vN.x += s2*0.12; vN = normalize(vN);
    #endif
  #endif
  gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.0);
}`;
const WATER = /* glsl */`
uniform float sT, tOn, kPow, kDens, kSurf, kPlane; uniform vec3 tP, tD, kDeep, kMid, kSun;
float waterPath(vec3 W, float dist){
  #if KIND == 0
    return max(0.0, dist - 1.4);
  #elif KIND == 1
    float cz = cameraPosition.z; return cz <= kPlane ? dist : dist*clamp((kPlane - W.z)/(cz - W.z), 0.0, 1.0);
  #elif KIND == 2
    float a = abs(W.x), c = abs(cameraPosition.x); return dist*clamp((a - kPlane)/max(a - c, 0.01), 0.0, 1.0);
  #elif KIND == 3
    float cz = cameraPosition.z; return cz >= kPlane ? dist : dist*clamp((W.z - kPlane)/(W.z - cz), 0.0, 1.0);
  #else
    return min(dist, 1.0)*0.4;
  #endif
}
vec3 haze(vec3 W, vec3 v){ float up = clamp((W.y + 2.0)/(kSurf + 2.0), 0.0, 1.0); return mix(kDeep, kMid, up*up)*(1.0 + 0.6*max(0.0, -v.y))*kPow; }
vec3 inWater(vec3 col, vec3 W, float dist, vec3 v){ float w = waterPath(W, dist); vec3 ab = exp(-w*kDens*vec3(1.9, 1.0, 0.82)); return col*ab + haze(W, v)*(1.0 - exp(-w*kDens*1.15)); }`;
const FRAG = /* glsl */`
varying vec3 vW, vN, vC, vL; varying float vE; uniform vec3 base, emis; uniform float shine, trans; ${WATER} ${CAUSTIC}
#ifdef TEX
  uniform sampler2D map;
#endif
void main(){
  vec3 n = normalize(vN), v = cameraPosition - vW; float dist = length(v); v /= dist; if (dot(n, v) < 0.0) n = -n;
  vec3 alb = base*vC;
  #ifdef SAND
    { float r = sin(vW.x*5.0 + 2.6*sin(vW.z*0.7) + 1.3*sin(vW.x*0.9 + vW.z*1.3)); n = normalize(n + vec3(r*0.16, 0.0, r*0.05)); alb *= 0.86 + 0.12*r + 0.22*(fract(sin(dot(floor(vW.xz*46.0), vec2(12.9898,78.233)))*43758.5) - 0.5); }
  #endif
  float dep = max(0.0, kSurf - vW.y); vec3 L = normalize(vec3(0.25, 1.0, 0.18)), dl = exp(-dep*vec3(0.16, 0.045, 0.035)); float c = caustic(vW.xz*0.55 + vW.y*vec2(0.21, 0.13), sT*0.8);
  float nl = dot(n, L), back = max(0.0, -nl)*trans; vec3 lit = kSun*dl*((max(0.0, nl) + back)*(0.35 + 1.75*c) + 0.20 + 0.16*n.y);
  vec3 col = alb*lit*kPow*1.25 + pow(max(0.0, dot(reflect(-v, n), L)), 26.0)*shine*kSun*dl*kPow*(0.4 + c);
  if (tOn > 0.5) { vec3 d = vW - tP; float l = length(d), cc = smoothstep(0.88, 0.97, dot(d/l, tD)); col += alb*vec3(1.0, 0.92, 0.76)*cc*(0.35 + 0.65*max(0.0, dot(n, -d/l)))*3.2/(1.0 + l*l*0.09)*exp(-l*vec3(0.12, 0.05, 0.05)); col += shine*vec3(1.0,0.95,0.85)*cc*pow(max(0.0, dot(n, -d/l)), 20.0)*1.4/(1.0 + l*l*0.05); }
  col = inWater(col + emis*vC*(1.0 + vE*0.0), vW, dist, v); 
  #ifdef GLOW
    col += emis*vE*exp(-waterPath(vW, dist)*kDens*0.7);
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function seaMat(T, su, { color = 0xffffff, vc = false, emis = 0, shine = 0.1, trans = 0, side = THREE.FrontSide, fish = 0, ray = false, flap = 9, sway = 0, sand = false, glow = false } = {}) {
  const d = { KIND: T.kind }; if (fish) { d.FISH = ''; d.SCHOOLS = fish; d.FLAP = flap.toFixed(1); } if (ray) d.RAY = ''; if (sway) d.SWAY = sway.toFixed(3); if (sand) d.SAND = ''; if (glow) d.GLOW = '';
  const m = new THREE.ShaderMaterial({ defines: d, vertexColors: vc, side, uniforms: { ...su, ...T.u, base: { value: new THREE.Color(color) }, emis: { value: new THREE.Color(emis) }, shine: { value: shine }, trans: { value: trans } }, vertexShader: VERT, fragmentShader: FRAG }); m.userData.noAO = true; return m;
}
// open water with nothing in it: the inside of a big box
export function backdrop(T, su, x0, x1, y0, y1, z0, z1) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, defines: { KIND: T.kind }, uniforms: { ...su, ...T.u }, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; ${WATER} float hb(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); } float nb(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hb(i),hb(i+vec2(1,0)),f.x),mix(hb(i+vec2(0,1)),hb(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec3 v = cameraPosition - vW; float d = length(v); v /= d; vec3 c = haze(vW, v); float up = clamp(-v.y*1.3, 0.0, 1.0); if (vW.y > kSurf - 0.3) { vec2 q = vW.xz*0.8; float w = nb(q + sT*0.35)*0.6 + nb(q*2.3 - sT*0.5)*0.4; c += kSun*kPow*pow(w, 3.0)*1.3*exp(-d*kDens*1.9); } c += kMid*kPow*up*0.4; gl_FragColor = vec4(c + (hb(gl_FragCoord.xy) - 0.5)*0.0025, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` }); m.userData.noAO = true; const q = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return q;
}
// light coming down through the surface: hanging sheets whose streaks drift
export function rays(T, su, list) {
  const pos = [], uv = [], sd = [], ix = []; list.forEach(([x, z, w, y0, y1, a], i) => { const c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, lean = (y1 - y0) * 0.22, b = i * 4; pos.push(x - c, y0, z - s, x + c, y0, z + s, x + c + lean, y1, z + s + lean * 0.6, x - c + lean, y1, z - s + lean * 0.6); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) sd.push(i * 3.71, w); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 2)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, defines: { KIND: T.kind }, uniforms: { ...su, ...T.u }, vertexShader: 'attribute vec2 sd; varying vec2 vUv, vS; varying vec3 vW; void main(){ vUv = uv; vS = sd; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 vUv, vS; varying vec3 vW; ${WATER} float hr(float p){ return fract(sin(p*12.9898)*43758.5453); } float nr(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(hr(i),hr(i+1.0),f); }
    void main(){ float x = vUv.x*vS.y; float s = nr(x*1.6 + vS.x + sT*0.10)*nr(x*3.9 - sT*0.16 + vS.x*2.0) + 0.35*pow(nr(x*8.0 + sT*0.22 + vS.x), 3.0); float e = smoothstep(0.0, 0.18, vUv.x)*smoothstep(1.0, 0.82, vUv.x)*smoothstep(0.0, 0.55, vUv.y)*smoothstep(1.0, 0.93, vUv.y); float d = distance(cameraPosition, vW); gl_FragColor = vec4(kSun*vec3(0.55,0.95,1.0)*pow(max(s, 0.0), 1.7)*e*kPow*0.30*smoothstep(0.4, 3.5, d)*exp(-waterPath(vW, d)*kDens*0.55), 1.0); }` });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 4; q.userData.noAO = true; return q;
}
// specks and bubbles. list of [x0,x1,y0,y1,z0,z1,count,rise,size]
export function specks(T, su, sprite, boxes) {
  const p = [], s = [], b = []; for (const [x0, x1, y0, y1, z0, z1, n, rise, size] of boxes) for (let i = 0; i < n; i++) { p.push(x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0), z0 + Math.random() * (z1 - z0)); s.push(Math.random(), Math.random(), rise, size * (0.5 + Math.random())); b.push(y0, y1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(s, 4)); g.setAttribute('band', new THREE.Float32BufferAttribute(b, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { KIND: T.kind }, uniforms: { ...su, ...T.u, map: { value: sprite }, sc: { value: 900 } }, vertexShader: `attribute vec4 seed; attribute vec2 band; uniform float sc; varying float vB; ${WATER}
    void main(){ vec3 p = position; float h = band.y - band.x; p.y = band.x + mod(position.y - band.x + sT*seed.z*(0.7 + 0.6*seed.x), h); float wob = seed.z > 0.2 ? 0.05 : 0.22; p.x += sin(sT*(0.4 + seed.z*5.0) + seed.y*6.283)*wob; p.z += cos(sT*(0.3 + seed.z*4.0) + seed.x*6.283)*wob; vec4 w = modelMatrix*vec4(p, 1.0); float d = distance(cameraPosition, w.xyz);
      float b = (0.16 + 0.5*seed.x)*kPow*exp(-max(0.0, kSurf - p.y)*0.05); vec3 e = w.xyz - tP; float l = length(e); b += tOn*smoothstep(0.9, 0.97, dot(e/l, tD))*1.6/(1.0 + l*l*0.1); vB = b*exp(-waterPath(w.xyz, d)*kDens*1.2)*smoothstep(0.0, 0.1, (p.y - band.x)/h)*smoothstep(1.0, 0.94, (p.y - band.x)/h); vec4 v = viewMatrix*w; gl_PointSize = clamp(sc*seed.w/-v.z, 1.0, 26.0); gl_Position = projectionMatrix*v; }`,
    fragmentShader: 'uniform sampler2D map; varying float vB; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vec3(0.7, 0.95, 1.0)*vB*a, 1.0); }' });
  const q = new THREE.Points(g, m); q.frustumCulled = false; q.renderOrder = 6; return q;
}

// ------------------------------------------------------------------ shapes
// skin stretched over cross-sections along z: [z, half width, half height, centre y]
export function loft(st, ring = 12, col = () => [1, 1, 1]) {
  const p = [], c = [], ix = []; st.forEach(([z, w, h, y = 0], j) => { for (let i = 0; i <= ring; i++) { const a = (i / ring) * 2 * PI, x = Math.sin(a) * w, yy = y + Math.cos(a) * h; p.push(x, yy, z); c.push(...col(a, z, x, yy, j)); } }); for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < ring; i++) { const q = j * (ring + 1) + i; ix.push(q, q + ring + 1, q + 1, q + 1, q + ring + 1, q + ring + 2); }
  return { p, c, ix };
}
function toGeo(parts) { const p = [], c = [], ix = []; for (const q of parts) { const b = p.length / 3; p.push(...q.p); c.push(...q.c); ix.push(...q.ix.map((i) => i + b)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const fin = (pts, col, th = 0.004) => { const p = [], c = [], ix = [], n = pts.length; for (const s of [-1, 1]) for (const [x, y, z] of pts) { p.push(x + s * th, y, z); c.push(...col); } for (let i = 1; i < n - 1; i++) ix.push(0, i, i + 1, n, n + i + 1, n + i); return { p, c, ix }; };
export function fishGeometry(kind) {
  const back = { silver: [0.3, 0.42, 0.5], tang: [0.1, 0.22, 0.75], gold: [0.85, 0.5, 0.08], grouper: [0.3, 0.24, 0.17] }[kind], belly = { silver: [1.1, 1.15, 1.2], tang: [0.95, 0.8, 0.12], gold: [1, 0.86, 0.45], grouper: [0.72, 0.66, 0.52] }[kind], H = { silver: 0.12, tang: 0.27, gold: 0.24, grouper: 0.19 }[kind], W = H * (kind === 'grouper' ? 0.62 : 0.36), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const st = [[0.5, 0.004, 0.006], [0.46, W * 0.42, H * 0.36], [0.38, W * 0.78, H * 0.68], [0.25, W, H * 0.93], [0.1, W * 0.98, H], [-0.06, W * 0.82, H * 0.88], [-0.2, W * 0.55, H * 0.62], [-0.32, W * 0.3, H * 0.34], [-0.4, W * 0.16, H * 0.2]];
  const body = loft(st, 10, (a, z, x, y) => { let k = mix(belly, back, Math.min(1, Math.max(0, 0.5 + y / H * 0.75))); if (kind === 'tang' && z < -0.12) k = [1, 0.8, 0.1]; if (kind === 'gold' && Math.sin(z * 26) > 0.35) k = mix(k, [0.96, 0.94, 0.9], 0.85); if (kind === 'grouper') k = mix(k, [0.16, 0.12, 0.09], Math.sin(z * 31 + y * 20) > 0.4 ? 0.6 : 0); if (z > 0.36 && z < 0.44 && Math.abs(y - H * 0.16) < H * 0.2) k = [0.02, 0.02, 0.03]; return k; });
  const T = kind === 'silver' ? 1.5 : 1.05, f = kind === 'tang' ? [1, 0.8, 0.1] : mix(back, belly, 0.35); return toGeo([body, fin([[0, 0, -0.36], [0, H * 0.35 * T, -0.5], [0, H * 0.95 * T, -0.62], [0, 0, -0.5]], f), fin([[0, 0, -0.36], [0, -H * 0.35 * T, -0.5], [0, -H * 0.95 * T, -0.62], [0, 0, -0.5]], f), fin([[0, H * 0.7, 0.22], [0, H * 1.42, 0.05], [0, H * 1.3, -0.16], [0, H * 0.5, -0.24]], f), fin([[0, -H * 0.8, 0.0], [0, -H * 1.35, -0.12], [0, -H * 0.5, -0.24]], f)]);
}
export function sharkGeometry() {
  const c = (a, z, x, y) => (y < -0.012 ? [0.86, 0.9, 0.9] : [0.24, 0.31, 0.36]), body = loft([[0.5, 0.004, 0.003, 0.004], [0.465, 0.028, 0.018, 0.002], [0.41, 0.048, 0.036], [0.32, 0.064, 0.056], [0.2, 0.072, 0.074], [0.05, 0.07, 0.077], [-0.1, 0.054, 0.062], [-0.24, 0.035, 0.041], [-0.36, 0.018, 0.021], [-0.42, 0.011, 0.014]], 16, c), g = [0.2, 0.27, 0.32];
  return toGeo([body, fin([[0, 0.06, 0.12], [0, 0.17, 0.0], [0, 0.155, -0.02], [0, 0.05, -0.05]], g), fin([[0, 0, -0.39], [0, 0.08, -0.5], [0, 0.17, -0.57], [0, 0.02, -0.46]], g), fin([[0, 0, -0.39], [0, 0.02, -0.46], [0, -0.09, -0.52]], g), fin([[0, 0.035, -0.22], [0, 0.065, -0.275], [0, 0.02, -0.28]], g), ...[-1, 1].map((s) => { const q = [[s * 0.05, -0.02, 0.2], [s * 0.22, -0.075, 0.05], [s * 0.21, -0.075, 0.02], [s * 0.05, -0.03, 0.08]], p = [], cl = [], ix = []; for (const d of [-1, 1]) for (const [x, y, z] of q) { p.push(x, y + d * 0.004, z); cl.push(...g); } ix.push(0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6); return { p, c: cl, ix }; })]);
}
export function rayGeometry() { // a manta: half span 1, faces +z
  const N = 26, R = 12, p = [], c = [], ix = []; for (const s of [1, -1]) { const b = p.length / 3; for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) { const x = (i / N) * 2 - 1, a = Math.abs(x), front = 0.44 - 0.5 * Math.pow(a, 1.5) - 0.12 * a, rear = -0.42 + 0.06 * a + 0.30 * Math.pow(a, 3.0) - 0.05 * Math.cos(a * 9) * (1 - a), k = j / R, z = front + (rear - front) * k, th = 0.105 * Math.pow(Math.max(0, 1 - a), 1.25) * Math.pow(Math.sin(Math.min(1, k * 1.05 + 0.02) * PI), 0.6); p.push(x, s * th * (s > 0 ? 1 : 0.7), z); const sh = s > 0 && a < 0.34 && a > 0.09 && k > 0.12 && k < 0.42 ? 0.62 : 0; c.push(...(s > 0 ? [0.055 + sh, 0.07 + sh, 0.1 + sh] : [0.85, 0.9, 0.92].map((q) => q * (a > 0.8 ? 0.35 : 1)))); } for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const q = b + j * (N + 1) + i; if (s > 0) ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); else ix.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } }
  const tail = loft([[-0.36, 0.02, 0.02], [-0.6, 0.009, 0.009], [-1.25, 0.002, 0.002]], 6, () => [0.06, 0.07, 0.1]), horn = [-1, 1].map((s) => { const h = loft([[0.36, 0.03, 0.016], [0.5, 0.026, 0.022], [0.6, 0.008, 0.012]], 6, () => [0.06, 0.07, 0.1]); for (let i = 0; i < h.p.length; i += 3) h.p[i] += s * 0.13; return h; }); return toGeo([{ p, c, ix }, tail, ...horn]);
}
// a school is an instanced mesh; inst(i) → [offset x, y, z, school, size, angle]
export function school(geo, mat, n, inst) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, geo.attributes[k]); const a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [x, y, z, s, size, ang] = inst(i); a.set([x, y, z, Math.random()], i * 4); b.set([s, size, 0, ang], i * 4); } g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.noAO = true; return m; }

// ------------------------------------------------------------------ jellyfish: a pulsing bell, frilled arms, and long threads
const JV = /* glsl */`attribute vec4 aA, aB; attribute vec3 part; uniform float sT; varying vec3 vN, vW, vL; varying vec3 vP; varying float vPh;
void main(){ vec3 p = position, n = normal; float T = sT*(1.25 + 0.4*fract(aA.w*5.1)) + aA.w*6.283, s = sin(T), sharp = s > 0.0 ? s : s*0.6; vP = part; vL = position; vPh = aA.w;
  if (part.x < 0.5) { float rim = smoothstep(0.52, 0.0, p.y); p.xz *= 1.0 + 0.17*sharp*rim; p.y += -0.07*sharp*rim + 0.035*sharp; }
  else { float h = part.y; float lag = sin(T - h*3.4); float ring = 1.0 + 0.17*sharp*(1.0 - h); p.xz *= ring; float am = part.x < 1.5 ? 0.09 : 0.16; p.x += sin(sT*0.8 + h*4.2 + part.z*6.283 + aA.w*20.0)*am*h; p.z += cos(sT*0.7 + h*3.7 + part.z*9.0 + aA.w*13.0)*am*h; p.y += lag*0.06*h - 0.07*sharp*(1.0-h); if (part.x < 1.5) p.xz += vec2(sin(h*26.0 + part.z*40.0), cos(h*23.0 + part.z*31.0))*0.02; }
  float tilt = 0.22*sin(sT*0.21 + aA.w*30.0), ct = cos(tilt), st = sin(tilt); p.xy = mat2(ct, st, -st, ct)*p.xy; n.xy = mat2(ct, st, -st, ct)*n.xy;
  vec3 o = aA.xyz; o.y += sin(sT*0.17 + aA.w*17.0)*aB.z + 0.05*aB.x*sin(T - 1.2); o.x += sin(sT*0.11 + aA.w*41.0)*aB.w; o.z += cos(sT*0.09 + aA.w*23.0)*aB.w*1.6; vW = o + p*aB.x; vN = n; gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.0); }`;
const JF = /* glsl */`varying vec3 vN, vW, vL, vP; varying float vPh; uniform vec3 hueA, hueB; uniform float jPow; ${WATER}
void main(){ vec3 v = cameraPosition - vW; float d = length(v); v /= d; vec3 n = normalize(vN); float f = pow(max(0.0, 1.0 - abs(dot(n, v))), 1.6); vec3 H = mix(hueA, hueB, 0.5 + 0.5*sin(vPh*40.0)); vec3 c; float fade = exp(-waterPath(vW, d)*kDens*0.8)*smoothstep(0.15, 0.7, d);
  if (vP.x < 0.5) { float a = atan(vL.z, vL.x), r = length(vL.xz)*2.0, rib = pow(abs(sin(a*8.0)), 10.0)*smoothstep(0.25, 1.0, r), g = smoothstep(0.10, 0.03, abs(length(vec2(abs(vL.x), abs(vL.z)) - vec2(0.115)) - 0.062))*smoothstep(0.18, 0.3, vL.y); c = H*(0.05 + 0.44*f + 0.13*rib) + mix(H, vec3(1.0), 0.35)*(g*0.34 + smoothstep(0.94, 1.0, r)*0.26); }
  else if (vP.x < 1.5) c = mix(H, vec3(1.0), 0.2)*(0.10 + 0.20*f)*(1.0 - 0.75*vP.y); else c = H*0.30*(1.0 - vP.y*0.85);
  gl_FragColor = vec4(c*jPow*fade, 1.0); }`;
let JG = null;
function jellyGeometry() {
  if (JG) return JG; const p = [], n = [], part = [], ix = [], R = 14, A = 36; const bell = (inner) => { const b = p.length / 3, pr = []; for (let j = 0; j <= R; j++) { const k = j / R, a = k * PI * 0.56; pr.push([Math.sin(a) * 0.5 * (inner ? 0.86 : 1), Math.max(0, 0.5 * Math.pow(Math.cos(Math.min(a, PI / 2)), 0.8)) * (inner ? 0.78 : 1) + 0.01 - (a > PI / 2 ? (a - PI / 2) * 0.35 : 0)]); } for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const a = (i / A) * 2 * PI, sc = j === R ? 1 - 0.05 * Math.abs(Math.sin(a * 8)) : 1, [r, y] = pr[j]; p.push(Math.cos(a) * r * sc, y, Math.sin(a) * r * sc); const q = pr[Math.min(R, j + 1)], o = pr[Math.max(0, j - 1)], nx = -(q[1] - o[1]), ny = q[0] - o[0], l = Math.hypot(nx, ny) || 1; n.push((Math.cos(a) * nx) / l, ny / l, (Math.sin(a) * nx) / l); part.push(0, 0, 0); } for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const q = b + j * (A + 1) + i; ix.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } }; bell(false); bell(true);
  const strip = (kind, a, r0, r1, len, w, seg, z) => { const b = p.length / 3; for (let i = 0; i <= seg; i++) { const h = i / seg, r = r0 + (r1 - r0) * h, ww = w * (kind === 1 ? (0.6 + 0.6 * Math.sin(h * PI)) * (1 - h * 0.6) : 1 - h * 0.7), cx = Math.cos(a) * r, cz = Math.sin(a) * r; for (const s of [-1, 1]) { p.push(cx - Math.sin(a) * ww * s, 0.02 - h * len, cz + Math.cos(a) * ww * s); n.push(Math.cos(a), 0, Math.sin(a)); part.push(kind, h, z); } if (i < seg) { const q = b + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } };
  for (let i = 0; i < 6; i++) strip(1, i * 1.047 + 0.3, 0.09, 0.05, 1.25, 0.07, 18, i / 6); for (let i = 0; i < 22; i++) strip(2, i * 0.2856, 0.47, 0.42, 1.9 + (i % 3) * 0.35, 0.0055, 16, i / 22); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 3)); g.setIndex(ix); return (JG = g);
}
export function jellies(T, su, list, hueA, hueB) { // list: [x, y, z, size, bob, drift]
  const s = jellyGeometry(), g = new THREE.InstancedBufferGeometry(); g.index = s.index; for (const k of ['position', 'normal', 'part']) g.setAttribute(k, s.attributes[k]); const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4); list.forEach(([x, y, z, size, bob, dr], i) => { a.set([x, y, z, Math.random()], i * 4); b.set([size, 0, bob, dr], i * 4); }); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, defines: { KIND: T.kind }, uniforms: { ...su, ...T.u, hueA: { value: new THREE.Color(...hueA) }, hueB: { value: new THREE.Color(...hueB) }, jPow: { value: 1 } }, vertexShader: JV, fragmentShader: JF }), q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 5; q.userData.noAO = true; return q;
}

// ------------------------------------------------------------------ what grows on the bottom
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), L = (a, b, t) => a + (b - a) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
const f3 = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };
const paintV = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
export function rockGeometry(seed, detail = 24) { const g = new THREE.SphereGeometry(1, detail * 2, detail), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 0.62 + 0.75 * f3(x * 1.3 + seed, y * 1.3, z * 1.3) - 0.22 * Math.abs(f3(x * 3 + seed, y * 3 + 4, z * 3) - 0.45); p.setXYZ(i, x * d, y * d * 0.8, z * d); } g.computeVertexNormals(); return paintV(g, (x, y, z) => { const k = 0.55 + 0.9 * (f3(x * 4 + seed, y * 4, z * 4) - 0.3), a = Math.max(0, f3(x * 2 + 9, y * 2 + seed, z * 2) - 0.45) * 3.2; return [k * (1 - a * 0.3) * 0.9, k * (1 - a * 0.1), k * (1 - a * 0.4) + a * 0.14]; }); }
export function brainGeometry(lite) { const g = new THREE.SphereGeometry(1, lite ? 30 : 72, lite ? 14 : 40, 0, 2 * PI, 0, PI * 0.6), p = g.attributes.position, k = (x, y, z) => Math.sin((f3(x * 2.4, y * 2.4 + 3, z * 2.4) * 2 + f3(x * 5, y * 5, z * 5) * 0.4) * 44); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 + 0.035 * k(x, y, z); p.setXYZ(i, x * d, y * d * 0.78, z * d); } g.computeVertexNormals(); return paintV(g, (x, y, z) => { const l = Math.hypot(x, y / 0.78, z) || 1, c = 0.62 + 0.38 * k(x / l, y / 0.78 / l, z / l); return [c, c, c]; }); }
const joinG = (list) => { const p = [], n = [], c = [], ix = []; for (const g of list) { const b = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); if (g.attributes.color) c.push(...g.attributes.color.array); else for (let i = 0; i < g.attributes.position.count; i++) c.push(1, 1, 1); if (g.index) ix.push(...Array.from(g.index.array, (i) => i + b)); else for (let i = 0; i < g.attributes.position.count; i++) ix.push(b + i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; };
export { joinG };
export function stagGeometry(flat = false, seed = 1, lite = false) { // branching coral; flat makes a sea fan
  let s = seed * 97; const R = () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }, out = [], grow = (o, d, len, r, dep) => { const e = o.clone().addScaledVector(d, len), m = o.clone().lerp(e, 0.5).add(V((R() - 0.5) * 0.1 * len, 0, flat ? 0 : (R() - 0.5) * 0.1 * len)), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([o, m, e]), lite ? 1 : 4, r, lite ? 3 : flat ? 4 : 6), p = g.attributes.position, c = new Float32Array(p.count * 3), tip = dep <= 0 ? 1 : 0; for (let i = 0; i < p.count; i++) { const k = 0.55 + 0.1 * (4 - dep) + (tip ? 0.45 * Math.floor(i / (lite ? 4 : flat ? 5 : 7)) / (lite ? 1 : 4) : 0); c.set([k, k, k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); out.push(g); if (!dep) { const t = new THREE.SphereGeometry(r * 1.02, lite ? 3 : 6, lite ? 2 : 5); t.translate(e.x, e.y, e.z); out.push(t); return; } const n = flat ? 2 + (R() < 0.5 ? 1 : 0) : 2 + (R() < 0.6 ? 1 : 0); for (let i = 0; i < n; i++) { const a = flat ? (i - (n - 1) / 2) * 0.62 + (R() - 0.5) * 0.3 : R() * 6.28, b = flat ? 0 : 0.35 + R() * 0.45, q = flat ? V(d.x * Math.cos(a) - d.y * Math.sin(a), d.x * Math.sin(a) + d.y * Math.cos(a), (R() - 0.5) * 0.12) : d.clone().add(V(Math.cos(a) * b, 0.12, Math.sin(a) * b)); grow(e, q.normalize(), len * (0.68 + R() * 0.2), r * 0.76, dep - 1); } };
  if (flat) grow(V(0, 0, 0), V(0, 1, 0), 0.3, 0.02, 5); else for (let i = 0; i < 5; i++) { const a = i * 1.257 + R(); grow(V(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08), V(Math.cos(a) * 0.6, 0.9, Math.sin(a) * 0.6).normalize(), 0.34, 0.052, 3); } return joinG(out);
}
export function spongeGeometry() { const out = []; [[0, 0, 1, 0.13], [0.22, 0.08, 0.72, 0.11], [-0.18, 0.13, 0.84, 0.12], [0.04, -0.24, 0.6, 0.1], [-0.2, -0.16, 0.48, 0.09]].forEach(([x, z, h, r], i) => { const g = new THREE.LatheGeometry([[r * 0.7, 0], [r * 0.85, h * 0.3], [r, h * 0.8], [r * 1.12, h * 0.97], [r * 1.02, h], [r * 0.78, h * 0.97], [r * 0.6, h * 0.6], [0.001, h * 0.55]].map(([a, b]) => new THREE.Vector2(a, b)), 18); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), b = 1 + 0.08 * Math.sin(y * 40 + i); p.setXYZ(k, p.getX(k) * b + x + y * x * 0.35, y, p.getZ(k) * b + z + y * z * 0.35); } g.computeVertexNormals(); out.push(paintV(g, (a, y) => { const k = 0.5 + 0.5 * y / h; return [k, k, k]; })); }); return joinG(out); }
export function anemoneGeometry(lite) { const N = lite ? 20 : 46, out = [], s = new THREE.SphereGeometry(0.17, lite ? 10 : 18, lite ? 5 : 10, 0, 2 * PI, 0, PI / 2); out.push(paintV(s, () => [0.5, 0.45, 0.45])); for (let i = 0; i < N; i++) { const a = i * 2.4, r = 0.03 + 0.145 * Math.sqrt(i / N), o = V(Math.cos(a) * r, 0.12 * (1 - r * 2), Math.sin(a) * r), e = V(Math.cos(a) * (r * 2.1 + 0.05), 0.3 + 0.1 * Math.sin(i * 7) - r * 0.5, Math.sin(a) * (r * 2.1 + 0.05)), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([o, o.clone().lerp(e, 0.5).add(V(0, 0.06, 0)), e]), lite ? 2 : 5, lite ? 0.016 : 0.011, lite ? 3 : 5), t = new THREE.SphereGeometry(lite ? 0.02 : 0.016, lite ? 4 : 7, lite ? 3 : 5); t.translate(e.x, e.y, e.z); out.push(paintV(g, (x, y) => { const k = 0.5 + y; return [k, k, k]; }), paintV(t, () => [1.5, 1.2, 1.4])); } return joinG(out); }
export function kelpGeometry() { // one metre of stem per unit of y; scaled up by the instance
  const p = [], n = [], c = [], ix = [], quad = (pts, nn, col) => { const b = p.length / 3; pts.forEach((q, i) => { p.push(...q); n.push(...nn); c.push(...col.map((k) => k * (0.7 + 0.3 * (i % 2)))); }); for (let i = 0; i < pts.length / 2 - 1; i++) { const q = b + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }; const st = []; for (let i = 0; i <= 14; i++) { const y = i / 14; st.push([-0.004, y, 0], [0.004, y, 0]); } quad(st, [0, 0, 1], [0.35, 0.3, 0.1]);
  for (let i = 0; i < 34; i++) { const y = 0.05 + (i / 34) * 0.94, a = i * 2.4, L = 0.12 * (1 - 0.3 * y) + 0.035, pts = [], dx = Math.cos(a), dz = Math.sin(a); for (let k = 0; k <= 7; k++) { const q = k / 7, w = 0.0105 * Math.pow(Math.sin(Math.min(1, q * 0.93 + 0.07) * PI), 0.75) * (1 + 0.16 * Math.sin(k * 2.6 + i)), yy = y + 0.055 * q - 0.085 * q * q + 0.004 * Math.sin(k * 1.9 + i); pts.push([dx * L * q - dz * w * 0.3, yy - w, dz * L * q + dx * w * 0.3], [dx * L * q + dz * w * 0.3, yy + w, dz * L * q - dx * w * 0.3]); } quad(pts, [-dz * 0.8, 0.5, dx * 0.8], [0.44, 0.40, 0.085]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
export function seabed(x0, x1, z0, z1, hf, step = 0.5) { const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hf(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return paintV(g, (x, y, z) => { const k = 0.75 + 0.5 * (f3(x * 0.6, 1, z * 0.6) - 0.35), d = Math.max(0, f3(x * 0.3 + 7, 3, z * 0.3) - 0.5) * 1.6; return [k * (1 - d * 0.5), k * (0.94 - d * 0.35), k * (0.8 - d * 0.25)]; }); }

// ------------------------------------------------------------------ the far wall of the big tank opens its eye
export function giantEye(T, su) {
  const root = new THREE.Group(), U = { ...su, ...T.u, ePow: { value: 0 }, pupil: { value: 0.32 } }, R = 5.0, vs = 'varying vec3 vW, vN, vL, vA; void main(){ vL = position; vA = normal; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }', NZ = `float he(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); } float ne(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(he(i),he(i+vec3(1,0,0)),f.x),mix(he(i+vec3(0,1,0)),he(i+vec3(1,1,0)),f.x),f.y),mix(mix(he(i+vec3(0,0,1)),he(i+vec3(1,0,1)),f.x),mix(he(i+vec3(0,1,1)),he(i+vec3(1,1,1)),f.x),f.y),f.z); } float fe(vec3 p){ return ne(p)*0.5+ne(p*2.1)*0.25+ne(p*4.3)*0.125+ne(p*8.7)*0.0625; }`;
  const end = `gl_FragColor = vec4(mix(haze(vW, v), inWater(col, vW, dist, v), ePow), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;
  const ballM = new THREE.ShaderMaterial({ defines: { KIND: T.kind }, uniforms: U, vertexShader: vs, fragmentShader: `varying vec3 vW, vN, vL, vA; uniform float ePow, pupil; ${WATER} ${NZ}
    void main(){ vec3 v = cameraPosition - vW; float dist = length(v); v /= dist; vec3 n = normalize(vN), q = normalize(vL); float a = acos(clamp(q.z, -1.0, 1.0)), th = atan(q.y, q.x), ir = 0.50; vec3 col;
      float ps = pupil*(1.0 + 0.10*(fe(vec3(th*3.0, 1.0, 5.0)) - 0.45)), pr = a*length(vec2(cos(th)*0.62, sin(th)*(1.35 + 0.9*(0.44 - pupil)))); // a wide slot, not a circle
      float vein = smoothstep(0.30, 0.5, 1.0 - abs(ne(q*21.0 + ne(q*7.0)*3.0) - 0.5)*2.0 - 0.45)*smoothstep(0.50, 1.0, a), blot = fe(q*5.0); vec3 scl = mix(vec3(0.50,0.46,0.36), vec3(0.34,0.17,0.13), smoothstep(0.62, 1.15, a + 0.25*(blot - 0.45))); scl *= 0.35 + 0.75*blot; scl = mix(scl, vec3(0.24,0.03,0.03), vein*0.6);
      float fib = fe(vec3(th*13.0, a*5.0, 2.0)) , fib2 = ne(vec3(th*46.0, a*3.0, 7.0)); vec3 iris = mix(vec3(0.16,0.15,0.05), vec3(0.95,0.50,0.08), smoothstep(0.50, 0.24, pr + fib*0.14)); iris *= 0.35 + 1.25*fib + 0.5*fib2; iris *= smoothstep(ir, ir - 0.10, a)*0.88 + 0.12; iris += vec3(0.55,0.32,0.05)*smoothstep(0.05, 0.0, abs(pr - ps - 0.03))*0.5; iris *= smoothstep(ps - 0.008, ps + 0.03, pr + (fib - 0.45)*0.02);
      col = mix(iris, scl, smoothstep(ir - 0.02, ir + 0.05, a)); col *= 1.0 - 0.55*smoothstep(0.10, 0.0, abs(a - ir)); float shade = 0.35 + 0.65*clamp(dot(n, normalize(vec3(0.1, 0.35, 1.0))), 0.0, 1.0); col *= shade*(1.0 - 0.75*smoothstep(-0.05, 0.62, q.y))*(1.0 - 0.3*smoothstep(0.2, 0.6, -q.y)); col *= vec3(0.80, 0.98, 0.92)*1.5;
      vec3 r = reflect(-v, n); vec2 w = vec2(r.x, r.y)/max(0.2, r.z); float win = smoothstep(0.62, 0.5, abs(w.x + 0.1))*smoothstep(0.30, 0.22, abs(w.y - 0.5)); win *= 0.35 + 0.65*step(0.05, abs(fract(w.x*2.4 + 0.5) - 0.5)); col += win*vec3(0.55, 1.0, 1.15)*0.42 + pow(max(0.0, dot(r, normalize(vec3(-0.45, 0.6, 0.66)))), 220.0)*2.5; ${end} }` });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 54), ballM); root.add(ball);
  const skinM = new THREE.ShaderMaterial({ defines: { KIND: T.kind }, side: THREE.DoubleSide, vertexColors: false, uniforms: U, vertexShader: vs, fragmentShader: `varying vec3 vW, vN, vL, vA; uniform float ePow, pupil; ${WATER} ${NZ}
    void main(){ vec3 v = cameraPosition - vW; float dist = length(v); v /= dist; vec3 n = normalize(vN); if (dot(n, v) < 0.0) n = -n; float w = fe(vL*0.9), fine = fe(vL*7.0), pore = ne(vL*16.0); n = normalize(n + vec3(fine - 0.45, w - 0.45, 0.0)*0.5); float d = clamp(dot(n, normalize(vec3(0.15, 0.55, 1.0))), 0.0, 1.0); float rim = length(vL.xy)/6.0; float scar = smoothstep(0.035, 0.0, abs(ne(vL*vec3(0.35,0.9,0.4)) - 0.5))*smoothstep(0.45, 0.6, w); vec3 col = mix(vec3(0.075,0.095,0.11), vec3(0.24,0.26,0.25), w)*(0.55 + 0.9*fine)*(0.8 + 0.3*pore); col = mix(col, vec3(0.42,0.44,0.40), scar*0.6); col = mix(col, vec3(0.26,0.11,0.10), smoothstep(1.15, 0.85, rim)*0.55); col *= (0.10 + 1.15*d)*vec3(0.75, 0.98, 1.0); col += pow(max(0.0, dot(reflect(-v, n), normalize(vec3(0.1,0.6,0.8)))), 14.0)*vec3(0.3,0.5,0.55)*0.35; ${end} }` });
  // lids: two shells that hinge at the corners of the eye
  const lid = (s) => { const g = new THREE.SphereGeometry(R * 1.055, 64, 26, 0, PI, 0, PI), p = g.attributes.position; g.rotateY(0); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const e = Math.max(0, z / (R * 1.055)), crease = 0.10 * Math.sin(Math.min(1, e * 1.4) * 18 + x) * (1 - e) * 0.6; const k = 1 + crease * 0.12 + 0.03 * n3(x, y, z); p.setXYZ(i, x * k, y * k, z * k); } const ix = Array.from(g.index.array), keep = []; for (let i = 0; i < ix.length; i += 3) { const ys = [0, 1, 2].map((q) => p.getY(ix[i + q]) * s); if (Math.min(...ys) > -0.12) keep.push(ix[i], ix[i + 1], ix[i + 2]); } g.setIndex(keep); g.computeVertexNormals(); const m = new THREE.Mesh(g, skinM), h = new THREE.Group(); h.add(m); root.add(h); return h; };
  const top = lid(1), bot = lid(-1);
  // the face around it: a wall of skin with a socket pressed into it
  { const g = new THREE.PlaneGeometry(44, 30, 130, 90), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x / 6.6, y / 5.5), wr = 0.22 * Math.sin(r * 21 + n3(x * 0.4, y * 0.4, 1) * 6) * Math.exp(-((r - 1.35) ** 2) * 5), brow = 2.6 * Math.exp(-(((y - 7.6 - x * 0.05) / 2.6) ** 2)) * Math.exp(-((x / 13) ** 2)), nose = 6.5 * Math.exp(-(((x - 15) / 4.5) ** 2)) * (0.6 - y * 0.03); p.setZ(i, r < 0.93 ? -3 : 1.2 - 2.4 * Math.exp(-((r - 0.9) ** 2) * 3) + wr + brow + nose + 0.5 * (f3(x * 0.3, y * 0.3, 2) - 0.45) - (Math.hypot(x / 24, y / 17) ** 3) * 5); } const ix = Array.from(g.index.array), keep = []; for (let i = 0; i < ix.length; i += 3) { if ([0, 1, 2].every((q) => Math.hypot(p.getX(ix[i + q]) / 6.6, p.getY(ix[i + q]) / 5.5) > 0.74)) keep.push(ix[i], ix[i + 1], ix[i + 2]); } g.setIndex(keep); g.computeVertexNormals(); const f = new THREE.Mesh(g, skinM); root.add(f); }
  root.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.userData.noAO = true; }); const eye = { root, ball, U, open(k) { top.rotation.x = -k * 0.62 + (1 - k) * 0.06; bot.rotation.x = k * 0.4 - (1 - k) * 0.06; }, look(x, y) { ball.rotation.set(-y, x, 0); } }; eye.open(0); return eye;
}
