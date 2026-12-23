// Occlusion culling. Before each frame it works out, from where the camera is, which things are completely behind a wall (or too
// small to cover a pixel), and leaves them out of the picture. Things outside the view are already skipped by three.js, once the
// scenery is in pieces small enough to skip: that is what the cells in builder.js are for.
//
// The test is exact, never a guess: a wall is a convex box, so if all eight corners of an object's bounding box are hidden by the
// same wall, all of it is. Hidden things still cast shadows (a lamp may see what you can't).
import * as THREE from 'three';

// The far version of something detailed. Swapped in once the nearest part of it is d metres away, and always in reflections.
const LODS = new Set();
export function farVersion(mesh, geo, d) { mesh.userData.lod = { near: mesh.geometry, far: geo, d, now: false }; LODS.add(mesh); return mesh; }
export function forgetFar() { for (const m of LODS) { m.userData.lod.far.dispose(); m.geometry = m.userData.lod.near; } LODS.clear(); } // the level has gone
export function lowDetail(on) { for (const m of LODS) { const L = m.userData.lod; m.geometry = on || L.now ? L.far : L.near; } }
const PAD = 0.05, TINY = 0.0016;
export class Culler {
  constructor(renderer) {
    this.on = true; this.stat = { units: 0, hidden: 0, tiny: 0, ms: 0 }; this.map = new WeakMap(); this.known = new WeakMap(); this.hid = []; this.v = new THREE.Vector3(); this.b = new THREE.Box3(); this.near = [];
    const sm = renderer.shadowMap, base = sm.render.bind(sm); // lamps look at everything. The torch is held next to your eye, so what you can't see, it can't light
    sm.render = (lights, scene, camera) => { if (!this.hid.length || !lights.length) return base(lights, scene, camera); const far = lights.filter((l) => !l.userData.atEye), near = lights.filter((l) => l.userData.atEye); if (far.length) { this.show(); base(far, scene, camera); this.hide(); } if (near.length) base(near, scene, camera); };
  }
  // walls: [{x0,x1,z0,z1,h,ref}]. Anything marked clear or glass can be seen through, so it hides nothing. Pieces of the same wall that touch are joined, so a long wall hides long things. A shut door is a
  // piece of wall like any other, so all of it is worked out again whenever one opens or shuts
  walls(list) {
    const W = list.filter((w) => !(w.ref || w).off && w.h > 1.3 && !w.clear && !(w.ref || w).glass && Math.max(w.x1 - w.x0, w.z1 - w.z0) > 0.7).map((w) => ({ x0: w.x0, x1: w.x1, z0: w.z0, z1: w.z1, y0: w.y0 ?? -0.5, h: w.h, ref: w.ref || w })); let go = true; const eq = (a, b) => Math.abs(a - b) < 0.02;
    while (go) { go = false; for (let i = 0; i < W.length && !go; i++) for (let j = i + 1; j < W.length; j++) { const a = W[i], b = W[j]; if (!eq(a.h, b.h) || a.door || b.door) continue; const x = eq(a.x0, b.x0) && eq(a.x1, b.x1) && a.z0 <= b.z1 + 0.03 && b.z0 <= a.z1 + 0.03, z = eq(a.z0, b.z0) && eq(a.z1, b.z1) && a.x0 <= b.x1 + 0.03 && b.x0 <= a.x1 + 0.03; if (x || z) { W[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1), y0: a.y0, h: a.h, ref: a.ref }; W.splice(j, 1); go = true; break; } } }
    // only the core of a wall hides things: paint, windows and pictures on its near side sit inside or against the box, and must stay
    for (const w of W) { const x = w.x1 - w.x0, z = w.z1 - w.z0; if (Math.min(x, z) > 0.03) { if (x < z) { w.x0 += x / 2 - 0.012; w.x1 -= x / 2 - 0.012; } else { w.z0 += z / 2 - 0.012; w.z1 -= z / 2 - 0.012; } } } return W;
  }
  attach(scene, list) { this.map.set(scene, { list, sig: this.sig(list), walls: this.walls(list), units: null, seen: -1, n: 0 }); }
  sig(list) { let s = 7; for (const w of list) s = (s * 31 + ((w.ref || w).off ? 1 : 2)) | 0; return s; }
  collect(S, scene) {
    const U = []; scene.traverse((o) => { if (!(o.isMesh || o.isPoints) || !o.geometry || !o.frustumCulled || o.userData.always) return; const old = this.known.get(o); if (old && (old.g === o.geometry || o.userData.lod) && old.n === (o.isInstancedMesh ? o.count : 0)) { U.push(old); return; } const g = o.geometry; if (!g.boundingBox && !o.isInstancedMesh) g.computeBoundingBox(); let bb = g.boundingBox; if (o.isInstancedMesh) { o.computeBoundingBox(); bb = o.boundingBox; } if (!bb || bb.isEmpty() || !Number.isFinite(bb.min.x)) return; const u = { o, g, bb: bb.clone(), n: o.isInstancedMesh ? o.count : 0, m: new Float32Array(16).fill(NaN), c: new Float32Array(6), r: 0, w: null, mask: 1, soft: o.isInstancedMesh || !!(o.material && o.material.isShaderMaterial) }; this.known.set(o, u); U.push(u); }); S.units = U; S.n = 0;
  }
  // is all of box c behind wall w, seen from the eye?
  behind(ex, ey, ez, c, w) {
    for (let i = 0; i < 8; i++) { const px = i & 1 ? c[3] : c[0], py = i & 2 ? c[4] : c[1], pz = i & 4 ? c[5] : c[2]; let t0 = 0, t1 = 1, d = px - ex;
      if (d > -1e-7 && d < 1e-7) { if (ex < w.x0 || ex > w.x1) return false; } else { let a = (w.x0 - ex) / d, b = (w.x1 - ex) / d; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return false; } d = pz - ez;
      if (d > -1e-7 && d < 1e-7) { if (ez < w.z0 || ez > w.z1) return false; } else { let a = (w.z0 - ez) / d, b = (w.z1 - ez) / d; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return false; } d = py - ey;
      if (d > -1e-7 && d < 1e-7) { if (ey < w.y0 || ey > w.h) return false; } else { let a = (w.y0 - ey) / d, b = (w.h - ey) / d; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return false; } } return true;
  }
  begin(scene, camera) {
    this.hid.length = 0; const S = this.map.get(scene); if (!this.on || !S) return; const T0 = performance.now(); if (!S.units || ++S.n > 240) { this.collect(S, scene); } const sg = this.sig(S.list); if (sg !== S.sig) { S.sig = sg; S.walls = this.walls(S.list); for (const u of S.units) u.w = null; } const e = this.v.setFromMatrixPosition(camera.matrixWorld), ex = e.x, ey = e.y, ez = e.z, W = this.near; let hid = 0, tiny = 0; W.length = 0;
    // the walls that cover most of the view come first
    for (const w of S.walls) { if (w.ref.off) continue; const dx = Math.max(w.x0 - ex, 0, ex - w.x1), dz = Math.max(w.z0 - ez, 0, ez - w.z1), d = Math.hypot(dx, dz); if (d < 0.02) continue; w.k = Math.max(w.x1 - w.x0, w.z1 - w.z0) * (w.h - w.y0) / (d * d + 0.3); W.push(w); } W.sort((a, b) => b.k - a.k); if (W.length > 40) W.length = 40; const tk = TINY * Math.tan((camera.fov || 60) * 0.00873) / 0.7;
    for (const u of S.units) { const o = u.o, M = o.matrixWorld.elements, m = u.m; if (m[12] !== M[12] || m[13] !== M[13] || m[14] !== M[14] || m[0] !== M[0] || m[5] !== M[5] || m[10] !== M[10] || m[8] !== M[8] || m[1] !== M[1]) { for (let i = 0; i < 16; i++) m[i] = M[i]; const b = this.b.copy(u.bb).applyMatrix4(o.matrixWorld), q = u.soft ? 0.35 : PAD, c = u.c; c[0] = b.min.x - q; c[1] = b.min.y - q; c[2] = b.min.z - q; c[3] = b.max.x + q; c[4] = b.max.y + q; c[5] = b.max.z + q; u.r = Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / 2; }
      const c = u.c, L = o.userData.lod; if (L) { L.now = Math.hypot(Math.max(c[0] - ex, 0, ex - c[3]), Math.max(c[1] - ey, 0, ey - c[4]), Math.max(c[2] - ez, 0, ez - c[5])) > L.d; o.geometry = L.now ? L.far : L.near; } let h = false; const x = (c[0] + c[3]) / 2 - ex, y = (c[1] + c[4]) / 2 - ey, z = (c[2] + c[5]) / 2 - ez; if (!u.soft && u.r * u.r < tk * tk * (x * x + y * y + z * z)) { h = true; tiny++; } else if (u.w && !u.w.ref.off && this.behind(ex, ey, ez, c, u.w)) h = true; else { u.w = null; for (const w of W) if (this.behind(ex, ey, ez, c, w)) { u.w = w; h = true; break; } }
      if (h && o.layers.mask) { u.mask = o.layers.mask; this.hid.push(u); hid++; } }
    this.hide(); const s = this.stat; s.units = S.units.length; s.hidden = hid; s.tiny = tiny; s.walls = W.length; s.ms = performance.now() - T0;
  }
  hide() { for (const u of this.hid) u.o.layers.mask = 0; } show() { for (const u of this.hid) u.o.layers.mask = u.mask; }
  end() { this.show(); this.hid.length = 0; }
}
