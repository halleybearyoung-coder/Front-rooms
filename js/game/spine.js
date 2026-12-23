// Once it has hold of you. It bends you the wrong way, you hear yourself go, and then you are looking at it from the floor with your own
// arm in front of your face, and none of it will do as it's told. The picture stops before it has finished with you.
import * as THREE from 'three';
import { skin, paint, surf, glue, meat, smin, cap, ell, vn, CLOTH } from '../gfx/rig.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ss = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const UP = V(0, 1, 0), AX = V(0, 0, 1), M = new THREE.Matrix4(), E = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = V(), vb = V();
const aimQ = (out, p, t, roll) => out.setFromRotationMatrix(M.lookAt(p, t, UP)).multiply(qa.setFromAxisAngle(AX, roll));

// ------------------------------------------------------------------ your arm. It ends at the elbow, because that is all of it you can see
let limb = null;
export function arm() {
  if (limb) return limb;
  const F = [[-0.031, 0.066, -0.05], [-0.0105, 0.075, -0.012], [0.0105, 0.07, 0.02], [0.03, 0.055, 0.07]].map(([x, L, s], i) => { const b = [x, 0.002, -0.088 + 0.004 * Math.abs(i - 1)], m = [x + s * L * 0.5, -0.005 - 0.002 * i, b[2] - L * 0.54], t = [m[0] + s * L * 0.3, m[1] - 0.02 - 0.003 * i, m[2] - L * 0.4]; return [b, m, t]; });
  const f = (x, y, z) => { let d = ell(x, y, z, [0, 0, -0.048], [0.042, 0.0155, 0.054]); d = smin(d, cap(x, y * 1.22, z, [0, 0, 0.05], [0, 0, -0.012], 0.025, 0.024), 0.018); for (const [b, m, t] of F) { d = smin(d, cap(x, y, z, [b[0] * 0.6, 0.001, -0.02], b, 0.009, 0.0098), 0.008); d = smin(d, Math.min(cap(x, y, z, b, m, 0.0092, 0.0082), cap(x, y, z, m, t, 0.0082, 0.0066)), 0.0045); } return smin(d, smin(cap(x, y, z, [-0.026, -0.003, -0.022], [-0.057, -0.011, -0.058], 0.0135, 0.0102), cap(x, y, z, [-0.057, -0.011, -0.058], [-0.067, -0.017, -0.09], 0.0102, 0.0078), 0.004), 0.011); };
  const tips = [...F.map((q) => q[2]), [-0.067, -0.017, -0.09]], gore = (x, y, z) => ss((vn(x * 42 + 4, y * 42, z * 42 + 9) - 0.56) * 9), hand = skin(f, [-0.086, -0.052, -0.215], [0.06, 0.04, 0.052], 0.0033);
  paint(hand, (x, y, z) => { const n = vn(x * 60, y * 60, z * 60), g = gore(x, y, z), t = Math.min(...tips.map((q) => Math.hypot(x - q[0], y - q[1], z - q[2]))), k = ss(1 - t / 0.03), nail = t < 0.0088 && y > -0.022 ? 0.5 : 0, c = [0.37 + 0.05 * n, 0.25 - 0.05 * k + 0.05 * n, 0.2 - 0.04 * k + 0.04 * n]; return [mix(c[0] + nail * 0.1, 0.085, g), mix(c[1] + nail * 0.12, 0.003, g), mix(c[2] + nail * 0.1, 0.002, g)]; }); surf(hand, (x, y, z) => [mix(0.52, 0.16, gore(x, y, z)), 0, 0]);
  const fold = (x, y, z) => 0.0035 * Math.sin(z * 95 + 2.4 * Math.sin(Math.atan2(y, x) * 2 + z * 20)) + 0.004 * vn(x * 30, y * 30, z * 30), cloth = skin((x, y, z) => Math.max(cap(x, y, z, [0, 0, 0.03], [0.015, 0.004, 0.36], 0.036, 0.054) + fold(x, y, z), 0.032 - z, 0.0 - (cap(x, y, z, [0, 0, 0.0], [0, 0, 0.07], 0.029, 0.029))), [-0.075, -0.07, 0.02], [0.09, 0.075, 0.42], 0.0062); paint(cloth, (x, y, z) => { const n = 0.7 + 0.5 * vn(x * 25, y * 25, z * 25), g = 0.8 * gore(x * 0.6, y * 0.6, z * 0.6); return [mix(0.034 * n, 0.03, g), mix(0.04 * n, 0.001, g), mix(0.052 * n, 0.001, g)]; }); surf(cloth, CLOTH);
  const g = glue([hand, cloth]), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), u = Math.max(0, -0.082 - z), a = u * 11 * (p.getX(i) > -0.05 ? 1 : 0); c[i * 3 + 1] = -Math.sin(a) * u * 0.8 - y * (1 - Math.cos(a)); c[i * 3 + 2] = u * (1 - Math.cos(a)) * 0.9; } g.morphAttributes.position = [new THREE.BufferAttribute(c, 3)]; g.morphTargetsRelative = true;
  limb = new THREE.Mesh(g, meat('limb', { env: 0.4 })); limb.castShadow = limb.receiveShadow = true; limb.frustumCulled = false; limb.userData.dynamic = true; return limb;
}

// ------------------------------------------------------------------ the ways a back can go: pitch, yaw, roll while it is still holding, and then not.
// r: how much of you bends · up: how far off the floor it has you · lie: how your head ends up · to: which way you drop, back and sideways
const WAY = {
  back: { a: [0.62, 0.04, 0.12], b: [2.3, -0.12, 0.42], r: 0.38, up: 0.06, lie: 0.5, to: [0.72, 0.1] },
  twist: { a: [-0.06, 0.95, 0.16], b: [0.1, 2.85, 0.5], r: 0.12, up: 0.0, lie: 1.42, to: [0.5, 0.42] },
  side: { a: [0.05, 0.1, 0.62], b: [0.12, 0.42, 2.05], r: 0.24, up: 0.02, lie: 1.25, to: [0.45, -0.4] },
  fold: { a: [-0.26, 0.0, -0.14], b: [-2.35, 0.2, 0.34], r: 0.34, up: 0.0, lie: -1.3, to: [0.4, -0.3] },
  hoist: { a: [0.2, 0.0, 0.26], b: [0.85, 0.7, 1.5], r: 0.16, up: 0.5, lie: -1.5, to: [0.55, 0.28] },
};
// S: the scare it belongs to · dir: from you to it · hold(k): keeps it on you, and says where its face is · over(k, cam): stands it over you
// once you are down (cam: a step in front of your head), and says the same · root: what to throw at you at the end, or dive(k, cam) if it does that
// itself · clicks: go in stages, like something being posed · t: how long it looks at what it has done · s: which side
export async function broke(S, kind, { dir, hold, over, root = null, dive = null, t = 0.95, s = 1, strain = 0.55, clicks = 0, col = 0xf0e6d6, key = 1, glow = 1, who = null, near = 0.3, high = 0.54, away = 0.6, down = 1.5, wide = 1, floor = null } = {}) {
  const { d, A, ply } = S, W = WAY[kind], F = S.film, P0 = d.pos.clone(), Q0 = aimQ(new THREE.Quaternion(), P0, d.look, d.roll), side = V(dir.z, 0, -dir.x), at = V(), Q = new THREE.Quaternion(), ground = (x, z) => floor ?? (ply.groundAt ? ply.groundAt(x, z) : 0), f0 = d.fov;
  // a turn of the head, and what the neck and the back under it do about it
  const bend = (e, up, j = 0) => { qb.setFromEuler(E.set(e[0], e[1] * s, e[2] * s, 'YXZ')); Q.copy(Q0).multiply(qb); va.set(0, W.r, 0).applyQuaternion(qb); va.y -= W.r; if (va.z < 0) va.z *= 0.15; at.copy(va.applyQuaternion(Q0)).add(P0); at.y = Math.max(ground(P0.x, P0.z) + 0.3, at.y + up); if (j) at.add(S.jit(j, 0.012)); d.pos.copy(at); d.quat = Q; };
  d.quat = Q; A.hit('slap', { gain: 1.5, rate: 0.8 }); A.hit('rustle', { gain: 1.2 }); A.hit('strain', { gain: 1.5 }); d.rattle = 0.7; S.kick(-5, 0.08);
  const lerp3 = (k) => W.a.map((v) => v * k), lit = (h) => { S.bulb(va.copy(d.pos).addScaledVector(side, 0.24 * s).addScaledVector(dir, -0.12).add(vb.set(0, 0.2, 0)).clone(), h, 0.95 * key, col, 1.0); S.mark(h, glow); }; let H = null, was = 0;
  if (clicks) for (let i = 1; i <= clicks; i++) { const k = i / clicks, from = was; A.hit('bones', { gain: 0.9 + 0.3 * i, rate: 1.2 }); A.hit('tick', { gain: 0.9, rate: 0.5 }); await d.task(0.05, (u) => { lit((H = hold(k))); const v = mix(from, k, u), e = lerp3(v); e[2] += 0.22 * Math.sin(i * 2.3) * u; e[1] += 0.25 * Math.sin(i * 4.1) * u; bend(e, W.up * v); }, 'linear'); was = k; d.shake(1); await d.task(strain / clicks, () => { lit((H = hold(k))); }, 'linear'); }
  else await d.task(strain, (k) => { lit((H = hold(k))); d.rattle = 0.5 + 1.1 * k; const e = lerp3(ss(k)); e[2] += 0.03 * Math.sin(k * 61); bend(e, W.up * ss(k), k + 0.01); }, 'linear');
  // and there it goes
  const a = Q.clone(), pa = d.pos.clone(); S.crack(); await d.task(0.055, (k) => { H = hold(1); bend(W.b, W.up); d.quat = Q.slerpQuaternions(a, qb.copy(Q), k); d.pos.lerpVectors(pa, at, k); }, 'linear'); bend(W.b, W.up); void f0;
  const q1 = Q.clone(), p1 = d.pos.clone(); await d.task(0.3, (k) => { hold(1); const w = 0.05 * Math.exp(-k * 4) * Math.sin(k * 40); d.quat = Q.copy(q1).multiply(qa.setFromAxisAngle(AX, w)); d.pos.copy(p1); d.pos.y -= 0.03 * k * k; }, 'linear');
  // down you go
  const back = Math.min(W.to[0], S.room(P0, va.copy(dir).negate(), W.to[0])), across = W.to[1] * s * wide, off = Math.sign(across) * Math.min(Math.abs(across), S.room(P0, va.copy(side).multiplyScalar(Math.sign(across)), Math.abs(across))), p2 = V(P0.x - dir.x * back + side.x * off, 0, P0.z - dir.z * back + side.z * off); p2.y = ground(p2.x, p2.z) + 0.125; const pv = (S.cam = p2.clone().addScaledVector(dir, away));
  H = over(0, pv).clone(); const g = V(H.x - p2.x, 0, H.z - p2.z).normalize(), l = V(g.z, 0, -g.x), seen = V(), look = (h) => { const e = Math.atan2(h.y - p2.y, Math.hypot(h.x - p2.x, h.z - p2.z)) * high; return seen.set(p2.x + g.x, p2.y + Math.tan(e), p2.z + g.z); }, q2 = aimQ(new THREE.Quaternion(), p2, look(H), W.lie * s), y1 = d.pos.y, light = (h) => { S.bulb(va.copy(p2).addScaledVector(l, 0.5 * s).add(vb.set(0, 0.62, 0)).addScaledVector(g, -0.1).clone(), h, down * key, col, 0.95); S.mark(h, glow * (0.6 + 0.4 * down)); };
  const b = arm(), r = -Math.sign(W.lie * s) || 1, y = ground(p2.x + g.x * 0.4, p2.z + g.z * 0.4); S.lv.scene.add(b); b.visible = true; b.position.copy(p2).addScaledVector(g, 0.47).addScaledVector(l, 0.07 * r).setY(y + 0.036); va.copy(l).multiplyScalar(-r * 0.86).addScaledVector(g, 0.5).normalize(); b.quaternion.setFromRotationMatrix(M.lookAt(b.position, vb.copy(b.position).add(va), UP)).multiply(qa.setFromAxisAngle(AX, PI + 0.22 * r)); b.morphTargetInfluences[0] = 0.35; b.updateMatrixWorld(true);
  A.hit('rustle', { gain: 1 }); const from = d.quat.clone(); await d.task(0.2 + 0.26 * Math.sqrt(Math.max(0.1, y1 - p2.y)), (k) => { H = over(0, pv); light(H); const e = k * k; d.pos.set(mix(p1.x, p2.x, k), mix(y1, p2.y, e), mix(p1.z, p2.z, k)); d.quat = Q.slerpQuaternions(from, q2, ss(k)); d.fov = mix(d.fov, 76, k); d.punch *= 1 - k * 0.3; d.rattle = 0.5; }, 'linear');
  A.duckAll(0.75, 0.005); A.hit('thud', { gain: 2, rate: 0.95 }); A.hit('slap', { gain: 1.2, rate: 0.7 }); A.hit('bones', { gain: 0.7, rate: 0.9 }); d.shake(2.6); d.rattle = 1.4; F.jolt.value = 0.5; d.punch = 0;
  await d.task(0.24, (k) => { H = over(0, pv); light(H); d.pos.y = p2.y + 0.05 * Math.sin(k * PI) * (1 - k); d.quat = Q.copy(q2).multiply(qa.setFromAxisAngle(AX, 0.16 * Math.sin(k * PI) * s)); b.morphTargetInfluences[0] = 0.35 + 0.5 * Math.sin(k * PI); d.rattle = 1.4 * (1 - k); F.jolt.value = 0.5 * (1 - k); }, 'linear'); A.hit('thud', { gain: 0.8, rate: 1.3 }); A.duckAll(0.4, 0.2);
  // you can't. You try, and one finger does
  d.pos.copy(p2); d.rattle = 0; A.hit('breathout', { gain: 1.1, rate: 0.62 }); let tick = 0; await d.task(t, (k) => { H = over(k, pv); light(H); const u = k * t, w = (m) => { const x = (u - m) / 0.13; return x > 0 && x < 1 ? Math.sin(x * PI) : 0; }; b.morphTargetInfluences[0] = 0.35 + 0.42 * w(0.22) + 0.24 * w(0.4) + 0.12 * w(0.62); if (!tick && u > 0.24) { tick = 1; A.hit('rustle', { gain: 0.35, rate: 1.4 }); } d.quat = aimQ(Q, p2, look(H), W.lie * s + 0.05 * k * s); d.pos.y = p2.y - 0.012 * k; }, 'linear');
  // it hasn't finished. You don't get to see it finish
  const R0 = root && root.position.clone(), H0 = H.clone(), end = V(p2.x + g.x * near, p2.y + 0.03, p2.z + g.z * near), from2 = d.quat.clone(), h = V(); A.duckAll(1, 0.004); A.stinger(0.5); if (who) A.wail(who, `scr_${who}`, null, { gain: 1.9, choir: 3 }); d.rattle = 2.2; S.kick(-14, 0.12); F.jolt.value = 1; F.glitch.value = 0.6; let kk = 0;
  if (root && !dive) d.late = () => { const e = ss(kk * 1.3); root.position.copy(R0).addScaledVector(va.subVectors(end, H0), e); root.updateMatrixWorld(true); };
  await d.task(0.2, (k) => { kk = k * 0.92; if (dive) h.copy(dive(k, p2)); else { over(1 + k, pv); h.lerpVectors(H0, end, ss(kk * 1.3)); } S.mark(h, glow * (1 - 0.35 * k)); S.bulb(va.copy(p2).addScaledVector(l, 0.16 * s).add(vb.set(0, 0.12, 0)).addScaledVector(g, -0.05).clone(), h, 0.6 * key, col, 1.1); d.quat = Q.slerpQuaternions(from2, aimQ(qb, p2, h, W.lie * s), clamp(k * 1.5)); d.fov = 78; }, 'linear');
  S.cut(); d.late = null; b.visible = false; b.removeFromParent(); if (root && R0) root.position.copy(R0);
}
