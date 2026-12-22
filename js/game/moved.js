// Your torch goes out for a few seconds. This is what is different when it comes back: something for each level, and only where you
// could have been looking at it. Nothing here can touch you before you have had time to see it.
import * as THREE from 'three';
import { canvasMat } from '../gfx/builder.js';
import { POOL } from '../lot/lot.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, R = Math.random, r = (a, b) => a + R() * (b - a), ss = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, bump = (x, z, cx, cz, a, b) => Math.exp(-(((x - cx) / a) ** 2) - ((z - cz) / b) ** 2);
// a bit of open floor in front of you, near to far; the first one you could walk to in a straight line
function ahead(g, L, near, far, rad = 0.4, wide = 0.5) {
  const p = g.player.pos, y = g.player.yaw, cs = L.W.ctx.colliders, hit = (x, z, k) => cs.some((c) => !c.off && x > c.x0 - k && x < c.x1 + k && z > c.z0 - k && z < c.z1 + k);
  for (let i = 0; i < 24; i++) { const a = y + (i < 4 ? r(-0.12, 0.12) : r(-wide, wide)), d = r(near, far), x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d; if (hit(x, z, rad)) continue; let ok = true; for (let k = 0.6; k < d; k += 0.2) if (hit(p.x - Math.sin(a) * k, p.z - Math.cos(a) * k, 0.12)) { ok = false; break; } if (ok) return { x, z, yaw: Math.atan2(p.x - x, p.z - z), d }; } return null;
}
const level = (L, q) => (L.groundAt ? L.groundAt(q.x, q.z) || 0 : 0), dist = (g, q) => Math.hypot(g.player.pos.x - q.x, g.player.pos.z - q.z);
// it stands there and does nothing at all. Then it does. until: how close you can get before it stops waiting
function statue(g, L, d, q, pose, then, { secs = 2.6, until = 1.7 } = {}) {
  const o = d.m.root, t0 = L.time || 0, shots = g.gun ? g.gun.shots : 0; d.state = 'cut'; d.t = 0; if (d.m.reset) d.m.reset(); d.pos.set(q.x, 0, q.z); d.yaw = q.yaw; if (d.push) d.push.set(0, 0, 0); o.position.set(q.x, level(L, q), q.z); o.rotation.set(0, q.yaw, 0); o.scale.y = 1; o.visible = true; d.m.pose({ ...pose, t: t0 });
  return { tick: (dt) => { d.t += dt; d.m.pose({ ...pose, t: t0 }); if (d.state !== 'cut' || L.dying || g.director.active) return false; if (d.t > secs || dist(g, q) < until || (g.gun && g.gun.shots !== shots)) { then(d); return false; } return true; } };
}
const spare = (L) => (L.ai.sim ? L.ai.list.find((q) => q.state === 'off') : null);
// a face in a wet towel, on the carpet, looking up
let towelGeo = null, towelMat = null;
function towel(lite) {
  if (!towelGeo) {
    const n = lite ? 26 : 70, m = lite ? 34 : 92, g = (towelGeo = new THREE.PlaneGeometry(0.62, 0.86, n, m).rotateX(-PI / 2)), P = g.attributes.position; for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), e = Math.min(1, (0.31 - Math.abs(x)) / 0.1) * Math.min(1, (0.43 - Math.abs(z)) / 0.14), head = Math.sqrt(Math.max(0, 1 - (x / 0.145) ** 2 - ((z + 0.02) / 0.2) ** 2)) * 0.115, f = 0.012 * Math.sin(x * 34 + z * 9 + Math.sin(z * 21)) + 0.009 * Math.sin(z * 31 - x * 13);
      let h = head + 0.05 * bump(x, z, 0, -0.02, 0.17, 0.24) + 0.028 * bump(x, z, 0, 0.0, 0.02, 0.045) + 0.012 * bump(x, z, 0, -0.075, 0.09, 0.02) - 0.03 * bump(x, z, 0.05, -0.045, 0.026, 0.02) - 0.03 * bump(x, z, -0.05, -0.045, 0.026, 0.02) - 0.075 * bump(x, z, 0, 0.088, 0.034, 0.046); h += (0.5 + 0.5 * e) * f * (1 - 0.75 * Math.min(1, head * 14)); P.setY(i, 0.006 + Math.max(0, h) * ss(e * 1.5) + 0.004 * Math.max(0, f * 40)); P.setX(i, x * (1 + 0.05 * Math.sin(z * 17))); P.setZ(i, z * (1 + 0.04 * Math.sin(x * 23)));
    } g.computeVertexNormals();
    towelMat = canvasMat(512, 704, (c, w, h) => { c.fillStyle = '#8c877a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { c.fillStyle = R() < 0.5 ? 'rgba(200,196,180,0.09)' : 'rgba(70,60,44,0.09)'; c.fillRect(R() * w, R() * h, 2, 3); } c.fillStyle = 'rgba(74,84,96,0.35)'; for (const y of [0.07, 0.93]) for (const k of [-10, 0, 10]) c.fillRect(0, h * y + k, w, 4); const blot = (x, y, a, col) => { const g = c.createRadialGradient(x, y, 0, x, y, a); g.addColorStop(0, col); g.addColorStop(0.7, col.replace(/[\d.]+\)$/, '0.25)')); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - a, y - a, a * 2, a * 2); }; blot(w * 0.5, h * 0.48, 190, 'rgba(66,52,34,0.55)'); for (const s of [-1, 1]) blot(w * (0.5 + s * 0.081), h * 0.448, 38, 'rgba(20,10,6,0.85)'); blot(w * 0.5, h * 0.602, 46, 'rgba(38,4,3,0.95)'); blot(w * 0.52, h * 0.68, 60, 'rgba(60,8,6,0.5)'); }, { rough: 0.72 });
  } const o = new THREE.Mesh(towelGeo, towelMat); o.castShadow = o.receiveShadow = true; return o;
}
// something left on the floor in front of you. It is gone again once you have turned your back on it
function leave(g, L, make, q, y = 0, after = null) {
  const o = make(); o.position.set(q.x, level(L, q) + y, q.z); o.rotation.y = q.yaw; L.scene.add(o); let t = 0, seen = 0, w = 0; const v = V(0, 0, 0);
  return { tick: (dt) => { t += dt; v.copy(o.position).setY(o.position.y + 0.15).project(g.gfx.camera); const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; if (on) seen += dt; w = on ? 0 : w + dt; if ((seen > 0.6 && w > 1.2) || t > 60 || L.dying) { o.removeFromParent(); if (after) after(o); return false; } return true; }, end: () => o.removeFromParent() };
}

const WHAT = {
  // the chair is in front of you, and it is facing you
  1: (g, L) => { const h = g.dread.h, q = ahead(g, L, 1.7, 3.2, 0.3, 0.7); if (!h || !h.ch || !q) return; h.ch.position.set(q.x, 0, q.z); Object.assign(h.col, { x0: q.x - 0.24, x1: q.x + 0.24, z0: q.z - 0.24, z1: q.z + 0.24 }); h.face(); h.fresh = false; h.idle = 0; h.wait = 20; g.audio.hit('drag', { pos: V(q.x, 0.1, q.z), gain: 1, rate: 1.1 }); },
  // one of them is a great deal closer. Don't look at it for long
  2: (g, L) => { const W = L.watchers, w = W.list.filter((o) => o.state === 'still' && dist(g, o.pos) > 6).sort((a, b) => dist(g, a.pos) - dist(g, b.pos))[0], q = w && !L.L.safeLamp(g.player.pos) && ahead(g, L, 4.2, 5.6, 0.5); if (!q || L.L.lamps.some((l) => l.level > 0.55 && Math.hypot(l.x - q.x, l.z - q.z) < POOL + 0.5)) return; w.home.set(q.x, 0, q.z); w.pos.copy(w.home); w.stare = 0; w.cool = 1.2; W.face(w); W.draw(w, L.time); },
  3: (g, L) => { const q = ahead(g, L, 2.1, 3.3, 0.4, 0.3); return q && leave(g, L, () => towel(!!g.gfx.q.lite), q, 0.004); },
  // his helmet, on the floor, without him in it
  5: (g, L) => { const q = ahead(g, L, 1.9, 3.2, 0.4), H = L.ai.model.helm; if (!q || L.ai.state === 'case') return; return leave(g, L, () => { const o = new THREE.Group(), c = H.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); o.add(c); c.updateMatrixWorld(true); const b = new THREE.Box3(), s = V(0, 0, 0); for (const k of [...c.children]) { b.setFromObject(k).getSize(s); if (s.y > 0.62) k.removeFromParent(); } c.position.y = 0.05; c.rotation.x = -0.12; return o; }, q); },
  // a prize that nobody has won, standing up
  6: (g, L) => { const q = L.wave().max && ahead(g, L, 3.0, 4.6, 0.35), d = q && spare(L); if (!d) return; d.hook = -1; d.hp = 2; return statue(g, L, d, q, { eyes: 0.9, tilt: 0.35, nod: 0.1 }, () => { L.ai.set(d, 'run'); g.audio.giggle(d.pos); }); },
  7: (g, L) => { const q = L.wave().max && ahead(g, L, 3.2, 5, 0.4), d = q && spare(L); if (!d) return; d.hp = 2; d.sp = 1.25; return statue(g, L, d, q, { eyes: 0.5, hung: 0, tilt: 0.25 }, () => L.ai.set(d, 'walk'), { until: 2.0 }); },
  // a passenger, in the gangway. It isn't there for long
  8: (g, L) => { const q = !g.player.seat && ahead(g, L, 2.6, 5, 0.3, 0.2), d = q && spare(L); if (!d) return; g.gloom.again = 0.75; return statue(g, L, d, q, { reach: 0, tilt: 0.4, nod: 0.1 }, () => { L.ai.off(d); d.seat = -1; }, { secs: 1.15, until: 0.9 }); },
  9: (g, L) => { const q = ahead(g, L, 2.6, 4.4, 0.4), d = q && L.ai.run && spare(L); if (!d) return; d.hp = 3; return statue(g, L, d, q, { arms: 1, tilt: 0.35 }, () => L.ai.set(d, L.ai.on ? 'dance' : 'still')); },
};
export class Moved {
  constructor(g) { this.g = g; this.now = null; }
  // the torch is about to come back
  back() { const g = this.g, L = g.level, f = L && WHAT[L.no || g.levelNo]; if (!f || this.now || !L.running || L.dying || g.director.active || g.frozen) return false; try { this.now = f(g, L) || null; } catch (e) { console.error('moved', e); } this.n = (this.n || 0) + 1; return true; }
  // it has just gone out. The shop staff don't need telling twice
  gone(secs) { const L = this.g.level; if (L && g4(this.g, L)) L.ai.free = Math.max(L.ai.free, Math.min(1.6, secs)); }
  update(dt) { if (this.now && !this.now.tick(dt)) this.now = null; }
  drop() { if (this.now && this.now.end) this.now.end(); this.now = null; }
}
const g4 = (g, L) => g.levelNo === 4 && L.ai && L.ai.near < 14 && !L.S.aPower;
