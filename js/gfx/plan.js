// BIG PLACES. A level hands over a floor plan (a list of rectangles, and which of them are joined and how) and gets back walls, floors,
// ceilings, skirting, doorways, doors that open and shut, and everything that is solid.
//
// Nothing is drawn unless you could see it. Every room keeps its own things in its own group. Each frame, starting from the room the camera
// is in, it looks out through every opening, and through the openings it can see through those, and so on. A shut door is not an opening.
// Rooms it never reached are switched off, whole.
import * as THREE from 'three';
import { V, Batcher, boxFaces, boxMesh, mesh, moldingRun, profile, lathe } from './builder.js';

export const T = 0.16;
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), eq = (a, b) => Math.abs(a - b) < 0.01;
const PRO = { base: [[0, 0], [0.018, 0], [0.018, 0.115], [0.012, 0.128], [0.008, 0.142], [0, 0.145]], crown: [[0, 0], [0, -0.13], [0.01, -0.125], [0.016, -0.11], [0.045, -0.07], [0.07, -0.04], [0.09, -0.022], [0.1, -0.012], [0.11, 0]], rail: [[0, -0.03], [0.016, -0.026], [0.022, 0], [0.03, 0.012], [0.03, 0.024], [0, 0.03]] };
const SIDES = { w: ['x', 'ox0', 1], e: ['x', 'ox1', -1], n: ['z', 'oz0', 1], s: ['z', 'oz1', -1] };

export class Plan {
  // rooms: { id: { r: [x0, z0, x1, z1], h, wall, floor, ceil, trim, dado: { y, mat }, ... } }: r is where the middle of each wall goes, so neighbours share a line
  // doors: [{ a, b, at, w, y, open, leaf, id, locked }]: at is where along the shared wall; open joins the two rooms along all of it; leaf is a real door
  constructor({ rooms, doors, h = 2.9, dx = 0, dz = 0 }) {
    this.rooms = {}; this.gaps = []; this.leaves = []; this.vis = new Set(); this.last = null; this.stat = { rooms: 0, seen: 0 };
    for (const [id, d] of Object.entries(rooms)) { const [a, b, c, e] = d.r, ox0 = a + dx, oz0 = b + dz, ox1 = c + dx, oz1 = e + dz; this.rooms[id] = { h, ...d, id, ox0, oz0, ox1, oz1, x0: ox0 + T / 2, x1: ox1 - T / 2, z0: oz0 + T / 2, z1: oz1 - T / 2, cx: (ox0 + ox1) / 2, cz: (oz0 + oz1) / 2, gaps: [] }; }
    for (const d of doors) {
      const A = this.rooms[d.a], B = d.b ? this.rooms[d.b] : null; if (!A || (d.b && !B)) throw new Error(`plan: no room ${d.a} or ${d.b}`); let axis, at, lo, hi, sa, sb;
      if (B) { if (eq(A.ox1, B.ox0)) [axis, at, sa, sb] = ['x', A.ox1, 'e', 'w']; else if (eq(A.ox0, B.ox1)) [axis, at, sa, sb] = ['x', A.ox0, 'w', 'e']; if (axis && Math.min(A.oz1, B.oz1) - Math.max(A.oz0, B.oz0) < 0.5) axis = null; if (!axis) { if (eq(A.oz1, B.oz0)) [axis, at, sa, sb] = ['z', A.oz1, 's', 'n']; else if (eq(A.oz0, B.oz1)) [axis, at, sa, sb] = ['z', A.oz0, 'n', 's']; else throw new Error(`plan: ${d.a} and ${d.b} don't touch`); } const k = axis === 'x' ? 'z' : 'x'; lo = Math.max(A['o' + k + 0], B['o' + k + 0]); hi = Math.min(A['o' + k + 1], B['o' + k + 1]); if (hi - lo < 0.7) throw new Error(`plan: ${d.a} and ${d.b} hardly touch`); }
      else { sa = d.side; axis = SIDES[sa][0]; at = A[SIDES[sa][1]]; const k = axis === 'x' ? 'z' : 'x'; lo = A['o' + k + 0]; hi = A['o' + k + 1]; }
      const w = d.w ?? 1.0, o = axis === 'x' ? dz : dx, c = d.at === undefined ? (lo + hi) / 2 : d.at + o, H = Math.min(A.h, B ? B.h : A.h), g = { ...d, axis, pos: at, A, B, sa, sb, open: !!d.open, a0: d.open ? lo + T / 2 : c - w / 2, a1: d.open ? hi - T / 2 : c + w / 2, y: d.open ? H : (d.y ?? 2.08) }; if (g.a0 < lo + 0.07 || g.a1 > hi - 0.07) throw new Error(`plan: the door from ${d.a} to ${d.b} doesn't fit`); g.mid = axis === 'x' ? V(at, 0, (g.a0 + g.a1) / 2) : V((g.a0 + g.a1) / 2, 0, at); this.gaps.push(g); A.gaps.push(g); if (B) B.gaps.push(g);
    }
    // how far light gets: a room, and a little way out through any side that is wide open
    for (const r of Object.values(this.rooms)) { const L = [r.x0, r.z0, r.x1, r.z1]; for (const g of r.gaps) if (g.open) { const s = g.A === r ? g.sa : g.sb, i = { w: 0, n: 1, e: 2, s: 3 }[s]; L[i] += i < 2 ? -1.8 : 1.8; } r.lb = L; }
  }
  get ids() { return Object.keys(this.rooms); }
  // the doors that are shut, as walls
  get shut() { const L = (this._shut ||= []); L.length = 0; for (const d of this.leaves) if (!d.col.off) L.push(d.col); return L; }
  at(x, z, pad = 0.09) { const q = this.last && this.rooms[this.last], inn = (r) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad; if (q && inn(q)) return q.id; for (const id in this.rooms) if (inn(this.rooms[id])) return (this.last = id); return null; }
  // the rooms within n openings of this one, and how many it takes
  near(id, n = 2) { const D = new Map([[id, 0]]); let F = [id]; for (let i = 1; i <= n; i++) { const N = []; for (const k of F) for (const g of (this.rooms[k] || { gaps: [] }).gaps) { const o = g.A.id === k ? g.B : g.A; if (o && !D.has(o.id)) { D.set(o.id, i); N.push(o.id); } } F = N; } return D; }
  gap(id) { return this.gaps.find((g) => g.id === id); }

  // ------------------------------------------------------------------ walls
  // ctx: { scene, colliders }. mats(room) may fill in anything the plan left out. Returns this
  build(ctx, { mats = {}, cell = 0, rail = false } = {}) {
    this.ctx = ctx; this.root = new THREE.Group(); ctx.scene.add(this.root); const lines = new Map(), line = (axis, at) => { const k = axis + at.toFixed(2); let l = lines.get(k); if (!l) lines.set(k, (l = { axis, at, iv: [], gaps: [] })); return l; };
    const shape = (p) => profile(p), B0 = shape(PRO.base), C0 = shape(PRO.crown), R0 = shape(PRO.rail);
    for (const r of Object.values(this.rooms)) {
      r.g = new THREE.Group(); r.g.name = r.id; r.g.userData.room = r.id; this.root.add(r.g); r.b = new Batcher(cell ? (x, z) => Math.floor(x / cell) * 97 + Math.floor(z / cell) : null); const b = r.b, m = { ...mats, ...r }; for (const k of ['wall', 'floor', 'ceil', 'trim']) r[k] = m[k]; const { x0, x1, z0, z1, h, wall, floor, ceil, trim } = r;
      if (floor) boxFaces(b, r.ox0, r.ox1, 0, 0, r.oz0, r.oz1, { py: floor }, { cast: false }); if (ceil) boxFaces(b, r.ox0, r.ox1, h, h, r.oz0, r.oz1, { ny: ceil }, { cast: true });
      for (const [sd, at, a0, a1, n, f] of [['w', x0, z0, z1, V(1, 0, 0), 'px'], ['e', x1, z0, z1, V(-1, 0, 0), 'nx'], ['n', z0, x0, x1, V(0, 0, 1), 'pz'], ['s', z1, x0, x1, V(0, 0, -1), 'nz']]) {
        const X = sd === 'w' || sd === 'e', D = r.gaps.filter((g) => (g.A === r ? g.sa : g.sb) === sd).sort((p, q) => p.a0 - q.a0), bp = X ? V(at, 0, 0) : V(0, 0, at); let cur = a0, c0 = a0; const put = (a, c, y0, y1) => { if (c - a < 0.002 || y1 - y0 < 0.002) return; const D = r.dado; for (const [u, v, w] of D && y0 < D.y && y1 > D.y ? [[y0, D.y, D.mat], [D.y, y1, wall]] : [[y0, y1, wall]]) if (X) boxFaces(b, at, at, u, v, a, c, { [f]: w }); else boxFaces(b, a, c, u, v, at, at, { [f]: w }); };
        line(X ? 'x' : 'z', X ? (sd === 'w' ? r.ox0 : r.ox1) : sd === 'n' ? r.oz0 : r.oz1).iv.push([X ? r.oz0 : r.ox0, X ? r.oz1 : r.ox1, h]);
        for (const d of [...D, { a0: a1, a1, y: h, end: true }]) { put(cur, d.a0, 0, h); if (!d.end) put(d.a0, d.a1, d.y, h); const e = d.end ? d.a0 : d.open ? d.a0 : d.a0 - 0.1; if (trim && e > c0 + 0.02) { moldingRun(b, trim, B0, n, bp, c0, e, 0); if (rail || r.rail) moldingRun(b, trim, R0, n, bp, c0, e, r.rail > 0.2 ? r.rail : 0.95); } cur = d.a1; c0 = d.open ? d.a1 : d.a1 + 0.1; }
        if (trim && r.crown !== false) { let q = a0; for (const d of [...D.filter((g) => g.open && g.y > h - 0.05), { a0: a1, a1 }]) { if (d.a0 > q + 0.02) moldingRun(b, trim, C0, n, bp, q, d.a0, h); q = d.a1; } }
      }
    }
    // doorways, and the ends of walls
    for (const g of this.gaps) {
      const X = g.axis === 'x', lo = g.pos - T / 2, hi = g.pos + T / 2, b = g.A.b, mt = g.open ? g.A.wall : g.A.trim || g.A.wall, R = (a, c, y0, y1, f) => (X ? boxFaces(b, lo, hi, y0, y1, a, c, f) : boxFaces(b, a, c, y0, y1, lo, hi, f)), [p, q] = X ? ['pz', 'nz'] : ['px', 'nx']; line(g.axis, g.pos).gaps.push([g.a0, g.a1]);
      R(g.a0, g.a0, 0, g.y, { [p]: mt }); R(g.a1, g.a1, 0, g.y, { [q]: mt }); if (!g.open || (g.B && !eq(g.A.h, g.B.h))) R(g.a0, g.a1, g.y, g.y, { ny: mt }); if (g.open) continue;
      for (const s of [-1, 1]) { const Q = s > 0 ? hi : lo, own = (g.sa === 'e' || g.sa === 's' ? s < 0 : s > 0) ? g.A : g.B || g.A, tm = own.trim || mt, c0 = Math.min(Q, Q + s * 0.022), c1 = Math.max(Q, Q + s * 0.022), w = 0.09, bar = (a, c, y0, y1) => own.b.add(X ? boxMesh(tm, c0, c1, y0, y1, a, c) : boxMesh(tm, a, c, y0, y1, c0, c1)); bar(g.a0 - w, g.a0, 0, g.y + w); bar(g.a1, g.a1 + w, 0, g.y + w); bar(g.a0, g.a1, g.y, g.y + w); bar(g.a0 - w - 0.02, g.a1 + w + 0.02, g.y + w, g.y + w + 0.028); }
    }
    this.solid = []; for (const l of lines.values()) { const iv = l.iv.sort((a, b) => a[0] - b[0]), M = []; for (const q of iv) { const e = M.at(-1); if (e && q[0] <= e[1] + 0.01) { e[1] = Math.max(e[1], q[1]); e[2] = Math.max(e[2], q[2]); } else M.push([...q]); } for (const [a, c, h] of M) { let cur = a - T / 2; const end = c + T / 2, put = (u, v) => { if (v - u > 0.02) { const k = l.axis === 'x' ? { x0: l.at - T / 2, x1: l.at + T / 2, z0: u, z1: v, h, wall: true } : { x0: u, x1: v, z0: l.at - T / 2, z1: l.at + T / 2, h, wall: true }; this.solid.push(k); ctx.colliders.push(k); } }; for (const [u, v] of l.gaps.filter((q) => q[0] < c && q[1] > a).sort((p, q) => p[0] - q[0])) { put(cur, u); cur = v; } put(cur, end); } }
    return this;
  }
  // put something in a room: fn gets a ctx whose batch and scene belong to that room, so it goes away when the room does
  fill(id, fn) { const r = this.rooms[id]; return fn({ ...this.ctx, b: r.b, scene: r.g }, r); }
  finish() { let n = 0; for (const r of Object.values(this.rooms)) { n += r.b.build(r.g).length; r.g.updateMatrixWorld(true); } return n; }

  // ------------------------------------------------------------------ doors
  // make(w, h) gives a leaf: a group with its hinge at x 0, reaching to x w, 4 cm thick about z 0. onDoor(door, opening, who) for the noise
  hang(make) { for (const g of this.gaps) if (g.leaf) this.leaves.push(new Leaf(this, g, make(g.a1 - g.a0 - 0.012, g.y - 0.012, g))); return this.leaves; }

  // ------------------------------------------------------------------ what can be seen
  // the opening between two rooms, if you can see through it
  through(g) { return !(g.door && g.door.k < 0.02 && !g.door.glass); }
  look(ex, ez) {
    const id = this.at(ex, ez) || this.last, S = this.vis; S.clear(); if (!id) { for (const k in this.rooms) S.add(k); return S; } let guard = 0;
    const ends = (g) => (g.axis === 'x' ? [[g.pos, g.a0], [g.pos, g.a1]] : [[g.a0, g.pos], [g.a1, g.pos]]), X = (a, b) => a[0] * b[1] - a[1] * b[0], visit = (r, L, R, from) => {
      S.add(r.id); if (++guard > 400) return; for (const g of r.gaps) { if (g === from || !g.B || !this.through(g)) continue; const o = g.A === r ? g.B : g.A, near = Math.abs((g.axis === 'x' ? ex : ez) - g.pos) < 0.3 && (g.axis === 'x' ? ez : ex) > g.a0 - 0.3 && (g.axis === 'x' ? ez : ex) < g.a1 + 0.3; if (near) { if (!S.has(o.id)) visit(o, null, null, g); continue; }
        let [p, q] = ends(g).map(([x, z]) => [x - ex, z - ez]); if (X(q, p) < 0) [p, q] = [q, p]; /* p is on the left */ let l = p, m = q; if (L) { if (X(p, L) <= 0) l = L; if (X(R, q) <= 0) m = R; if (X(m, l) <= 1e-6) continue; } visit(o, l, m, g); } };
    visit(this.rooms[id], null, null, null); return S;
  }
  // only what you can see, and whatever keep says (somewhere a monster is, if you could see it)
  update(dt, cam, keep = null) { for (const d of this.leaves) d.update(dt); if (!cam) return; const S = this.look(cam.x, cam.z); let n = 0; for (const id in this.rooms) { const v = S.has(id) || !!(keep && keep.has(id)); this.rooms[id].g.visible = v; if (v) n++; } this.stat.seen = n; this.stat.rooms = this.ids.length; }
  sees(id) { return this.vis.has(id); }
  showAll() { for (const id in this.rooms) this.rooms[id].g.visible = true; }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); const C = this.ctx.colliders; for (const c of [...this.solid, ...this.leaves.map((l) => l.col)]) { const i = C.indexOf(c); if (i >= 0) C.splice(i, 1); } }
}

// a door. It opens away from whoever opened it, stays how you left it, and is solid when it is shut
export class Leaf {
  constructor(plan, g, m) { const X = g.axis === 'x', y = g.y; this.plan = plan; this.gap = g; g.door = this; this.id = g.id; this.g = new THREE.Group(); this.g.add(m); this.X = X; this.g.position.set(X ? g.pos : g.a0 + 0.006, 0.006, X ? g.a1 - 0.006 : g.pos); this.base = X ? PI / 2 : 0; this.g.rotation.y = this.base; this.g.traverse((o) => { o.userData.dynamic = true; }); this.hold = new THREE.Group(); this.hold.add(this.g); plan.root.add(this.hold); this.k = 0; this.want = 0; this.dir = 1; this.sp = 2.6; this.locked = !!g.locked; this.glass = !!g.glass; this.col = { x0: X ? g.pos - 0.03 : g.a0, x1: X ? g.pos + 0.03 : g.a1, z0: X ? g.a0 : g.pos - 0.03, z1: X ? g.a1 : g.pos + 0.03, h: y, door: this, off: false }; plan.ctx.colliders.push(this.col); this.at = V(g.mid.x, 1.05, g.mid.z); }
  get shut() { return this.k < 0.5 && !this.want; }
  // which way to swing, so that it goes away from x, z
  side(x, z) { return (this.X ? x - this.gap.pos : z - this.gap.pos) > 0 ? 1 : -1; }
  open(x, z, sp = 2.6) { if (this.want) return false; this.dir = this.side(x, z); this.want = 1; this.sp = sp; this.col.off = true; return true; }
  close(sp = 3) { if (!this.want) return false; this.want = 0; this.sp = sp; return true; }
  set(open, x = 0, z = 0) { if (open) { this.dir = this.side(x, z); this.want = this.k = 1; this.col.off = true; } else { this.want = this.k = 0; this.col.off = false; } this.pose(); }
  pose() { const e = this.k * this.k * (3 - 2 * this.k); this.g.rotation.y = this.base + this.dir * e * 1.62 + (this.jolt || 0); }
  update(dt) {
    if (this.jolt) { this.jolt *= Math.exp(-dt * 14); if (Math.abs(this.jolt) < 0.002) this.jolt = 0; this.pose(); } if (this.k !== this.want) { const d = Math.sign(this.want - this.k) * dt * this.sp; this.k = clamp(this.k + d); if (Math.abs(this.k - this.want) < 0.004) this.k = this.want; if (!this.want && this.k < 0.15) { const p = this.plan.who && this.plan.who(), c = this.col; if (p && p.x > c.x0 - 0.3 && p.x < c.x1 + 0.3 && p.z > c.z0 - 0.3 && p.z < c.z1 + 0.3) { this.want = 1; } else { this.col.off = false; } } this.pose(); if (this.k === 0 && this.onShut) this.onShut(this); }
    const A = this.gap.A, B = this.gap.B, S = this.plan.vis; this.hold.visible = S.size === 0 || S.has(A.id) || (B && S.has(B.id));
  }
}

// an old house door: four panels, a knob on both sides
export function panelDoor(w, h, { paint, knob, plate = knob }) {
  const g = new THREE.Group(), b = new Batcher(), t = 0.02, P = (x0, x1, y0, y1, z) => b.add(boxMesh(paint, x0, x1, y0, y1, -z, z)), s = 0.1, m = w / 2, y1 = h * 0.4; P(0, s, 0, h, t); P(w - s, w, 0, h, t); P(s, w - s, 0, 0.2, t); P(s, w - s, h - 0.11, h, t); P(s, w - s, y1, y1 + 0.13, t); P(m - 0.045, m + 0.045, 0.2, y1, t); P(m - 0.045, m + 0.045, y1 + 0.13, h - 0.11, t); for (const [a, c] of [[s, m - 0.045], [m + 0.045, w - s]]) for (const [e, f] of [[0.2, y1], [y1 + 0.13, h - 0.11]]) { P(a, c, e, f, 0.007); P(a + 0.03, c - 0.03, e + 0.03, f - 0.03, 0.0125); }
  const K = lathe([[0, 0], [0.026, 0], [0.026, 0.006], [0.011, 0.012], [0.01, 0.03], [0.022, 0.038], [0.03, 0.052], [0.024, 0.066], [0, 0.07]], 18); for (const z of [-1, 1]) { b.add(boxMesh(plate, w - 0.075, w - 0.035, 0.9, 1.08, z > 0 ? t : -t - 0.004, z > 0 ? t + 0.004 : -t)); b.add(mesh(K, knob, w - 0.055, 1.02, z * t, z * PI / 2, 0, 0)); } b.build(g); return g;
}
