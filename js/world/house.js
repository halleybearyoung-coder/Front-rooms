// The house shell: three rooms (living room, foyer with stairs, dining room), walls with openings,
// moldings, wainscoting, windows, stairs + banister, the dark upstairs, and the street outside.
import * as THREE from 'three';
import { V, boxFaces, faceGeo, moldingRun, PROFILES, lathe, mesh, boxMesh } from '../gfx/builder.js';

export const H = 2.9, T = 0.16;
export const ROOMS = {
  living: { x0: -7, x1: 3, z0: -4, z1: 4 },
  foyer: { x0: 3, x1: 8, z0: -1, z1: 4 },
  dining: { x0: 3, x1: 10, z0: -7, z1: -1 },
};
export function areaAt(x, z) {
  if (x < 3) return 'living';
  if (z > -1) return 'foyer';
  return 'dining';
}
export const STAIRS = { x0: 6.8, x1: 8, zBottom: 3.5, zTop: -1, steps: 15 };
export const WINDOWS = {
  front: [{ a: -5.3, b: -3.5 }, { a: -0.6, b: 1.2 }], // living room, south wall z=4
  y0: 0.85, y1: 2.3,
};

export function buildHouse(ctx) {
  const { b, M, colliders, scene } = ctx;
  const side = {
    living: { mat: M.wallLiving, trim: M.trim, base: true, crown: true, picture: true },
    foyer: { mat: M.wallFoyer, trim: M.trimF, base: true, crown: true, picture: true },
    dining: { mat: M.wallDining, trim: M.trimD, base: true, crown: true, rail: true },
    closet: { mat: M.closet, trim: M.trimF, base: true },
    ext: { mat: M.siding, ext: true },
    extB: { mat: M.sidingB, ext: true },
  };

  // ---------------- floors & ceilings
  const floor = (r, mat, y = 0) => b.addGeo(faceGeo(V(r.x0 - T / 2, y, r.z1 + T / 2), V(1, 0, 0), V(0, 0, -1), r.x1 - r.x0 + T, r.z1 - r.z0 + T, mat.userData.uv), mat, { cast: false });
  const ceil = (x0, x1, z0, z1, mat, y = H) => b.addGeo(faceGeo(V(x0, y, z0), V(1, 0, 0), V(0, 0, 1), x1 - x0, z1 - z0, mat.userData.uv), mat, { cast: true });
  floor(ROOMS.living, M.carpet);
  floor(ROOMS.foyer, M.floorWood, 0.002);
  floor(ROOMS.dining, M.floorWood2, 0.004);
  ceil(-7.1, 3.0, -4.1, 4.1, M.ceiling);
  ceil(3.0, 10.1, -7.1, -1.0, M.ceilingD);
  ceil(3.0, STAIRS.x0, -1.0, 4.1, M.ceilingF);
  ceil(STAIRS.x0, 8.1, 2.1, 4.1, M.ceilingF);
  // roof slab (keeps the moon out, catches nothing visible)
  boxFaces(b, -7.3, 10.3, H + 0.25, H + 0.3, -7.3, 4.3, { py: M.roof }, { cast: true, receive: false });
  // thresholds between floors
  b.add(boxMesh(M.brassDull, 2.92, 3.08, 0, 0.012, 0.7, 2.9));
  b.add(boxMesh(M.oak, 2.92, 3.08, 0, 0.012, -3.4, -1.6));

  // ---------------- walls
  const W = (cfg) => wall(ctx, side, cfg);
  const fw = WINDOWS.front;
  W({ axis: 'z', at: -4, from: -7, to: 3, neg: 'ext', pos: 'living' });
  W({ axis: 'z', at: 4, from: -7, to: 3, neg: 'living', pos: 'ext', openings: fw.map((w) => ({ a: w.a, b: w.b, y0: WINDOWS.y0, y1: WINDOWS.y1, kind: 'window' })) });
  W({ axis: 'x', at: -7, from: -4, to: 4, neg: 'ext', pos: 'living' });
  W({ axis: 'x', at: 3, from: -4, to: -1, neg: 'living', pos: 'dining', openings: [{ a: -3.4, b: -1.6, y0: 0, y1: 2.35, kind: 'door' }] });
  W({ axis: 'x', at: 3, from: -1, to: 4, neg: 'living', pos: 'foyer', openings: [{ a: 0.7, b: 2.9, y0: 0, y1: 2.35, kind: 'door' }] });
  W({ axis: 'z', at: -7, from: 3, to: 10, neg: 'ext', pos: 'dining', openings: [{ a: 5.6, b: 7.4, y0: 0.85, y1: 2.3, kind: 'window' }] });
  W({ axis: 'x', at: 10, from: -7, to: -1, neg: 'dining', pos: 'extB', openings: [{ a: -4.6, b: -3.7, y0: 0, y1: 2.1, kind: 'door', noCollide: false }] });
  W({ axis: 'x', at: 3, from: -7, to: -4, neg: 'ext', pos: 'dining' });
  W({ axis: 'z', at: -1, from: 3, to: 8, neg: 'dining', pos: 'foyer', openings: [{ a: 3.7, b: 4.7, y0: 0, y1: 2.1, kind: 'door' }] });
  W({ axis: 'z', at: -1, from: 8, to: 10, neg: 'dining', pos: 'extB' });
  W({ axis: 'x', at: 8, from: -1, to: 4, neg: 'foyer', pos: 'ext' });
  W({ axis: 'z', at: 4, from: 3, to: 8, neg: 'foyer', pos: 'ext', openings: [{ a: 4.1, b: 5.9, y0: 0, y1: 2.65, kind: 'frontdoor' }] });
  // closet under the stairs
  W({ axis: 'x', at: STAIRS.x0, from: -1, to: 1, neg: 'foyer', pos: 'closet', openings: [{ a: -0.55, b: 0.35, y0: 0, y1: 1.9, kind: 'door' }], h: H, t: 0.1 });
  boxFaces(b, STAIRS.x0, 8, 0, 1.68, 0.95, 1.05, { nz: M.closet }, {});
  // closet inner walls
  boxFaces(b, STAIRS.x0 + 0.05, 7.92, 0, H, -0.916, -0.916, { pz: M.closet }, {});
  boxFaces(b, 7.916, 7.916, 0, H, -1, 1, { nx: M.closet }, {});
  colliders.push(box2(STAIRS.x0 + 0.05, 8.2, -1.1, 3.75));

  // ---------------- stairs
  buildStairs(ctx);
  // upstairs: a dark box above the stairwell, with the faintest window glow at the far end
  const up0 = H, up1 = H + 2.6;
  boxFaces(b, STAIRS.x0, 8, up0, up1, -2.6, 2.1, { nx: null, px: null }, {});
  boxFaces(b, STAIRS.x0, STAIRS.x0, up0, up1, -2.6, 2.1, { px: M.plaster }, {});
  boxFaces(b, 8, 8, up0, up1, -2.6, 2.1, { nx: M.plaster }, {});
  boxFaces(b, STAIRS.x0, 8, up1, up1, -2.6, 2.1, { ny: M.plaster }, {});
  boxFaces(b, STAIRS.x0, 8, up0, up1, 2.1, 2.1, { nz: M.plaster }, {});
  boxFaces(b, STAIRS.x0, 8, up0, up1, -2.6, -2.6, { pz: M.plaster }, {});
  b.addGeo(faceGeo(V(STAIRS.x0, H, -1.0), V(1, 0, 0), V(0, 0, -1), 8 - STAIRS.x0, 1.6, M.floorWood.userData.uv), M.floorWood, {});
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.07, 0.11) }));
  glow.position.set(7.4, H + 1.5, -2.58);
  scene.add(glow);

  buildExterior(ctx);
}

function box2(x0, x1, z0, z1) { return { x0, x1, z0, z1 }; }

// Wall along an axis with openings. axis 'z' = wall at z=at spanning x; axis 'x' = wall at x=at spanning z.
export function wall(ctx, side, { axis, at, from, to, neg, pos, openings = [], h = H, t = T }) {
  const { b, M, colliders } = ctx;
  const A = from - t / 2, B = to + t / 2;
  const ops = openings.slice().sort((p, q) => p.a - q.a);
  const pieces = [];
  let cur = A;
  for (const o of ops) {
    if (o.a > cur) pieces.push({ a: cur, b: o.a, y0: 0, y1: h, full: true });
    if (o.y0 > 0) pieces.push({ a: o.a, b: o.b, y0: 0, y1: o.y0, under: true });
    if (o.y1 < h) pieces.push({ a: o.a, b: o.b, y0: o.y1, y1: h, over: true });
    cur = o.b;
  }
  if (cur < B) pieces.push({ a: cur, b: B, y0: 0, y1: h, full: true });
  const sN = side[neg], sP = side[pos];
  const reveal = M.trim;
  for (const p of pieces) {
    const isOpenEndA = ops.some((o) => Math.abs(o.b - p.a) < 1e-6), isOpenEndB = ops.some((o) => Math.abs(o.a - p.b) < 1e-6);
    if (axis === 'z') {
      boxFaces(b, p.a, p.b, p.y0, p.y1, at - t / 2, at + t / 2, {
        nz: sN.mat, pz: sP.mat,
        nx: isOpenEndA ? reveal : null, px: isOpenEndB ? reveal : null,
        py: p.under ? reveal : null, ny: p.over ? reveal : null,
      });
      if (p.y0 < 1.2) colliders.push(Object.assign(box2(p.a, p.b, at - t / 2 - 0.02, at + t / 2 + 0.02), { h: p.y1 }));
    } else {
      boxFaces(b, at - t / 2, at + t / 2, p.y0, p.y1, p.a, p.b, {
        nx: sN.mat, px: sP.mat,
        nz: isOpenEndA ? reveal : null, pz: isOpenEndB ? reveal : null,
        py: p.under ? reveal : null, ny: p.over ? reveal : null,
      });
      if (p.y0 < 1.2) colliders.push(Object.assign(box2(at - t / 2 - 0.02, at + t / 2 + 0.02, p.a, p.b), { h: p.y1 }));
    }
  }
  // trim on each interior side
  for (const [s, sgn] of [[sN, -1], [sP, 1]]) {
    if (s.ext) continue;
    const n = axis === 'z' ? V(0, 0, sgn) : V(sgn, 0, 0);
    const base = axis === 'z' ? V(0, 0, at + sgn * t / 2) : V(at + sgn * t / 2, 0, 0);
    const floorRuns = pieces.filter((p) => p.y0 === 0 && !(p.under && p.y1 < 0.3) && !(ops.find((o) => o.a === p.a && o.y0 === 0)));
    for (const p of pieces) {
      if (p.y0 !== 0) continue;
      const opening = ops.find((o) => o.a <= p.a + 1e-6 && o.b >= p.b - 1e-6);
      if (opening && opening.y0 === 0) continue;
      if (s.base) moldingRun(b, s.trim, PROFILES.base, n, base, p.a, p.b, 0);
      if (s.rail) {
        const ok = p.y1 >= 0.95;
        if (ok) {
          moldingRun(b, M.wainscot, PROFILES.rail, n, base, p.a, p.b, 0.9);
          wainscot(ctx, axis, at, sgn, t, p.a, p.b, p.under ? Math.min(p.y1 - 0.12, 0.9) : 0.9);
        }
      }
    }
    if (s.crown) moldingRun(b, s.trim, PROFILES.crown, n, base, A, B, h);
    if (s.picture) moldingRun(b, s.trim, PROFILES.picture, n, base, A, B, h - 0.32);
    // casings
    for (const o of ops) casing(ctx, axis, at, sgn, t, o, s.trim);
    void floorRuns;
  }
  // window units
  for (const o of ops) if (o.kind === 'window') windowUnit(ctx, axis, at, t, o);
}

function wainscot(ctx, axis, at, sgn, t, a, bb, top) {
  const { b, M } = ctx;
  const f = at + sgn * t / 2;
  const d0 = f, d1 = f + sgn * 0.012;
  const z0 = Math.min(d0, d1), z1 = Math.max(d0, d1);
  // panel board behind
  const panelMat = M.wainscot;
  const L = bb - a;
  if (L < 0.3) return;
  const mk = (p0, p1, y0, y1, depth) => {
    const e0 = Math.min(f, f + sgn * depth), e1 = Math.max(f, f + sgn * depth);
    if (axis === 'z') b.add(boxMesh(panelMat, p0, p1, y0, y1, e0, e1));
    else b.add(boxMesh(panelMat, e0, e1, y0, y1, p0, p1));
  };
  mk(a, bb, 0.14, top - 0.02, 0.01);
  // raised panel frames
  const n = Math.max(1, Math.round(L / 0.75));
  const pw = L / n;
  for (let i = 0; i < n; i++) {
    const p0 = a + i * pw + 0.08, p1 = a + (i + 1) * pw - 0.08;
    const y0 = 0.24, y1 = top - 0.12;
    if (y1 - y0 < 0.2 || p1 - p0 < 0.15) continue;
    mk(p0, p1, y0, y0 + 0.022, 0.022); mk(p0, p1, y1 - 0.022, y1, 0.022);
    mk(p0, p0 + 0.022, y0, y1, 0.022); mk(p1 - 0.022, p1, y0, y1, 0.022);
  }
  void z0; void z1;
}

function casing(ctx, axis, at, sgn, t, o, trim) {
  const { b } = ctx;
  const M = { trim };
  if (o.kind === 'frontdoor') return; // the door unit has its own frame
  const f = at + sgn * t / 2, e0 = Math.min(f, f + sgn * 0.022), e1 = Math.max(f, f + sgn * 0.022);
  const W = 0.085;
  const put = (p0, p1, y0, y1) => {
    if (axis === 'z') b.add(boxMesh(M.trim, p0, p1, y0, y1, e0, e1));
    else b.add(boxMesh(M.trim, e0, e1, y0, y1, p0, p1));
  };
  put(o.a - W, o.a, o.y0 > 0 ? o.y0 - 0.1 : 0, o.y1 + W);
  put(o.b, o.b + W, o.y0 > 0 ? o.y0 - 0.1 : 0, o.y1 + W);
  put(o.a - W - 0.015, o.b + W + 0.015, o.y1 + W - 0.005, o.y1 + W + 0.035);
  if (o.kind === 'window') {
    // stool + apron
    const s0 = Math.min(f, f + sgn * 0.075), s1 = Math.max(f, f + sgn * 0.075);
    const s0i = Math.min(at, f + sgn * 0.075), s1i = Math.max(at, f + sgn * 0.075);
    if (axis === 'z') { b.add(boxMesh(M.trim, o.a - 0.12, o.b + 0.12, o.y0 - 0.03, o.y0, s0i, s1i)); b.add(boxMesh(M.trim, o.a - 0.07, o.b + 0.07, o.y0 - 0.14, o.y0 - 0.03, e0, e1)); }
    else { b.add(boxMesh(M.trim, s0i, s1i, o.y0 - 0.03, o.y0, o.a - 0.12, o.b + 0.12)); b.add(boxMesh(M.trim, e0, e1, o.y0 - 0.14, o.y0 - 0.03, o.a - 0.07, o.b + 0.07)); }
    void s0; void s1;
  }
}

function windowUnit(ctx, axis, at, t, o) {
  const { b, M } = ctx;
  const fr = 0.045, mull = 0.028, depth = 0.05;
  const w = o.b - o.a, h = o.y1 - o.y0;
  const put = (p0, p1, y0, y1, d0 = at - depth / 2, d1 = at + depth / 2) => {
    if (axis === 'z') b.add(boxMesh(M.trim, p0, p1, y0, y1, d0, d1));
    else b.add(boxMesh(M.trim, d0, d1, y0, y1, p0, p1));
  };
  put(o.a, o.a + fr, o.y0, o.y1); put(o.b - fr, o.b, o.y0, o.y1);
  put(o.a, o.b, o.y0, o.y0 + fr); put(o.a, o.b, o.y1 - fr, o.y1);
  // meeting rail (double hung) + muntins: 2 x 2 per sash
  const mid = o.y0 + h * 0.5;
  put(o.a, o.b, mid - 0.03, mid + 0.03);
  const cols = 3;
  for (let i = 1; i < cols; i++) { const x = o.a + (w * i) / cols; put(x - mull / 2, x + mull / 2, o.y0, o.y1, at - depth / 3, at + depth / 3); }
  for (const yy of [o.y0 + h * 0.25, o.y0 + h * 0.75]) put(o.a, o.b, yy - mull / 2, yy + mull / 2, at - depth / 3, at + depth / 3);
  const g = new THREE.PlaneGeometry(w, h);
  const glass = new THREE.Mesh(g, M.glass);
  if (axis === 'z') glass.position.set((o.a + o.b) / 2, (o.y0 + o.y1) / 2, at);
  else { glass.position.set(at, (o.y0 + o.y1) / 2, (o.a + o.b) / 2); glass.rotation.y = Math.PI / 2; }
  glass.renderOrder = 2;
  ctx.scene.add(glass);
  ctx.glassPanes.push(glass);
}

function buildStairs(ctx) {
  const { b, M } = ctx;
  const S = STAIRS, n = S.steps, rise = H / n, run = (S.zBottom - S.zTop) / n;
  for (let i = 0; i < n; i++) {
    const zf = S.zBottom - i * run, zb = zf - run, top = (i + 1) * rise;
    const solid = zb >= 1.0;
    const y0 = solid ? 0 : top - 0.07;
    // riser (painted) + tread (oak with nosing)
    b.add(boxMesh(M.trimF, S.x0, S.x1, y0, top - 0.025, zb, zf - 0.02));
    b.add(boxMesh(M.oak, S.x0 - 0.02, S.x1, top - 0.025, top, zb, zf + 0.025));
  }
  // skirt/stringer along the open side
  const len = Math.hypot(S.zBottom - 1.0, (S.zBottom - 1.0) / (S.zBottom - S.zTop) * H);
  const ang = Math.atan2((S.zBottom - S.zTop) === 0 ? 0 : H, S.zBottom - S.zTop);
  const str = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, len + 0.3), M.trimF);
  const midZ = (S.zBottom + 1.0) / 2, midY = ((S.zBottom - midZ) / (S.zBottom - S.zTop)) * H;
  str.position.set(S.x0 - 0.02, midY + 0.02, midZ);
  str.rotation.x = ang;
  b.add(str);
  // banister: newel post, rail, turned balusters
  const railH = 0.92;
  const yAt = (z) => ((S.zBottom - z) / (S.zBottom - S.zTop)) * H;
  const newel = lathe([[0.0, 0], [0.065, 0], [0.065, 0.95], [0.055, 1.0], [0.07, 1.04], [0.07, 1.09], [0.04, 1.12], [0.05, 1.17], [0.0, 1.2]], 4);
  newel.rotateY(Math.PI / 4);
  b.add(mesh(newel, M.woodDark, S.x0 + 0.06, 0, S.zBottom + 0.12));
  const zr0 = S.zBottom + 0.1, zr1 = 1.0;
  const y0 = yAt(zr0) + railH, y1 = yAt(zr1) + railH;
  const rl = Math.hypot(zr0 - zr1, y1 - y0);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, rl), M.woodDark);
  rail.position.set(S.x0 + 0.06, (y0 + y1) / 2 + 0.05, (zr0 + zr1) / 2);
  rail.rotation.x = Math.atan2(y1 - y0, zr0 - zr1);
  b.add(rail);
  const bal = lathe([[0.018, 0], [0.018, 0.08], [0.012, 0.1], [0.022, 0.18], [0.012, 0.3], [0.014, 0.55], [0.024, 0.62], [0.012, 0.7], [0.016, 1.0]], 8);
  for (let z = S.zBottom - 0.12; z > 1.05; z -= run / 2) {
    const step = Math.floor((S.zBottom - z) / run);
    const ty = (step + 1) * rise;
    const hgt = yAt(z) + railH - ty + 0.03;
    const m = mesh(bal, M.trimF, S.x0 + 0.06, ty, z);
    m.scale.set(1, hgt, 1);
    b.add(m);
  }
}

function buildExterior(ctx) {
  const { b, M, scene } = ctx;
  // ground + foundation
  const g = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), M.ground);
  g.rotation.x = -Math.PI / 2; g.position.y = -0.3; g.receiveShadow = true;
  scene.add(g);
  boxFaces(b, -7.3, 10.3, -0.3, 0.02, -7.3, 4.3, { pz: M.stone, nz: M.stone, px: M.stone, nx: M.stone }, {});
  // road & sidewalk
  const road = new THREE.Mesh(new THREE.PlaneGeometry(140, 8), M.road);
  road.rotation.x = -Math.PI / 2; road.position.set(0, -0.28, 17); road.receiveShadow = true; scene.add(road);
  b.add(boxMesh(M.stone, -70, 70, -0.3, -0.2, 11.4, 12.8));
  // front walk + porch step
  b.add(boxMesh(M.stone, 4.2, 5.8, -0.3, -0.12, 4.3, 11.4));
  b.add(boxMesh(M.stone, 3.9, 6.1, -0.3, -0.02, 4.1, 5.0));
  // picket fence
  for (let x = -12; x <= 18; x += 0.18) {
    if (x > 4 && x < 6) continue;
    b.add(boxMesh(M.trim, x, x + 0.08, -0.3, 0.75, 10.9, 10.95));
  }
  b.add(boxMesh(M.trim, -12, 4, 0.35, 0.42, 10.95, 10.98)); b.add(boxMesh(M.trim, 6, 18, 0.35, 0.42, 10.95, 10.98));
  // the house across the street (the same house)
  const hx = 1.5, hz = 26;
  boxFaces(b, hx - 9, hx + 9, -0.3, 3.4, hz, hz + 9, { nz: M.siding, nx: M.siding, px: M.siding }, {});
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 7.0, 3.0, 4, 1), M.roof);
  roof.scale.set(1.35, 1, 0.68); roof.rotation.y = Math.PI / 4; roof.position.set(hx, 4.9, hz + 4.5);
  scene.add(roof);
  const lit = (ctx.neighborLit = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, 0.6) }));
  const dark = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.014, 0.02) });
  for (const [x, l] of [[hx - 5.2, 1], [hx - 0.9, 1], [hx + 4.5, 0]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.45), l ? lit : dark);
    w.position.set(x, 1.3, hz - 0.01); w.rotation.y = Math.PI; scene.add(w);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2), dark);
  door.position.set(hx + 3.0, 0.8, hz - 0.01); door.rotation.y = Math.PI; scene.add(door);
  // street lamp
  const pole = mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 10), M.iron, -3.5, 2.3, 12.2);
  b.add(pole);
  const arm = mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), M.iron, -3.5, 4.85, 11.6);
  b.add(arm);
  const head = mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.22, 12), M.iron, -3.5, 4.78, 10.95);
  b.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.4, 1.4) }));
  bulb.position.set(-3.5, 4.63, 10.95); scene.add(bulb);
  ctx.streetBulb = bulb;
  // trees (silhouettes in the fog)
  const rnd = mulberry(77);
  for (let i = 0; i < 26; i++) {
    const back = i % 2 === 0;
    const x = (rnd() - 0.5) * 50, z = back ? -12 - rnd() * 18 : 30 + rnd() * 14;
    tree(ctx, x, z, 5 + rnd() * 5, rnd);
  }
  for (const [x, z] of [[-9, 7.5], [12.5, 8], [-11, -4], [14, -9]]) tree(ctx, x, z, 6 + rnd() * 3, rnd);
  // back fence
  for (let x = -14; x <= 20; x += 0.2) b.add(boxMesh(M.woodDark, x, x + 0.16, -0.3, 1.6, -11, -10.95));
}

function tree(ctx, x, z, h, rnd) {
  const { b, M } = ctx;
  b.add(mesh(new THREE.CylinderGeometry(0.12, 0.22, h * 0.5, 6), M.tree, x, -0.3 + h * 0.25, z));
  for (let k = 0; k < 3; k++) {
    const r = h * (0.32 - k * 0.07);
    const c = mesh(new THREE.ConeGeometry(r, h * 0.45, 7), M.tree, x + (rnd() - 0.5) * 0.4, -0.3 + h * (0.45 + k * 0.18), z + (rnd() - 0.5) * 0.4);
    c.rotation.y = rnd() * 3;
    b.add(c);
  }
}

export function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
