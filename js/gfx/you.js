// You. Somebody who got out of bed to see what the noise was: a big old green coat over a T-shirt, bare hands, a plaster on one finger.
// Every hand in the game is grown here from the same bones, so the hand on the torch, on the gun, on the knife and on the floor is the same
// hand. What the place has done to it so far is a handful of numbers (WEAR), and they only ever go one way.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skin, smin, smax, cap, ell, vn } from './rig.js';

const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dist = (a, b) => len(sub(a, b));

// ------------------------------------------------------------------ what has happened to you, level by level
export const YOU = { uDirt: { value: 0.25 }, uWet: { value: 0 }, uBlood: { value: 0 }, uPale: { value: 0 }, uBlack: { value: 0 }, uBand: { value: 0 }, uPlas: { value: 1 }, uTear: { value: 0 }, shake: 0, base: null };
//        dirt  wet   blood pale  black band plaster tear shake
const WEAR = {
  1: [0.22, 0, 0, 0, 0, 0, 1, 0, 0],               // out of bed
  2: [0.34, 0.95, 0, 0.12, 0, 0, 1, 0.04, 0],      // the rain
  3: [0.3, 1, 0, 0.3, 0, 0, 1, 0.08, 0.05],        // the pool
  4: [0.5, 0.35, 0.05, 0.35, 0, 0, 1, 0.3, 0.05],  // something got hold of the cuff
  5: [0.35, 1, 0.05, 0.85, 0, 0, 0, 0.36, 0.12],   // too long in the water
  6: [0.55, 0.3, 0.42, 0.45, 0, 1, 0, 0.42, 0.12], // the first one you had to shoot
  7: [0.75, 0.35, 0.7, 0.4, 0, 1, 0, 0.5, 0.18],
  8: [0.6, 0.25, 0.55, 0.75, 0.05, 1, 0, 0.72, 0.55], // the cold
  9: [0.7, 0.15, 0.62, 0.6, 0.16, 1, 0, 0.82, 0.7],
  10: [0.6, 0.2, 0.66, 0.6, 0.72, 0, 0, 1, 0.85],  // whose hands are those
};
export function wear(no) { const w = (YOU.base = WEAR[no] || WEAR[clamp(Math.round(no), 1, 10)]); ['uDirt', 'uWet', 'uBlood', 'uPale', 'uBlack', 'uBand', 'uPlas', 'uTear'].forEach((k, i) => { YOU[k].value = w[i]; }); YOU.shake = w[8]; return w; }
export const wearOf = (no) => WEAR[no] || WEAR[1];
// losing hearts shows on you straight away
export const hurt = (k) => { if (YOU.base) YOU.uBlood.value += (Math.min(1, YOU.base[2] + 0.45 * k) - YOU.uBlood.value) * 0.05; };
// cold, or fright: [pitch, yaw, roll] to add to whatever is holding something
export const tremble = (t, out = [0, 0, 0], k = YOU.shake) => { out[0] = k * (0.0042 * Math.sin(t * 41) + 0.0032 * Math.sin(t * 67 + 1)); out[1] = k * (0.0036 * Math.sin(t * 47 + 2) + 0.003 * Math.sin(t * 73)); out[2] = k * 0.006 * Math.sin(t * 38 + 4); return out; };

// ------------------------------------------------------------------ how it is drawn
const NOISE = 'float yh(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x+p.y)*p.z); } float yn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(yh(i),yh(i+vec3(1,0,0)),f.x),mix(yh(i+vec3(0,1,0)),yh(i+vec3(1,1,0)),f.x),f.y),mix(mix(yh(i+vec3(0,0,1)),yh(i+vec3(1,0,1)),f.x),mix(yh(i+vec3(0,1,1)),yh(i+vec3(1,1,1)),f.x),f.y),f.z); }';
const HEAD = `varying vec3 vYP; varying vec4 vYA, vYB; uniform float uDirt, uWet, uBlood, uPale, uBlack, uBand, uPlas, uTear; float yR = 0.6, yB = 0.0; ${NOISE}`;
const BUMP = (k) => `#include <normal_fragment_maps>
  { float ds = length(vViewPosition); if (ds < 3.0) { vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), r1 = cross(Y, normal), r2 = cross(normal, X); float dt = dot(X, r1); vec3 g = sign(dt)*(dFdx(yB)*r1 + dFdy(yB)*r2); normal = normalize(abs(dt)*normal - g*${k}); } }`;
const VERT = (s, push) => { Object.assign(s.uniforms, Object.fromEntries(Object.entries(YOU).filter(([k]) => k[0] === 'u' && k[1] === k[1].toUpperCase()))); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ya, yb; varying vec3 vYP; varying vec4 vYA, vYB; uniform float uBand, uPlas;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvYP = position; vYA = ya; vYB = yb; ${push}`); };
// skin. ya: knuckle, along (-1 elbow, 0 wrist, 0.5 knuckles, 1 fingertip), crease, plaster · yb: nail, back of the hand, u, v
const SKIN = (s) => {
  VERT(s, 'transformed += normal*(0.0011*uBand*smoothstep(-0.1, -0.05, ya.y)*smoothstep(0.45, 0.4, ya.y)*(1.0 - yb.x) + 0.0009*uPlas*ya.w);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 P = vYP; float kn = vYA.x, al = vYA.y, cr = vYA.z, nail = vYB.x, bk = vYB.y, n1 = yn(P*62.0), n2 = yn(P*175.0 + 7.0), n3 = yn(P*900.0), low = yn(P*24.0 + 3.0), tip = smoothstep(0.72, 1.0, al);
    // blood under it: warm at the knuckles and the tips, sallow over the bones, green-blue along the veins
    vec3 c = mix(vec3(0.43, 0.235, 0.155), vec3(0.56, 0.335, 0.235), low*0.6 + n1*0.4); c = mix(c, vec3(0.50, 0.165, 0.115), clamp(kn*0.62 + tip*0.42 + (1.0 - bk)*0.18*smoothstep(0.0, 0.5, al), 0.0, 0.85)*(0.7 + 0.5*n1));
    float vq = abs(yn(vec3(P.x*52.0, P.y*52.0, P.z*19.0) + low*1.6) - 0.5), vein = smoothstep(0.075, 0.0, vq)*bk*smoothstep(0.62, 0.3, al)*(1.0 - kn*0.5); c = mix(c, vec3(0.235, 0.215, 0.20), vein*0.42);
    c *= 1.0 - 0.42*cr*(0.6 + 0.6*n2); c *= 0.9 + 0.2*n3; c = mix(c, c*vec3(1.16, 0.9, 0.82), smoothstep(0.5, 0.72, n2)*0.35);
    // cold and wet: the colour goes out of it and the tips wrinkle
    vec3 pc = mix(vec3(0.42, 0.37, 0.335), vec3(0.52, 0.485, 0.44), low); pc = mix(pc, vec3(0.27, 0.185, 0.225), clamp(kn*0.7 + tip*0.28, 0.0, 0.8)); pc = mix(pc, vec3(0.17, 0.19, 0.25), vein*0.6); c = mix(c, pc, uPale*0.74);
    float pr = uPale*smoothstep(0.66, 0.95, al)*(1.0 - nail), wr = sin(P.x*1500.0 + 5.0*sin(P.z*420.0 + n1*5.0) + P.y*900.0)*pr; c *= 1.0 - 0.16*pr*smoothstep(0.0, 1.0, -wr);
    yB = n2*0.35 + n3*0.22 + vein*0.55 - cr*0.8 + smoothstep(0.3, 0.8, kn)*0.5*sin(al*250.0 + n1*7.0 + low*4.0) + wr*0.55; yR = mix(0.5, 0.4, n1);
    if (nail > 0.5) { float u = vYB.z, v = vYB.w, e = smoothstep(0.80, 0.86, v), lun = smoothstep(0.26, 0.16, v + u*u*0.12), ed = smoothstep(0.72, 1.0, abs(u)); c = mix(vec3(0.56, 0.27, 0.205), vec3(0.62, 0.43, 0.35), v*0.5 + lun*0.6); c = mix(c, vec3(0.50, 0.44, 0.34), e); c = mix(c, vec3(0.36, 0.33, 0.37), uPale*0.6); c = mix(c, vec3(0.03, 0.02, 0.013), clamp((0.35 + uDirt)*(e*smoothstep(1.02, 0.86, v)*1.5 + ed*0.7), 0.0, 0.95)); c *= 0.92 + 0.16*yn(vec3(u*26.0, v*2.0, 3.0)); yB = 0.4*yn(vec3(u*20.0, v*2.0, 5.0)); yR = 0.3; }
    // dirt sits in the creases first
    float dm = smoothstep(0.62 - 0.32*uDirt, 0.98 - 0.32*uDirt, n1*0.42 + n2*0.3 + low*0.22 + cr*0.38 + kn*0.10 + tip*0.10)*(1.0 - nail); c = mix(c, vec3(0.052, 0.035, 0.022)*(0.7 + 0.6*n3), dm*min(1.0, 0.5 + uDirt)*0.86); yR += dm*0.28;
    yR = mix(yR, 0.2 + 0.16*n2, uWet*0.78); c *= 1.0 - 0.2*uWet;
    // the plaster you put on yesterday
    float pl = uPlas*smoothstep(0.35, 0.6, vYA.w); if (pl > 0.0) { vec3 q = P*1000.0; float ho = smoothstep(0.55, 0.3, length(fract(vec2(q.x + q.y, q.z)*0.62) - 0.5)*2.2); vec3 pc2 = vec3(0.50, 0.295, 0.175)*(0.8 + 0.3*n1); pc2 = mix(pc2, vec3(0.13, 0.075, 0.045), ho*0.5 + 0.5*uDirt*n1); pc2 = mix(pc2, vec3(0.16, 0.10, 0.07), smoothstep(0.8, 0.45, vYA.w)*0.8); c = mix(c, pc2, pl); yB = mix(yB, -ho*0.7, pl); yR = mix(yR, 0.72, pl); }
    // the bandage: round and round, badly
    float be = al + (low - 0.5)*0.06, ba = uBand*smoothstep(-0.10, -0.07, be)*smoothstep(0.44, 0.415, be)*(1.0 - nail); if (ba > 0.0) { float wq = fract((al*1.0 + P.x*2.6 - P.y*1.5)*11.0 + low*0.7), lap = smoothstep(0.0, 0.13, wq)*smoothstep(1.0, 0.8, wq), wx = (P.x + P.y)*3600.0, wz = (P.z - P.y)*3600.0, we = sin(wx)*sin(wz)*smoothstep(2.0, 0.6, fwidth(wx) + fwidth(wz)); vec3 g = vec3(0.43, 0.375, 0.285)*(0.62 + 0.42*lap + 0.1*we); g = mix(g, vec3(0.20, 0.145, 0.09), clamp(uDirt*0.9*n1 + (1.0 - lap)*0.35, 0.0, 0.8)); float so = smoothstep(0.42, 0.7, low*0.7 + n1*0.36 + uBlood*0.12); g = mix(g, mix(vec3(0.12, 0.026, 0.013), vec3(0.05, 0.003, 0.002), so), so*0.95); g = mix(g, vec3(0.24, 0.12, 0.06), smoothstep(0.3, 0.44, low*0.7 + n1*0.36 + uBlood*0.12)*(1.0 - so)*0.6); c = mix(c, g, ba); yB = mix(yB, lap*1.6 + we*0.22 + n2*0.3, ba); yR = mix(yR, mix(0.95, 0.42, so), ba); }
    // not all of it yours
    vec3 bp = P*vec3(44.0, 44.0, 17.0) + 40.0 + (vec3(n1, n2, low) - 0.5)*1.5; float bq = yn(bp)*0.56 + yn(P*vec3(150.0, 150.0, 40.0) + 11.0)*0.2 + n3*0.12 + cr*0.14 + smoothstep(0.35, -0.4, al)*0.12, bt = 0.84 - 0.5*uBlood, on = step(0.02, uBlood)*(1.0 - ba*0.9), thin = smoothstep(bt - 0.13, bt + 0.05, bq)*on, thick = smoothstep(bt + 0.02, bt + 0.16, bq)*on; c *= mix(vec3(1.0), vec3(0.42, 0.075, 0.05), thin*(0.75 + 0.25*n3)); c = mix(c, vec3(0.045, 0.0025, 0.002)*(0.7 + 0.7*n2), thick*0.9); yR = mix(yR, 0.46, thin*0.6); yR = mix(yR, 0.16 + 0.2*n2, thick); yB = mix(yB, yB*0.4 + 0.7, thick);
    // and at the end it starts at the fingertips, and goes up the veins ahead of itself
    float fr = 1.18 - 1.45*uBlack, bl = smoothstep(fr, fr + 0.24, al + (n1 - 0.5)*0.2 + (low - 0.5)*0.24)*step(0.01, uBlack), vv = smoothstep(0.05, 0.0, vq)*smoothstep(fr - 0.42, fr - 0.02, al + (low - 0.5)*0.2)*step(0.01, uBlack); c = mix(c, vec3(0.055, 0.02, 0.03), smoothstep(fr - 0.2, fr + 0.1, al)*step(0.01, uBlack)*0.7); c = mix(c, vec3(0.007, 0.006, 0.0075), max(bl, vv*0.9)); yR = mix(yR, 0.17 + 0.22*n2, max(bl, vv*0.6)); yB += vv*0.5;
    diffuseColor.rgb = c;
  }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(yR, 0.08, 1.0);').replace('#include <normal_fragment_maps>', BUMP('0.00042'))
    // light gets a little way into skin, and comes out red
    .replace('#include <opaque_fragment>', '{ float rm = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight += reflectedLight.directDiffuse*vec3(0.5, 0.09, 0.05)*rm*(1.0 - uBlack*0.8)*(1.0 - uPale*0.5); }\n#include <opaque_fragment>');
};
// the coat. ya: fold (0 in the crease, 1 on the ridge), along (0 at the cuff), seam, kind (0 outside, 1 lining) · yb: angle round the arm
const COAT = (s) => {
  VERT(s, '');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 P = vYP; float fo = vYA.x, al = vYA.y, se = vYA.z, li = step(0.5, vYA.w), n1 = yn(P*36.0), n2 = yn(P*120.0 + 5.0), n3 = yn(P*620.0), low = yn(P*13.0 + 9.0), A = vYB.x, tx = (al*0.9 + A*0.055)*2600.0, tw = sin(tx)*smoothstep(2.2, 0.7, fwidth(tx));
    // torn from the cuff up. The stuffing comes out of the edges
    float te = uTear*uTear*(0.62*smoothstep(0.55, 0.0, al) + 0.16) + uTear*0.05*smoothstep(0.06, 0.0, al), tq = yn(vec3(cos(A)*2.3, sin(A)*2.3, al*15.0) + 3.0)*0.6 + yn(vec3(cos(A)*7.0, sin(A)*7.0, al*42.0))*0.3 + n2*0.1, hole = tq - 1.02 + te*1.2 + smoothstep(0.03*uTear, 0.0, al)*uTear*0.4; if (hole > 0.0 && se < 0.95) discard; float ed = smoothstep(-0.055, -0.006, hole)*step(0.02, uTear);
    vec3 c = mix(vec3(0.038, 0.060, 0.032), vec3(0.062, 0.082, 0.042), low); c = mix(c, vec3(0.085, 0.078, 0.036), smoothstep(0.45, 0.8, n1)*0.5); c = mix(c, vec3(0.020, 0.035, 0.030), smoothstep(0.5, 0.0, fo)*0.75); c = mix(c, vec3(0.135, 0.135, 0.082), smoothstep(0.62, 1.0, fo)*(0.35 + 0.65*n2)*0.75); c *= 0.86 + 0.16*tw + 0.24*(n3 - 0.5);
    float st = se*step(se, 0.94); c = mix(c, c*0.45, smoothstep(0.35, 0.7, st)); c = mix(c, vec3(0.17, 0.155, 0.09), smoothstep(0.72, 0.8, st)*smoothstep(-0.2, 0.3, sin(al*900.0 + A*60.0)));
    if (se > 0.95) { c = vec3(0.035, 0.022, 0.014)*(0.7 + 0.7*n2); yR = 0.35; } else yR = 0.86;
    if (li > 0.5) { c = mix(vec3(0.27, 0.085, 0.022), vec3(0.36, 0.14, 0.04), low)*(0.55 + 0.5*smoothstep(0.0, 0.16, al)); c *= 0.8 + 0.3*sin(al*340.0)*sin(A*9.0); c = mix(c, vec3(0.05, 0.03, 0.015), smoothstep(0.4, 0.8, n1)*0.7); }
    c = mix(c, mix(vec3(0.40, 0.35, 0.25), vec3(0.15, 0.115, 0.07), n2)*(0.6 + 0.6*n3), ed*0.88);
    float mud = smoothstep(0.72 - 0.35*uDirt, 0.95 - 0.35*uDirt, n1*0.5 + low*0.35 + n2*0.2 + smoothstep(0.3, 0.0, al)*0.16); c = mix(c, vec3(0.060, 0.042, 0.026)*(0.7 + 0.6*n2), mud*uDirt*0.95);
    float wet = uWet*smoothstep(1.35, 0.2, al + (low - 0.5)*0.7); c *= 1.0 - 0.58*wet; yR = mix(yR, 0.26 + 0.3*n2, wet*0.85);
    float bq = yn(P*vec3(26.0, 26.0, 13.0) + 60.0)*0.6 + n2*0.16 + low*0.16 + smoothstep(0.5, 0.0, al)*0.2, bm = smoothstep(0.98 - 0.55*uBlood, 1.05 - 0.55*uBlood, bq)*step(0.02, uBlood), bo = smoothstep(0.86 - 0.55*uBlood, 0.98 - 0.55*uBlood, bq)*step(0.02, uBlood); c = mix(c, vec3(0.055, 0.018, 0.010), bo*0.6); c = mix(c, vec3(0.062, 0.004, 0.003), bm*0.92); yR = mix(yR, 0.3 + 0.25*n2, bm);
    yB = fo*0.4 + tw*0.16 + n3*0.5 + n2*0.5 - smoothstep(0.4, 0.75, st)*1.2 + ed*1.5; diffuseColor.rgb = c;
  }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(yR, 0.1, 1.0);').replace('#include <normal_fragment_maps>', BUMP('0.0006'))
    .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb*(0.02 + reflectedLight.directDiffuse*2.0)*pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);\n#include <opaque_fragment>');
};
const make = (key, fn, o) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 0.6, ...o }); m.onBeforeCompile = fn; m.customProgramCacheKey = () => 'you-' + key; m.userData.litePatch = ['you-' + key, fn]; m.userData.you = fn; return m; };
export const youMats = () => ({ skin: make('skin', SKIN), coat: make('coat', COAT, { envMapIntensity: 0.35 }) });

// ------------------------------------------------------------------ a hand, from its bones
// f: four fingers and th: a thumb, each { p: joints from the knuckle to the tip, r: how thick at each } · w: where the four bones of the palm
// start · e: lumps of palm [middle, size] · arm: the wrist and on up · cut(x, y, z): how far outside the thing being held · up: which way the back faces
export function handGeo({ f, th, w, e = [], arm, rw = [0.0255, 0.03], cut = null, up = [0, 1, 0], h = 0.0033 }) {
  const all = [...f, th], L = all.map((q) => { const s = [0]; for (let i = 1; i < q.p.length; i++) s.push(s[i - 1] + dist(q.p[i], q.p[i - 1])); return s; });
  // a ball round each finger: nowhere near it, there is no need to know exactly how far
  for (const q of all) { q.c = q.p.reduce((a, b) => add(a, b, 1 / q.p.length), [0, 0, 0]); q.b = Math.max(...q.p.map((b, i) => dist(b, q.c) + q.r[i])); }
  const chain = (q, x, y, z) => { const far = Math.hypot(x - q.c[0], y - q.c[1], z - q.c[2]) - q.b; if (far > 0.02) return far; let d = 9; for (let i = 0; i + 1 < q.p.length; i++) d = Math.min(d, cap(x, y, z, q.p[i], q.p[i + 1], q.r[i], q.r[i + 1])); for (let i = 1; i + 1 < q.p.length; i++) d = smin(d, Math.hypot(x - q.p[i][0], y - q.p[i][1], z - q.p[i][2]) - q.r[i] * 1.07, 0.003); return d; };
  const palm = (x, y, z) => { let d = 9; for (const [c, r] of e) d = smin(d, ell(x, y, z, c, r), 0.012); f.forEach((q, i) => { d = smin(d, cap(x, y, z, w[i], q.p[0], 0.0122, q.r[0] * 1.12), 0.01); }); for (let i = 0; i + 1 < arm.length; i++) d = smin(d, cap(x, y, z, arm[i], arm[i + 1], mix(rw[0], rw[1], i / (arm.length - 1)), mix(rw[0], rw[1], (i + 1) / (arm.length - 1))), 0.016); return d; };
  const sdf = (x, y, z) => { let d = palm(x, y, z), k = 9; for (const q of f) k = Math.min(k, chain(q, x, y, z)); d = smin(d, k, 0.0055); d = smin(d, chain(th, x, y, z), 0.01); return cut ? smax(d, -cut(x, y, z), 0.0016) : d; };
  // how far along a run of points a spot is, and how far from it
  const O = { s: 0, d: 0 }, along = (P, S, x, y, z) => { O.d = 9; for (let k = 0; k + 1 < P.length; k++) { const a = P[k], b = P[k + 1], vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], qx = x - a[0], qy = y - a[1], qz = z - a[2], t = clamp((qx * vx + qy * vy + qz * vz) / (vx * vx + vy * vy + vz * vz)), d = Math.hypot(qx - vx * t, qy - vy * t, qz - vz * t); if (d < O.d) { O.d = d; O.s = S[k] + (S[k + 1] - S[k]) * t; } } return O.s; }, AS = [0]; for (let i = 1; i < arm.length; i++) AS.push(AS[i - 1] + dist(arm[i], arm[i - 1]));
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of [...all.flatMap((q) => q.p), ...w, ...arm]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - 0.036); hi[i] = Math.max(hi[i], p[i] + 0.036); } const g = skin(sdf, lo, hi, h), p = g.attributes.position, n = g.attributes.normal, N = p.count, ya = new Float32Array(N * 4), yb = new Float32Array(N * 4);
  // which way is the back of each joint: the outside of the bend
  const J = []; all.forEach((q, i) => { const from = i < 4 ? w[i] : arm[0]; for (let k = 0; k + 1 < q.p.length; k++) { const a = norm(sub(q.p[k], k ? q.p[k - 1] : from)), b = norm(sub(q.p[k + 1], q.p[k])); let o = sub(a, b); if (len(o) < 0.25) o = add(up, a, -dot(up, a)); J.push({ at: q.p[k], o: norm(o), r: q.r[k] * (k ? 1.25 : 1.5), i, k }); } });
  const back = norm(up), mid = f.reduce((a, q) => add(a, q.p[0], 0.25), [0, 0, 0]), wm = w.reduce((a, q) => add(a, q, 0.25), [0, 0, 0]), ax = sub(mid, wm), al2 = dot(ax, ax);
  for (let i = 0; i < N; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nn = [n.getX(i), n.getY(i), n.getZ(i)]; let kn = 0, cr = 0; for (const j of J) { const d = Math.hypot(x - j.at[0], y - j.at[1], z - j.at[2]) / j.r; if (d > 2.2) continue; const a = Math.exp(-d * d * 1.1), q = dot(nn, j.o); kn = Math.max(kn, a * ss(0.05, 0.75, q)); cr = Math.max(cr, a * ss(0.2, 0.8, -q) * 0.9); }
    let bd = 9, bi = 0; all.forEach((q, k) => { const d = chain(q, x, y, z); if (d < bd) { bd = d; bi = k; } }); const pd = palm(x, y, z); let al, pl = 0;
    { const q = all[bi], s = L[bi], T = s[s.length - 1], bs = along(q.p, s, x, y, z); const fa = (bi < 4 ? 0.5 : 0.32) + (bi < 4 ? 0.5 : 0.68) * (bs / T); if (bi === 1) { const a = s[Math.max(1, s.length - 3)], c = s[s.length - 2]; pl = ss(-0.0, 0.0025, bs - a - 0.0035) * ss(0.0, 0.0025, c - 0.002 - bs) * ss(0.004, 0, bd - pd > 0 ? 9 : 0); }
      let pa = clamp(dot(sub([x, y, z], wm), ax) / al2, 0, 1) * 0.5; { const best = along(arm, AS, x, y, z); pa -= clamp(best / 0.26) * ss(0.02, -0.0, pa - 0.02); if (pa < 0.0 && best > 0.004) pa = -clamp(best / 0.26); } al = mix(pa, fa, ss(-0.004, 0.004, pd - bd)); }
    ya.set([kn, al, cr, pl], i * 4); yb.set([0, ss(-0.25, 0.45, dot(nn, back)), 0, 0], i * 4);
  }
  g.setAttribute('ya', new THREE.BufferAttribute(ya, 4)); g.setAttribute('yb', new THREE.BufferAttribute(yb, 4));
  // nails: a bent plate on the back of each tip, a little longer than it should be
  const nails = all.map((q, i) => {
    const m = q.p.length, T = q.p[m - 1], t = norm(sub(T, q.p[m - 2])), r = q.r[m - 1] * (i === 4 ? 1.02 : 1), j = J.filter((a) => a.i === i).at(-1); let o = add(j.o, t, -dot(j.o, t)); if (len(o) < 0.2) o = add(up, t, -dot(up, t)); o = norm(o); const b = cross(t, o), U = 10, W = 9, pos = [], nor = [], A = [], B = [], ix = [];
    for (let v = 0; v <= W; v++) for (let u = 0; u <= U; u++) { const V = v / W, X = (u / U) * 2 - 1, hw = V < 0.22 ? Math.sqrt(1 - (1 - V / 0.22) ** 2 * 0.86) : V > 0.8 ? Math.sqrt(1 - ((V - 0.8) / 0.2) ** 2 * 0.62) : 1, a = X * 0.92 * hw, ax2 = r * (-1.0 + 1.86 * V), R = (ax2 <= 0 ? r * 1.05 + (q.r[m - 2] - r) * clamp(-ax2 / dist(T, q.p[m - 2])) : r * 1.05 - (0.34 * ax2 * ax2) / r) + (V < 0.1 ? -r * 0.05 : 0), c = Math.cos(a), s = Math.sin(a), P = add(add(T, t, ax2), add([o[0] * c * R, o[1] * c * R, o[2] * c * R], b, s * R * 0.96)); pos.push(...P); nor.push(...norm(add([o[0] * c, o[1] * c, o[2] * c], b, s))); A.push(0, 1, 0, 0); B.push(1, 1, X, V); if (v < W && u < U) { const k = v * (U + 1) + u; ix.push(k, k + 1, k + U + 2, k, k + U + 2, k + U + 1); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('ya', new THREE.Float32BufferAttribute(A, 4)); G.setAttribute('yb', new THREE.Float32BufferAttribute(B, 4)); G.setIndex(ix); return G;
  });
  return mergeGeometries([g, ...nails]);
}
// ------------------------------------------------------------------ a sleeve along some points, cuff first
export function sleeveGeo(pts, { r0 = 0.047, r1 = 0.062, h = 0.0052, seed = 1, strap = true } = {}) {
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + dist(pts[i], pts[i - 1])); const T = S.at(-1), d0 = norm(sub(pts[1], pts[0])), a0 = norm(cross(d0, [0.31, 0.9, 0.2])), b0 = cross(d0, a0), Q = { d: 0, s: 0, a: 0 };
  const at = (x, y, z) => { let m = 9; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], v = sub(pts[i + 1], a), l2 = dot(v, v), q = [x - a[0], y - a[1], z - a[2]], t0 = dot(q, v) / l2, t = i === 0 && t0 < 0 ? t0 : clamp(t0), d = Math.hypot(q[0] - v[0] * t, q[1] - v[1] * t, q[2] - v[2] * t); if (d < m) { m = d; Q.s = S[i] + (S[i + 1] - S[i]) * t; Q.d = d; const o = sub([x, y, z], add(a, v, t)); Q.a = Math.atan2(dot(o, b0), dot(o, a0)); } } return Q; };
  // rings where it bunches, long soft dents, and a hem that sits proud
  const fold = (s, a) => { const k = ss(0.02, 0.12, s), b = Math.sin(s * 86 + 1.9 * Math.sin(a * 2 + s * 16 + seed) + seed), c = Math.sin(s * 41 + a * 3 + 2 * Math.sin(a + seed)); return k * (0.0048 * b * (0.45 + 0.55 * Math.sin(a + 1 + seed)) + 0.0038 * c) - 0.0016 * (1 - k) * Math.sin(a * 5 + seed); }, rad = (s, a) => mix(r0, r1, ss(0, T, s)) + fold(s, a) + 0.0021 * ss(0.021, 0.0185, s) + (strap ? 0.0024 * ss(0.044, 0.046, s) * ss(0.068, 0.066, s) : 0);
  const sdf = (x, y, z) => { at(x, y, z); const { d, s, a } = Q, R = rad(s, a); return Math.max(d - R, -s, R - 0.0092 - d - ss(0.13, 0.15, s) * 9) * 0.82; };
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r1 * 1.3); hi[i] = Math.max(hi[i], p[i] + r1 * 1.3); } const g = skin(sdf, lo, hi, h), p = g.attributes.position, n = p.count, ya = new Float32Array(n * 4), yb = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const { d, s, a } = at(p.getX(i), p.getY(i), p.getZ(i)), R = rad(s, a), seam = Math.max(0.78 * Math.exp(-(((s - 0.0205) / 0.0016) ** 2)), strap ? 0.76 * Math.max(Math.exp(-(((s - 0.0445) / 0.0014) ** 2)), Math.exp(-(((s - 0.0675) / 0.0014) ** 2))) : 0, 0.7 * Math.exp(-(((Math.abs(a) - PI) / 0.03) ** 2))); ya.set([clamp(0.5 + fold(s, a) / 0.012), s / T, seam, d < R - 0.0052 ? 1 : 0], i * 4); yb.set([a, 0, 0, 0], i * 4); }
  g.setAttribute('ya', new THREE.BufferAttribute(ya, 4)); g.setAttribute('yb', new THREE.BufferAttribute(yb, 4)); if (!strap) return g;
  const bt = new THREE.CylinderGeometry(0.0072, 0.0068, 0.0034, 18, 1), q = new THREE.Quaternion(), ang = 0.6, o = add([a0[0] * Math.cos(ang), a0[1] * Math.cos(ang), a0[2] * Math.cos(ang)], b0, Math.sin(ang)), c = add(add(pts[0], d0, 0.056), o, rad(0.056, ang) + 0.0012); bt.applyQuaternion(q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...o))); bt.translate(...c); bt.deleteAttribute('uv'); const m = bt.attributes.position.count; bt.setAttribute('ya', new THREE.BufferAttribute(new Float32Array(m * 4).map((_, i) => (i % 4 === 2 ? 1 : i % 4 === 1 ? 0.3 : 0.5)), 4)); bt.setAttribute('yb', new THREE.BufferAttribute(new Float32Array(m * 4), 4)); return mergeGeometries([g, bt]);
}

// ------------------------------------------------------------------ the ways it gets held
// where the sleeve starts (it is too big: most of the wrist is inside it) and where it goes, for a pose
export const armPath = (P, end, k = 0.4) => [P.arm[0].map((v, i) => mix(v, P.arm[1][i], k)), ...P.arm.slice(1), end];
const R4 = (k = 1) => [0.0101, 0.0093, 0.0083, 0.0071].map((r) => r * k);
export const POSE = {
  // round a barrel along z, thumb on the switch
  torch: () => { const pol = (a, r, z) => [Math.cos(a) * r, -Math.sin(a) * r, z], f = [0, 1, 2, 3].map((i) => { const z = -0.034 + i * 0.0205, k = i === 3 ? 0.9 : 1, d = i === 3 ? -0.22 : i === 0 ? -0.06 : 0; return { p: [pol(0.72, 0.0365, z + 0.006), pol(2.0 + d * 0.5, 0.0325, z - 0.002), pol(3.0 + d, 0.0282, z), pol(3.86 + d, 0.0268, z + 0.002)], r: R4(k) }; }); return { f, th: { p: [[0.034, 0.014, 0.036], [0.0265, 0.0295, 0.008], [0.0135, 0.0325, -0.019], [0.003, 0.0312, -0.037]], r: [0.0135, 0.0115, 0.0105, 0.0087] }, w: [[0.042, 0.006, 0.046], [0.0445, 0.0, 0.052], [0.0445, -0.008, 0.056], [0.0425, -0.016, 0.058]], e: [[[0.0335, -0.004, 0.018], [0.0125, 0.026, 0.036]], [[0.034, 0.012, 0.034], [0.0135, 0.0155, 0.026]]], arm: [[0.043, -0.006, 0.066], [0.056, -0.036, 0.125], [0.08, -0.088, 0.225], [0.104, -0.135, 0.315]], cut: (x, y, z) => Math.hypot(x, y) - 0.0183, up: [0.92, 0.2, 0.3] }; },
  // round a grip hanging below the origin, first finger on the trigger
  grip: () => { const f = [{ p: [[0.026, -0.005, 0.037], [0.0248, -0.003, 0.004], [0.0125, -0.0122, -0.0172], [-0.0045, -0.0145, -0.0165]], r: [0.0102, 0.0092, 0.0082, 0.007] }]; for (let i = 0; i < 3; i++) { const t = 0.26 + i * 0.26, y = 0.002 - 0.09 * t, z = 0.024 + 0.038 * t, k = 1 - i * 0.045; f.push({ p: [[0.0272, y, z + 0.012], [0.0262, y, z - 0.0185], [0.0032, y - 0.001, z - 0.032], [-0.0228, y - 0.001, z - 0.0185], [-0.024, y, z + 0.003]], r: [0.0102, 0.0096, 0.0092, 0.0084, 0.0072].map((r) => r * k) }); } return { f, th: { p: [[0.004, 0.0035, 0.066], [-0.0182, 0.008, 0.046], [-0.0215, 0.0095, 0.027], [-0.0212, 0.0095, 0.01]], r: [0.0125, 0.0112, 0.01, 0.0084] }, w: [[0.02, -0.03, 0.074], [0.024, -0.042, 0.077], [0.0255, -0.054, 0.08], [0.0255, -0.064, 0.082]], e: [[[0.0225, -0.034, 0.05], [0.0165, 0.045, 0.033]], [[0.006, 0.0, 0.062], [0.021, 0.02, 0.016]]], arm: [[0.022, -0.052, 0.074], [0.034, -0.088, 0.13], [0.052, -0.135, 0.215], [0.074, -0.182, 0.305]], up: [0.95, 0.15, 0.2] }; },
  // one finger out. The tip is the origin
  point: () => { const f = [{ p: [[0.001, 0.004, 0.1], [0, 0.0085, 0.057], [0, 0.0055, 0.0325], [0, 0, 0.0085]], r: R4() }]; for (let i = 1; i < 4; i++) { const x = 0.0212 * i, z = 0.004 * i * i, k = 1 - 0.045 * i; f.push({ p: [[x, 0.002, 0.103 + z], [x, 0.0035, 0.0585 + z], [x, -0.027, 0.054 + z], [x - 0.001, -0.034, 0.08 + z]], r: R4(k) }); } return { f, th: { p: [[-0.006, -0.012, 0.15], [-0.0255, -0.018, 0.118], [-0.0215, -0.03, 0.09], [-0.004, -0.0375, 0.074]], r: [0.0135, 0.0118, 0.0108, 0.0088] }, w: [[0.014, -0.002, 0.168], [0.024, 0.0, 0.17], [0.034, -0.002, 0.172], [0.044, -0.005, 0.172]], e: [[[0.03, -0.012, 0.135], [0.036, 0.0165, 0.042]], [[0.002, -0.014, 0.142], [0.017, 0.015, 0.026]]], arm: [[0.03, -0.007, 0.172], [0.033, -0.02, 0.225], [0.038, -0.05, 0.32], [0.05, -0.092, 0.43]] }; },
  // flat, fingers away along -z, palm down. sp: how far apart
  flat: (sp = 1) => { const f = [[-0.031, 0.072, -0.07], [-0.0105, 0.08, -0.015], [0.0105, 0.075, 0.03], [0.03, 0.06, 0.1]].map(([x, l, s], i) => { const b = [x, 0.002, -0.088 + 0.004 * Math.abs(i - 1)], q = (k, y) => [x + s * sp * l * k, y, b[2] - l * k]; return { p: [b, q(0.47, -0.001 - 0.001 * i), q(0.76, -0.006 - 0.0015 * i), q(1, -0.0135 - 0.002 * i)], r: R4(i === 3 ? 0.88 : 1) }; }); return { f, th: { p: [[-0.024, -0.003, -0.022], [-0.05, -0.009, -0.05], [-0.063, -0.013, -0.078], [-0.068, -0.0165, -0.1]], r: [0.0142, 0.0118, 0.0106, 0.0088] }, w: [[-0.016, 0.001, -0.012], [-0.006, 0.0025, -0.01], [0.005, 0.0015, -0.01], [0.0155, -0.001, -0.012]], e: [[[0.002, -0.004, -0.05], [0.036, 0.0125, 0.044]], [[-0.022, -0.008, -0.034], [0.015, 0.012, 0.026]]], arm: [[0, 0, 0.0], [0.002, 0.0, 0.06], [0.006, 0.001, 0.15], [0.01, 0.002, 0.24]] }; },
};
