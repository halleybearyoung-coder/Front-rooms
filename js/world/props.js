// Furniture and puzzle props. Static parts go into the batcher; moving parts are returned as handles.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { V, rbox, mesh, boxMesh, lathe, canvasMat } from '../gfx/builder.js';
import { H } from './house.js';
import { painting } from '../gfx/textures.js';
import { emberMaterial, crtMaterial } from '../gfx/shaders.js';

const PI = Math.PI;
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
function group(x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; return g; }
const dyn = (o) => { o.traverse((c) => { c.userData.dynamic = true; }); return o; };

export function buildProps(ctx) {
  const P = {};
  P.couch = couch(ctx);
  P.coffee = coffeeTable(ctx);
  P.tv = tvConsole(ctx);
  P.fire = fireplace(ctx);
  P.lamp = floorLamp(ctx);
  sideTable(ctx);
  armchair(ctx);
  P.fan = ceilingFan(ctx);
  bookshelf(ctx);
  P.clock = grandfatherClock(ctx);
  P.dining = diningSet(ctx);
  P.sideboard = sideboard(ctx);
  chinaCabinet(ctx);
  P.kitchen = kitchenDoor(ctx);
  P.door = frontDoor(ctx);
  P.closet = closet(ctx);
  P.hall = hallTable(ctx);
  P.switch = switchPanel(ctx);
  P.pendant = pendant(ctx);
  coatRack(ctx);
  rugs(ctx);
  P.curtains = curtains(ctx);
  pictures(ctx);
  plant(ctx);
  P.glowSpots = [
    { pos: V(-2.0, 2.3, -3.915), n: V(0, 0, 1) },
    { pos: V(-2.0, H - 0.012, 2.0), n: V(0, -1, 0) },
    { pos: V(-6.915, 1.2, -2.9), n: V(1, 0, 0) },
    { pos: V(9.915, 1.6, -2.0), n: V(-1, 0, 0) },
    { pos: null, n: null, door: true },
    { pos: V(5.0, 2.3, -0.915), n: V(0, 0, 1) },
  ];
  return P;
}

// ------------------------------------------------------------------ living room
function couch({ b, M, scene, colliders }) {
  const x = -2, z = 1.45;
  const g = group(x, 0, z);
  const add = (m) => { g.add(m); return m; };
  for (const [lx, lz] of [[-1.05, -0.38], [1.05, -0.38], [-1.05, 0.38], [1.05, 0.38]]) add(mesh(cyl(0.03, 0.022, 0.1, 10), M.woodDark, lx, 0.05, lz));
  add(mesh(rbox(2.3, 0.3, 0.92, 0.05, 3, 1 / 0.5), M.couch, 0, 0.25, 0));
  add(mesh(rbox(2.28, 0.5, 0.22, 0.08, 3, 1 / 0.5), M.couch, 0, 0.62, 0.36));
  for (const s of [-1, 1]) {
    add(mesh(rbox(0.22, 0.34, 0.92, 0.05, 3, 1 / 0.5), M.couch, s * 1.04, 0.5, 0));
    const roll = mesh(cyl(0.12, 0.12, 0.94, 18), M.couch, s * 1.05, 0.68, 0, PI / 2, 0, 0);
    add(roll);
  }
  for (let i = -1; i <= 1; i++) {
    const bc = mesh(rbox(0.66, 0.5, 0.2, 0.09, 4, 1 / 0.5), M.couch, i * 0.66, 0.74, 0.24, 0.16 + i * 0.02, i * 0.03, 0);
    add(bc);
  }
  // throw pillow
  const pil = mesh(new THREE.SphereGeometry(0.2, 16, 12), M.armchair, -0.78, 0.7, 0.1, 0.4, 0.5, 0.2);
  pil.scale.set(1, 0.45, 0.9); add(pil);
  scene.add(g); g.updateMatrixWorld(true); b.addObject(g); scene.remove(g);
  // seat cushions are separate, liftable
  const cushions = [];
  for (let i = -1; i <= 1; i++) {
    const piv = group(x + i * 0.68, 0.4, z + 0.27);
    const c = mesh(rbox(0.66, 0.17, 0.7, 0.07, 4, 1 / 0.5), M.couch, 0, 0.085, -0.35);
    piv.add(c); scene.add(piv);
    cushions.push(piv);
  }
  colliders.push({ x0: x - 1.2, x1: x + 1.2, z0: z - 0.5, z1: z + 0.5 });
  return { cushions };
}

function coffeeTable({ b, M, scene, colliders }) {
  const x = -2, z = -0.35;
  const g = group(x, 0, z);
  g.add(mesh(rbox(1.2, 0.045, 0.62, 0.015, 2), M.cherry, 0, 0.43, 0));
  g.add(boxMesh(M.cherry, -0.55, 0.55, 0.33, 0.41, -0.27, 0.27));
  g.add(boxMesh(M.cherry, -0.52, 0.52, 0.1, 0.12, -0.24, 0.24));
  const leg = lathe([[0.0, 0], [0.025, 0], [0.03, 0.05], [0.02, 0.12], [0.03, 0.2], [0.022, 0.3], [0.03, 0.34], [0.03, 0.41], [0, 0.41]], 10);
  for (const [lx, lz] of [[-0.54, -0.25], [0.54, -0.25], [-0.54, 0.25], [0.54, 0.25]]) g.add(mesh(leg, M.cherry, lx, 0, lz));
  // clutter: magazines, tapes, mug, ashtray
  const mag = (i, mx, mz, r) => {
    const m = canvasMat(128, 170, (c, w, h) => {
      c.fillStyle = ['#7a2a1c', '#1c3a5a', '#d4c49a'][i]; c.fillRect(0, 0, w, h);
      c.fillStyle = '#eee'; c.font = 'bold 26px serif'; c.fillText(['HOME', 'TV GUIDE', 'LIFE'][i], 8, 30);
      c.fillStyle = ['#d6b47a', '#c9c9c9', '#8a5a3a'][i]; c.fillRect(14, 50, w - 28, h - 70);
    });
    g.add(mesh(new THREE.BoxGeometry(0.21, 0.006, 0.28), m, mx, 0.456 + i * 0.006, mz, 0, r, 0));
  };
  mag(0, 0.25, -0.05, 0.3); mag(1, 0.3, 0.02, -0.15); mag(2, -0.45, 0.12, 0.6);
  const tapeMat = canvasMat(128, 32, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#ddd5c0'; c.fillRect(10, 6, w - 20, h - 12); c.fillStyle = '#222'; c.font = '14px monospace'; c.fillText('XMAS 96', 16, 22); });
  g.add(mesh(new THREE.BoxGeometry(0.19, 0.025, 0.105), M.plasticBlack, 0.05, 0.465, 0.15, 0, 0.1, 0));
  g.add(mesh(new THREE.BoxGeometry(0.19, 0.025, 0.105), tapeMat, 0.06, 0.49, 0.16, 0, -0.05, 0));
  const mug = lathe([[0, 0], [0.04, 0], [0.042, 0.005], [0.042, 0.1], [0.038, 0.1], [0.036, 0.01], [0, 0.01]], 18);
  g.add(mesh(mug, M.ceramicBlue, -0.18, 0.452, -0.15));
  const handle = mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12, PI), M.ceramicBlue, -0.137, 0.505, -0.15, 0, 0, -PI / 2);
  g.add(handle);
  g.add(mesh(cyl(0.06, 0.05, 0.02, 16), M.glassDark, -0.35, 0.462, -0.12));
  scene.add(g); b.addObject(g); scene.remove(g);
  colliders.push({ x0: x - 0.62, x1: x + 0.62, z0: z - 0.33, z1: z + 0.33 });
  // the torch, on the table, dynamic
  const torch = flashlightModel(M);
  torch.position.set(x - 0.25, 0.475, z - 0.02); torch.rotation.set(0, 0.6, PI / 2);
  scene.add(torch);
  return { torch };
}

export function flashlightModel(M) {
  const g = new THREE.Group();
  const body = lathe([[0, -0.1], [0.017, -0.1], [0.018, -0.095], [0.018, 0.04], [0.024, 0.06], [0.026, 0.085], [0.0, 0.085]], 18);
  g.add(mesh(body, M.plasticBlack));
  g.add(mesh(cyl(0.0265, 0.0265, 0.012, 18), M.chrome, 0, 0.082, 0));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 18), new THREE.MeshBasicMaterial({ color: 0x33302a }));
  lens.rotation.x = -PI / 2; lens.position.y = 0.0885; g.add(lens);
  g.userData.lens = lens;
  g.add(mesh(new THREE.BoxGeometry(0.012, 0.02, 0.008), M.plasticRed, 0, 0.0, 0.019));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

function tvConsole({ b, M, scene, colliders }) {
  const x = -2, z = -3.62;
  const g = group(x, 0, z);
  for (const [lx, lz] of [[-0.56, -0.2], [0.56, -0.2], [-0.56, 0.2], [0.56, 0.2]]) g.add(mesh(cyl(0.02, 0.014, 0.12, 8), M.brassDull, lx, 0.06, lz));
  g.add(mesh(rbox(1.25, 0.82, 0.55, 0.025, 2), M.wood, 0, 0.53, 0));
  // inset bezel around the screen and a speaker grille on the right
  g.add(mesh(rbox(0.8, 0.6, 0.04, 0.03, 3), M.plasticBlack, -0.17, 0.6, 0.27));
  const grille = canvasMat(128, 256, (c, w, h) => {
    c.fillStyle = '#2a1d14'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { c.fillStyle = y % 12 ? '#3a281a' : '#1c140e'; c.fillRect(0, y, w, 3); }
  }, { rough: 0.95 });
  g.add(mesh(new THREE.BoxGeometry(0.28, 0.52, 0.01), grille, 0.43, 0.64, 0.276));
  for (const [ky, km] of [[0.44, M.chrome], [0.36, M.chrome]]) g.add(mesh(cyl(0.022, 0.025, 0.025, 16), km, 0.43, ky - 0.03, 0.285, PI / 2, 0, 0));
  // rabbit ears
  g.add(mesh(new THREE.SphereGeometry(0.05, 12, 8, 0, PI * 2, 0, PI / 2), M.plasticBlack, 0.3, 0.94, -0.05));
  for (const s of [-1, 1]) {
    const ear = mesh(cyl(0.003, 0.004, 0.55, 6), M.chrome, 0.3 + s * 0.12, 1.18, -0.05, 0, 0, -s * 0.45);
    g.add(ear);
  }
  // VCR
  g.add(mesh(rbox(0.43, 0.085, 0.3, 0.008, 2), M.plasticBlack, -0.25, 0.985, 0.02));
  scene.add(g); b.addObject(g); scene.remove(g);
  colliders.push({ x0: x - 0.66, x1: x + 0.66, z0: z - 0.3, z1: z + 0.32 });

  // screen content canvas (channels are drawn here by the level)
  const cc = document.createElement('canvas'); cc.width = 320; cc.height = 240;
  const ctex = new THREE.CanvasTexture(cc); ctex.colorSpace = THREE.SRGBColorSpace;
  const smat = crtMaterial(ctex);
  const sg = new THREE.PlaneGeometry(0.66, 0.5, 16, 12);
  const pos = sg.attributes.position;
  for (let i = 0; i < pos.count; i++) { const px = pos.getX(i) / 0.33, py = pos.getY(i) / 0.25; pos.setZ(i, 0.025 * (1 - px * px * 0.5) * (1 - py * py * 0.5)); }
  sg.computeVertexNormals();
  const screen = new THREE.Mesh(sg, smat);
  screen.position.set(x - 0.17, 0.6, z + 0.29);
  scene.add(screen);
  const glass = new THREE.Mesh(sg, M.glass); glass.position.copy(screen.position); glass.position.z += 0.004; glass.renderOrder = 3; scene.add(glass);
  // VCR display
  const vcr = canvasMat(128, 32, () => {}, { emissive: true, intensity: 2.5 });
  const vd = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.02), vcr);
  vd.position.set(x - 0.15, 0.99, z + 0.172); scene.add(vd);
  return { screen, smat, canvas: cc, ctx: cc.getContext('2d'), tex: ctex, vcr, pos: V(x - 0.17, 0.6, z + 0.33) };
}

function fireplace({ b, M, scene, colliders, quality }) {
  const X = -6.92, F = -6.5; // wall face, chimney breast face
  // chimney breast with a firebox opening
  const brickPart = (z0, z1, y0, y1) => b.add(boxMesh(M.brick, X, F, y0, y1, z0, z1));
  brickPart(-1.1, -0.48, 0, H); brickPart(0.48, 1.1, 0, H); brickPart(-0.48, 0.48, 0.82, H);
  // firebox
  b.add(boxMesh(M.soot, X, X + 0.03, 0.04, 0.82, -0.48, 0.48));
  b.add(boxMesh(M.soot, X, F - 0.02, 0.8, 0.83, -0.48, 0.48));
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.78, 0.02), M.soot);
    side.position.set((X + F) / 2 + 0.03, 0.43, s * 0.44); side.rotation.y = -s * 0.3; b.add(side);
  }
  // hearth
  b.add(boxMesh(M.stone, F - 0.42, -5.95, 0, 0.06, -1.28, 1.28));
  b.add(boxMesh(M.stone, X, F, 0, 0.045, -0.48, 0.48));
  // wooden surround + mantel
  b.add(boxMesh(M.woodDark, F, F + 0.05, 0.06, 1.02, -0.78, -0.52));
  b.add(boxMesh(M.woodDark, F, F + 0.05, 0.06, 1.02, 0.52, 0.78));
  b.add(boxMesh(M.woodDark, F, F + 0.045, 0.95, 1.2, -0.82, 0.82));
  b.add(boxMesh(M.woodDark, F - 0.02, F + 0.19, 1.2, 1.26, -1.2, 1.2));
  b.add(boxMesh(M.woodDark, F, F + 0.16, 1.17, 1.2, -1.12, 1.12));
  colliders.push({ x0: X, x1: -5.95, z0: -1.28, z1: 1.28 });
  // grate, logs, embers
  for (let i = 0; i < 5; i++) b.add(mesh(cyl(0.008, 0.008, 0.6, 6), M.iron, -6.72 + i * 0.03, 0.12, 0, PI / 2, 0, 0));
  const ember = emberMaterial();
  const logs = new THREE.Group();
  const logGeo = cyl(0.055, 0.06, 0.62, 10);
  const l1 = mesh(logGeo, M.bark, -6.73, 0.18, 0.0, PI / 2, 0, 0.1); logs.add(l1);
  const l2 = mesh(logGeo, ember, -6.68, 0.2, 0.05, PI / 2, 0.4, 0); logs.add(l2);
  const l3 = mesh(cyl(0.045, 0.05, 0.5, 10), ember, -6.76, 0.29, -0.02, PI / 2 + 0.1, -0.5, 0); logs.add(l3);
  const bed = mesh(new THREE.SphereGeometry(0.3, 16, 8), ember, -6.72, 0.06, 0); bed.scale.set(0.5, 0.12, 1.3); logs.add(bed);
  scene.add(logs);
  // mantel things
  const stick = lathe([[0, 0], [0.04, 0], [0.04, 0.012], [0.012, 0.03], [0.015, 0.08], [0.009, 0.16], [0.02, 0.18], [0.02, 0.19], [0, 0.19]], 14);
  for (const zz of [-0.95, 0.95]) {
    b.add(mesh(stick, M.brass, -6.42, 1.26, zz));
    b.add(mesh(cyl(0.011, 0.011, 0.16, 10), M.linen, -6.42, 1.45 + 0.08 - 0.08, zz));
  }
  const vase = lathe([[0, 0], [0.04, 0], [0.06, 0.06], [0.05, 0.14], [0.025, 0.19], [0.03, 0.22], [0, 0.22]], 18);
  b.add(mesh(vase, M.ceramicBlue, -6.42, 1.26, 0.62));
  // mirror above the mantel
  const res = quality.mirror;
  const mirror = new Reflector(new THREE.PlaneGeometry(1.0, 0.78), { textureWidth: res, textureHeight: Math.round(res * 0.78), color: 0x8a9090, clipBias: 0.003 });
  mirror.position.set(F + 0.02, 1.86, 0); mirror.rotation.y = PI / 2;
  scene.add(mirror);
  // Chromebook mode shows dark tarnished glass instead of rendering the room twice
  const mirrorLite = new THREE.Mesh(mirror.geometry, new THREE.MeshBasicMaterial({ color: 0x12100d }));
  mirrorLite.position.copy(mirror.position); mirrorLite.rotation.copy(mirror.rotation); mirrorLite.visible = false; scene.add(mirrorLite);
  // aged silvering overlay
  const age = canvasMat(256, 200, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,16,10,0.85)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(30,24,16,${Math.random() * 0.5})`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, Math.random() * 6, 0, 7); c.fill(); }
  });
  const ageMat = new THREE.MeshBasicMaterial({ map: age.userData.tex, transparent: true, depthWrite: false });
  const ageMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.78), ageMat);
  ageMesh.position.set(F + 0.024, 1.86, 0); ageMesh.rotation.y = PI / 2; scene.add(ageMesh);
  // gilt frame
  const fr = (z0, z1, y0, y1) => b.add(boxMesh(M.brass, F, F + 0.045, y0, y1, z0, z1));
  fr(-0.58, 0.58, 2.25, 2.33); fr(-0.58, 0.58, 1.39, 1.47); fr(-0.58, -0.5, 1.39, 2.33); fr(0.5, 0.58, 1.39, 2.33);
  return { ember, mirror, mirrorLite, logs, lightPos: V(-6.6, 0.3, 0) };
}

function floorLamp({ b, M, scene, colliders }) {
  const x = -3.55, z = 1.95;
  const base = lathe([[0, 0], [0.14, 0], [0.14, 0.02], [0.05, 0.05], [0.02, 0.08], [0, 0.08]], 24);
  const root = group(0, 0, 0); for (const m of [mesh(base, M.brass, x, 0, z), mesh(cyl(0.012, 0.012, 1.46, 10), M.brass, x, 0.79, z), mesh(new THREE.TorusGeometry(0.1, 0.004, 6, 24, PI), M.brass, x, 1.488, z, 0, 0, 0)]) { m.castShadow = m.receiveShadow = true; root.add(m); } scene.add(root); // in one piece: later on it has to be able to leave
  const sg = new THREE.CylinderGeometry(0.17, 0.26, 0.32, 48, 1, true);
  const p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + Math.sin(a * 24) * 0.025; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  sg.computeVertexNormals();
  const shade = new THREE.Mesh(sg, M.lampshade);
  shade.position.set(x, 1.6, z); shade.castShadow = true; root.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.bulb);
  bulb.position.set(x, 1.55, z); root.add(bulb);
  const collider = { x0: x - 0.18, x1: x + 0.18, z0: z - 0.18, z1: z + 0.18 }; colliders.push(collider);
  return { root, collider, shade, bulb, pos: V(x, 1.55, z) };
}

function sideTable({ b, M, colliders }) {
  const x = -0.4, z = 1.95;
  const t = lathe([[0, 0], [0.16, 0], [0.16, 0.02], [0.03, 0.05], [0.035, 0.3], [0.025, 0.45], [0.03, 0.55], [0.22, 0.56], [0.22, 0.59], [0, 0.59]], 24);
  b.add(mesh(t, M.cherry, x, 0, z));
  b.add(mesh(cyl(0.17, 0.17, 0.004, 24), M.linen, x, 0.592, z));
  // dead table lamp
  const lb = lathe([[0, 0], [0.07, 0], [0.08, 0.03], [0.06, 0.12], [0.08, 0.2], [0.03, 0.28], [0.012, 0.3], [0, 0.3]], 20);
  b.add(mesh(lb, M.ceramic, x + 0.05, 0.594, z + 0.03));
  const sh = new THREE.CylinderGeometry(0.1, 0.15, 0.18, 24, 1, true);
  b.add(mesh(sh, M.deadShade, x + 0.05, 0.98, z + 0.03)); b.add(mesh(cyl(0.006, 0.006, 0.12, 8), M.brass, x + 0.05, 0.94, z + 0.03)); for (const a of [0, 1.05, 2.09]) b.add(mesh(cyl(0.0025, 0.0025, 0.262, 5), M.brass, x + 0.05, 0.98, z + 0.03, PI / 2, 0, a));
  // framed photo
  const ph = canvasMat(96, 128, (c, w, h) => { c.drawImage(painting('portrait', 4, w, h).image, 0, 0, w, h); });
  const fr = mesh(new THREE.BoxGeometry(0.11, 0.14, 0.012), M.brass, x - 0.1, 0.665, z - 0.05, -0.2, 0.5, 0);
  b.add(fr);
  const pic = mesh(new THREE.PlaneGeometry(0.09, 0.12), ph, 0, 0, 0.007);
  fr.add(pic); fr.updateMatrixWorld(true); b.add(pic);
  colliders.push({ x0: x - 0.23, x1: x + 0.23, z0: z - 0.23, z1: z + 0.23 });
}

function armchair({ b, M, scene, colliders }) {
  const x = -5.15, z = -1.7;
  const g = group(x, 0, z, 0.95);
  for (const [lx, lz] of [[-0.36, -0.34], [0.36, -0.34], [-0.36, 0.34], [0.36, 0.34]]) g.add(mesh(cyl(0.025, 0.018, 0.12, 8), M.woodDark, lx, 0.06, lz));
  g.add(mesh(rbox(0.86, 0.3, 0.82, 0.05, 3, 1 / 0.4), M.armchair, 0, 0.27, 0));
  g.add(mesh(rbox(0.62, 0.14, 0.66, 0.06, 3, 1 / 0.4), M.armchair, 0, 0.48, -0.05));
  g.add(mesh(rbox(0.8, 0.82, 0.2, 0.08, 3, 1 / 0.4), M.armchair, 0, 0.78, 0.33, 0.12, 0, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(rbox(0.13, 0.3, 0.8, 0.05, 3, 1 / 0.4), M.armchair, s * 0.37, 0.52, 0));
    g.add(mesh(rbox(0.12, 0.45, 0.26, 0.05, 3, 1 / 0.4), M.armchair, s * 0.36, 0.98, 0.25, 0, s * 0.25, 0));
  }
  scene.add(g); b.addObject(g); scene.remove(g);
  colliders.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5 });
}

function ceilingFan({ M, scene }) {
  const x = -2, z = 0.2;
  const g = group(x, H, z);
  g.add(mesh(cyl(0.07, 0.09, 0.05, 20), M.brass, 0, -0.025, 0));
  g.add(mesh(cyl(0.012, 0.012, 0.28, 8), M.brass, 0, -0.18, 0));
  const motor = lathe([[0, 0], [0.12, 0], [0.14, -0.04], [0.13, -0.12], [0.06, -0.15], [0, -0.15]], 24);
  g.add(mesh(motor, M.brass, 0, -0.3, 0));
  const rotor = new THREE.Group(); rotor.position.y = -0.4; g.add(rotor);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    const arm = new THREE.Group(); arm.rotation.y = a; rotor.add(arm);
    arm.add(mesh(new THREE.BoxGeometry(0.2, 0.012, 0.04), M.brass, 0.2, 0, 0));
    arm.add(mesh(rbox(0.56, 0.008, 0.14, 0.004, 2), M.oak, 0.55, -0.005, 0, 0.12, 0, 0));
  }
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, PI * 2, PI / 2, PI / 2), M.fixtureGlass);
  bowl.position.y = -0.47; g.add(bowl);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M.bulbOff);
  bulb.position.y = -0.5; g.add(bulb);
  // pull chain
  g.add(mesh(cyl(0.002, 0.002, 0.25, 4), M.brass, 0.03, -0.72, 0));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(g);
  return { rotor, bulb, pos: V(x, H - 0.62, z) };
}

function bookshelf({ b, M, colliders }) {
  const x = 1.4, z = -3.74, w = 1.6, d = 0.32, h = 2.05;
  const x0 = x - w / 2, x1 = x + w / 2, zb = -3.92, zf = zb + d;
  b.add(boxMesh(M.woodDark, x0, x0 + 0.03, 0, h, zb, zf)); b.add(boxMesh(M.woodDark, x1 - 0.03, x1, 0, h, zb, zf));
  b.add(boxMesh(M.woodDark, x0, x1, h - 0.03, h, zb, zf + 0.02)); b.add(boxMesh(M.woodDark, x0, x1, 0, 0.08, zb, zf));
  b.add(boxMesh(M.woodDark, x0, x1, 0, h, zb, zb + 0.01));
  const colors = [0x5a1a14, 0x1d3550, 0x2c4a2a, 0x6b5a2a, 0x3a2a40, 0x7a6a52, 0x1a1a1a, 0x8a3a1a];
  const mats = colors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  let seed = 3;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let s = 0; s < 5; s++) {
    const y = 0.08 + s * 0.39;
    b.add(boxMesh(M.woodDark, x0 + 0.03, x1 - 0.03, y, y + 0.025, zb, zf));
    let cx = x0 + 0.05;
    while (cx < x1 - 0.1) {
      const bw = 0.022 + r() * 0.035, bh = 0.2 + r() * 0.12, bd = 0.17 + r() * 0.08;
      if (r() < 0.08) { cx += 0.08; continue; }
      const tilt = r() < 0.1 ? 0.25 : 0;
      const m = mesh(new THREE.BoxGeometry(bw, bh, bd), mats[Math.floor(r() * mats.length)], cx + bw / 2 + (tilt ? 0.06 : 0), y + 0.025 + bh / 2 - (tilt ? 0.01 : 0), zb + 0.02 + bd / 2, 0, 0, tilt);
      b.add(m);
      cx += bw + 0.003 + (tilt ? 0.08 : 0);
    }
  }
  colliders.push({ x0, x1, z0: zb, z1: zf + 0.05 });
}

function grandfatherClock({ b, M, scene, colliders }) {
  const X = 2.76, Z = -0.45;
  const root = group(X, 0, Z, PI / 2);
  const st = new THREE.Group(); root.add(st);
  const add = (m) => { st.add(m); return m; };
  // plinth, waist, hood
  add(boxMesh(M.cherry, -0.26, 0.26, 0, 0.08, -0.16, 0.16));
  add(boxMesh(M.cherry, -0.24, 0.24, 0.08, 0.5, -0.14, 0.14));
  add(boxMesh(M.cherry, -0.26, 0.26, 0.5, 0.55, -0.16, 0.16));
  add(boxMesh(M.cherry, -0.19, -0.15, 0.55, 1.55, -0.12, 0.12));
  add(boxMesh(M.cherry, 0.15, 0.19, 0.55, 1.55, -0.12, 0.12));
  add(boxMesh(M.cherry, -0.19, 0.19, 0.55, 1.55, 0.1, 0.12));
  add(boxMesh(M.soot, -0.15, 0.15, 0.55, 1.55, 0.08, 0.1));
  add(boxMesh(M.cherry, -0.25, 0.25, 1.55, 1.6, -0.15, 0.15));
  add(boxMesh(M.cherry, -0.24, 0.24, 1.6, 2.08, -0.0, 0.14));
  add(boxMesh(M.cherry, -0.24, -0.2, 1.6, 2.08, -0.14, 0.0));
  add(boxMesh(M.cherry, 0.2, 0.24, 1.6, 2.08, -0.14, 0.0));
  add(boxMesh(M.cherry, -0.24, 0.24, 2.0, 2.08, -0.14, 0.0));
  add(boxMesh(M.cherry, -0.27, 0.27, 2.08, 2.13, -0.16, 0.16));
  // broken pediment + finial
  for (const s of [-1, 1]) add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.3), M.cherry, s * 0.16, 2.2, 0, 0, 0, -s * 0.45));
  add(mesh(new THREE.SphereGeometry(0.035, 12, 8), M.brass, 0, 2.2, -0.1));
  add(mesh(cyl(0.012, 0.02, 0.08, 10), M.brass, 0, 2.15, -0.1));
  // dial
  const face = canvasMat(512, 640, (c, w, h) => {
    c.fillStyle = '#e8dcbc'; c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h * 0.6, 20, w / 2, h * 0.6, w * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(80,60,30,0.45)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // moon arch
    c.fillStyle = '#1e2c4a'; c.beginPath(); c.arc(w / 2, h * 0.2, w * 0.34, PI, 0); c.fill();
    c.fillStyle = '#e8dcbc'; c.beginPath(); c.arc(w / 2 - 60, h * 0.2 - 20, 40, 0, 7); c.fill();
    c.fillStyle = '#c9b46a'; for (let i = 0; i < 18; i++) { c.fillRect(w / 2 - 150 + Math.random() * 300, h * 0.05 + Math.random() * 90, 3, 3); }
    const cx = w / 2, cy = h * 0.6, R = w * 0.44;
    c.strokeStyle = '#2a2014'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    c.beginPath(); c.arc(cx, cy, R * 0.78, 0, 7); c.stroke();
    for (let i = 0; i < 60; i++) { const a = (i / 60) * PI * 2; c.lineWidth = i % 5 ? 2 : 5; c.beginPath(); c.moveTo(cx + Math.sin(a) * R * 0.97, cy - Math.cos(a) * R * 0.97); c.lineTo(cx + Math.sin(a) * R * (i % 5 ? 0.92 : 0.88), cy - Math.cos(a) * R * (i % 5 ? 0.92 : 0.88)); c.stroke(); }
    const num = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    c.fillStyle = '#1a140c'; c.font = 'bold 34px "IM Fell English", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; c.save(); c.translate(cx + Math.sin(a) * R * 0.68, cy - Math.cos(a) * R * 0.68); c.rotate(a); c.fillText(num[i], 0, 0); c.restore(); }
    c.font = 'italic 22px serif'; c.fillText('Tempus Fugit', cx, cy + R * 0.38);
  }, { rough: 0.6 });
  const dial = mesh(new THREE.PlaneGeometry(0.4, 0.5), face, 0, 1.84, -0.135, 0, PI, 0);
  // root rotated so local -z faces the room; the dial faces local -z
  add(dial);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), M.glass); glass.position.set(0, 1.84, -0.142); glass.rotation.y = PI; root.add(glass);
  // hands (pivot at dial centre: dial centre y = 1.84 - 0.25 + 0.6*0.5 = 1.89)
  const hc = V(0, 1.84 - 0.25 + 0.5 * (1 - 0.6), -0.139);
  const handShape = (len, wid) => { const s = new THREE.Shape(); s.moveTo(-wid, -0.02); s.lineTo(wid, -0.02); s.lineTo(wid * 0.6, len * 0.75); s.lineTo(wid * 1.6, len * 0.82); s.lineTo(0, len); s.lineTo(-wid * 1.6, len * 0.82); s.lineTo(-wid * 0.6, len * 0.75); s.closePath(); return new THREE.ShapeGeometry(s); };
  const hourHand = new THREE.Group(); hourHand.position.copy(hc); root.add(hourHand);
  const hh = new THREE.Mesh(handShape(0.085, 0.006), M.iron); hh.rotation.y = PI; hourHand.add(hh);
  const minuteHand = new THREE.Group(); minuteHand.position.copy(hc); minuteHand.position.z -= 0.002; root.add(minuteHand);
  const mh = new THREE.Mesh(handShape(0.13, 0.004), M.iron); mh.rotation.y = PI; minuteHand.add(mh);
  // pendulum + weights behind the waist door
  const pend = new THREE.Group(); pend.position.set(0, 1.5, -0.02); root.add(pend);
  pend.add(mesh(cyl(0.004, 0.004, 0.62, 6), M.brass, 0, -0.31, 0));
  pend.add(mesh(cyl(0.07, 0.07, 0.012, 24), M.brass, 0, -0.62, 0, PI / 2, 0, 0));
  for (const wx of [-0.08, 0, 0.08]) {
    add(mesh(cyl(0.022, 0.022, 0.2, 16), M.brass, wx, 1.12 + (wx === 0 ? 0.1 : 0), 0.03));
    add(mesh(cyl(0.002, 0.002, 0.4, 4), M.brassDull, wx, 1.42, 0.03));
  }
  // the fuse, lying at the bottom of the case
  const fuse = fuseModel(M);
  fuse.position.set(0.02, 0.6, -0.04); fuse.rotation.set(0, 0.4, PI / 2);
  root.add(fuse);
  // waist door (hinged on local +x side), glass window
  const door = new THREE.Group(); door.position.set(0.15, 0, -0.12); root.add(door);
  const dm = (x0, x1, y0, y1) => door.add(boxMesh(M.cherry, x0 - 0.15, x1 - 0.15, y0, y1, -0.02, 0));
  dm(-0.15, -0.11, 0.6, 1.5); dm(0.11, 0.15, 0.6, 1.5); dm(-0.15, 0.15, 0.6, 0.66); dm(-0.15, 0.15, 1.44, 1.5);
  const dg = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.78), M.glass); dg.position.set(-0.15, 1.05, -0.012); dg.rotation.y = PI; door.add(dg);
  door.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), M.brass, -0.27, 1.05, -0.025));
  scene.add(root); root.updateMatrixWorld(true);
  b.addObject(st); root.remove(st);
  colliders.push({ x0: X - 0.2, x1: X + 0.2, z0: Z - 0.3, z1: Z + 0.3 });
  return { root, hourHand, minuteHand, pend, door, fuse, dialPos: root.localToWorld(hc.clone()), face };
}

export function fuseModel(M) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.014, 0.014, 0.075, 16), M.glass));
  g.add(mesh(cyl(0.003, 0.003, 0.07, 4), M.steel));
  for (const s of [-1, 1]) g.add(mesh(cyl(0.016, 0.016, 0.022, 16), M.brass, 0, s * 0.045, 0));
  g.add(mesh(new THREE.BoxGeometry(0.004, 0.02, 0.026), M.brass, 0, 0.066, 0));
  g.add(mesh(new THREE.BoxGeometry(0.004, 0.02, 0.026), M.brass, 0, -0.066, 0));
  return g;
}

// ------------------------------------------------------------------ dining room
function diningSet({ b, M, scene, colliders }) {
  const x = 6.5, z = -4.0;
  b.add(mesh(rbox(2.4, 0.05, 1.1, 0.015, 2), M.cherry, x, 0.75, z));
  b.add(boxMesh(M.cherry, x - 1.1, x + 1.1, 0.62, 0.725, z - 0.46, z + 0.46));
  const leg = lathe([[0, 0], [0.04, 0], [0.045, 0.06], [0.03, 0.15], [0.055, 0.3], [0.03, 0.5], [0.04, 0.6], [0.04, 0.725], [0, 0.725]], 12);
  for (const [lx, lz] of [[-1.05, -0.42], [1.05, -0.42], [-1.05, 0.42], [1.05, 0.42]]) b.add(mesh(leg, M.cherry, x + lx, 0, z + lz));
  b.add(boxMesh(M.linen, x - 1.25, x + 1.25, 0.775, 0.778, z - 0.2, z + 0.2));
  // chairs
  const chair = (cx, cz, ry) => {
    const g = group(cx, 0, cz, ry);
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(mesh(cyl(0.02, 0.016, 0.45, 8), M.cherry, lx, 0.225, lz));
    g.add(mesh(rbox(0.46, 0.05, 0.46, 0.012, 2), M.cherry, 0, 0.47, 0));
    g.add(mesh(rbox(0.4, 0.03, 0.4, 0.01, 2), M.velvet, 0, 0.505, 0));
    for (const s of [-1, 1]) g.add(mesh(cyl(0.018, 0.018, 0.55, 8), M.cherry, s * 0.2, 0.75, 0.21));
    g.add(mesh(rbox(0.44, 0.08, 0.03, 0.01, 2), M.cherry, 0, 1.0, 0.21));
    for (let i = -2; i <= 2; i++) g.add(mesh(cyl(0.008, 0.008, 0.45, 6), M.cherry, i * 0.07, 0.74, 0.21));
    scene.add(g); b.addObject(g); scene.remove(g);
  };
  for (const s of [-1, 1]) for (const dx of [-0.65, 0.0, 0.65]) chair(x + dx, z + s * 0.78, s > 0 ? 0 : PI);
  chair(x - 1.48, z, -PI / 2); chair(x + 1.48, z, PI / 2);
  // place settings
  const glassGeo = lathe([[0, 0], [0.035, 0], [0.035, 0.004], [0.004, 0.01], [0.004, 0.08], [0.03, 0.1], [0.038, 0.15], [0.035, 0.19], [0.033, 0.19], [0.035, 0.15], [0.028, 0.105], [0, 0.095]], 18);
  for (const [px, pz] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35], [0, 0.35]]) {
    b.add(mesh(cyl(0.12, 0.1, 0.015, 24), M.ceramic, x + px, 0.783, z + pz));
    b.add(mesh(glassGeo, M.glass, x + px + 0.12, 0.776, z + pz * 0.6));
    b.add(mesh(new THREE.BoxGeometry(0.015, 0.003, 0.18), M.steel, x + px - 0.16, 0.779, z + pz));
  }
  // candelabra
  const cb = lathe([[0, 0], [0.07, 0], [0.07, 0.015], [0.02, 0.04], [0.025, 0.2], [0.012, 0.3], [0, 0.3]], 16);
  b.add(mesh(cb, M.brass, x + 0.6, 0.776, z));
  for (const s of [-1, 1]) {
    b.add(mesh(cyl(0.006, 0.006, 0.18, 6), M.brass, x + 0.6 + s * 0.08, 1.02, z, 0, 0, s * PI / 2));
    b.add(mesh(cyl(0.011, 0.011, 0.14, 10), M.linen, x + 0.6 + s * 0.16, 1.1, z));
  }
  colliders.push({ x0: x - 1.75, x1: x + 1.75, z0: z - 1.05, z1: z + 1.05 });
  // chandelier
  const ch = group(x, H, z);
  ch.add(mesh(cyl(0.06, 0.06, 0.03, 16), M.brass, 0, -0.015, 0));
  ch.add(mesh(cyl(0.006, 0.006, 0.45, 6), M.brass, 0, -0.25, 0));
  const col = lathe([[0, 0], [0.03, 0], [0.06, -0.08], [0.03, -0.16], [0.05, -0.22], [0.012, -0.3], [0, -0.3]], 16);
  ch.add(mesh(col, M.brass, 0, -0.47, 0));
  const bulbs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2, r = 0.32;
    const arm = new THREE.Mesh(new THREE.TorusGeometry(r / 2, 0.007, 6, 16, PI), M.brass);
    arm.position.set(Math.cos(a) * r / 2, -0.62, Math.sin(a) * r / 2); arm.rotation.set(0, -a, PI); ch.add(arm);
    ch.add(mesh(cyl(0.016, 0.016, 0.07, 10), M.linen, Math.cos(a) * r, -0.585, Math.sin(a) * r));
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), M.bulbOff);
    fl.scale.set(1, 1.7, 1); fl.position.set(Math.cos(a) * r, -0.525, Math.sin(a) * r); ch.add(fl);
    bulbs.push(fl);
  }
  ch.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(ch);
  // music box
  const mb = musicBox(M);
  mb.root.position.set(x - 0.1, 0.778, z + 0.05);
  scene.add(mb.root);
  return { chandelier: ch, bulbs, lightPos: V(x, H - 0.6, z), music: mb };
}

function musicBox(M) {
  const root = new THREE.Group();
  const W = 0.26, Hh = 0.1, D = 0.18;
  root.add(mesh(rbox(W, Hh, D, 0.006, 2), M.cherry, 0, Hh / 2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) root.add(mesh(new THREE.BoxGeometry(0.018, Hh + 0.004, 0.018), M.brass, sx * (W / 2 - 0.006), Hh / 2, sz * (D / 2 - 0.006)));
  // velvet interior + mechanism
  root.add(boxMesh(M.velvet, -W / 2 + 0.012, W / 2 - 0.012, Hh - 0.02, Hh - 0.012, -D / 2 + 0.012, D / 2 - 0.012));
  root.add(mesh(cyl(0.012, 0.012, 0.12, 16), M.brass, -0.05, Hh - 0.005, -0.04, 0, 0, PI / 2));
  const comb = mesh(new THREE.BoxGeometry(0.12, 0.004, 0.03), M.steel, -0.05, Hh - 0.008, -0.01);
  root.add(comb);
  // brass plate and three digit wheels on the front (+z)
  root.add(boxMesh(M.brass, -0.075, 0.075, 0.018, 0.07, D / 2, D / 2 + 0.004));
  const strip = document.createElement('canvas'); strip.width = 640; strip.height = 64;
  const c = strip.getContext('2d');
  c.fillStyle = '#d8cfae'; c.fillRect(0, 0, 640, 64);
  c.fillStyle = '#1a1208'; c.font = 'bold 48px "Special Elite", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let k = 0; k < 10; k++) { c.save(); c.translate((k + 0.5) * 64, 32); c.rotate(PI / 2); c.fillText(String(k), 0, 2); c.restore(); c.fillRect(k * 64, 0, 2, 64); }
  const st = new THREE.CanvasTexture(strip); st.colorSpace = THREE.SRGBColorSpace;
  const wm = new THREE.MeshStandardMaterial({ map: st, roughness: 0.5, metalness: 0.2 });
  const wg = new THREE.CylinderGeometry(0.019, 0.019, 0.026, 20); wg.rotateZ(PI / 2);
  const wheels = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Group(); w.position.set(-0.04 + i * 0.04, 0.044, D / 2 - 0.006);
    w.add(new THREE.Mesh(wg, wm)); root.add(w); wheels.push(w);
  }
  // lid
  const lid = new THREE.Group(); lid.position.set(0, Hh, -D / 2); root.add(lid);
  lid.add(mesh(rbox(W + 0.006, 0.022, D + 0.006, 0.006, 2), M.cherry, 0, 0.011, D / 2));
  lid.add(mesh(new THREE.CircleGeometry(0.03, 20), M.brass, 0, 0.0225, D / 2, -PI / 2, 0, 0));
  const inlay = canvasMat(128, 128, (cx, w, h) => { cx.fillStyle = '#c9a85a'; cx.beginPath(); cx.arc(64, 64, 50, 0, 7); cx.lineWidth = 4; cx.strokeStyle = '#c9a85a'; cx.stroke(); cx.font = '64px serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('♪', 64, 70); });
  inlay.transparent = true;
  // key inside
  const key = keyModel(M);
  key.position.set(0.05, Hh - 0.01, 0.02); key.rotation.set(-PI / 2, 0, 0.3);
  root.add(key);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, lid, wheels, key, comb };
}

export function keyModel(M) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.004, 0.004, 0.08, 8), M.brass, 0, 0, 0, 0, 0, PI / 2));
  g.add(mesh(new THREE.TorusGeometry(0.014, 0.004, 8, 20), M.brass, -0.054, 0, 0));
  g.add(mesh(new THREE.BoxGeometry(0.008, 0.016, 0.004), M.brass, 0.034, -0.009, 0));
  g.add(mesh(new THREE.BoxGeometry(0.006, 0.01, 0.004), M.brass, 0.024, -0.006, 0));
  return g;
}

function sideboard({ b, M, scene, colliders }) {
  const xb = 9.92, d = 0.5, xf = xb - d, z0 = -2.8, z1 = -1.2, h = 0.9;
  b.add(boxMesh(M.woodDark, xf, xb, 0.1, h - 0.04, z0, z1));
  b.add(mesh(rbox(d + 0.04, 0.04, z1 - z0 + 0.06, 0.01, 2), M.woodDark, xb - d / 2 - 0.02, h - 0.02, (z0 + z1) / 2));
  for (const zz of [z0 + 0.04, z1 - 0.04]) for (const xx of [xf + 0.04, xb - 0.04]) b.add(mesh(cyl(0.025, 0.018, 0.1, 8), M.woodDark, xx, 0.05, zz));
  // doors below
  for (const [a, c] of [[z0 + 0.02, (z0 + z1) / 2 - 0.005], [(z0 + z1) / 2 + 0.005, z1 - 0.02]]) {
    b.add(boxMesh(M.woodDark, xf - 0.015, xf, 0.14, 0.66, a, c));
    b.add(boxMesh(M.woodDark, xf - 0.025, xf - 0.015, 0.2, 0.6, a + 0.06, c - 0.06));
    b.add(mesh(new THREE.SphereGeometry(0.012, 8, 6), M.brass, xf - 0.035, 0.42, (a + c) / 2 + ((a < (z0 + z1) / 2) ? 0.3 : -0.3)));
  }
  // drawers
  const drawers = [];
  const dw = (z1 - z0 - 0.06) / 3;
  for (let i = 0; i < 3; i++) {
    const za = z0 + 0.03 + i * dw, zc = za + dw - 0.01;
    const g = group(0, 0, 0);
    g.add(boxMesh(M.woodDark, xf - 0.02, xf, 0.7, 0.84, za, zc));
    g.add(boxMesh(M.woodDark, xf, xf + 0.42, 0.7, 0.71, za + 0.01, zc - 0.01));
    g.add(boxMesh(M.woodDark, xf, xf + 0.42, 0.71, 0.8, za + 0.01, za + 0.02));
    g.add(boxMesh(M.woodDark, xf, xf + 0.42, 0.71, 0.8, zc - 0.02, zc - 0.01));
    g.add(mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 16, PI), M.brass, xf - 0.03, 0.76, (za + zc) / 2, 0, PI / 2, PI));
    scene.add(g); drawers.push({ g, x: xf, za, zc });
  }
  // dead flowers in a vase on top
  const vase = lathe([[0, 0], [0.05, 0], [0.07, 0.08], [0.045, 0.2], [0.035, 0.24], [0.045, 0.27], [0, 0.27]], 18);
  b.add(mesh(vase, M.ceramic, xb - 0.25, h, z1 - 0.3));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, l = 0.25 + (i % 3) * 0.06;
    b.add(mesh(cyl(0.002, 0.002, l, 4), M.leaf, xb - 0.25 + Math.cos(a) * 0.04, h + 0.27 + l / 2 - 0.05, z1 - 0.3 + Math.sin(a) * 0.04, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4));
    b.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), M.dirt, xb - 0.25 + Math.cos(a) * 0.04 + Math.sin(0.4 * Math.cos(a)) * l / 2, h + 0.22 + l / 2 + Math.cos(0.4 * Math.cos(a)) * Math.cos(0.4 * Math.sin(a)) * l / 2, z1 - 0.3 + Math.sin(a) * 0.04 + Math.cos(0.4 * Math.cos(a)) * Math.sin(0.4 * Math.sin(a)) * l / 2));
  }
  colliders.push({ x0: xf - 0.05, x1: xb, z0: z0 - 0.02, z1: z1 + 0.02 });
  return { drawers };
}

function chinaCabinet({ b, M, scene, colliders }) {
  const xb = 3.08, d = 0.45, xf = xb + d, z0 = -6.25, z1 = -4.95;
  b.add(boxMesh(M.woodDark, xb, xf, 0.08, 0.95, z0, z1));
  b.add(boxMesh(M.woodDark, xb, xf + 0.03, 0.95, 0.99, z0 - 0.02, z1 + 0.02));
  b.add(boxMesh(M.woodDark, xb, xb + 0.33, 0.99, 2.15, z0, z0 + 0.03)); b.add(boxMesh(M.woodDark, xb, xb + 0.33, 0.99, 2.15, z1 - 0.03, z1));
  b.add(boxMesh(M.woodDark, xb, xb + 0.36, 2.15, 2.22, z0 - 0.03, z1 + 0.03));
  b.add(boxMesh(M.woodDark, xb, xb + 0.01, 0.99, 2.15, z0, z1));
  for (const y of [1.35, 1.75]) b.add(boxMesh(M.glass, xb, xb + 0.3, y, y + 0.012, z0, z1));
  for (const y of [1.0, 1.36, 1.76]) for (let i = 0; i < 4; i++) {
    const p = mesh(cyl(0.11, 0.11, 0.012, 24), M.ceramic, xb + 0.07, y + 0.106, z0 + 0.18 + i * 0.31, 0, 0, PI / 2 - 0.12);
    b.add(p);
  }
  // glass doors
  for (const [a, c] of [[z0 + 0.03, (z0 + z1) / 2], [(z0 + z1) / 2, z1 - 0.03]]) {
    b.add(boxMesh(M.woodDark, xb + 0.31, xb + 0.33, 0.99, 2.15, a, a + 0.03)); b.add(boxMesh(M.woodDark, xb + 0.31, xb + 0.33, 0.99, 2.15, c - 0.03, c));
    b.add(boxMesh(M.woodDark, xb + 0.31, xb + 0.33, 0.99, 1.03, a, c)); b.add(boxMesh(M.woodDark, xb + 0.31, xb + 0.33, 2.11, 2.15, a, c));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(c - a - 0.06, 1.08), M.glass); gl.position.set(xb + 0.32, 1.57, (a + c) / 2); gl.rotation.y = PI / 2; scene.add(gl);
  }
  // lower doors
  b.add(boxMesh(M.woodDark, xf, xf + 0.015, 0.14, 0.9, z0 + 0.03, z1 - 0.03));
  colliders.push({ x0: xb, x1: xf + 0.05, z0, z1 });
}

function kitchenDoor({ b, M, scene, colliders }) {
  const X = 9.92, z0 = -4.6, z1 = -3.7;
  b.add(boxMesh(M.trimDark, X - 0.04, X, 0.02, 2.1, z0, z1));
  for (const [y0, y1] of [[0.25, 0.95], [1.15, 1.95]]) b.add(boxMesh(M.trimDark, X - 0.055, X - 0.04, y0, y1, z0 + 0.12, z1 - 0.12));
  b.add(mesh(new THREE.SphereGeometry(0.028, 12, 8), M.brassDull, X - 0.07, 1.0, z0 + 0.1));
  // boards nailed across
  const board = (y, tilt) => {
    const m = mesh(new THREE.BoxGeometry(0.03, 0.12, 1.25), M.oak, X - 0.075, y, (z0 + z1) / 2, tilt, 0, 0);
    b.add(m);
    for (const s of [-1, 1]) b.add(mesh(cyl(0.006, 0.006, 0.01, 6), M.iron, X - 0.092, y - s * Math.sin(tilt) * 0.5, (z0 + z1) / 2 + s * Math.cos(tilt) * 0.5, 0, 0, PI / 2));
  };
  board(0.6, 0.15); board(1.2, -0.2); board(1.75, 0.08);
  // light leaking from under the door
  const gapMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 2.6) });
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.018), gapMat);
  gap.position.set(X - 0.035, 0.009, (z0 + z1) / 2); gap.rotation.y = -PI / 2; scene.add(gap);
  const spill = canvasMat(128, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(190,220,255,0.55)'); g.addColorStop(1, 'rgba(190,220,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const spillMat = new THREE.MeshBasicMaterial({ map: spill.userData.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), spillMat);
  sp.rotation.set(-PI / 2, 0, PI / 2); sp.position.set(X - 0.27, 0.004, (z0 + z1) / 2); scene.add(sp);
  colliders.push({ x0: X - 0.12, x1: X + 0.1, z0, z1 });
  return { gapMat, spillMat, pos: V(X - 0.45, 0.03, (z0 + z1) / 2) };
}

// ------------------------------------------------------------------ foyer
function frontDoor({ b, M, scene, colliders }) {
  const zc = 4.0, zi = 3.92;
  // the wall leaves a 1.8 m opening here (door + sidelights): block all of it
  colliders.push({ x0: 4.0, x1: 6.0, z0: zi - 0.04, z1: 4.2 });
  const paint = M.doorPaint;
  // frame
  const fr = (x0, x1, y0, y1) => b.add(boxMesh(M.trimF, x0, x1, y0, y1, zi - 0.01, 4.08));
  fr(4.1, 4.18, 0, 2.65); fr(5.82, 5.9, 0, 2.65); fr(4.1, 5.9, 2.57, 2.65);
  fr(4.42, 4.5, 0, 2.27); fr(5.5, 5.58, 0, 2.27); fr(4.1, 5.9, 2.25, 2.35);
  fr(4.18, 4.42, 0, 0.25); fr(5.58, 5.82, 0, 0.25);
  // interior casing
  const cs = (x0, x1, y0, y1) => b.add(boxMesh(M.trimF, x0, x1, y0, y1, zi - 0.03, zi - 0.01));
  cs(4.0, 4.1, 0, 2.75); cs(5.9, 6.0, 0, 2.75); cs(3.98, 6.02, 2.65, 2.79);
  // sidelights + transom: frosted glass with muntins, glowing faintly with moonlight
  for (const [x0, x1] of [[4.18, 4.42], [5.58, 5.82]]) {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 2.0), M.frosted); gl.position.set((x0 + x1) / 2, 1.25, zc); gl.rotation.y = PI; scene.add(gl);
    for (const y of [0.75, 1.25, 1.75]) b.add(boxMesh(M.trimF, x0, x1, y - 0.012, y + 0.012, zc - 0.015, zc + 0.015));
  }
  const tg = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.22), M.frosted); tg.position.set(5.0, 2.46, zc); tg.rotation.y = PI; scene.add(tg);
  for (const x of [4.6, 5.0, 5.4]) b.add(boxMesh(M.trimF, x - 0.012, x + 0.012, 2.35, 2.57, zc - 0.015, zc + 0.015));
  // door slab, hinged at x=4.5
  const pivot = group(4.5, 0, zc - 0.02);
  const slab = (x0, x1, y0, y1, z0, z1, m = paint) => pivot.add(boxMesh(m, x0 - 4.5, x1 - 4.5, y0, y1, z0, z1));
  slab(4.5, 5.5, 0.005, 2.25, -0.022, 0.022);
  for (const [y0, y1] of [[0.15, 0.85], [1.0, 1.55], [1.65, 2.12]]) for (const [x0, x1] of [[4.6, 4.97], [5.03, 5.4]]) {
    slab(x0, x1, y0, y1, -0.03, -0.022);
    slab(x0 + 0.04, x1 - 0.04, y0 + 0.04, y1 - 0.04, -0.036, -0.03);
  }
  // hardware: knob, deadbolt, chain, peephole
  const hw = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = mesh(geo, mat, x - 4.5, y, z, rx, ry, rz); pivot.add(m); return m; };
  hw(cyl(0.03, 0.03, 0.008, 20), M.brass, 5.38, 0.95, -0.026, PI / 2);
  hw(new THREE.SphereGeometry(0.03, 16, 12), M.brass, 5.38, 0.95, -0.06);
  hw(cyl(0.012, 0.012, 0.03, 10), M.brass, 5.38, 0.95, -0.04, PI / 2);
  hw(cyl(0.028, 0.028, 0.008, 20), M.brass, 5.38, 1.2, -0.026, PI / 2);
  const thumb = new THREE.Group(); thumb.position.set(5.38 - 4.5, 1.2, -0.035); pivot.add(thumb);
  thumb.add(mesh(new THREE.BoxGeometry(0.012, 0.045, 0.014), M.brass, 0, 0, -0.004));
  const bolt = hw(new THREE.BoxGeometry(0.06, 0.022, 0.022), M.steel, 5.53, 1.2, 0);
  hw(cyl(0.008, 0.008, 0.02, 10), M.brass, 5.0, 1.58, -0.03, PI / 2);
  // chain
  const chain = new THREE.Group(); pivot.add(chain);
  for (let i = 0; i < 8; i++) { const l = mesh(new THREE.TorusGeometry(0.008, 0.0018, 4, 8), M.brass, 5.32 - 4.5 + i * 0.016, 1.34 - Math.sin(i / 7 * PI) * 0.04, -0.03, 0, i % 2 ? PI / 2 : 0, 0); chain.add(l); }
  scene.add(pivot);
  // keypad on the wall right of the door
  const kp = keypad(M);
  kp.root.position.set(6.3, 1.38, zi - 0.0); kp.root.rotation.y = PI;
  scene.add(kp.root);
  return { pivot, thumb, bolt, chain, keypad: kp, glowLocal: V(5.0 - 4.5, 1.0, -0.037) };
}

function keypad(M) {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.13, 0.2, 0.035, 0.008, 2), M.metalGrey, 0, 0, 0.0175));
  const lcd = canvasMat(256, 64, (c, w, h) => { c.fillStyle = '#0a120a'; c.fillRect(0, 0, w, h); }, { emissive: true, intensity: 1.2 });
  const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.026), lcd); lm.position.set(0, 0.065, 0.0355); root.add(lm);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.02, 0.02) }));
  led.position.set(0.05, 0.088, 0.036); root.add(led);
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '✕', '0', '↵'];
  const buttons = [];
  labels.forEach((t, i) => {
    const bm = canvasMat(64, 64, (c, w, h) => { c.fillStyle = '#2a2c30'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8d8d0'; c.font = 'bold 38px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 32, 35); }, { emissive: true, intensity: 0.05, rough: 0.5 });
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.008), bm);
    const col = i % 3, row = Math.floor(i / 3);
    btn.position.set(-0.034 + col * 0.034, 0.025 - row * 0.03, 0.038);
    btn.userData.key = t;
    root.add(btn); buttons.push(btn);
  });
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, lcd, led, buttons };
}

function closet({ b, M, scene }) {
  const X = 6.75;
  const pivot = group(X + 0.02, 0, 0.35);
  pivot.add(boxMesh(M.trimF, -0.018, 0.018, 0.005, 1.89, -0.9, 0));
  for (const [y0, y1] of [[0.2, 0.9], [1.05, 1.75]]) pivot.add(boxMesh(M.trimF, -0.026, -0.018, y0, y1, -0.78, -0.12));
  pivot.add(mesh(new THREE.SphereGeometry(0.025, 12, 8), M.brass, -0.05, 0.95, -0.8));
  scene.add(pivot);
  // inside: coats, a vacuum, boxes, a bare bulb, the fuse box on the back wall
  const coat = (z, mat, rot) => {
    const c = new THREE.Mesh(lathe([[0, -0.5], [0.21, -0.5], [0.2, -0.3], [0.17, 0.1], [0.19, 0.32], [0.2, 0.4], [0.12, 0.46], [0.04, 0.48], [0, 0.48]], 14), mat);
    c.position.set(7.55, 1.5, z); c.rotation.y = rot + Math.PI / 2; c.scale.set(1, 1, 0.38); c.castShadow = true; b.add(c);
    b.add(mesh(new THREE.TorusGeometry(0.1, 0.006, 4, 12, PI), M.steel, 7.55, 2.03, z, 0, PI / 2, 0));
  };
  b.add(mesh(cyl(0.012, 0.012, 0.9, 8), M.steel, 7.55, 2.1, -0.55, PI / 2, 0, 0));
  coat(-0.8, M.coat1, 0.1); coat(-0.62, M.coat2, -0.2); coat(-0.42, M.coat1, 0.3);
  b.add(boxMesh(M.paper, 7.2, 7.75, 0, 0.35, 0.35, 0.85)); b.add(boxMesh(M.coat2, 7.25, 7.65, 0.35, 0.62, 0.4, 0.78));
  b.add(mesh(cyl(0.12, 0.14, 0.3, 14), M.plasticRed, 7.1, 0.15, -0.3));
  b.add(mesh(cyl(0.015, 0.015, 0.9, 8), M.steel, 7.1, 0.75, -0.3, 0.2, 0, 0));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M.bulbOff);
  bulb.position.set(7.35, 2.2, -0.7); scene.add(bulb);
  b.add(mesh(cyl(0.001, 0.001, 0.4, 3), M.brass, 7.38, 1.98, -0.7)); b.add(mesh(cyl(0.024, 0.02, 0.06, 14), M.brass, 7.35, 2.25, -0.7)); b.add(mesh(cyl(0.005, 0.005, H - 2.27, 6), M.iron, 7.35, (H + 2.27) / 2, -0.7));
  // fuse box
  const fb = new THREE.Group(); fb.position.set(7.9, 1.4, -0.25); fb.rotation.y = -PI / 2; scene.add(fb);
  fb.add(boxMesh(M.metalGrey, -0.18, 0.18, -0.26, 0.26, -0.0, 0.1));
  fb.add(boxMesh(M.iron, -0.16, 0.16, -0.24, 0.24, 0.099, 0.101));
  const slots = [];
  for (let i = 0; i < 4; i++) {
    const sx = -0.07 + (i % 2) * 0.1, sy = 0.1 - Math.floor(i / 2) * 0.14;
    fb.add(boxMesh(M.plasticBlack, sx - 0.035, sx + 0.035, sy - 0.05, sy + 0.05, 0.1, 0.115));
    const f = fuseModel(M); f.position.set(sx, sy, 0.13); slots.push(f); fb.add(f);
  }
  const label = canvasMat(128, 64, (c, w, h) => { c.fillStyle = '#d8c890'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a1a10'; c.font = 'bold 20px sans-serif'; c.fillText('⚡ DANGER', 8, 26); c.fillStyle = '#222'; c.font = '14px monospace'; c.fillText('MAIN 60A  4 CIRC', 8, 50); });
  fb.add(mesh(new THREE.PlaneGeometry(0.12, 0.06), label, 0, -0.18, 0.102));
  const lever = new THREE.Group(); lever.position.set(0.2, 0.0, 0.05); fb.add(lever);
  lever.add(mesh(new THREE.BoxGeometry(0.03, 0.06, 0.06), M.plasticBlack, 0, 0, 0));
  const handle = mesh(new THREE.BoxGeometry(0.02, 0.16, 0.02), M.plasticRed, 0.0, -0.08, 0.03);
  lever.add(handle); lever.rotation.x = 0.0; lever.rotation.z = 0;
  lever.rotation.set(0, 0, 0);
  const fdoor = new THREE.Group(); fdoor.position.set(-0.18, 0, 0.1); fb.add(fdoor);
  fdoor.add(boxMesh(M.metalGrey, 0, 0.36, -0.26, 0.26, 0, 0.012));
  fdoor.add(mesh(cyl(0.008, 0.008, 0.02, 8), M.steel, 0.33, 0, 0.02, PI / 2, 0, 0));
  fb.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { pivot, fuseBox: fb, fuseDoor: fdoor, slots, lever, bulb, bulbPos: V(7.35, 2.15, -0.7) };
}

function hallTable({ b, M, scene, colliders }) {
  const x = 5.55, z = -0.76;
  b.add(mesh(rbox(1.1, 0.035, 0.36, 0.01, 2), M.cherry, x, 0.8, z));
  b.add(boxMesh(M.cherry, x - 0.5, x + 0.5, 0.66, 0.78, z - 0.15, z + 0.15));
  b.add(boxMesh(M.cherry, x - 0.2, x + 0.2, 0.68, 0.76, z + 0.15, z + 0.17));
  b.add(mesh(new THREE.SphereGeometry(0.012, 8, 6), M.brass, x, 0.72, z + 0.18));
  for (const [lx, lz] of [[-0.5, -0.14], [0.5, -0.14], [-0.5, 0.14], [0.5, 0.14]]) b.add(mesh(cyl(0.02, 0.012, 0.66, 8), M.cherry, x + lx, 0.33, z + lz));
  b.add(mesh(cyl(0.08, 0.05, 0.03, 20), M.ceramic, x + 0.35, 0.83, z));
  colliders.push({ x0: x - 0.58, x1: x + 0.58, z0: z - 0.2, z1: z + 0.2 });
  // rotary phone (red)
  const ph = new THREE.Group(); ph.position.set(x - 0.15, 0.818, z + 0.02); scene.add(ph);
  ph.add(mesh(rbox(0.21, 0.05, 0.22, 0.02, 3), M.plasticRed, 0, 0.025, 0));
  const top = mesh(new THREE.SphereGeometry(0.11, 20, 12, 0, PI * 2, 0, PI / 2), M.plasticRed, 0, 0.04, 0);
  top.scale.set(0.95, 0.55, 1); ph.add(top);
  const dialMat = canvasMat(128, 128, (c, w, h) => {
    c.fillStyle = '#e8e2d0'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
    c.fillStyle = '#111'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 10; i++) { const a = -PI / 2 - 0.5 - i * 0.48; c.fillText(String((i + 1) % 10), 64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); }
  });
  ph.add(mesh(new THREE.CircleGeometry(0.05, 24), dialMat, 0, 0.088, 0.06, -0.75, 0, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 6, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.1 }));
  ring.position.set(0, 0.09, 0.062); ring.rotation.x = -0.75; ph.add(ring);
  for (const s of [-1, 1]) ph.add(mesh(new THREE.BoxGeometry(0.02, 0.03, 0.025), M.plasticRed, s * 0.07, 0.095, -0.04));
  const handset = new THREE.Group(); handset.position.set(0, 0.125, -0.04); ph.add(handset);
  const curve = new THREE.QuadraticBezierCurve3(V(-0.1, 0, 0), V(0, 0.035, 0), V(0.1, 0, 0));
  handset.add(mesh(new THREE.TubeGeometry(curve, 16, 0.014, 10), M.plasticRed));
  for (const s of [-1, 1]) handset.add(mesh(cyl(0.032, 0.026, 0.035, 18), M.plasticRed, s * 0.11, -0.012, 0));
  // coiled cord
  const pts = [];
  for (let i = 0; i <= 140; i++) { const t = i / 140; const a = t * PI * 2 * 18; pts.push(V(-0.12 - t * 0.02 + Math.cos(a) * 0.008, 0.11 - t * 0.09 + Math.sin(a) * 0.008, -0.05 - t * 0.06)); }
  ph.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 280, 0.0022, 5), M.plasticRed));
  ph.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { phone: ph, handset, pos: V(x - 0.15, 0.95, z) };
}

function switchPanel({ M, scene }) {
  const g = new THREE.Group(); g.position.set(3.085, 1.25, 3.35); g.rotation.y = PI / 2; scene.add(g);
  g.add(mesh(rbox(0.09, 0.13, 0.008, 0.004, 2), M.ceramic, 0, 0, 0.004));
  const tog = new THREE.Group(); tog.position.set(0, 0, 0.01); g.add(tog);
  tog.add(mesh(new THREE.BoxGeometry(0.012, 0.032, 0.012), M.ceramic, 0, 0.012, 0.006));
  tog.rotation.x = -0.45;
  const lab = canvasMat(64, 32, (c, w, h) => { c.fillStyle = '#ece6da'; c.fillRect(0, 0, w, h); c.fillStyle = '#333'; c.font = '14px monospace'; c.textAlign = 'center'; c.fillText('ALL', 32, 22); });
  g.add(mesh(new THREE.PlaneGeometry(0.04, 0.02), lab, 0, -0.05, 0.0085));
  return { root: g, toggle: tog };
}

function pendant({ M, scene }) {
  const g = group(5.0, H, 1.6);
  g.add(mesh(cyl(0.05, 0.05, 0.02, 16), M.brass, 0, -0.01, 0));
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.TorusGeometry(0.012, 0.003, 4, 8), M.brass, 0, -0.03 - i * 0.022, 0, 0, i % 2 ? PI / 2 : 0, 0));
  const frame = lathe([[0, 0], [0.05, 0], [0.13, -0.08], [0.13, -0.32], [0.07, -0.38], [0, -0.38]], 6);
  const cage = new THREE.Mesh(frame, M.fixtureGlass); cage.position.y = -0.17; g.add(cage);
  const top = mesh(new THREE.ConeGeometry(0.15, 0.08, 6), M.brass, 0, -0.17, 0); g.add(top);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M.bulbOff); bulb.position.y = -0.36; g.add(bulb); g.add(mesh(cyl(0.009, 0.012, 0.13, 8), M.brass, 0, -0.27, 0));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(g);
  return { bulb, glass: cage, pos: V(5.0, H - 0.38, 1.6) };
}

function coatRack({ b, M }) {
  const x = 3.5, z = 3.55;
  const pole = lathe([[0, 0], [0.2, 0], [0.2, 0.02], [0.03, 0.06], [0.022, 1.7], [0.035, 1.75], [0.02, 1.82], [0, 1.82]], 16);
  b.add(mesh(pole, M.woodDark, x, 0, z));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.4; b.add(mesh(cyl(0.008, 0.008, 0.16, 6), M.woodDark, x + Math.cos(a) * 0.06, 1.66, z + Math.sin(a) * 0.06, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9)); }
  const c = new THREE.Mesh(lathe([[0, -0.5], [0.2, -0.5], [0.19, -0.3], [0.16, 0.1], [0.18, 0.32], [0.19, 0.4], [0.11, 0.46], [0.04, 0.48], [0, 0.48]], 14), M.coat1);
  c.position.set(x + 0.12, 1.16, z); c.scale.set(0.4, 1, 1); c.castShadow = true; b.add(c);
  b.add(mesh(cyl(0.012, 0.03, 0.9, 8), M.plasticBlack, x - 0.12, 0.45, z + 0.05, 0.08, 0, 0.1));
}

function rugs({ b, M }) {
  b.add(mesh(rbox(3.4, 0.008, 2.5, 0.003, 1, 1 / 0.5), M.rug, -2.0, 0.004, -0.15));
  b.add(mesh(rbox(0.95, 0.007, 2.9, 0.003, 1, 1 / 0.5), M.runner, 4.75, 0.0035, 2.25));
  b.add(mesh(rbox(3.2, 0.008, 2.3, 0.003, 1, 1 / 0.5), M.rug, 6.5, 0.004, -4.0));
}

function curtains({ b, M, scene }) {
  const list = [];
  const panel = (x0, x1, z, mat, flip) => {
    const w = x1 - x0, hgt = 2.47;
    const g = new THREE.PlaneGeometry(w, hgt, 28, 6);
    const p = g.attributes.position;
    const base = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) / w + 0.5), v = (p.getY(i) / hgt + 0.5);
      const fold = Math.sin(u * PI * 9) * 0.035 * (0.7 + 0.3 * (1 - v));
      const gather = flip ? (1 - u) : u;
      p.setX(i, p.getX(i) * (0.8 + 0.2 * v + 0.12 * (1 - v) * (gather - 0.5)));
      p.setZ(i, fold);
      base[i * 3] = p.getX(i); base[i * 3 + 1] = p.getY(i); base[i * 3 + 2] = p.getZ(i);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) / 2, 0.03 + hgt / 2, z);
    m.castShadow = true; m.receiveShadow = true;
    m.userData.base = base; m.userData.phase = Math.random() * 6;
    scene.add(m); list.push(m);
  };
  for (const [a, c] of [[-5.3, -3.5], [-0.6, 1.2]]) {
    panel(a - 0.32, a + 0.28, 3.84, M.curtain, false);
    panel(c - 0.28, c + 0.32, 3.84, M.curtain, true);
    b.add(mesh(cyl(0.012, 0.012, c - a + 0.9, 10), M.brass, (a + c) / 2, 2.52, 3.82, 0, 0, PI / 2));
    for (const e of [a - 0.45, c + 0.45]) b.add(mesh(new THREE.SphereGeometry(0.025, 10, 8), M.brass, e, 2.52, 3.82));
  }
  // dining window (north wall, z=-7); rotate panels to face +z
  const dl = [];
  const pz = -6.84;
  for (const [x0, x1, f] of [[5.28, 5.88, false], [7.12, 7.72, true]]) { panel(x0, x1, pz, M.curtainGreen, f); dl.push(list[list.length - 1]); }
  b.add(mesh(cyl(0.012, 0.012, 2.7, 10), M.brass, 6.5, 2.52, -6.82, 0, 0, PI / 2));
  return list;
}

function pictures({ b, M, scene }) {
  const frame = (x, y, z, w, h, ry, kind, seed) => {
    const g = group(x, y, z, ry);
    const d = 0.035, f = 0.05;
    g.add(boxMesh(M.woodDark, -w / 2 - f, w / 2 + f, -h / 2 - f, -h / 2, 0, d));
    g.add(boxMesh(M.woodDark, -w / 2 - f, w / 2 + f, h / 2, h / 2 + f, 0, d));
    g.add(boxMesh(M.woodDark, -w / 2 - f, -w / 2, -h / 2, h / 2, 0, d));
    g.add(boxMesh(M.woodDark, w / 2, w / 2 + f, -h / 2, h / 2, 0, d));
    const t = painting(kind, seed);
    const pm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 });
    g.add(mesh(new THREE.PlaneGeometry(w, h), pm, 0, 0, d * 0.4));
    scene.add(g); b.addObject(g); scene.remove(g);
  };
  frame(-2.0, 1.72, -3.92, 0.9, 0.58, 0, 'landscape', 1);
  frame(-2.15, 1.6, 3.92, 0.42, 0.55, PI, 'portrait', 2);
  frame(5.0, 1.55, -0.92, 0.36, 0.46, 0, 'portrait', 6);
  frame(6.5, 1.65, -1.08, 0.7, 0.55, PI, 'still', 3);
  frame(-6.92, 1.6, 2.6, 0.5, 0.65, PI / 2, 'landscape', 9);
  frame(3.08, 1.6, -4.25, 0.4, 0.5, PI / 2, 'still', 12);
}

function plant({ b, M }) {
  const x = -6.55, z = 3.55;
  const pot = lathe([[0, 0], [0.14, 0], [0.18, 0.3], [0.2, 0.32], [0, 0.32]], 18);
  b.add(mesh(pot, M.ceramic, x, 0, z));
  b.add(mesh(cyl(0.17, 0.17, 0.01, 18), M.dirt, x, 0.3, z));
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, l = 0.5 + (i % 3) * 0.2;
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.08, l, 1, 4), M.leaf);
    const p = leaf.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) { const v = p.getY(k) / l + 0.5; p.setZ(k, -v * v * 0.25); p.setX(k, p.getX(k) * (1 - v * 0.6)); }
    leaf.geometry.computeVertexNormals();
    leaf.position.set(x + Math.cos(a) * 0.05, 0.32 + l / 2, z + Math.sin(a) * 0.05);
    leaf.rotation.set(0.35, a, 0); leaf.castShadow = true;
    b.add(leaf);
  }
}

// Level 10 builds this room again, at the wrong sizes
export { couch, coffeeTable, tvConsole, fireplace, floorLamp, sideTable, armchair, ceilingFan, bookshelf, grandfatherClock, hallTable, coatRack, rugs, curtains, pictures, plant, pendant, frontDoor };
