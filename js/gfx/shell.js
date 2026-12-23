// Walls, floors and ceilings with openings, casings and skirting. Every solid piece also lands in the collider lists.
import { V, boxMesh, faceGeo } from './builder.js';

export function makeShell({ b, colliders, walls }, { trim, TH = 0.16 } = {}) {
  const solid = (x0, x1, z0, z1, h = 1.2, clear = false) => { const c = { x0, x1, z0, z1 }; colliders.push(c); if (h > 1.6) walls.push({ ...c, h, ref: c, clear }); return c; }; // clear: you can see past it, or through it
  // ax 'x': runs along x at z = at. neg/pos: material seen from the lower/higher side. open: [{a, b, bottom, top, casing}]
  const wall = (ax, at, from, to, { h = 2.7, y = 0, neg, pos, open = [], base = true, tr = trim, bm = tr, block = true } = {}) => {
    const x = ax === 'x', face = (a, c, y0, y1, side, m) => { if (!m || c - a < 0.005 || y1 - y0 < 0.005) return; const p = at + (side * TH) / 2, s = m.userData.uv || 1; b.addGeo(x ? (side > 0 ? faceGeo(V(a, y0, p), V(1, 0, 0), V(0, 1, 0), c - a, y1 - y0, s) : faceGeo(V(c, y0, p), V(-1, 0, 0), V(0, 1, 0), c - a, y1 - y0, s)) : side > 0 ? faceGeo(V(p, y0, c), V(0, 0, -1), V(0, 1, 0), c - a, y1 - y0, s) : faceGeo(V(p, y0, a), V(0, 0, 1), V(0, 1, 0), c - a, y1 - y0, s), m); };
    const bx = (m, a, c, y0, y1, p0, p1) => b.add(x ? boxMesh(m, a, c, y0, y1, p0, p1) : boxMesh(m, p0, p1, y0, y1, a, c)), sol = (a, c, hh) => block && solid(...(x ? [a, c, at - TH / 2, at + TH / 2] : [at - TH / 2, at + TH / 2, a, c]), hh);
    const cuts = [...open].sort((p, q) => p.a - q.a), spans = []; let e = from; for (const o of cuts) { spans.push([e, o.a]); e = o.b; } spans.push([e, to]);
    for (const [a, c] of spans) { if (c - a < 0.01) continue; face(a, c, y, h, -1, neg); face(a, c, y, h, 1, pos); if (y < 1) { sol(a, c, h); if (base) for (const [side, m0] of [[-1, neg], [1, pos]]) if (m0) { const o = at + (side * TH) / 2; bx(bm, a, c, 0, 0.14, ...(side > 0 ? [o, o + 0.022] : [o - 0.022, o])); } } }
    for (const o of cuts) {
      const t = o.top ?? 2.1, bt = o.bottom ?? 0, w = o.casing ?? 0.07; face(o.a, o.b, t, h, -1, neg); face(o.a, o.b, t, h, 1, pos); if (bt) { face(o.a, o.b, y, bt, -1, neg); face(o.a, o.b, y, bt, 1, pos); sol(o.a, o.b, o.glass ? 0.9 : 1.2); }
      const cm = o.cm || tr; if (w) for (const side of [-1, 1]) { if (!(side < 0 ? neg : pos)) continue; const p = side > 0 ? [at + TH / 2, at + TH / 2 + 0.024] : [at - TH / 2 - 0.024, at - TH / 2]; bx(cm, o.a - w, o.a, bt, t + w, ...p); bx(cm, o.b, o.b + w, bt, t + w, ...p); bx(cm, o.a - w, o.b + w, t, t + w, ...p); if (bt) bx(cm, o.a - w, o.b + w, bt - w, bt, ...p); }
      if (!o.bare) { bx(cm, o.a, o.a + 0.014, bt, t, at - TH / 2, at + TH / 2); bx(cm, o.b - 0.014, o.b, bt, t, at - TH / 2, at + TH / 2); bx(cm, o.a, o.b, t - 0.014, t, at - TH / 2, at + TH / 2); }
    }
  };
  const floor = (m, x0, x1, z0, z1, y = 0, o = {}) => b.addGeo(faceGeo(V(x0, y, z1), V(1, 0, 0), V(0, 0, -1), x1 - x0, z1 - z0, m.userData.uv || 1), m, { cast: false, ...o });
  const ceil = (m, x0, x1, z0, z1, y, o = {}) => b.addGeo(faceGeo(V(x0, y, z0), V(1, 0, 0), V(0, 0, 1), x1 - x0, z1 - z0, m.userData.uv || 1), m, { cast: false, ...o });
  return { solid, wall, floor, ceil, box: (m, ...a) => b.add(boxMesh(m, ...a)) };
}
