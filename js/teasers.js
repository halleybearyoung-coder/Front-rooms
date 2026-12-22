// A short trailer for each level, shot inside the level itself. Each one is a director script; L is the level (already set up
// but not running, so nothing in it is hunting anybody).
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
// one shot: cut to p[0], drift along p, look along l. black = seconds of black before it
async function shot(d, L, { p, l, t = 3, fov = 50, to = null, say = null, black = 0.22, dof = null, go = null, light = null, lamp = 0, sound = null }) {
  const film = d.gfx.film.uniforms; if (black) { film.fade.value = 1; await d.wait(black); } const P = p.map((q) => V(...q)), T = l.map((q) => V(...q)); d.fov = fov; d.setShot(P[0], T[0]); d.lamp = lamp; if (L.L && L.L.snap) L.L.snap(d.pos); const K = L.L && L.L.key;
  if (K) { if (light) { K.color.setHex(light.c ?? 0xffe9c4); K.angle = light.a ?? 0.5; K.position.set(...light.p); K.target.position.set(...light.t); K.intensity = light.i ?? 8; if (K.castShadow) K.shadow.needsUpdate = true; } else K.intensity = 0; } if (dof) d.dof(...dof); else d.dof(null); film.fade.value = 0; if (sound) sound(d.audio); if (go) go(); if (say) d.sub(say, t - 0.4);
  await d.move({ path: P, look: T, dur: t, ez: 'sine', fov: to });
}
const card = async (d, L, big, small) => { const film = d.gfx.film.uniforms; if (L.L && L.L.key) L.L.key.intensity = 0; film.fade.value = 1; d.lamp = 0; d.dof(null); await d.wait(0.35); d.audio.stinger(0.3); d.ui.titlecard(big, small); await d.wait(3.2); d.ui.titlecard(null); await d.wait(0.5); };

export const TEASERS = {
  1: async (d, L) => {
    const A = d.audio, P = L.P;
    await shot(d, L, { p: [[-0.2, 1.7, 9.5], [0.1, 1.72, 7.0], [0.3, 1.76, 5.0]], l: [[0.3, 1.6, 4], [0.3, 1.5, 2]], t: 4.6, fov: 52, say: 'You don\'t live here.' });
    await shot(d, L, { p: [[0.3, 1.76, 3.2], [-0.8, 1.9, 1.0]], l: [[-2, 1.0, -2], [-2, 0.7, -3.6]], t: 3.4, fov: 54, lamp: 9 });
    await shot(d, L, { p: [[-2.5, 1.6, -1.1], [-2.1, 1.0, -2.3]], l: [[-2, 0.62, -3.32]], t: 3.2, fov: 46, dof: [1.3, 0.006, 0.012], say: 'The television is trying to tell you something.', sound: (a) => a.burst({ type: 'white', f: 2800, d: 1.6, gain: 0.2 }) });
    await shot(d, L, { p: [[5.0, 1.55, 0.6], [5.0, 1.5, 2.1]], l: [[5.0, 1.2, 4]], t: 3.2, fov: 54, lamp: 16, say: 'The door is chained from the inside.', sound: (a) => { a.rattle(V(5, 1.2, 4)); a.thud(V(5, 1.2, 4), 0.8); } });
    await shot(d, L, { p: [[-0.6, 0.35, 1.8], [-1.3, 0.5, 1.2]], l: [[-6.4, 1.2, -0.2]], t: 2.6, fov: 44, sound: (a) => a.heartbeat(3) }); void A; void P; await card(d, L, 'THE FRONT ROOM', 'LEVEL ONE');
  },
  2: async (d, L) => {
    const W = L.watchers, w = W.list[0]; W.place && !w && W.place([[-6.2, 1.2]]); const m = W.list[0];
    await shot(d, L, { p: [[17.5, 11.5, 19], [9, 8.6, 17], [3, 5.6, 15.5]], l: [[-3, 0, -6], [-1.0, 1.5, -18]], t: 5.0, fov: 56, say: 'Out of the front door, and into this.', go: () => setTimeout(() => d.active && L.strike(0.5, 1.2), 1500) });
    await shot(d, L, { p: [[2.6, 0.4, 5.4], [1.4, 0.5, 4.8]], l: [[0, 1.3, 1.2]], t: 3.0, fov: 46, say: 'Your car is here somewhere.' });
    if (m) { const put = (x, z, r, wake) => { m.state = 'cut'; m.pos.set(x, 0, z); m.rot = r; m.wake = wake; m.dis = 0; m.model.root.visible = true; W.draw(m, L.time); };
      await shot(d, L, { p: [[-1.6, 1.5, 6.8], [-1.6, 1.55, 6.2]], l: [[-2.2, 1.7, 1.2]], t: 3.0, fov: 34, light: { p: [-0.6, 1.3, 5.2], t: [-2.2, 1.7, 1.2], i: 9, a: 0.4, c: 0xc8d8ff }, say: 'It never moves.', go: () => put(-2.2, 1.2, 0.12, 0) }); await shot(d, L, { p: [[-1.7, 1.6, 4.0], [-1.7, 1.6, 3.6]], l: [[-2.2, 2.1, 1.2]], t: 2.4, fov: 30, black: 0.4, light: { p: [-0.9, 1.5, 3.4], t: [-2.2, 1.9, 1.2], i: 5, a: 0.4, c: 0xc8d8ff }, say: 'Count to two.', go: () => put(-2.2, 1.2, 0.2, 0), sound: (a) => a.heartbeat(2) });
      d.gfx.film.uniforms.fade.value = 0; d.audio.scream(null, 0.7); d.audio.stinger(0.5); d.shake(2); await d.task(0.75, (k) => { put(-2.2 + 0.3 * k, 1.2 + 1.45 * k, 0.15, 1); d.look.set(-2.05, 2.05, 1.3 + 1.4 * k); d.gfx.film.uniforms.glitch.value = k; }, 'out'); d.gfx.film.uniforms.glitch.value = 0; } await card(d, L, 'THE PARKING LOT', 'LEVEL TWO');
  },
  3: async (d, L) => {
    const ai = L.ai;
    await shot(d, L, { p: [[7.4, 1.1, 24.5], [6.2, 1.3, 23.6]], l: [[10.4, 5.9, 15.5]], t: 3.4, fov: 40, say: 'Vacancy.' });
    await shot(d, L, { p: [[0, 1.5, 5.4], [0, 1.5, 2.6]], l: [[0, 1.35, -14]], t: 3.4, fov: 52, say: 'There is a room here in your name.' });
    await shot(d, L, { p: [[4.0, 1.5, -20.6], [5.4, 1.3, -21.6]], l: [[13, 0.2, -25]], t: 3.4, fov: 58, say: 'The pool never closes.', sound: (a) => a.splash && a.splash(V(10, 0, -24), 0.3) });
    const stand = (z, h, l) => { ai.state = 'cut'; ai.cutHunt = h; ai.pos.set(0.1, 0, z); ai.rot = 0; ai.model.root.visible = true; void l; };
    await shot(d, L, { p: [[0.3, 1.3, -5.0], [0.3, 1.35, -5.8]], l: [[0.1, 1.6, -10.5]], t: 3.0, fov: 40, light: { p: [0.6, 1.0, -7.2], t: [0.1, 1.7, -10.5], i: 7, a: 0.5 }, say: 'She can\'t see you.', go: () => stand(-10.5, 0), sound: (a) => a.cart(V(0, 0, -12), 0.5) });
    d.audio.cart(V(0, 0, -12), 0); await shot(d, L, { p: [[0.25, 1.62, -7.0], [0.2, 1.66, -7.7]], l: [[0.1, 1.95, -9.8]], t: 2.6, fov: 36, light: { p: [0.45, 1.3, -8.4], t: [0.1, 1.95, -9.8], i: 3, a: 0.6 }, say: 'She can hear you.', go: () => stand(-9.8, 0.55), sound: (a) => a.shush(null, 1.6, 0.5) });
    await d.task(0.7, (k) => { ai.cutHunt = 1; ai.pos.z = -9.8 + 1.0 * k; d.gfx.film.uniforms.glitch.value = k * 0.8; if (k > 0.05 && !L._scr) { L._scr = 1; d.audio.scream(null, 0.7); d.shake(2); } }, 'in'); L._scr = 0; d.gfx.film.uniforms.glitch.value = 0; ai.hide(); await card(d, L, 'THE MOTEL', 'LEVEL THREE');
  },
  4: async (d, L) => {
    const ai = L.ai, s = ai.list[1];
    await shot(d, L, { p: [[0.5, 8.6, -14.0], [2.2, 4.4, -10.8]], l: [[0, 3.2, -15.7], [0, 2.6, -15.5]], t: 4.4, fov: 50, light: { p: [0.8, 9.2, -11.6], t: [0, 2.4, -15.4], i: 20, a: 0.62, c: 0xb4c8ff }, say: 'Everything must go.' });
    await shot(d, L, { p: [[1.5, 1.0, -23.4], [0.9, 1.1, -24.0]], l: [[0, 1.35, -27.2]], t: 3.2, fov: 40, dof: [4, 0.003, 0.008], light: { p: [1.4, 3.2, -24], t: [0, 1.0, -27.2], i: 8 }, say: 'Santa is still taking requests.' });
    const at = [1.4, 1.62, 1.8], X = s.pos.x, Z = s.pos.z, put = (x, z, pose, r = 0) => { s.pos.set(x, 0, z); s.home = false; s.rot = Math.atan2(at[0] - x, at[2] - z) + r; s.m.set(pose); ai.draw(s); s.m.root.visible = true; s.m.lookAt(at[0], at[2], 1.4); }; let k = 0;
    for (const [pose, say, r, t] of [['stand', 'They stand very still.', 2.6, 2.4], ['step', 'While you are looking.', 0.5, 1.7], ['reach', null, 0.1, 1.2], ['grab', null, 0, 1.1]]) { const f = k / 3.6, x = X + (at[0] - X) * f, z = Z + (at[2] - Z) * f; await shot(d, L, { p: [at], l: [[x, 1.35, z]], t, fov: 34, black: k ? 0.3 : 0.25, light: { p: [1.6, 1.6, 1.6], t: [x, 1.25, z], i: k > 2 ? 5 : 22, a: 0.3, c: 0xfff0d8 }, say, go: () => put(x, z, pose, r), sound: (a) => { a.tok(V(x, 0, z), 1); if (k) a.stinger(0.08 + k * 0.08); } }); k++; }
    ai.reset && ai.reset(true); await card(d, L, 'THE MALL', 'LEVEL FOUR');
  },
  5: async (d, L) => {
    const ai = L.ai, E = L.fx.eye, X = L.L; X.extra = { deep: 0.3 };
    await shot(d, L, { p: [[-3.6, 1.2, -44], [-1.2, 2.2, -39], [0, 2.8, -35.5]], l: [[1.5, 2.6, -29], [0, 2.6, -26]], t: 4.8, fov: 50, say: 'Nobody has worked here for thirty years.', sound: (a) => a.whale(0.35) }); X.extra = { deep: 0 };
    await shot(d, L, { p: [[0, 1.2, -2.2], [0.4, 1.35, -5.2]], l: [[0, 1.7, -14]], t: 3.2, fov: 48, say: 'Something is still feeding the fish.' });
    ai.set('cut'); ai.place(0, -9.6, 0); ai.cut = { walk: 0, reach: 0, stoop: 0, glow: 0.35, yaw: 0, pitch: 0 }; await shot(d, L, { p: [[0.3, 1.5, -5.2], [0.25, 1.52, -5.8]], l: [[0, 1.5, -9.6]], t: 2.8, fov: 38, say: 'Turn off your light.', sound: (a) => a.boot(V(0, 0, -9), 1) });
    ai.cut = { walk: 0.8, reach: 1, stoop: 0.4, glow: 1, yaw: 0, pitch: 0, jaw: 1 }; ai.place(0, -8.2, 0); d.audio.stinger(0.4); d.shake(1.5); await shot(d, L, { p: [[0.15, 1.6, -6.6], [0.12, 1.64, -7.0]], l: [[0, 1.68, -8.2]], t: 1.6, fov: 44, black: 0.35, light: { p: [0.5, 1.9, -7.0], t: [0, 1.7, -8.2], i: 1.6, a: 0.7, c: 0xbfeee0 } }); ai.cut = { walk: 0, reach: 0, stoop: 0, glow: 0 }; ai.place(-4.2, 3.0, 0);
    X.extra = { deep: -0.4 }; E.root.visible = true; E.U.ePow.value = 0; E.open(0); E.look(0, 0); E.U.pupil.value = 0.44; await shot(d, L, { p: [[0, 1.7, -24.6], [0, 1.7, -26.0]], l: [[0, 3.4, -33], [0.8, 3.5, -36]], t: 3.6, fov: 58, say: 'And then there is what lives outside.', go: () => { d.task(1.2, (k) => { E.U.ePow.value = 0.85 * k; }, 'sine'); d.wait(0.9).then(() => d.task(1.1, (k) => E.open(0.74 * k), 'sine')).then(() => d.task(0.6, (k) => { E.U.pupil.value = 0.44 - 0.24 * k; }, 'out')); }, sound: (a) => a.whale(0.7, 0.7) });
    E.root.visible = false; X.extra = {}; await card(d, L, 'THE AQUARIUM', 'LEVEL FIVE');
  },
  6: async (d, L) => {
    const X = L.L, ai = L.ai, H = L.P.hung, BK = ai.bark; X.power = 0; X.wave = 0; X.hut = 0;
    await shot(d, L, { p: [[15, -1.2, 10], [13, 1.2, 0]], l: [[-1, 4, -30], [-2, 7, -44]], t: 4.6, fov: 48, say: 'There is a fairground at the end of the pier.', sound: (a) => a.foghorn(1) });
    await shot(d, L, { p: [[-3.9, 1.5, -2.6], [-4.4, 1.32, -3.4]], l: [[-6, 1.6, -4.2], [-5.45, 1.1, -3.8]], t: 3.0, fov: 44, to: 34, say: 'The grand prize is still on the counter.' });
    // the lights
    X.power = 1; let last = 0; X.aimAt = V(0, 1.6, -14); await shot(d, L, { p: [[0.6, 8.6, -1], [0.4, 10.6, 2]], l: [[0, 2.4, -26], [0, 4, -34]], t: 4.4, fov: 62, say: 'The season starts again.', sound: (a) => { a.powerOn(); a.pierAwake(); }, go: () => d.task(3.0, (k) => { X.wave = 48 * k; if (X.wave - last > 7) { last = X.wave; d.audio.section(V(0, 3, -29 + X.wave)); } }, 'linear') }); X.aimAt = null; X.wave = 99; X.hut = 1;
    // they get down
    for (let i = 0; i < 6; i++) if (H.st[i]) H.st[i].kick = 0.9; await shot(d, L, { p: [[-3.7, 1.6, -3.9], [-4.1, 1.66, -4.0]], l: [[-6.05, 1.95, -4.2]], t: 1.7, fov: 42, sound: (a) => { for (let i = 0; i < 4; i++) a.squeak(V(-6, 2, -5 + i * 0.6), 0.8, 0.75); a.giggle(V(-6, 2, -4)); } }); for (const s of H.st) s.kick = 0;
    const N = ai.list.slice(0, 4); N.forEach((q, i) => { q.state = 'cut'; q.m.reset(); q.m.root.visible = true; q.m.root.rotation.y = 0; }); const run = (z0, v, s) => d.task(s, (k) => { const t = Math.floor(k * s * 12) / 12; N.forEach((q, i) => { q.m.root.position.set([-1.1, 0.2, 1.3, 2.4][i], 0, z0 - (i % 2) * 1.1 + v * t); q.m.pose({ walk: t * v * 0.95 + i * 0.37, run: 1, eyes: 1.4, reach: 0.4, tilt: 0.2 * Math.sin(i * 3 + t * 9), t: t + i }); }); }, 'linear');
    await shot(d, L, { p: [[0.6, 0.62, -3.0], [0.6, 0.66, -2.7]], l: [[0.5, 0.95, -9]], t: 2.3, fov: 46, say: 'Everybody wins.', light: { p: [0.6, 2.8, -2], t: [0.6, 0.5, -7], i: 6, a: 0.8, c: 0xffd0a0 }, go: () => run(-9.4, 2.7, 2.3), sound: (a) => { a.stinger(0.3); for (let i = 0; i < 14; i++) setTimeout(() => a.patter(V(i % 2, 0, -8 + i * 0.4)), i * 150); } });
    // bang
    { const f = d.gfx.film.uniforms; f.fade.value = 1; N.forEach((q) => { q.m.root.visible = false; }); const q = N[1]; q.m.root.visible = true; q.m.root.position.set(0.3, 0, -5.4); q.m.root.rotation.y = 0; q.m.pose({ reach: 1, eyes: 1.8, lean: 0.4, run: 0.5, t: 0 }); d.audio.gunshot(null, 1); d.shake(1); await d.wait(0.12); let gone = false; await shot(d, L, { p: [[0.5, 1.2, -3.6], [0.5, 1.2, -3.75]], l: [[0.3, 0.75, -5.4]], t: 1.5, fov: 50, black: 0, light: { p: [0.6, 1.6, -3.4], t: [0.3, 0.7, -5.4], i: 5, a: 0.7, c: 0xffd8a0 }, go: () => { q.m.root.updateMatrixWorld(true); q.m.burst(V(0, 0.1, -1)); L.fx.scatter(V(0.3, 0.8, -5.4), 70, 'straw', V(0, 0, -1)); d.audio.strawBurst(V(0.3, 0.8, -5.4)); d.flash(0.5, 0.2); d.task(1.5, (k, dt) => { if (!gone) gone = !q.m.tumble(dt || 1 / 60); }, 'linear'); } }); q.m.reset(); q.m.root.visible = false; }
    // him
    ai.B.state = 'cut'; BK.root.visible = true; BK.root.position.set(0, 0, -49.5); BK.root.rotation.y = 0; BK.pose({ glow: 1.2, pitch: 0.1, t: 0 }); await shot(d, L, { p: [[0.5, 0.9, -42.6], [0.2, 1.3, -44.8]], l: [[0, 5.0, -52], [0, 2.9, -49.5]], t: 3.8, fov: 50, say: 'Most of them, you can shoot.', sound: (a) => a.squeal(V(0, 3, -49), 1), go: () => d.task(3.6, (k) => BK.pose({ glow: 1.2 + k, pitch: 0.1 + 0.1 * k, point: Math.min(1, k * 2) * (1 - Math.max(0, k - 0.7) / 0.3), t: k * 4 }), 'linear') });
    BK.root.position.set(0, 0, -47.4); d.audio.stinger(0.45); d.shake(1.4); await shot(d, L, { p: [[0.1, 1.7, -45.6], [0.05, 1.9, -46.0]], l: [[0, 2.7, -47.4]], t: 1.3, fov: 58, black: 0.3, say: 'Roll up.', light: { p: [0.6, 2.2, -45.0], t: [0, 2.7, -47.4], i: 3, a: 0.8, c: 0xffc890 }, go: () => d.task(1.3, (k) => BK.pose({ reach: 0.4 + 0.6 * k, bow: 0.7 * k, pitch: 0.5 * k, glow: 1.5 + 2 * k, t: k }), 'sine') }); BK.root.visible = false; ai.B.state = 'off'; N.forEach((q) => { q.state = 'off'; });
    await card(d, L, 'THE PIER', 'LEVEL SIX');
  },
  7: async (d, L) => {
    const X = L.L, ai = L.ai, BK = ai.bark, B = ai.B, P = L.P, A = d.audio, K = L.g.knife; X.power = 0; X.cut = 1; const flash = (n) => { L.bolt(n); };
    await shot(d, L, { p: [[-19, -1.6, -31], [-15.5, 0.2, -40]], l: [[-4, 1.6, -45], [-9.6, 1.9, -47]], t: 4.8, fov: 46, say: 'The tide has gone out.', sound: (a) => a.foghorn(1), go: async () => { await d.wait(1.7); flash(1); } });
    await shot(d, L, { p: [[-3.9, 1.5, -2.4], [-4.4, 1.6, -3.3]], l: [[-6.05, 1.95, -4.6]], t: 3.2, fov: 42, say: 'The hooks are empty.', go: async () => { await d.wait(1.4); flash(0.8); } });
    await shot(d, L, { p: [[-4.4, 1.42, -3.35], [-4.75, 1.36, -3.55]], l: [[-5.4, 1.2, -3.8]], t: 2.8, fov: 34, to: 28, say: 'Somebody left you a knife.', light: { p: [-4.2, 2.4, -3.0], t: [-5.4, 1.15, -3.8], i: 7, a: 0.5, c: 0xffd2a0 } });
    await shot(d, L, { p: [[-2.5, 0.95, -12.6], [-2.8, 0.85, -13.2]], l: [[-3.6, 0.6, -14.2]], t: 2.6, fov: 40, say: 'Four ropes. One boat.', go: async () => { for (let i = 0; i < 3; i++) { await d.wait(0.6); A.hit('slice', { pos: P.moor[0].at, gain: 0.9 }); L.fx.scatter(P.moor[0].at, 14, 'straw'); } } });
    const N = ai.list.slice(0, 4); N.forEach((q, i) => { q.state = 'cut'; q.m.reset(); q.m.root.visible = true; q.m.root.rotation.y = 0; q.m.root.position.set([-1.5, -0.3, 0.8, 2.0][i], 0, -11 - (i % 2) * 1.2); q.m.pose({ eyes: 1.6, tilt: 0.3 * (i % 2 ? 1 : -1), reach: 0.3 }); });
    await shot(d, L, { p: [[0.3, 0.8, -4.6], [0.3, 0.85, -5.4]], l: [[0.2, 0.9, -11]], t: 3.0, fov: 44, say: 'Ten hearts.', go: async () => { await d.wait(0.7); flash(1); await d.wait(1.0); A.say('prize', 'play with me.', { gain: 1, choir: 3 }); } }); N.forEach((q) => { q.m.root.visible = false; q.state = 'off'; });
    B.state = 'cut'; BK.root.visible = true; BK.root.position.set(0, 0, -49.5); BK.root.rotation.set(0, 0, 0); BK.pose({ glow: 0.4, t: 0 }); await shot(d, L, { p: [[0.6, 0.9, -43], [0.2, 1.2, -45]], l: [[0, 4.6, -52], [0, 2.8, -49.5]], t: 3.8, fov: 50, say: 'He was always on strings.', sound: (a) => a.squeal(V(0, 3, -49), 1), go: () => { d.wait(0.9).then(() => flash(1)); return d.task(3.6, (k) => BK.pose({ glow: 0.4 + 2 * k, pitch: 0.1 + 0.1 * k, point: k, t: k * 3 }), 'linear'); } });
    A.stinger(0.4); BK.root.visible = false; B.state = 'off'; await card(d, L, 'LOW TIDE', 'LEVEL SEVEN'); void K;
  },
};
