// Terror (Nobody, in the code). He belongs to Level 10, but he has been in all the others first. Most people will never know. He keeps still, he keeps
// to the dark, there is always something in front of part of him, and he goes as soon as you look straight at him. He does nothing at all to you.
// While he is there the place is a little quieter than it was, and if you did look at him, one clock ticks when he has gone. No two levels
// hide him the same way, and only you see yours.
import * as THREE from 'three';
import { Nobody } from '../terror/nobody.js';
import { ROUND, WHEEL } from '../pier/pier.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, E = PI / 2, R = Math.random, r = (a, b) => a + R() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, lerp = (a, b, k) => a + (b - a) * k;

const UP = V(0, 1, 0);

// The places behind Levels 6 to 9. Side: half out of a doorway, a long way down the corridor you are in. End: at the far end of it, against one wall.
const below = (L) => !!(L.annex && L.annex.on), lane = (p, L) => { if (!below(L)) return null; const q = L.annex.plan, c = q.rooms[q.at(p.x, p.z)]; return c && c.cor ? { q, c, X: c.x1 - c.x0 > c.z1 - c.z0 } : null; };
const side = (lo, hi, out) => (p, L, s) => { const W = lane(p, L); if (!W) return null; const G = W.c.gaps.filter((g) => !g.open && g.B && (g.axis === 'z') === W.X && (!g.leaf || W.q.leaves.some((l) => l.gap === g && l.want))).filter((g) => { const d = Math.hypot(g.mid.x - p.x, g.mid.z - p.z); return d > lo && d < hi; }); if (!G.length) return null; const g = G[(R() * G.length) | 0]; s.nx = W.X ? 0 : Math.sign(W.c.cx - g.pos); s.nz = W.X ? Math.sign(W.c.cz - g.pos) : 0; return { x: g.mid.x + s.nx * out, y: 0, z: g.mid.z + s.nz * out, yaw: Math.atan2(s.nx, s.nz) }; };
const end = (lo, hi, off) => (p, L, s) => { const W = lane(p, L); if (!W) return null; const { c, X } = W, a = X ? [c.x0, c.x1, p.x] : [c.z0, c.z1, p.z], e = Math.abs(a[0] - a[2]) > Math.abs(a[1] - a[2]) ? 0 : 1, n = e ? 1 : -1, d = Math.abs(a[e] - a[2]); if (d < lo) return null; const u = a[2] + n * Math.min(hi, d - 0.7), w = (R() < 0.5 ? 1 : -1) * off; s.nx = X ? -n : 0; s.nz = X ? 0 : -n; s.h = c.h; return { x: X ? u : c.cx + w, y: 0, z: X ? c.cz + w : u, yaw: Math.atan2(s.nx, s.nz) }; };
const back = (v) => (s, k, dt) => { s.x -= s.nx * dt * v * ss(k * 3); s.z -= s.nz * dt * v * ss(k * 3); };

// Each one: ok(p, L): could you be about to see it from where you are, and where does he stand (null: not now). pose(s, dt): what he is
// doing; it moves s.x s.y s.z. gone(s, k, dt): how he goes, k 0…1, over `out` seconds. glass: the hole you are seeing him through.
// stare: how long he puts up with being looked at. open: it may start while you are watching. s.S: which side of the place he is on.
const SHOW = {
  1: [
    // outside the front window, at the very side of it, with one half of his head behind the frame. If you look back there is only the frame
    { id: 'window', ok: (p) => p.x < 2.6 && p.z < 2.2 && { x: 0.98, y: -0.42, z: 5.0, yaw: PI }, glass: ['z', 4, -0.6, 1.2, 0.85, 2.3], rim: 0.05, stare: 0.4, out: 1.5, pose: (s) => ({ look: s.eye }), gone: (s, k, dt) => { s.x += dt * 0.5 * ss(k * 3); return { look: s.eye }; } },
    // at the top of the stairs, on his hands and feet, facing down them
    { id: 'stairs', ok: (p) => p.x > 3.2 && p.z > -0.6 && { x: 7.4, y: 2.9, z: -1.7, yaw: 0 }, rim: 0.09, stare: 0.5, out: 1.1, clear: true, pose: (s) => ({ crawl: 1, look: s.eye, low: 2.3 }), gone: (s, k, dt) => { s.z -= dt * 1.9; return { crawl: 1, low: 2.3, look: s.eye }; } },
  ],
  2: [
    // up on the roof of the store, lying along the edge of it like something that has always been part of it. Then it isn't there
    { id: 'roof', ok: (p, L, s) => p.z > -13 && { x: (s.S = R() < 0.5 ? 1 : -1) * r(9, 14), y: 5.6, z: -22.5, yaw: 0 }, rim: 0.06, stare: 0.8, out: 0.8, clear: true, far: 9, pose: (s) => ({ crawl: 1, look: s.eye }), gone: (s, k, dt) => { s.z -= dt * 2.2; s.y -= dt * 1.7 * k; return { crawl: 1, look: s.eye }; } },
    // on the other side of the fence, where there is nothing. Standing up straight
    { id: 'fence', ok: (p, L, s) => Math.abs(p.x) < 16 && { x: 23.6 * (s.S = p.x > 0 ? -1 : 1), y: 0, z: clamp(p.z + r(-6, 6), -16, 16), yaw: -E * s.S }, rim: 0.07, stare: 0.8, out: 1.6, clear: true, far: 9, pose: (s) => ({ tall: 1, look: s.eye }), gone: (s, k, dt) => { s.x += dt * 3.2 * s.S * k; return { tall: 1 - k, look: s.eye }; } },
  ],
  3: [
    // standing in the wall of the corridor, a long way down it, with half of him out. There is no door there
    { id: 'wall', ok: (p, L, s) => Math.abs(p.x) < 1.35 && p.z < 6 && p.z > -10 && { x: 1.44 * (s.S = R() < 0.5 ? 1 : -1), y: 0, z: Math.max(-21.6, p.z - r(9.5, 13)), yaw: 0 }, rim: 0.05, stare: 0.9, out: 1.4, far: 9, clear: true, pose: (s) => ({ look: s.eye, tall: 0.4 }), gone: (s, k, dt) => { s.x += dt * 0.5 * s.S * ss(k * 3); return { look: s.eye, tall: 0.4 }; } },
    // in the car park, looking in at the lobby
    { id: 'lobby', ok: (p) => p.z < 5 && p.z > 0 && { x: p.x > 0 ? -3.45 : 3.45, y: -0.15, z: 10.2, yaw: PI }, glass: ['z', 8, -5, 5, 0.75, 2.45], rim: 0.08, stare: 0.6, out: 2.2, pose: (s) => ({ look: s.eye }), gone: (s, k, dt) => { s.z += dt * 2.0 * k; return { look: s.eye, tall: k * 0.6 }; } },
  ],
  4: [
    // the floor that is closed: leaning on the rail, with his hands hanging over it
    { id: 'gallery', ok: (p, L, s) => p.z < 7 && p.z > -34 && { x: 4.3 * (s.S = p.x > 0 ? -1 : 1), y: 4.16, z: clamp(p.z - r(6, 11), -37, 2), yaw: -E * s.S }, rim: 0.12, stare: 0.8, out: 1.3, clear: true, pose: (s) => ({ look: s.eye }), gone: (s, k, dt) => { s.x += dt * 1.4 * s.S; return { look: s.eye, tall: k }; } },
    // at the top of the escalator, back in the dark, where you would be if you had gone up it
    { id: 'escalator', ok: (p) => p.z > 0.6 && Math.abs(p.x) < 4 && { x: 0.55, y: 4.16, z: -11.2, yaw: 0 }, rim: 0.03, stare: 0.9, out: 1.4, clear: true, far: 9, pose: (s) => ({ look: s.eye, tall: 0.3 }), gone: (s, k, dt) => { s.z -= dt * 1.2 * k; return { look: s.eye, tall: 0.3 }; } },
  ],
  5: [
    // in the big tank, on the bottom, on foot. The fish go round him. Then he walks back into the part you can't see to the end of
    { id: 'tank', ok: (p, L, s) => p.z < -15 && Math.abs(p.x) < 9 && { x: clamp(-p.x * 0.6 + r(-2, 2), -5, 5), y: 0.05, z: -34.0, yaw: 0 }, glass: ['z', -29, -7.5, 7.5, 0.7, 6.3], rim: 0.09, stare: 1.0, out: 3.2, far: 5.2, pose: (s) => ({ tall: 0.55, look: s.eye, lean: 0.05 * Math.sin(s.t * 0.8) }), gone: (s, k, dt) => { s.z -= dt * 2.6; s.yaw = lerp(s.yaw, PI, Math.min(1, dt * 3)); return { tall: 0.5 }; } },
    // beside the glass tunnel, out in the weed, leaning over when it leans. He is about as thick as a stem of it
    { id: 'tunnel', ok: (p, L, s) => p.x < -10.8 && p.x > -13.2 && p.z < 1.5 && p.z > -9.5 && { x: -12 + 4.1 * (s.S = R() < 0.5 ? 1 : -1), y: 0.1, z: p.z - 6.6, yaw: -0.5 * s.S }, rim: 0.05, stare: 0.8, out: 2.4, clear: true, near: 2.2, pose: (s) => ({ tall: 0.5, look: s.eye, lean: 0.07 * Math.sin(s.t * 0.7) }), gone: (s, k, dt) => { s.x += dt * 1.5 * s.S * ss(k * 2); s.z -= dt * 0.8 * k; return { tall: 0.5 }; } },
  ],
  6: [
    // on the carousel, standing with the horses. It takes him round behind the middle, and it doesn't bring him back
    { id: 'round', open: true, ok: (p) => p.z > -11 && p.z < 4 && Math.abs(p.x - ROUND.x) < 7 && { x: ROUND.x, y: 0.34, z: ROUND.z, yaw: 0 }, ride: true, rim: 0.02, stare: 30, out: 0.1, pose: (s, dt) => { const d = Math.atan2(s.eye.x - ROUND.x, s.eye.z - ROUND.z); if (s.a === undefined) s.a = d - 1.25; const G = s.L.P.round; if (s.g0 === undefined) s.g0 = G.rotation.y; s.a += Math.max(dt * 0.16, G.rotation.y - s.g0); s.g0 = G.rotation.y; s.x = ROUND.x + Math.sin(s.a) * 3.05; s.z = ROUND.z + Math.cos(s.a) * 3.05; s.yaw = s.a + E; if (s.a - d > 2.75) s.done = true; return { low: 2.2, look: Math.abs(s.a - d) < 1.3 ? s.eye : null, turn: 3 }; }, gone: () => ({ low: 2.2 }) },
    // in one of the cars of the big wheel. The next time you look it is empty
    { id: 'wheel', ok: (p, L) => { if (p.z > -14 || p.z < -52) return null; let b = -1, q = 9; for (let i = 0; i < WHEEL.n - 1; i++) { const a = car(L, i), y = Math.abs(a[1] - 5.2); if (y < q && a[1] > 2.5) { q = y; b = i; } } return b >= 0 && q < 2.6 ? { x: 0, y: 5, z: WHEEL.z, yaw: 0, i: b } : null; }, ride: true, rim: 0.05, stare: 1.2, out: 0.1, far: 9, pose: (s) => { const [x, y] = car(s.L, s.i); s.x = x; s.y = y + 0.16; s.z = WHEEL.z - 0.3; return { low: 1.7, look: s.eye }; }, gone: () => ({ low: 1.7 }) },
    // in the house of fun: half out of a painted doorway, bending down to get under the top of it
    { id: 'fun', below: true, ok: side(7.5, 19, 0.12), rim: 0.05, stare: 0.7, out: 1.3, pose: (s) => ({ low: 2.0, look: s.eye }), gone: (s, k, dt) => { back(0.8)(s, k, dt); return { low: 2.0, look: s.eye }; } },
  ],
  7: [
    // on the roof of the works, flat down behind the edge of it, so that there is only the top of a head and a few fingers
    { id: 'works', ok: (p, L, s) => p.z > -6 && { x: 9 * (s.S = p.x > 0 ? -1 : 1) + r(-1.5, 1.5), y: 6.6, z: -9.5, yaw: 0 }, rim: 0.04, stare: 0.8, out: 1.2, clear: true, far: 8, pose: (s) => ({ crawl: 1, look: s.eye }), gone: (s, k, dt) => { s.z -= dt * 2.6; s.yaw = lerp(s.yaw, PI, Math.min(1, dt * 4)); return { crawl: 1 }; } },
    // up in the corner of the ceiling of the hall, coming along it a hand at a time
    { id: 'ceiling', open: true, ok: (p, L, s) => p.z < -10 && p.z > -22 && Math.abs(p.x) < 9 && { x: -10.5 * (s.S = R() < 0.5 ? 1 : -1), y: 0, z: -27.8, yaw: E * s.S }, rim: 0.11, stare: 1.2, out: 1.0, clear: true, far: 6, pose: (s, dt) => { s.x += dt * 0.6 * s.S; if (s.x * s.S > 11) s.done = true; return { crawl: 1, ceil: 6.1, look: s.x * s.S > -2 && s.x * s.S < 3 ? s.eye : null }; }, gone: (s, k, dt) => { s.x += dt * 5.5 * s.S; return { crawl: 1, ceil: 6.1, quick: 9 }; } },
    // in the lower works: on the roof of the tunnel, between two lamps
    { id: 'tunnel', below: true, ok: end(10, 14, 0.15), rim: 0.06, stare: 0.7, out: 0.9, pose: (s) => ({ crawl: 1, ceil: s.h - 0.06, look: s.eye }), gone: (s, k, dt) => { back(5)(s, k, dt); return { crawl: 1, ceil: s.h - 0.06, quick: 6, look: s.eye }; } },
  ],
  8: [
    // outside, in the snow, in among the trees. The train is doing seventy and the trees go past. One of them doesn't
    { id: 'run', ok: (p) => p.x > -1.95 && p.x < 1.95 && p.z < 8 && p.z > -26 && { x: -14, y: -1.5, z: p.z + 12, yaw: PI }, run: 1.5, rim: 0.05, stare: 1.0, out: 2.6, panes: true, near: 3.4, pose: (s, dt) => { const w = s.eye.z - 4.4; s.z += (w - s.z) * Math.min(1, dt * 0.55) + 0.12 * dt * Math.sin(s.t * 1.3); return { tall: 0.5, look: s.t > 3 ? s.eye : null, turn: 2.2 }; }, gone: (s, k, dt) => { s.z += dt * 15 * k; return { tall: 0.5, look: s.eye, turn: 3 }; } },
    // in third class: in the doorway of somebody's compartment, waiting for you to go past it
    { id: 'third', below: true, ok: side(7, 18, 0.05), rim: 0.05, stare: 0.8, out: 1.6, pose: (s) => ({ low: 2.1, look: s.eye, lean: 0.06 * Math.sin(s.t * 1.1) }), gone: (s, k, dt) => { back(0.6)(s, k, dt); return { low: 2.1, look: s.eye }; } },
  ],
  9: [
    // up in one of the boxes, with his hands over the front of it. Nobody has sold that box for years
    { id: 'box', ok: (p, L, s) => p.z < 8.5 && p.z > -11 && Math.abs(p.x) < 8 && { x: 8.35 * (s.S = p.x > 0 ? -1 : 1), y: 3.36 + (p.z < -3 ? 3.05 : 0), z: p.z < -3 ? 2.4 : -4.0, yaw: -E * s.S }, rim: 0.07, stare: 0.8, out: 1.5, clear: true, far: 5, pose: (s) => ({ look: s.eye, low: 2.2 }), gone: (s, k, dt) => { s.x += dt * 0.9 * s.S; return { low: 2.2, look: s.eye }; } },
    // from the stage, looking out: the audience is painted on board. One of them isn't
    { id: 'balcony', ok: (p, L, s) => p.z < -11.7 && Math.abs(p.x) < 8 && { x: r(-6, 6), y: 3.36, z: 4.75, yaw: PI }, rim: 0.09, stare: 1.0, out: 1.6, clear: true, far: 9, pose: (s) => ({ tall: 0.2, look: s.eye }), gone: (s, k, dt) => { s.y -= dt * 1.6 * k; return { tall: 0, look: s.eye }; } },
    // backstage: at the end of the passage, on the floor, with his face down. You could take him for something left out for the dustmen
    { id: 'passage', below: true, ok: end(10, 15, 0.35), rim: 0.04, stare: 0.9, out: 1.2, pose: (s) => ({ crawl: 1, duck: s.t > 2.5 ? 0 : 1, look: s.t > 2.5 ? s.eye : null }), gone: (s, k, dt) => { back(3.4)(s, k, dt); return { crawl: 1, look: s.eye }; } },
  ],
};
SHOW[9.5] = [SHOW[1][1]]; // Level 1, again: the windows are bricked up, but the stairs are still there
// where car i of the big wheel is
function car(L, i) { const a = L.P.wheelA + ((i + 1) / WHEEL.n) * PI * 2; return [WHEEL.x + Math.cos(a) * WHEEL.r, WHEEL.y + Math.sin(a) * WHEEL.r - 2.36]; }

const KEY = 'fr_there', nap = new URLSearchParams(location.search).has('debug');
// the levels you have caught him on
export const caughtOn = new Set((nap ? '' : localStorage.getItem(KEY) || '').split(',').filter(Boolean).map(Number));
function saw(no) { if (caughtOn.has(no) || no % 1) return; caughtOn.add(no); if (!nap) try { localStorage.setItem(KEY, [...caughtOn].join(',')); } catch { /* a private window */ } }
const NINE = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const sightings = () => { const n = caughtOn.size; return n ? (n === 9 ? 'You have seen it on all nine of the other levels. It was there before you looked.' : `You have seen it on ${NINE[n]} of the other nine levels. It was on all of them.`) : ''; };

export class There {
  constructor(g) { this.g = g; this.m = null; this.s = null; this.v = V(); this.eye = V(); this.dir = V(); }
  begin(no, L) {
    this.end(); if (!SHOW[no] || !L || !L.scene) return; this.no = no; this.L = L; this.A = this.g.audio; this.wait = r(38, 70); this.n = 0; this.last = null;
    try { const q = this.g.gfx.q; this.m = new Nobody(!!q.lite); this.hold = new THREE.Group(); this.hold.add(this.m.root); L.scene.add(this.hold); this.hold.traverse((o) => { o.userData.dynamic = true; }); this.m.visible = false; this.mc = this.m.mesh.castShadow; } catch (e) { console.error('there', e); this.m = null; }
  }
  end() { if (this.s) this.off(true); if (this.m) { this.hold.removeFromParent(); this.m.dispose(); } this.m = this.L = null; }
  warm(on) { if (!this.m || this.s) return; this.m.visible = on; if (on) { this.hold.position.set(0, 0, 0); this.hold.rotation.y = 0; this.m.pose(0.01, { x: 0, z: 0, yaw: 0 }); this.hold.updateMatrixWorld(true); } else this.m.settle(); }
  // put him there now, whatever you are doing (the trailer, and testing)
  show(i, at = null) { const D = typeof i === 'string' ? SHOW[this.no].find((d) => d.id === i) : SHOW[this.no][i], s = { t: 0, S: 1, L: this.L, eye: this.eye.copy(this.g.gfx.camera.position) }; const q = D.ok(this.g.player.pos, this.L, s); if (!q && !at) return null; Object.assign(s, q || {}, at || {}); return this.on(D, s); }
  on(D, s) { this.D = D; this.s = Object.assign(s, { t: 0, seen: 0, stare: 0, away: 0, k: 0, quiet: false }); this.m.settle(); this.m.U.rim.value = D.rim || 0.04; this.m.visible = true; this.draw(0.001); return s; }
  draw(dt) {
    const D = this.D, s = this.s, m = this.m; s.eye = this.eye.copy(this.g.gfx.camera.position); const o = s.k > 0 ? D.gone(s, clamp(s.k), dt) : D.pose(s, dt); this.hold.position.set(0, s.y, 0); this.hold.rotation.y = 0;
    // he stands still while something carries him; or runs on the spot while the country goes by
    let x = s.x, z = s.z; if (D.ride) { this.hold.position.set(s.x, s.y, s.z); this.hold.rotation.y = s.yaw; x = z = 0; } else if (D.run) { s.run = (s.run || 0) + dt * D.run; this.hold.position.z = s.run + s.z; z = -s.run; }
    let look = o.look; if (look) { look = this.v.copy(look).sub(this.hold.position); if (D.ride) look.applyAxisAngle(UP, -s.yaw); look = look.clone(); } m.pose(Math.max(dt, 1e-3), { speed: 1, ...o, x, z, yaw: D.ride ? 0 : s.yaw, look }); this.hold.updateMatrixWorld(true);
  }
  // is that in front of you, and is anything in the way
  sees(q) {
    const g = this.g, c = g.gfx.camera, v = this.v.copy(q).project(c); if (v.z >= 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98) return false; const a = c.position, D = this.D, h = D.glass;
    if (h) { const [ax, at, x0, x1, y0, y1] = h, k = (at - a[ax]) / (q[ax] - a[ax]); if (k <= 0 || k >= 1) return false; const u = ax === 'z' ? lerp(a.x, q.x, k) : lerp(a.z, q.z, k), y = lerp(a.y, q.y, k); return u > x0 && u < x1 && y > y0 && y < y1; }
    if (D.panes) { const k = (-2 - a.x) / (q.x - a.x), z = lerp(a.z, q.z, k), y = lerp(a.y, q.y, k); return this.L.P.winAt.some((w) => w[0] < 0 && Math.abs(z - w[1]) < w[2] / 2 && y > w[3] && y < w[4]); }
    return D.clear || !(this.A.block && this.A.block(a, { x: q.x, y: q.y, z: q.z }));
  }
  head(out = this.dir) { return out.copy(this.m.headPos).applyMatrix4(this.hold.matrixWorld); }
  update(dt, live, calm) {
    if (!this.m || !this.L) return; const g = this.g, p = g.player.pos;
    if (!this.s) {
      const h = g.dread.h; if (!live || !calm || (h && (h.busy ?? h.on)) || h?.hq > 0 || (this.wait -= dt) > 0) return; g.gfx.camera.updateMatrixWorld(); const set = SHOW[this.no].filter((d) => !!d.below === below(this.L)), all = set.filter((d) => d !== this.last || set.length === 1), D = all[(R() * all.length) | 0]; if (!D) { this.last = null; return; } const s = { S: 1, L: this.L, eye: this.eye }, q = D.ok(p, this.L, s); this.wait = 1.5; this.last = set.length > 1 && R() < 0.3 ? null : this.last; if (!q) return;
      Object.assign(s, q); if (D.far && Math.hypot(s.x - p.x, s.z - p.z) < D.far) return; this.on(D, s); const seen = this.sees(this.head()); if (seen !== !!D.open && seen) { this.off(true); this.wait = 1; } return; // (never appears where you are looking, unless he walks on)
    }
    const D = this.D, s = this.s; s.t += dt; if (!live) { this.off(true); this.wait = r(12, 25); return; } g.gfx.camera.updateMatrixWorld(); this.draw(dt); const h = this.head(), on = this.sees(h), d = h.distanceTo(g.gfx.camera.position);
    if (on) { s.seen += dt; s.away = 0; g.gfx.camera.getWorldDirection(this.v); const a = this.v.angleTo(h.clone().sub(g.gfx.camera.position)); if (a < 0.16) s.stare += dt; if (!s.quiet && s.seen > 0.4) { s.quiet = true; this.A.duckAll(0.5, 1.6); } } else s.away += dt;
    if (s.k > 0) { if ((s.k += dt / D.out) >= 1 || (!on && s.away > 0.4)) this.off(); return; }
    if (s.done || (s.seen > 0.3 && s.away > 0.7) || (!on && (s.t > 32 || (!calm && s.away > 0.3)))) return this.off();
    if (s.stare > D.stare || s.seen > 7 || (on && d < (D.near || 3.4)) || (on && !calm)) s.k = 0.001;
  }
  // (saw1: you looked right at him. It doesn't mean you knew)
  off(hard = false) {
    const s = this.s; this.s = null; this.m.visible = false; this.last = this.D; const saw1 = s.stare > 0.3; if (s.quiet) this.A.duckAll(1, hard ? 0.2 : 1.1);
    if (saw1 && !hard) { saw(this.no); this.n++; for (let i = 0; i < 3; i++) this.A.hit('tick', { gain: 0.5 - 0.1 * i, rate: 0.55, at: 1.0 + i, rev: 0.6 }); } this.wait = saw1 || s.seen > 0.3 ? r(75, 130) * (1 + 0.5 * this.n) : r(14, 30);
  }
}
