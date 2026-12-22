// What a Watcher looks like. A shroud with folds and a hem that frays into smoke, a cracked porcelain face deep in the
// hood, and arms that are too long. It stands perfectly still. When it is woken the face opens down the middle like a cupboard, and what
// has been watching you comes out of the hood on a neck of its own. There are more arms, too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh } from '../gfx/builder.js';
import { radialSprite, fbm } from '../gfx/textures.js';
import { watcherFace } from './textures.js';
import { fuse, tint, move, raw, dead, eyeball, socket, rings, cord, hand, flesh, dice } from '../gfx/flesh.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), SKIN = dead([0.15, 0.145, 0.14], [0.03, 0.022, 0.03], 17);
const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y), mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }`;

// shroud: a lathe-like surface whose radius has folds; the front of the hood is pushed in to make a dark hollow
function shroudGeometry(lite) {
  const A = lite ? 30 : 72, R = lite ? 26 : 64, pos = [], idx = [];
  const prof = [[0, 0.46], [0.25, 0.4], [0.8, 0.31], [1.3, 0.25], [1.62, 0.245], [1.84, 0.25], [1.95, 0.2], [2.02, 0.145], [2.12, 0.155], [2.26, 0.165], [2.38, 0.13], [2.47, 0.06], [2.5, 0.0]];
  const rad = (y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const [a, ra] = prof[i - 1], [b, rb] = prof[i], k = (y - a) / (b - a), s = k * k * (3 - 2 * k); return ra + (rb - ra) * s; } return 0; };
  for (let j = 0; j <= R; j++) {
    const y = 2.5 * Math.pow(j / R, 0.92), base = rad(y), body = Math.max(0, 1 - y / 1.95);
    for (let i = 0; i <= A; i++) {
      const a = (i / A) * PI * 2, cx = Math.sin(a), cz = Math.cos(a), n = fbm((i % A) / A * 8, y * 1.4 + 3, 8, 3, 91);
      let r = base * (1 + body * (0.13 * Math.sin(a * 11 + y * 1.7 + n * 5) + 0.07 * Math.sin(a * 23 - y * 2.0)) + (n - 0.5) * 0.12);
      let x = cx * r * 1.16, z = cz * r * 0.9;
      if (y > 1.7 && y < 1.98) x *= 1.12; // shoulders
      const front = Math.pow(Math.max(0, cz), 1.4), hood = Math.max(0, 1 - Math.pow((y - 2.2) / 0.215, 2));
      z -= front * hood * 0.26 * (1 - Math.min(1, Math.abs(x) / 0.17) * 0.5); // the hollow
      if (hood > 0) z += (1 - front) * 0; 
      if (y > 2.05) z += 0.045 * (y - 2.05) * 2; // hood leans over the face
      pos.push(x, y, z);
    }
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + 1, c = a + A + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function faceGeometry(lite) { // a long mask: brow ridge, sunken sockets, pinched chin
  const g = new THREE.SphereGeometry(1, lite ? 20 : 44, lite ? 16 : 36), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const chin = Math.max(0, -y); x *= 1 - chin * chin * 0.42;
    if (z > 0) {
      for (const s of [-1, 1]) { const dx = (x - s * 0.36) / 0.27, dy = (y - 0.16) / 0.24; z -= Math.exp(-(dx * dx + dy * dy) * 1.5) * 0.5; }
      z += Math.exp(-(x * x) / 0.012 - Math.pow((y + 0.02) / 0.24, 2)) * 0.1; // nose
      z += Math.exp(-Math.pow((y - 0.42) / 0.12, 2)) * 0.07;                    // brow
      z -= Math.exp(-(x * x) / 0.05 - Math.pow((y + 0.5) / 0.08, 2)) * 0.12;    // mouth line
    }
    p.setXYZ(i, x * 0.098, y * 0.168, z * 0.085);
  }
  { // it has been broken once and put back: the crack runs down between the eyes
    const r = dice(77), W = lite ? 20 : 44, H = lite ? 16 : 36; for (let j = 1; j < H; j++) { const i = j * (W + 1) + W / 4, y = p.getY(i); p.setX(i, 0.007 * (r() - 0.5) * (1 + Math.sin(j * 1.7)) + 0.004 * Math.sin(j * 0.9)); p.setY(i, y); } }
  g.computeVertexNormals(); return g;
}
const half = (g, s) => { const h = g.clone(), p = g.attributes.position, ix = g.index.array, keep = []; for (let i = 0; i < ix.length; i += 3) { const x = p.getX(ix[i]) + p.getX(ix[i + 1]) + p.getX(ix[i + 2]), z = p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2]); if (x * s > 0 && z > -0.03) keep.push(ix[i], ix[i + 1], ix[i + 2]); } h.setIndex(keep); h.translate(-s * 0.092, 0, 0); return h; };
// what is behind the face. It is nearly all eyes
function innards(lite) {
  const r = dice(41), out = [], at = [], E = V(0.09, 0.158, 0.078), ball = new THREE.SphereGeometry(1, 26, 20); { const p = ball.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.05 * Math.sin(x * 9 + y * 14) * Math.sin(z * 11 + y * 5), m = Math.exp(-((x / 0.42) ** 2) - (((y + 0.42) / 0.36) ** 2)) * (z > 0 ? 1 : 0); p.setXYZ(i, x * E.x * k * (1 - 0.3 * Math.max(0, -y)), y * E.y * k, z * E.z * k * (1 - 0.4 * m)); } ball.computeVertexNormals(); } out.push(tint(ball, raw(0.75)));
  out.push(rings({ r0: 0.043, r1: 0.014, n: lite ? 2 : 4, count: lite ? 11 : 17, len: 0.03, w: 0.0085, depth: 0.045, squash: 1.5, seed: 8 }).map((g) => move(g, 0, -0.068, 0.066, 0.1)));
  for (let n = 0; n < 900 && at.length < (lite ? 14 : 30); n++) { const a = (r() - 0.5) * 2.5, b = -0.75 + r() * 2.1, d = V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), q = d.clone().multiply(E).multiplyScalar(0.97), R = 0.0085 + 0.0125 * r() ** 2.2; if ((Math.abs(q.x) < 0.05 && q.y < 0.005 && q.y > -0.145) || at.some((o) => o.q.distanceTo(q) < (o.R + R) * 1.12)) continue; at.push({ q, R }); const e = [eyeball(R, { iris: [0x6d7d84, 0x4a3a22, 0x59704e][n % 3], pupil: 0.16 + 0.16 * r(), blood: 0.9, seg: lite ? 9 : 14 }), socket(R, raw(1), 0.7)]; const ry = Math.atan2(d.x, d.z) * 0.55, rx = -Math.asin(d.y) * 0.5; out.push(e.map((g) => move(g, q.x, q.y, q.z, rx, ry, 0))); }
  return fuse(out);
}
// a metre of neck, along z, stretched to fit
const neckGeo = () => { const p = []; for (let i = 0; i <= 10; i++) p.push(V(0.012 * Math.sin(i * 1.3), 0.014 * Math.sin(i * 0.9), i / 10)); const t = cord(p, 0.052, 0.036, { seg: 48, rs: 12, col: raw(0.6) }), q = t.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + 0.16 * Math.sin(q.getZ(i) * 75); q.setX(i, q.getX(i) * k); q.setY(i, q.getY(i) * k); } t.computeVertexNormals(); return fuse([t, ...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.257 + 0.4, c = Math.cos(a), s = Math.sin(a); return cord([V(c * 0.056, s * 0.056, 0), V(c * 0.05 + 0.01, s * 0.05, 0.4), V(c * 0.046, s * 0.046, 0.75), V(c * 0.04, s * 0.04, 1)], 0.009, 0.006, { seg: 14, rs: 6, col: raw(1.1) }); })]); };
function armGeometry(s) { // shoulder at the origin; hangs past the knee
  const parts = [], tube = (pts, r0, r1, seg = 14) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, 8), p = g.attributes.position, q = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, q); const r = r0 + (r1 - r0) * (i / seg) + (Math.abs(i / seg - 0.5) < 0.06 && r0 > 0.02 ? 0.007 : 0); for (let j = 0; j <= 8; j++) { const k = i * 9 + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } } g.computeVertexNormals(); parts.push(g); };
  tube([V(0, 0, 0), V(s * 0.07, -0.32, -0.02), V(s * 0.1, -0.66, 0.0), V(s * 0.07, -1.0, 0.05), V(s * 0.05, -1.28, 0.09)], 0.043, 0.019);
  return [fuse([...parts.map((g) => tint(g, SKIN)), ...hand({ s, L: 0.27, r: 0.0125, palm: [0.036, 0.07, 0.018], spread: 0.2, curl: 0.34, claw: 0.05, col: SKIN, nail: 0x0c0806 }).map((g) => move(g, s * 0.05, -1.25, 0.09, -0.05))])];
}

let GEO = null;
function geos(lite) {
  if (GEO) return GEO;
  const face = faceGeometry(lite);
  GEO = { shroud: shroudGeometry(lite), face, halves: [half(face, -1), half(face, 1)], in: innards(lite), neck: neckGeo(), arms: [armGeometry(-1), armGeometry(1)], eye: new THREE.SphereGeometry(1, 10, 8), faceTex: watcherFace(), sprite: radialSprite(64) };
  // smoke seeds around the hem
  const N = 70, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * PI * 2, r = 0.2 + Math.random() * 0.45; pos.set([Math.sin(a) * r, 0, Math.cos(a) * r], i * 3); seed.set([Math.random(), Math.random(), Math.random()], i * 3); }
  GEO.smoke = new THREE.BufferGeometry(); GEO.smoke.setAttribute('position', new THREE.BufferAttribute(pos, 3)); GEO.smoke.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  return GEO;
}

export class WatcherModel {
  constructor(lite) {
    const G = geos(lite), root = (this.root = new THREE.Group()), lean = (this.lean = new THREE.Group()); root.add(lean);
    this.u = { uT: { value: 0 }, uDis: { value: 0 }, uWake: { value: 0 } };
    // ---- shroud and arms
    this.cloth = this.fray(new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.93, side: THREE.DoubleSide }), true);
    const sh = mesh(G.shroud, this.cloth); lean.add(sh);
    this.arms = G.arms.map((parts, k) => { const g = new THREE.Group(), s = k ? 1 : -1; g.position.set(s * 0.27, 1.8, 0.02); for (const p of parts) g.add(flesh(p)); lean.add(g); return g; });
    // ---- face
    const head = (this.head = new THREE.Group()); head.position.set(0, 2.2, 0.085); lean.add(head);
    this.porcelain = this.fray(new THREE.MeshStandardMaterial({ map: G.faceTex, color: 0xd8d4ca, roughness: 0.42, emissive: 0xaab4c0, emissiveMap: G.faceTex, emissiveIntensity: 0.012 }), false);
    this.porcelain.side = THREE.DoubleSide; this.maskGeo = G.face; this.face = new THREE.Group(); head.add(this.face); this.doors = G.halves.map((g, k) => { const d = new THREE.Group(); d.position.x = (k ? 1 : -1) * 0.092; d.add(mesh(g, this.porcelain)); this.face.add(d); return d; });
    this.inner = flesh(G.in); this.inner.position.set(0, 0.0, -0.022); this.inner.scale.setScalar(0.9); head.add(this.inner); this.neck = flesh(G.neck); lean.add(this.neck);
    this.more = G.arms.map((parts, k) => { const g = new THREE.Group(), s = k ? 1 : -1; g.position.set(s * 0.13, 1.42, 0.08); for (const p of parts) g.add(flesh(p)); g.scale.setScalar(0.72); lean.add(g); return g; });
    const dark = new THREE.MeshBasicMaterial({ color: 0x010101 });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.52, 0.5), fog: true, transparent: true });
    this.eyes = [];
    for (const s of [-1, 1]) { const o = new THREE.Mesh(G.eye, dark); o.scale.set(0.025, 0.031, 0.013); o.position.set(s * 0.035 - s * 0.092, 0.026, 0.053); this.doors[s > 0 ? 1 : 0].add(o); const e = new THREE.Mesh(G.eye, this.eyeMat); e.scale.setScalar(0.0062); e.position.set(s * 0.035 - s * 0.092, 0.026, 0.069); this.doors[s > 0 ? 1 : 0].add(e); this.eyes.push(e); }
    this.mouth = new THREE.Mesh(G.eye, dark); this.mouth.position.set(0, -0.088, 0.055); head.add(this.mouth);
    // ---- smoke
    if (!lite) {
      this.smokeMat = new THREE.ShaderMaterial({
        uniforms: { ...this.u, map: { value: G.sprite }, scale: { value: 400 }, fogD: { value: 0.03 } }, transparent: true, depthWrite: false,
        vertexShader: `attribute vec3 seed; uniform float uT, scale, uWake, uDis; varying float vA; varying float vD; void main(){ float l = fract(uT*(0.05+seed.x*0.06)*(1.0+uWake*4.0) + seed.y); vec3 p = position*(1.0+l*0.8); p.y = 0.05 + l*(0.35+seed.z*0.5 + uDis*1.8); p.x += sin(uT*0.4+seed.z*20.0)*0.08*l; p.z -= uWake*l*0.9; vA = sin(l*3.14159)*(0.32 + uDis*0.35); vec4 mv = modelViewMatrix*vec4(p,1.0); vD = -mv.z; gl_PointSize = scale*(0.16+seed.x*0.26+uDis*0.2)/-mv.z; gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform sampler2D map; uniform float fogD; varying float vA, vD; void main(){ float a = texture2D(map, gl_PointCoord).a*vA; a *= exp(-vD*vD*fogD*fogD); gl_FragColor = vec4(vec3(0.006,0.007,0.009), a); }`,
      });
      this.smoke = new THREE.Points(G.smoke, this.smokeMat); this.smoke.frustumCulled = false; this.smoke.renderOrder = 4; root.add(this.smoke);
    }
    this.open = 0; this.armUp = 0; this.pose(0, 0);
  }
  // hem fraying, dissolve, and a thin cold rim so it separates from the dark
  fray(m, hem) {
    const u = this.u;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; uniform float uT, uWake;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLP = position; ${hem ? 'float sw = max(0.0, 1.0 - position.y/1.5); float tt = floor(uT*12.0)/12.0; transformed.x += sin(tt*9.0 + position.y*5.0)*0.06*sw*uWake; transformed.z -= (0.45*sw*sw + sin(tt*13.0+position.x*9.0)*0.05*sw)*uWake;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLP; uniform float uT, uDis;\n${NOISE}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float fn = vn3(vLP*vec3(17.0,5.0,17.0) + vec3(0.0,-uT*0.12,0.0))*0.6 + vn3(vLP*41.0)*0.4;
          ${hem ? 'if (fn < 0.80*smoothstep(0.62, 0.0, vLP.y)) discard;' : ''}
          if (uDis > 0.001 && fn < uDis*1.08) discard;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          ${hem ? `{ // wet cloth: long vertical creases plus a coarse weave
            vec3 q = vLP*vec3(26.0, 2.6, 26.0) + vec3(0.0, 0.0, vLP.y*3.0); float e = 0.35, c0 = vn3(q) + 0.5*vn3(q*2.3);
            float cx = vn3(q + vec3(e,0.,0.)) + 0.5*vn3((q + vec3(e,0.,0.))*2.3) - c0, cz = vn3(q + vec3(0.,0.,e)) + 0.5*vn3((q + vec3(0.,0.,e))*2.3) - c0;
            float wv = vn3(vLP*210.0) - 0.5; normal = normalize(normal - (viewMatrix*vec4(cx + wv*0.12, wv*0.1, cz, 0.0)).xyz*1.7); }` : ''}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          ${hem ? 'diffuseColor.rgb *= 0.35 + 1.1*vn3(vLP*vec3(9.0,1.6,9.0) + 4.0);' : ''}`)
        .replace('#include <opaque_fragment>', `float rim = pow(max(0.0, 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)))), 3.0); outgoingLight += vec3(0.05,0.06,0.075)*rim*${hem ? '0.35' : '0.2'};\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `fray${hem ? 1 : 0}`;
    return m;
  }
  // wake 0..1 raises the arms and opens the jaw; dis 0..1 dissolves it to smoke
  pose(wake, dis, t = 0) {
    this.u.uWake.value = wake; this.u.uDis.value = dis; this.u.uT.value = t;
    const q = Math.floor(t * 12) / 12, j = wake * 0.09;
    this.lean.rotation.x = 0.34 * wake;
    this.lean.rotation.z = Math.sin(q * 31) * j * 0.6;
    this.arms.forEach((a, k) => { const s = k ? 1 : -1; a.rotation.set(-1.42 * wake + Math.sin(q * 23 + k * 2) * j * 2, 0, s * (0.05 + 0.2 * wake) + Math.sin(q * 17 + k) * j); });
    this.head.rotation.set(-0.3 * wake + Math.sin(q * 41) * j, 0, Math.sin(q * 27) * j * 2.4 * (wake > 0.5 ? 1 : 0));
    // the face opens, and the rest of it comes out
    const o = Math.max(0, Math.min(1, (wake - 0.25) / 0.6)), e = o * o * (3 - 2 * o); this.doors.forEach((d, k) => { const s = k ? 1 : -1; d.rotation.set(0, s * (1.75 * e + 0.05 * Math.sin(q * 33 + k) * e), s * 0.16 * e); }); this.mouth.visible = wake < 0.3; this.mouth.scale.set(0.012, 0.003 + 0.02 * wake, 0.02); this.inner.visible = wake > 0.02; this.inner.scale.setScalar(0.9 + 0.32 * e);
    this.head.position.set(Math.sin(q * 19) * 0.05 * e, 2.2 + 0.1 * e, 0.085 + 0.44 * e); this.neck.visible = e > 0.01; if (this.neck.visible) { const n = this.neck, h = this.head.position; n.position.set(0, 2.06, -0.02); n.scale.set(1, 1, 1); n.rotation.set(-Math.atan2(h.y - n.position.y - 0.03, h.z - n.position.z), Math.atan2(h.x, h.z), 0, 'YXZ'); n.scale.z = n.position.distanceTo(h) * 0.98; }
    this.more.forEach((a, k) => { const s = k ? 1 : -1; a.visible = wake > 0.12; a.rotation.set(-1.15 * e + Math.sin(q * 29 + k * 3) * 0.22 * e, s * 0.1, s * (0.08 + 0.5 * e + 0.2 * Math.sin(q * 11 + k * 2) * e)); });
    const solid = dis < 0.3; for (const a of this.arms) a.visible = solid; if (!solid) { this.inner.visible = this.neck.visible = false; for (const a of this.more) a.visible = false; }
    if (this.smoke) this.smoke.visible = dis < 0.98;
  }
  eyesGlow(k) { this.eyeMat.color.setRGB(0.55 + k * 5, 0.58 + k * 4.4, 0.56 + k * 3.6); for (const e of this.eyes) e.scale.setScalar(0.0062 * (1 + k * 0.55)); }
}
