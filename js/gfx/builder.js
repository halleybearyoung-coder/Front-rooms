// Geometry helpers: world-UV faces/boxes, extruded molding runs, and a static batcher that merges
// everything that never moves into one mesh per material (keeps draw calls low).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { V };

export class Batcher {
  // cell: how to split the scenery up. A function of a piece's centre; pieces with the same answer are merged together
  constructor(cell = null) { this.buckets = new Map(); this.cell = cell; }
  addGeo(geo, mat, { cast = true, receive = true } = {}) {
    let key = `${mat.uuid}|${cast ? 1 : 0}${receive ? 1 : 0}`; if (this.cell) { geo.computeBoundingBox(); const q = geo.boundingBox; key += this.cell((q.min.x + q.max.x) / 2, (q.min.z + q.max.z) / 2, Math.max(q.max.x - q.min.x, q.max.z - q.min.z)); }
    let b = this.buckets.get(key);
    if (!b) { b = { mat, cast, receive, geos: [] }; this.buckets.set(key, b); }
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    b.geos.push(g);
  }
  add(mesh, opts = {}) {
    mesh.updateMatrixWorld(true);
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    this.addGeo(g, mesh.material, { cast: mesh.castShadow, receive: mesh.receiveShadow, ...opts });
  }
  addObject(obj, opts = {}) {
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { if (o.isMesh && !o.userData.dynamic) this.add(o, opts); });
  }
  build(parent) {
    const out = [];
    for (const b of this.buckets.values()) {
      const merged = mergeGeometries(b.geos, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const m = new THREE.Mesh(merged, b.mat);
      m.castShadow = b.cast; m.receiveShadow = b.receive;
      m.matrixAutoUpdate = false; m.updateMatrix();
      parent.add(m); out.push(m);
    }
    this.buckets.clear();
    return out;
  }
}

// A quad from origin along u (width w) and v (height h); normal = u × v. UVs are world-projected.
export function faceGeo(origin, u, v, w, h, s = 1) {
  const p = [origin.clone(), origin.clone().addScaledVector(u, w), origin.clone().addScaledVector(u, w).addScaledVector(v, h), origin.clone().addScaledVector(v, h)];
  const n = new THREE.Vector3().crossVectors(u, v).normalize();
  const pos = [], nor = [], uv = [];
  for (const q of p) { pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); uv.push(q.dot(u) * s, q.dot(v) * s); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

// Axis-aligned box made of individual faces; mats = { px, nx, py, ny, pz, nz } (omit to skip a face).
export function boxFaces(b, x0, x1, y0, y1, z0, z1, mats, opts) {
  const F = (mat, o, u, v, w, h) => { if (mat) b.addGeo(faceGeo(o, u, v, w, h, mat.userData.uv || 1), mat, opts); };
  F(mats.px, V(x1, y0, z1), V(0, 0, -1), V(0, 1, 0), z1 - z0, y1 - y0);
  F(mats.nx, V(x0, y0, z0), V(0, 0, 1), V(0, 1, 0), z1 - z0, y1 - y0);
  F(mats.pz, V(x0, y0, z1), V(1, 0, 0), V(0, 1, 0), x1 - x0, y1 - y0);
  F(mats.nz, V(x1, y0, z0), V(-1, 0, 0), V(0, 1, 0), x1 - x0, y1 - y0);
  F(mats.py, V(x0, y1, z1), V(1, 0, 0), V(0, 0, -1), x1 - x0, z1 - z0);
  F(mats.ny, V(x0, y0, z0), V(1, 0, 0), V(0, 0, 1), x1 - x0, z1 - z0);
}
export const all = (m) => ({ px: m, nx: m, py: m, ny: m, pz: m, nz: m });

// Box mesh (real geometry) positioned by min/max corners — for furniture parts.
export function boxMesh(mat, x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  boxUV(g, mat.userData.uv || 1, x1 - x0, y1 - y0, z1 - z0);
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = m.receiveShadow = true;
  return m;
}
// Rescale a BoxGeometry's per-face 0..1 UVs to world size so textures keep their density.
export function boxUV(g, s, w, h, d) {
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [su, sv] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h];
    uv.setXY(i, uv.getX(i) * su * s, uv.getY(i) * sv * s);
  }
  uv.needsUpdate = true;
  return g;
}
export function rbox(w, h, d, r = 0.02, seg = 3, s = 1) {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  return boxUV(g, s, w, h, d);
}
export function mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Extrude a 2D profile (x = out from wall, y = up) along a wall face.
// n = outward normal of the face (unit axis), from/to = interval along the run axis, base = point on face (y=0).
export function moldingRun(b, mat, shape, n, base, from, to, y = 0, opts) {
  if (to - from < 0.01) return;
  const up = V(0, 1, 0);
  const d = new THREE.Vector3().crossVectors(n, up); // run direction with positive handedness
  const axis = Math.abs(d.x) > 0.5 ? 'x' : 'z';
  const sign = d[axis];
  const geo = new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: 4 });
  const start = base.clone(); start.y = y;
  start[axis] = sign > 0 ? from : to;
  const m = new THREE.Matrix4().makeBasis(n, up, d).setPosition(start);
  geo.applyMatrix4(m);
  b.addGeo(geo, mat, opts);
}

export function profile(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}
export const PROFILES = {
  base: profile([[0, 0], [0.018, 0], [0.018, 0.115], [0.012, 0.128], [0.008, 0.142], [0, 0.145]]),
  crown: profile([[0, 0], [0, -0.13], [0.01, -0.125], [0.016, -0.11], [0.045, -0.07], [0.07, -0.04], [0.09, -0.022], [0.1, -0.012], [0.11, 0]]),
  rail: profile([[0, -0.03], [0.014, -0.026], [0.024, -0.012], [0.026, 0], [0.02, 0.014], [0.008, 0.022], [0, 0.024]]),
  picture: profile([[0, -0.012], [0.01, -0.008], [0.014, 0], [0.01, 0.008], [0, 0.012]]),
};

// Lathe from [radius, height] pairs.
export function lathe(pts, seg = 24) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

// Canvas-drawn label material helper.
export function canvasMat(w, h, draw, { emissive = false, srgb = true, rough = 0.8, intensity = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = emissive
    ? new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: intensity, roughness: rough })
    : new THREE.MeshStandardMaterial({ map: t, roughness: rough });
  m.userData.canvas = c; m.userData.ctx = ctx; m.userData.tex = t;
  return m;
}
