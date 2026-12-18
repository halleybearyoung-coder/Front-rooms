// Building blocks shared by all levels: room shells with doorways, furniture, lights, screens.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';
import { mulberry32 } from './rng.js';

/* ---------------- materials ---------------- */
const matCache = new Map();
function cachedMat(key, fn) { if (!matCache.has(key)) matCache.set(key, fn()); return matCache.get(key); }

export const M = {
  wall: (v = 'mustard') => cachedMat('wall' + v, () => new THREE.MeshStandardMaterial({ map: T.wallpaper(v), roughness: 0.92, metalness: 0 })),
  floor: (v = 'beige') => cachedMat('floor' + v, () => new THREE.MeshStandardMaterial({ map: T.carpet(v), roughness: 1, metalness: 0 })),
  ceil: (v = 'plaster') => cachedMat('ceil' + v, () => new THREE.MeshStandardMaterial({ map: T.ceiling(v), roughness: 1 })),
  wood: (v = 'oak') => cachedMat('wood' + v, () => new THREE.MeshStandardMaterial({ map: T.wood(v), roughness: 0.62, metalness: 0 })),
  fabric: (c = '#5d6b45', seed = 11) => cachedMat('fab' + c + seed, () => new THREE.MeshStandardMaterial({ map: T.fabric(c, seed), roughness: 0.95 })),
  paint: (c = '#d8cfb2', r = 0.7) => cachedMat('paint' + c + r, () => new THREE.MeshStandardMaterial({ color: c, roughness: r })),
  plastic: (c = '#26241f') => cachedMat('plastic' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.05 })),
  metal: (c = '#8a877c') => cachedMat('metal' + c, () => new THREE.MeshStandardMaterial({ map: T.metal(17, c), roughness: 0.45, metalness: 0.65 })),
  brass: () => cachedMat('brass', () => new THREE.MeshStandardMaterial({ color: '#b8923e', roughness: 0.3, metalness: 0.9 })),
  black: () => cachedMat('black', () => new THREE.MeshStandardMaterial({ color: '#0b0a09', roughness: 0.8 })),
  glow: (c, i = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: i, roughness: 1 }),
};

/* ---------------- primitive helpers ---------------- */
export function box(w, h, d, mat, shadows = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = shadows; m.receiveShadow = true;
  return m;
}
export function rbox(w, h, d, r, mat) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, mat, seg = 20, open = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function at(obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; }

/* ---------------- level builder ---------------- */
export class Builder {
  constructor() {
    this.group = new THREE.Group();
    this.colliders = [];
    this.interactables = new Map();
    this.updaters = [];
    this.disposables = [];
  }
  add(o, parent = this.group) { parent.add(o); return o; }
  collider(minX, maxX, minZ, maxZ, tag = '') {
    const c = { minX, maxX, minZ, maxZ, enabled: true, tag };
    this.colliders.push(c);
    return c;
  }
  // AABB collider (in XZ) from an object's current world bounds
  solid(obj, pad = 0.02, tag = '') {
    obj.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(obj);
    return this.collider(bb.min.x - pad, bb.max.x + pad, bb.min.z - pad, bb.max.z + pad, tag);
  }
  interact(obj, id, def) {
    obj.userData.iid = id;
    this.interactables.set(id, { obj, ...def });
    return obj;
  }
  onUpdate(fn) { this.updaters.push(fn); }
}

/* ---------------- room shell with openings ---------------- */
const WALLS = {
  n: (cx, cz, w, d) => ({ a: [cx - w / 2, cz - d / 2], dir: [1, 0], n: [0, 1], L: w }),
  s: (cx, cz, w, d) => ({ a: [cx + w / 2, cz + d / 2], dir: [-1, 0], n: [0, -1], L: w }),
  w: (cx, cz, w, d) => ({ a: [cx - w / 2, cz + d / 2], dir: [0, -1], n: [1, 0], L: d }),
  e: (cx, cz, w, d) => ({ a: [cx + w / 2, cz - d / 2], dir: [0, 1], n: [-1, 0], L: d }),
};

function wallPlane(b, W, s0, s1, y0, y1, mat, segs) {
  const len = s1 - s0, hh = y1 - y0;
  if (len <= 0.001 || hh <= 0.001) return;
  const geo = segs
    ? new THREE.PlaneGeometry(len, hh, Math.max(1, Math.ceil(len * 2.5)), Math.max(1, Math.ceil(hh * 2.5)))
    : new THREE.PlaneGeometry(len, hh);
  // world-continuous UVs
  const uv = geo.attributes.uv, tile = T.WALL_TILE;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * len + s0) / tile, (uv.getY(i) * hh + y0) / tile);
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  const mid = (s0 + s1) / 2;
  m.position.set(W.a[0] + W.dir[0] * mid, (y0 + y1) / 2, W.a[1] + W.dir[1] * mid);
  m.rotation.y = Math.atan2(W.n[0], W.n[1]);
  b.add(m);
  return m;
}

function spanCollider(b, W, s0, s1, thick = 0.25) {
  const p0 = [W.a[0] + W.dir[0] * s0, W.a[1] + W.dir[1] * s0];
  const p1 = [W.a[0] + W.dir[0] * s1, W.a[1] + W.dir[1] * s1];
  const q0 = [p0[0] - W.n[0] * thick, p0[1] - W.n[1] * thick];
  const q1 = [p1[0] - W.n[0] * thick, p1[1] - W.n[1] * thick];
  const xs = [p0[0], p1[0], q0[0], q1[0]], zs = [p0[1], p1[1], q0[1], q1[1]];
  return b.collider(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), 'wall');
}

function placeOnWall(obj, W, s, y, inset = 0) {
  obj.position.set(W.a[0] + W.dir[0] * s + W.n[0] * inset, y, W.a[1] + W.dir[1] * s + W.n[1] * inset);
  obj.rotation.y = Math.atan2(W.n[0], W.n[1]);
  return obj;
}

/**
 * Builds floor, ceiling and four walls with optional openings.
 * openings: { n:[{at, w, h, casing}], ... } — `at` is the offset from the wall centre.
 */
export function roomShell(b, opt) {
  const { cx = 0, cz = 0, w, d, h, wall = 'mustard', floor = 'beige', ceil = 'plaster', openings = {}, trim = '#e6dcc0', segs = false, wallMat, noCeiling = false } = opt;
  const wm = wallMat || M.wall(wall);
  const out = { walls: {}, wallMeshes: [] };
  // floor
  const fg = T.worldUV(new THREE.PlaneGeometry(w, d), w, d, T.FLOOR_TILE);
  const fl = new THREE.Mesh(fg, M.floor(floor));
  fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0, cz); fl.receiveShadow = true;
  b.add(fl); out.floor = fl;
  if (!noCeiling) {
    const cg = T.worldUV(new THREE.PlaneGeometry(w, d), w, d, T.CEIL_TILE);
    const ce = new THREE.Mesh(cg, M.ceil(ceil));
    ce.rotation.x = Math.PI / 2; ce.position.set(cx, h, cz); ce.receiveShadow = true;
    b.add(ce); out.ceiling = ce;
  }
  const trimMat = M.paint(trim, 0.55);
  for (const side of ['n', 's', 'w', 'e']) {
    const W = WALLS[side](cx, cz, w, d);
    out.walls[side] = W;
    const ops = (openings[side] || []).map((o) => ({ ...o, s0: W.L / 2 + o.at - o.w / 2, s1: W.L / 2 + o.at + o.w / 2 })).sort((p, q) => p.s0 - q.s0);
    let cursor = 0;
    const solidSpans = [];
    for (const o of ops) {
      solidSpans.push([cursor, o.s0]);
      const lintel = wallPlane(b, W, o.s0, o.s1, o.h, h, wm, segs);
      if (lintel) out.wallMeshes.push(lintel);
      cursor = o.s1;
      if (o.casing !== false) {
        const depth = 0.22, cw = 0.07;
        const mid = (o.s0 + o.s1) / 2;
        const left = placeOnWall(box(cw, o.h, depth, trimMat), W, o.s0 - cw / 2 + 0.005, o.h / 2);
        const right = placeOnWall(box(cw, o.h, depth, trimMat), W, o.s1 + cw / 2 - 0.005, o.h / 2);
        const top = placeOnWall(box(o.w + cw * 2, cw, depth, trimMat), W, mid, o.h + cw / 2);
        b.add(left); b.add(right); b.add(top);
      }
    }
    solidSpans.push([cursor, W.L]);
    for (const [s0, s1] of solidSpans) {
      if (s1 - s0 < 0.001) continue;
      const m = wallPlane(b, W, s0, s1, 0, h, wm, segs);
      if (m) out.wallMeshes.push(m);
      spanCollider(b, W, s0, s1);
      // skirting board
      const sk = placeOnWall(box(s1 - s0, 0.12, 0.025, trimMat, false), W, (s0 + s1) / 2, 0.06, 0.012);
      b.add(sk);
    }
  }
  out.placeOnWall = (side, s, y, obj, inset = 0.01) => placeOnWall(obj, out.walls[side], out.walls[side].L / 2 + s, y, inset);
  return out;
}

/* ---------------- furniture ---------------- */
export function couch(len = 2.1, color = '#5d6b45', seed = 11) {
  const g = new THREE.Group();
  const fab = M.fabric(color, seed), legM = M.wood('dark');
  const seatW = len - 0.4;
  g.add(at(rbox(seatW, 0.3, 0.8, 0.05, fab), 0, 0.27, 0.02));
  const n = len > 1.5 ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const cw = seatW / n;
    const c = rbox(cw - 0.02, 0.15, 0.66, 0.06, fab);
    at(c, -seatW / 2 + cw * (i + 0.5), 0.49, 0.08);
    c.rotation.z = (Math.random() - 0.5) * 0.03;
    g.add(c);
  }
  g.add(at(rbox(len - 0.06, 0.58, 0.22, 0.07, fab), 0, 0.62, -0.33));
  for (const sx of [-1, 1]) g.add(at(rbox(0.22, 0.6, 0.9, 0.07, fab), sx * (len / 2 - 0.11), 0.38, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(box(0.05, 0.1, 0.05, legM), sx * (len / 2 - 0.08), 0.05, sz * 0.38));
  return g;
}

export function coffeeTable(w = 1.1, d = 0.6, h = 0.42, tone = 'oak') {
  const g = new THREE.Group(), m = M.wood(tone);
  g.add(at(box(w, 0.045, d, m), 0, h - 0.022, 0));
  g.add(at(box(w - 0.12, 0.025, d - 0.12, m), 0, 0.12, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(box(0.05, h - 0.04, 0.05, m), sx * (w / 2 - 0.06), (h - 0.04) / 2, sz * (d / 2 - 0.06)));
  return g;
}

export function sideTable(tone = 'oak') {
  const g = new THREE.Group(), m = M.wood(tone);
  g.add(at(box(0.5, 0.04, 0.48, m), 0, 0.6, 0));
  g.add(at(box(0.46, 0.5, 0.44, m), 0, 0.33, -0.01));
  const drawer = new THREE.Group();
  drawer.add(at(box(0.4, 0.14, 0.03, M.wood('pale')), 0, 0, 0));
  const tray = box(0.38, 0.1, 0.38, m); tray.position.set(0, 0, -0.19); drawer.add(tray);
  drawer.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), M.brass()), 0, 0, 0.025));
  drawer.position.set(0, 0.48, 0.215);
  g.add(drawer);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(box(0.04, 0.08, 0.04, m), sx * 0.21, 0.04, sz * 0.2));
  return { group: g, drawer };
}

export function lamp(color = 0xffb066, intensity = 3.2, shadows = false) {
  const g = new THREE.Group();
  g.add(at(cyl(0.1, 0.12, 0.04, M.brass()), 0, 0.02, 0));
  g.add(at(cyl(0.012, 0.012, 0.45, M.brass(), 8), 0, 0.25, 0));
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#e8d6a8', emissive: new THREE.Color(color), emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 1 });
  const shade = cyl(0.11, 0.19, 0.26, shadeMat, 24, true);
  shade.castShadow = false;
  g.add(at(shade, 0, 0.5, 0));
  const bulbMat = M.glow(color, 4);
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), bulbMat), 0, 0.46, 0));
  const light = new THREE.PointLight(color, intensity, 9, 2);
  light.position.set(0, 0.48, 0);
  if (shadows) { light.castShadow = true; light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.003; light.shadow.radius = 4; }
  g.add(light);
  return { group: g, light, shadeMat, bulbMat, base: intensity };
}

export function ceilingDome(color = 0xffd9a0, intensity = 7, shadows = true) {
  const g = new THREE.Group();
  const dm = M.glow(color, 2.4);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dm);
  dome.rotation.x = Math.PI; g.add(dome);
  g.add(at(cyl(0.24, 0.24, 0.02, M.brass()), 0, -0.01, 0));
  const light = new THREE.PointLight(color, intensity, 14, 2);
  light.position.set(0, -0.3, 0);
  if (shadows) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.002; light.shadow.radius = 5; light.shadow.camera.near = 0.1; }
  g.add(light);
  return { group: g, light, mat: dm, base: intensity, baseE: 2.4 };
}

export function fluorescent(color = 0xf2f0d8, intensity = 6) {
  const g = new THREE.Group();
  g.add(at(box(1.3, 0.06, 0.36, M.metal('#bdb8a6'), false), 0, -0.03, 0));
  const diff = M.glow(color, 0);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.28), diff);
  panel.rotation.x = Math.PI / 2; panel.position.y = -0.065;
  g.add(panel);
  const light = new THREE.PointLight(color, 0, 10, 2);
  light.position.y = -0.4;
  g.add(light);
  return { group: g, light, mat: diff, base: intensity, on: false };
}

export function bookshelf(w = 1.0, h = 1.8, d = 0.32, seed = 4) {
  const g = new THREE.Group(), m = M.wood('dark'), r = mulberry32(seed);
  g.add(at(box(w, h, 0.02, m), 0, h / 2, -d / 2 + 0.01));
  for (const sx of [-1, 1]) g.add(at(box(0.03, h, d, m), sx * (w / 2 - 0.015), h / 2, 0));
  const shelves = 5;
  const colors = ['#5a2a22', '#24344a', '#4a4a2a', '#6a5a3a', '#2a2a2a', '#7a3a2a', '#3a4a3a', '#8a7a5a'];
  for (let i = 0; i <= shelves; i++) {
    const y = 0.04 + (i * (h - 0.08)) / shelves;
    g.add(at(box(w - 0.04, 0.03, d - 0.02, m), 0, y, 0));
    if (i === shelves) continue;
    let x = -w / 2 + 0.05;
    while (x < w / 2 - 0.08) {
      const bw = 0.025 + r() * 0.035, bh = 0.18 + r() * 0.12;
      if (r() < 0.12) { x += 0.06; continue; }
      const bk = box(bw, bh, d * 0.75, M.paint(colors[Math.floor(r() * colors.length)], 0.8));
      bk.position.set(x + bw / 2, y + 0.015 + bh / 2, 0.01);
      if (r() < 0.08) bk.rotation.z = 0.25;
      g.add(bk);
      x += bw + 0.003;
    }
  }
  return g;
}

export function pictureFrame(w, h, tex, frameTone = 'dark') {
  const g = new THREE.Group();
  g.add(at(box(w + 0.08, h + 0.08, 0.03, M.wood(frameTone)), 0, 0, 0));
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  art.position.z = 0.017;
  g.add(art);
  return { group: g, art };
}

export function door(w = 0.92, h = 2.05, tone = 'door') {
  const pivot = new THREE.Group();
  const m = M.wood(tone);
  const leaf = new THREE.Group();
  leaf.add(at(box(w, h, 0.045, m), w / 2, h / 2, 0));
  // raised panels both sides
  for (const sz of [-1, 1]) {
    for (const [py, ph] of [[1.45, 0.7], [0.55, 0.75]]) {
      for (const px of [w * 0.28, w * 0.72]) {
        leaf.add(at(box(w * 0.32, ph, 0.012, M.wood('pale')), px, py * (h / 2.05), sz * 0.026));
      }
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), M.brass());
    knob.position.set(w - 0.08, 1.0, sz * 0.06); knob.castShadow = true;
    leaf.add(knob);
  }
  pivot.add(leaf);
  return { pivot, leaf };
}

/* ---------------- screens (CRT TVs) ---------------- */
const screenTexCache = new Map();
export function screenText(lines, opts = {}) {
  const key = JSON.stringify(lines) + JSON.stringify(opts);
  if (!screenTexCache.has(key)) screenTexCache.set(key, T.textTexture(lines, { w: 320, h: 240, size: 42, ...opts }));
  return screenTexCache.get(key);
}

export function screenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      mode: { value: 0 }, // 0 off, 1 static/message
      msg: { value: screenText(['']) },
      msgAmt: { value: 0 },
      bright: { value: 1 },
      tint: { value: new THREE.Color(0.9, 1.0, 1.05) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float time, mode, msgAmt, bright; uniform sampler2D msg; uniform vec3 tint; varying vec2 vUv;
      float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 uv = vUv; vec2 cc = uv - 0.5;
        vec2 cuv = 0.5 + cc * (1.0 + 0.12 * dot(cc,cc));
        float vig = smoothstep(0.72, 0.28, length(cc * vec2(1.0, 1.25)));
        vec3 col = vec3(0.015, 0.018, 0.02);
        if (mode > 0.5) {
          float n = rand(floor(cuv * vec2(180.0, 135.0)) + fract(time * 17.3));
          float scan = 0.8 + 0.2 * sin(cuv.y * 500.0 + time * 12.0);
          float roll = smoothstep(0.0, 0.05, fract(cuv.y + time * 0.3)) * 0.25 + 0.75;
          vec3 st = vec3(n) * scan * roll;
          float j = (rand(vec2(floor(cuv.y * 70.0), floor(time * 14.0))) - 0.5) * 0.012;
          vec3 m = texture2D(msg, cuv + vec2(j, 0.0)).rgb;
          col = mix(st * 0.9 * vig * 1.5, m * 1.25 + st * 0.06, msgAmt) * tint * bright;
        }
        col += vec3(0.025) * smoothstep(0.5, 0.0, length(cc - vec2(-0.18, 0.2)));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export function crtTV(withStand = true) {
  const g = new THREE.Group();
  const body = M.plastic('#2b2924');
  const y0 = withStand ? 0.52 : 0;
  if (withStand) {
    const st = M.wood('dark');
    g.add(at(box(0.9, 0.04, 0.5, st), 0, 0.5, 0));
    g.add(at(box(0.9, 0.04, 0.5, st), 0, 0.06, 0));
    for (const sx of [-1, 1]) g.add(at(box(0.04, 0.5, 0.5, st), sx * 0.43, 0.27, 0));
    g.add(at(box(0.36, 0.09, 0.3, M.plastic('#1a1917')), -0.1, 0.13, 0.02)); // VCR
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.015), M.glow(0x44ff66, 2)), -0.02, 0.14, 0.172));
  }
  g.add(at(rbox(0.66, 0.52, 0.52, 0.04, body), 0, y0 + 0.26, -0.02));
  g.add(at(rbox(0.5, 0.4, 0.2, 0.04, body), 0, y0 + 0.26, -0.3));
  const sm = screenMaterial();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.38), sm);
  screen.position.set(-0.03, y0 + 0.28, 0.241);
  g.add(screen);
  const led = M.glow(0xff2a10, 2);
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), led), 0.27, y0 + 0.07, 0.245));
  for (let i = 0; i < 3; i++) {
    const knob = at(cyl(0.012, 0.012, 0.02, M.plastic('#111'), 10), 0.27, y0 + 0.36 - i * 0.06, 0.245);
    knob.rotation.x = Math.PI / 2;
    g.add(knob);
  }
  // rabbit ears
  for (const s of [-1, 1]) {
    const ant = cyl(0.004, 0.004, 0.55, M.metal('#999'), 6);
    ant.position.set(s * 0.12, y0 + 0.78, -0.1);
    ant.rotation.z = -s * 0.5; ant.rotation.x = -0.15;
    g.add(ant);
  }
  g.add(at(cyl(0.05, 0.06, 0.03, body), 0, y0 + 0.535, -0.08));
  const tvLight = new THREE.PointLight(0x9ec8ff, 0, 5, 2);
  tvLight.position.set(0, y0 + 0.3, 0.6);
  g.add(tvLight);
  return { group: g, screen, mat: sm, led, light: tvLight };
}

export function wallClock() {
  const g = new THREE.Group();
  const rim = cyl(0.21, 0.21, 0.05, M.wood('dark'), 32);
  rim.rotation.x = Math.PI / 2; g.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.185, 40), new THREE.MeshStandardMaterial({ map: T.clockFaceTexture(), roughness: 0.5 }));
  face.position.z = 0.026; g.add(face);
  const handMat = M.black();
  const mk = (len, wid) => {
    const geo = new THREE.BoxGeometry(wid, len, 0.004); geo.translate(0, len / 2 - 0.015, 0);
    const m = new THREE.Mesh(geo, handMat); m.position.z = 0.03; m.castShadow = true; g.add(m); return m;
  };
  const hour = mk(0.1, 0.012), minute = mk(0.15, 0.008);
  const sec = mk(0.16, 0.003); sec.material = M.paint('#8a1a10'); sec.position.z = 0.034;
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), M.brass()), 0, 0, 0.034));
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.19, 40), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0.2 }));
  glass.position.z = 0.04; g.add(glass);
  const setTime = (h, m, s = 0) => {
    minute.rotation.z = -((m + s / 60) / 60) * Math.PI * 2;
    hour.rotation.z = -(((h % 12) + m / 60) / 12) * Math.PI * 2;
    sec.rotation.z = -(s / 60) * Math.PI * 2;
  };
  return { group: g, setTime, hour, minute, sec };
}

export function keypad() {
  const g = new THREE.Group();
  g.add(at(box(0.15, 0.22, 0.04, M.metal('#55524a')), 0, 0, 0));
  const screenMat = M.glow(0x113311, 1.2);
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.035), screenMat), 0, 0.075, 0.021));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    g.add(at(box(0.028, 0.025, 0.012, M.plastic('#c9c2ad'), false), (c - 1) * 0.036, 0.025 - r * 0.033, 0.022));
  }
  const led = M.glow(0xff2a10, 3);
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), led), 0.055, 0.095, 0.022));
  return { group: g, screenMat, led };
}

export function radio() {
  const g = new THREE.Group();
  g.add(at(rbox(0.52, 0.3, 0.22, 0.03, M.wood('oak')), 0, 0.15, 0));
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.2), new THREE.MeshStandardMaterial({ map: T.grilleTexture(), roughness: 0.9 }));
  grille.position.set(-0.12, 0.15, 0.111); g.add(grille);
  const dialMat = M.glow(0xffa64a, 1.2);
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), dialMat);
  dial.position.set(0.13, 0.19, 0.111); g.add(dial);
  for (const x of [0.08, 0.18]) {
    const k = cyl(0.022, 0.022, 0.025, M.plastic('#2a1a10'), 16);
    k.rotation.x = Math.PI / 2; k.position.set(x, 0.09, 0.12); g.add(k);
  }
  const ant = cyl(0.003, 0.003, 0.5, M.metal('#aaa'), 6);
  ant.position.set(0.2, 0.5, -0.05); ant.rotation.z = -0.35; g.add(ant);
  return { group: g, dialMat };
}

export function telephone() {
  const g = new THREE.Group();
  const m = M.plastic('#5a1f18');
  g.add(at(rbox(0.22, 0.09, 0.2, 0.03, m), 0, 0.045, 0));
  const hs = rbox(0.24, 0.05, 0.06, 0.025, m); hs.position.set(0, 0.115, 0); g.add(hs);
  const dial = cyl(0.06, 0.06, 0.01, M.plastic('#ddd'), 20); dial.position.set(0, 0.08, 0.06); dial.rotation.x = 1.1; g.add(dial);
  return { group: g, handset: hs };
}

export function fuseBox() {
  const g = new THREE.Group();
  const mm = M.metal('#6f6c62');
  g.add(at(box(0.5, 0.62, 0.12, mm), 0, 0, 0));
  const doorM = box(0.5, 0.62, 0.02, mm);
  const doorPivot = new THREE.Group(); doorPivot.position.set(-0.25, 0, 0.07);
  doorM.position.x = 0.25; doorPivot.add(doorM); doorPivot.rotation.y = -1.9;
  g.add(doorPivot);
  const slots = [], fuses = [];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.13;
    g.add(at(box(0.07, 0.2, 0.02, M.black()), x, 0.08, 0.06));
    const f = fuseMesh();
    f.position.set(x, 0.08, 0.075); f.visible = false;
    g.add(f); fuses.push(f);
    const lamp = M.glow(0xff2010, 1.5);
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), lamp), x, -0.06, 0.065));
    slots.push(lamp);
  }
  const lever = new THREE.Group(); lever.position.set(0, -0.2, 0.07);
  lever.add(at(box(0.04, 0.16, 0.03, M.plastic('#a01a10')), 0, 0.07, 0));
  lever.rotation.x = 0.6;
  g.add(lever);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.06), new THREE.MeshBasicMaterial({ map: T.textTexture(['MAINS'], { w: 256, h: 52, size: 40, bg: '#d8d0b0', color: '#222', glow: false }) }));
  label.position.set(0, 0.25, 0.062); g.add(label);
  return { group: g, fuses, slots, lever };
}

export function fuseMesh() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.1, 14), new THREE.MeshStandardMaterial({ color: '#ffcf8a', emissive: '#ff8a30', emissiveIntensity: 1.6, transparent: true, opacity: 0.85, roughness: 0.1 }));
  g.add(glass);
  for (const s of [-1, 1]) g.add(at(cyl(0.018, 0.018, 0.025, M.metal('#cfcfc8'), 14), 0, s * 0.055, 0));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function colorPanel() {
  const g = new THREE.Group();
  g.add(at(box(0.34, 0.34, 0.03, M.metal('#4a473f')), 0, 0, 0));
  const defs = [['red', 0xff2a1a, -1, 1], ['green', 0x2aff4a, 1, 1], ['blue', 0x2a6aff, -1, -1], ['yellow', 0xffd21a, 1, -1]];
  const buttons = {};
  for (const [name, col, sx, sy] of defs) {
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.35), emissive: col, emissiveIntensity: 0.25, roughness: 0.4 });
    const b = cyl(0.05, 0.055, 0.04, mat, 24);
    b.rotation.x = Math.PI / 2; b.position.set(sx * 0.075, sy * 0.075, 0.03);
    b.userData.color = name;
    g.add(b);
    buttons[name] = { mesh: b, mat };
  }
  return { group: g, buttons };
}

export function sign(text, color = 0xff2a1a, w = 0.5, h = 0.18) {
  const g = new THREE.Group();
  g.add(at(box(w, h, 0.05, M.plastic('#e0ddd0')), 0, 0, 0));
  const tex = T.textTexture([text], { w: 256, h: 92, size: 72, bg: '#000', color: '#fff', glow: false });
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(color), emissiveIntensity: 0.1, color: '#111' });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), mat);
  face.position.z = 0.026; g.add(face);
  return { group: g, mat };
}

export function notePaper() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshStandardMaterial({ map: T.paperTexture(), roughness: 0.9 }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

export function remoteMesh() {
  const g = new THREE.Group();
  g.add(at(rbox(0.05, 0.022, 0.18, 0.008, M.plastic('#1d1c1a')), 0, 0, 0));
  for (let i = 0; i < 6; i++) g.add(at(box(0.01, 0.006, 0.01, M.plastic(i ? '#888' : '#b11'), false), (i % 2 ? 0.01 : -0.01), 0.013, 0.05 - Math.floor(i / 2) * 0.025));
  return g;
}

export function plant() {
  const g = new THREE.Group();
  g.add(at(cyl(0.16, 0.12, 0.32, M.paint('#7a4a2a', 0.8)), 0, 0.16, 0));
  g.add(at(cyl(0.15, 0.15, 0.02, M.paint('#2a1e12', 1)), 0, 0.31, 0));
  const leafM = new THREE.MeshStandardMaterial({ color: '#4a4a22', roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.45), leafM);
    const a = (i / 9) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.05, 0.5, Math.sin(a) * 0.05);
    l.rotation.set(0.6 + Math.random() * 0.5, a, 0);
    l.castShadow = true;
    g.add(l);
  }
  return g;
}

export function rugMesh(w = 2.6, d = 1.8) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: T.rug(), roughness: 1 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.006; m.receiveShadow = true;
  return m;
}

export function decal(tex, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  return m;
}

/* Lights that sputter. */
export function flickerValue(t, seed = 0, intensity = 1) {
  const n = Math.sin(t * 13.1 + seed) * Math.sin(t * 7.3 + seed * 2.1) * Math.sin(t * 29.7 + seed * 0.7);
  return n > 0.55 * (2 - intensity) ? 0.15 : 1.0;
}
