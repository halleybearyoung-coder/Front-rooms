// Procedural abandoned cars. The bodywork is lofted from cross-sections: a side profile (hood, belt, deck) and a
// plan taper, with wheel arches cut into the lower edge, then a greenhouse (glass) with painted roof and pillars laid
// over it. Local space: nose at +z, ground at y=0.
import * as THREE from 'three';
import { Batcher, rbox, mesh, lathe, canvasMat } from '../gfx/builder.js';

const PI = Math.PI;
const smooth = (k) => k * k * (3 - 2 * k);
// piecewise smooth curve through [[z, y], ...] sorted by z
function curve(pts) {
  return (z) => {
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const [a, ya] = pts[i - 1], [b, yb] = pts[i]; return ya + (yb - ya) * smooth((z - a) / (b - a)); }
    return pts[pts.length - 1][1];
  };
}

export const CAR_TYPES = {
  sedan: { half: 2.25, w: 0.87, fa: 1.36, ra: -1.32, top: [[-2.25, 0.84], [-1.75, 0.95], [-1.2, 0.95], [0.9, 0.9], [1.5, 0.84], [2.25, 0.68]], gh: { rb: -1.72, rt: -0.92, wt: 0.22, wb: 1.0, roof: 1.4 }, doors: [0.86, -0.12, -0.98] },
  hatch: { half: 1.95, w: 0.83, fa: 1.2, ra: -1.2, top: [[-1.95, 0.93], [-1.4, 0.95], [0.9, 0.9], [1.35, 0.84], [1.95, 0.68]], gh: { rb: -1.88, rt: -1.4, wt: 0.2, wb: 0.98, roof: 1.42 }, doors: [0.82, -0.34] },
  wagon: { half: 2.35, w: 0.87, fa: 1.4, ra: -1.38, top: [[-2.35, 0.95], [-1.4, 0.95], [0.95, 0.9], [1.6, 0.85], [2.35, 0.7]], gh: { rb: -2.28, rt: -2.0, wt: 0.24, wb: 1.02, roof: 1.44 }, doors: [0.88, -0.1, -1.02], wood: true },
  van: { half: 2.3, w: 0.95, fa: 1.55, ra: -1.35, top: [[-2.3, 1.05], [1.2, 1.05], [1.75, 0.98], [2.3, 0.78]], gh: { rb: -2.27, rt: -2.18, wt: 1.0, wb: 1.72, roof: 1.98 }, doors: [1.25, 0.2], panel: true },
};
const ARCH = 0.385, WR = 0.315;

function gridGeo(rows) { // rows[i][j] = Vector3
  const pos = [], idx = [], n = rows.length, m = rows[0].length;
  for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function mirrored(g) { // reflect x and flip winding
  const c = g.clone(), p = c.attributes.position, n = c.attributes.normal, ix = c.index.array;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  return c;
}

export function buildCar(M, type, paint, { flat = -1, plate = 'AB 1996', seed = 1, lite = false, own = true } = {}) {
  const rb = (w, h, d, r, seg, s) => rbox(w, h, d, r, lite || seg < 3 ? 1 : 2, s), few = (n) => Math.max(1, Math.round(n * (lite ? 0.35 : 0.75))); // there are fourteen of these, so triangles count
  const T = CAR_TYPES[type], g = new THREE.Group(), topY = curve(T.top), L = T.half, G = T.gh;
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = mesh(geo, mat, x, y, z, rx, ry, rz); g.add(m); return m; };
  const both = (geo, mat) => { add(geo, mat); add(mirrored(geo), mat); };

  // ---- lower body
  const endK = (z) => { const e = Math.max(0, (Math.abs(z) - (L - 0.24)) / 0.24); return Math.sqrt(Math.max(0, 1 - e * e * 0.86)); }; // rounded nose/tail
  const planW = (z) => T.w * (1 - 0.13 * Math.pow(Math.max(0, z) / L, 4) - 0.07 * Math.pow(Math.max(0, -z) / L, 4)) * (0.72 + 0.28 * endK(z));
  const NS = lite ? 5 : 10, NC = lite ? 2 : 4, NT = lite ? 1 : 6, NZ = lite ? 22 : 48;
  const section = (z, off = 0) => {
    const k = endK(z), hw = planW(z) + off; let top = topY(z) + off, bot = 0.23 + (1 - k) * 0.2 + 0.05 * Math.pow(Math.abs(z) / L, 6);
    top -= (1 - k) * 0.14;
    let arch = false;
    for (const a of [T.fa, T.ra]) { const dz = Math.abs(z - a); if (dz < ARCH) { const y = WR + Math.sqrt(ARCH * ARCH - dz * dz); if (y > bot) { bot = y; arch = true; } } }
    const r = 0.055, out = [];
    for (let i = 0; i <= NS; i++) { // flank: tucked sill, crisp shoulder crease at ~62%
      const v = i / NS, y = bot + (top - r - bot) * v, h = (y - 0.23) / (top - 0.23);
      const x = hw * (0.945 + 0.055 * Math.sin(Math.min(1, Math.max(0, h) * 1.5) * PI / 2) - 0.035 * Math.max(0, (h - 0.62) / 0.38));
      out.push(new THREE.Vector3(x + (arch && v < 0.12 ? 0.012 : 0), y, z));
    }
    const ex = out[NS].x;
    for (let i = 1; i <= NC; i++) { const a = (i / NC) * PI / 2; out.push(new THREE.Vector3(ex - r + Math.cos(a) * r, top - r + Math.sin(a) * r, z)); }
    for (let i = 1; i <= NT; i++) { const x = (ex - r) * (1 - i / NT); out.push(new THREE.Vector3(x, top + 0.028 * (1 - Math.pow(x / hw, 2)), z)); }
    return out;
  };
  const zs = []; for (let i = 0; i <= NZ; i++) zs.push(-L + (2 * L * i) / NZ);
  for (const a of [T.fa, T.ra]) for (const s of [-1, 1]) zs.push(a + s * (ARCH - 0.0005), a + s * (ARCH - 0.02), a + s * (ARCH - (lite ? 0.14 : 0.06)));
  for (const e of [0.012, 0.035, 0.07]) zs.push(-L + e, L - e);
  zs.sort((a, b) => a - b);
  both(gridGeo(zs.map((z) => section(z))), paint);
  for (const s of [-1, 1]) { // nose and tail caps
    const sec = section(s * L), c = new THREE.Vector3(0, (sec[0].y + sec[NS].y) / 2, s * L), pts = [...sec, ...sec.slice().reverse().map((p) => new THREE.Vector3(-p.x, p.y, p.z))];
    const pos = [], idx = []; pos.push(c.x, c.y, c.z); pts.forEach((p) => pos.push(p.x, p.y, p.z));
    for (let i = 1; i <= pts.length; i++) { const n = i === pts.length ? 1 : i + 1; s > 0 ? idx.push(0, i, n) : idx.push(0, n, i); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); cg.computeVertexNormals(); add(cg, paint);
  }
  // thin strip lying on the flank between two heights (0..1 of the flank), used for trim, seams and mouldings
  const strip = (z0, z1, v0, v1, off, n = 10) => {
    const rows = []; for (let i = 0; i <= n; i++) { const s = section(z0 + ((z1 - z0) * i) / n); const at = (v) => { const f = v * NS, a = Math.floor(f), b = Math.min(NS, a + 1); return s[a].clone().lerp(s[b], f - a).add(new THREE.Vector3(off, 0, 0)); }; rows.push([0, 0.25, 0.5, 0.75, 1].map((k) => at(v0 + (v1 - v0) * k))); }
    return gridGeo(rows);
  };
  // black rub strip between the arches, and door seams
  both(strip(T.ra + ARCH + 0.03, T.fa - ARCH - 0.03, 0.4, 0.475, 0.006, 16), M.carBlack);
  if (T.wood) both(strip(T.ra + ARCH + 0.03, T.fa - ARCH - 0.03, 0.5, 0.86, 0.004, 16), M.woodDark);
  for (const z of T.doors) both(strip(z - 0.005, z + 0.005, 0.02, 1, 0.003, 1), M.carBlack);
  for (const z of T.doors.slice(0, -1)) for (const s of [-1, 1]) add(rb(0.03, 0.028, 0.15, 0.01, 2), M.chrome, s * (T.w + 0.005), topY(z) - 0.13, z - 0.78 * (T.doors.length > 2 ? 1 : 1.12));

  // ---- greenhouse
  const yb = (z) => topY(z) - 0.02;
  const roofY = curve([[G.rb, yb(G.rb)], [G.rt, G.roof - 0.02], [(G.rt + G.wt) / 2, G.roof + 0.015], [G.wt, G.roof - 0.02], [G.wb, yb(G.wb)]]);
  // straight (not eased) glass slopes read better than S-curves
  const roofL = (z) => (z > G.wt ? yb(G.wb) + (G.roof - 0.02 - yb(G.wb)) * Math.pow(Math.max(0, (G.wb - z) / (G.wb - G.wt)), 0.88) : z < G.rt ? yb(G.rb) + (G.roof - 0.02 - yb(G.rb)) * Math.pow(Math.max(0, (z - G.rb) / (G.rt - G.rb)), 0.88) : roofY(z));
  const GS = lite ? 3 : 8, GC = lite ? 2 : 4, GT = lite ? 2 : 6, tumble = T.panel ? 0.1 : 0.3;
  const gsec = (z, off = 0) => {
    const b = yb(z), t = Math.max(b + 0.004, roofL(z)), hw = planW(z) - 0.055 + off, r = Math.min(0.07, (t - b) * 0.45), out = [], xAt = (y) => hw - (y - b) * tumble;
    for (let i = 0; i <= GS; i++) { const y = b + (t - r - b) * (i / GS); out.push(new THREE.Vector3(xAt(y), y, z)); }
    const ex = out[GS].x;
    for (let i = 1; i <= GC; i++) { const a = (i / GC) * PI / 2; out.push(new THREE.Vector3(ex - r + Math.cos(a) * r, t - r + Math.sin(a) * r + off, z)); }
    for (let i = 1; i <= GT; i++) { const x = (ex - r) * (1 - i / GT); out.push(new THREE.Vector3(x, t + off + 0.025 * (1 - (x * x) / (hw * hw)) * Math.min(1, (t - b) * 3), z)); }
    return out;
  };
  const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const patch = (za, zb, n, i0, i1, off, mat) => both(gridGeo(span(za, zb, few(n)).map((z) => gsec(z, off).slice(i0, i1 + 1))), mat);
  const END = GS + GC + GT;
  patch(G.rb, G.wb, 44, 0, END, 0, M.carGlass);
  patch(G.rt - 0.02, G.wt + 0.02, 18, GS - 1, END, 0.008, paint);                         // roof skin
  patch(G.wt, G.wb, 10, GS - 1, GS + GC + 1, 0.009, paint);                                // A pillars
  patch(G.rb, G.rt, 8, T.panel ? 0 : GS - 2, GS + GC + 1, 0.009, paint);                   // C pillars
  patch(G.rt - 0.02, G.rt + (T.panel ? 0.1 : type === 'sedan' ? 0.12 : 0.07), 3, 0, GS + 1, 0.008, paint);
  if (T.panel) patch(G.rt, 0.05, 14, 0, GS + 1, 0.0075, paint);                             // panel van: no side windows at the back
  for (const z of T.doors.slice(1, T.panel ? 1 : 3)) if (z > G.rt + 0.2) patch(z - 0.045, z + 0.045, 1, 0, GS + 1, 0.008, M.carBlack); // B pillars
  patch(G.rt, G.wt + 0.3, 14, 0, 1, 0.007, M.carBlack);                          // window rubber
  for (const s of [-1, 1]) { // mirrors, wipers
    const mz = G.wb - 0.18, my = yb(mz) + 0.1; add(rb(0.15, 0.1, 0.08, 0.025, 3), M.carBlack, s * (T.w + 0.05), my, mz); add(rb(0.14, 0.03, 0.05, 0.01, 1), M.carBlack, s * (T.w - 0.045), my - 0.04, mz);
    const w = add(new THREE.BoxGeometry(0.42, 0.012, 0.012), M.carBlack, s * 0.3 - 0.05, yb(G.wb) + 0.07, G.wb - 0.07); w.rotation.set(0, 0.12, 0.1);
  }

  // ---- face and tail
  const nz = L - 0.03, ny = topY(L - 0.25) - 0.13, lights = { head: [], tail: [], amber: [] };
  const lampAt = (mat, list, w, h, x, y, z) => { const m = add(rb(w, h, 0.09, 0.028, 3), mat, x, y, z); m.userData.dynamic = true; list.push(m); };
  const lens = own ? M.lens.clone() : M.lens, tail = own ? M.tail.clone() : M.tail, amber = own ? M.amber.clone() : M.amber; // only your car's lamps ever light up
  const hx = planW(L - 0.12) - 0.2;
  for (const s of [-1, 1]) {
    add(rb(0.36, 0.2, 0.06, 0.03, 2), M.chrome, s * hx, ny, nz - 0.03);
    lampAt(lens, lights.head, 0.3, 0.145, s * hx, ny, nz - 0.005);
    lampAt(amber, lights.amber, 0.075, 0.13, s * (hx + 0.215), ny, nz - 0.075);
    { const h = T.panel ? 0.62 : 0.3, ty = topY(-L + 0.2) - (T.panel ? 0.4 : 0.25); add(rb(0.35, h, 0.3, 0.03, 2), M.carBlack, s * (planW(-L + 0.12) - 0.17), ty, -L + 0.17); }
    lampAt(tail, lights.tail, 0.3, T.panel ? 0.34 : 0.15, s * (planW(-L + 0.12) - 0.17), topY(-L + 0.2) - (T.panel ? 0.32 : 0.2), -L + 0.025);
    lampAt(amber, lights.amber, 0.1, 0.08, s * (planW(-L + 0.12) - 0.17), topY(-L + 0.2) - (T.panel ? 0.54 : 0.325), -L + 0.025);
  }
  add(rb(hx * 2 - 0.4, 0.17, 0.05, 0.02, 2), M.carBlack, 0, ny, nz - 0.005);
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(hx * 2 - 0.44, 0.01, 0.012), M.chrome, 0, ny - 0.06 + i * 0.03, nz + 0.024);
  for (const s of [-1, 1]) { // bumpers wrap the corners
    const bw = planW(s * (L - 0.1)), bz = s * (L + 0.03);
    add(rb(bw * 2 + 0.02, 0.15, 0.13, 0.045, 3), seed % 3 ? M.carBlack : M.chrome, 0, 0.4, bz);
    for (const e of [-1, 1]) add(rb(0.09, 0.14, 0.42, 0.035, 3), seed % 3 ? M.carBlack : M.chrome, e * (bw + 0.005), 0.4, bz - s * 0.2);
  }
  const pl = canvasMat(128, 64, (c, w, h) => { c.fillStyle = '#c9c4ae'; c.fillRect(0, 0, w, h); c.strokeStyle = '#33405a'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#2a3654'; c.font = 'bold 30px "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.fillText(plate, w / 2, 44); }, { rough: 0.5 });
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.31, 0.155, 0.012), pl, 0, s > 0 ? 0.41 : topY(-L + 0.2) - (T.panel ? 0.5 : 0.24), s * (L + (s > 0 ? 0.1 : 0.012)));

  // ---- underside, wheel wells, wheels
  add(new THREE.BoxGeometry((T.w - 0.3) * 2, 0.4, L * 2 - 0.5), M.carBlack, 0, 0.44, 0);
  add(new THREE.BoxGeometry((T.w - 0.06) * 2, 0.3, T.fa - T.ra - ARCH * 2), M.carBlack, 0, 0.42, (T.fa + T.ra) / 2);
  const tyre = lathe([[0.19, -0.095], [0.275, -0.105], [0.306, -0.085], [WR, -0.05], [WR, 0.05], [0.306, 0.085], [0.275, 0.105], [0.19, 0.095]], lite ? 12 : 28); tyre.rotateZ(PI / 2);
  const cap = lathe([[0, 0.092], [0.03, 0.09], [0.05, 0.07], [0.12, 0.062], [0.15, 0.078], [0.19, 0.092], [0.2, 0.08], [0.2, -0.05]], lite ? 10 : 20); cap.rotateZ(-PI / 2);
  const wheels = [];
  [[1, T.fa], [-1, T.fa], [1, T.ra], [-1, T.ra]].forEach(([s, z], i) => {
    const w = new THREE.Group(), dead = i === flat;
    w.add(mesh(tyre, M.tyre)); const c = mesh(cap, seed % 2 ? M.chrome : M.rust); if (s < 0) c.rotation.y = PI; w.add(c);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; w.add(mesh(new THREE.BoxGeometry(0.012, 0.05, 0.028), M.carBlack, s * 0.078, Math.cos(a) * 0.105, Math.sin(a) * 0.105, a, 0, 0)); }
    w.position.set(s * (T.w - 0.12), dead ? WR - 0.055 : WR, z); if (dead) w.scale.set(1.12, 0.86, 1.04);
    w.rotation.x = seed + i; if (dead) w.rotation.x = 0;
    g.add(w); wheels.push(w);
  });
  if (flat >= 0) g.rotation.z = (flat % 2 ? 1 : -1) * 0.022;
  return { group: g, lens, tail, amber, lights, wheels, type, half: L, w: T.w, hoodY: topY(1.4), roofH: G.roof, hoodZ: G.wb, plateMat: pl };
}

// Collapse a car's many parts into one mesh per material (lamps stay separate so they can light up).
export function mergeCar(car, keepLamps = true) {
  const b = new Batcher(), keep = [], root = new THREE.Group(), tilt = car.group.rotation.z;
  car.group.rotation.set(0, 0, 0); car.group.updateMatrixWorld(true);
  car.group.traverse((o) => { if (!o.isMesh) return; if (keepLamps && o.userData.dynamic) keep.push(o); else b.add(o); });
  b.build(root); keep.forEach((o) => root.add(o));
  root.rotation.z = tilt;
  const holder = new THREE.Group(); holder.add(root);
  root.traverse((o) => { o.matrixAutoUpdate = true; });
  car.group = holder; car.root = root;
  return car;
}
