// THE PARKING LOT: ground, paint, lamps, storefront, fences, booth, pay station, gate, carts, trees, billboard, cars.
// Layout (metres): store along z=-22, gate in the south fence at x 9..15, z=22. Two double rows of stalls.
import * as THREE from 'three';
import { V, boxMesh, rbox, mesh, faceGeo, boxFaces, lathe, canvasMat } from '../gfx/builder.js';
import { radialSprite } from '../gfx/textures.js';
import { beamMaterial, crtMaterial } from '../gfx/shaders.js';
import { mulberry } from '../world/house.js';
import { neonSign, panel, weather, atlasUV } from './textures.js';
import { buildCar, mergeCar } from './cars.js';
import { boothInside, shopFront, dirtyGlass } from './dressing.js';

const PI = Math.PI;
const cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
export const LOT = { x0: -21, x1: 21, z0: -22, z1: 22 };
export const GATE = { x0: 9, x1: 15, z: 22 };
export const LAMP_H = 6.6, POOL = 4.5;
// order matters: this is the order they come on when the power returns
export const LAMPS = [
  { x: 0, z: 10, first: true }, { x: -12.15, z: -7, first: true }, { x: -12.15, z: 10 }, { x: 0, z: -7 }, { x: 12.15, z: -7 }, { x: 12.15, z: 10 },
];
const ROWS = { a: { z: -9.75, face: PI }, b: { z: -4.25, face: 0 }, c: { z: 7.25, face: PI }, d: { z: 12.75, face: 0 } };
const col = (i) => -14.85 + 2.7 * i;
// [row, column, type, paint, candidate for being "yours"]
const PARKED = [
  ['a', 3, 'sedan', 'brown'], ['a', 7, 'van', 'white'], ['a', 10, 'hatch', 'teal', true], ['a', 11, 'wagon', 'cream'],
  ['b', 3, 'wagon', 'maroon', true], ['b', 8, 'sedan', 'silver', true], ['b', 11, 'hatch', 'blue'],
  ['c', 0, 'sedan', 'green', true], ['c', 3, 'hatch', 'cream'], ['c', 8, 'van', 'blue'], ['c', 11, 'sedan', 'maroon', true],
  ['d', 2, 'van', 'brown'], ['d', 8, 'sedan', 'teal'],
];

export function buildLot(ctx) {
  const { b, M, scene, colliders, occluders } = ctx, P = {};
  const solid = (x0, x1, z0, z1, h = 1.4, clear = false) => { const c = { x0, x1, z0, z1 }; colliders.push(c); if (h > 1.2) occluders.push({ x0, x1, z0, z1, h, clear }); return c; }; // clear: there is glass in it, so it hides nothing

  // ------------------------------------------------------------ ground
  const ground = new THREE.Mesh(faceGeo(V(-60, 0, 60), V(1, 0, 0), V(0, 0, -1), 120, 120, M.asphalt.userData.uv), M.asphalt);
  ground.receiveShadow = true; ground.userData.ground = true; scene.add(ground);
  const paint = [];
  const mark = (key, x, z, w, d, rot = 0) => { // a decal lying on the asphalt; its "up" points to -z before rotation
    const g = new THREE.PlaneGeometry(w, d), [u0, v0, u1, v1] = atlasUV(key), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
    g.rotateX(-PI / 2); g.rotateY(rot); g.translate(x, 0.004, z); paint.push(g);
  };
  const line = (x0, x1, z0, z1) => mark('solid', (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
  let num = 1;
  for (const [mid, dir] of [[-7, -1], [-7, 1], [10, -1], [10, 1]]) {
    for (let i = 0; i <= 12; i++) { const x = col(i) - 1.35; if (Math.abs(x) < 0.1 && mid === 10) continue; line(x - 0.05, x + 0.05, Math.min(mid, mid + dir * 5.2), Math.max(mid, mid + dir * 5.2)); }
    for (let i = 0; i < 12; i++) { const n = String(num++).padStart(2, '0'), z = mid + dir * 4.55; if (mid === 10 && (i === 5 || i === 6)) continue; [...n].forEach((ch, k) => mark(ch, col(i) + (k - 0.5) * 0.36 * -dir, z, 0.42, 0.62, dir > 0 ? PI : 0)); }
    line(-16.2, 16.2, mid - 0.05, mid + 0.05);
  }
  for (const [x, z, r] of [[-7, 1.5, -PI / 2], [8, 1.5, PI / 2], [-18.6, -2, 0], [18.6, 4, PI], [18.6, -12, PI], [4, 18.4, -PI / 2]]) mark('arrow', x, z, 1.1, 2.2, r);
  mark('EXIT', 12, 18.0, 2.6, 2.6, PI); mark('arrow', 12, 20.2, 1.1, 2.2, PI); mark('SLOW', -18.6, 6, 2.2, 2.2, 0);
  for (let i = 0; i < 5; i++) mark('hatch', 7.2 + i * 2.4, -18.4, 2.4, 2.0);
  mark('eye', 3.4, 1.4, 2.6, 2.6, 0.2);
  for (const g of paint) b.addGeo(g, M.paint, { cast: false });

  // wheel stops
  for (const [mid, dir] of [[-7, -1], [-7, 1], [10, -1], [10, 1]]) for (let i = 0; i < 12; i++) {
    if ((mid === 10 && (i === 5 || i === 6)) || (i * 7 + mid) % 5 === 0) continue;
    const m = mesh(rbox(1.8, 0.13, 0.17, 0.035, 2, 1 / 1.6), M.concrete, col(i), 0.065, mid + dir * 0.55); m.rotation.y = ((i * 37) % 7 - 3) * 0.012; b.add(m);
  }

  // ------------------------------------------------------------ lamps
  P.lamps = LAMPS.map((L, i) => {
    b.add(mesh(cyl(0.3, 0.34, 0.75, 20), M.concrete, L.x, 0.375, L.z)); b.add(mesh(cyl(0.305, 0.3, 0.12, 20), M.yellow, L.x, 0.62, L.z));
    b.add(mesh(cyl(0.065, 0.1, LAMP_H - 0.6, 12), M.galv, L.x, 0.75 + (LAMP_H - 0.6) / 2, L.z));
    const s = i % 2 ? -1 : 1, hx = L.x + s * 1.35;
    const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(L.x, LAMP_H - 0.1, L.z), V(L.x + s * 0.25, LAMP_H + 0.35, L.z), V(L.x + s * 0.8, LAMP_H + 0.42, L.z), V(hx, LAMP_H + 0.3, L.z)]), 16, 0.045, 8);
    b.add(mesh(arm, M.galv)); b.add(mesh(rbox(0.72, 0.16, 0.32, 0.06, 3), M.metalGrey, hx, LAMP_H + 0.24, L.z));
    solid(L.x - 0.32, L.x + 0.32, L.z - 0.32, L.z + 0.32, 0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const bulb = new THREE.Mesh(rbox(0.5, 0.05, 0.22, 0.02, 2), bulbMat); bulb.position.set(hx, LAMP_H + 0.15, L.z); bulb.userData.noAO = true; scene.add(bulb);
    const cone = new THREE.CylinderGeometry(0.14, POOL * 0.92, LAMP_H + 0.1, 40, 1, true); cone.translate(0, -(LAMP_H + 0.1) / 2, 0);
    const beamMat = beamMaterial(); beamMat.uniforms.color.value.set(1.0, 0.56, 0.2);
    const beam = new THREE.Mesh(cone, beamMat); beam.position.set(hx, LAMP_H + 0.12, L.z); beam.renderOrder = 6; beam.userData.noAO = true; scene.add(beam);
    return { x: hx, y: LAMP_H + 0.12, z: L.z, first: !!L.first, bulbMat, beam, beamMat, id: 'ABCDEF'[i] };
  });

  storefront(ctx, P, solid); shopFront(ctx, P, solid, { z: -22, H: 5.6 });
  perimeter(ctx, P, solid);
  payIsland(ctx, P, solid);
  booth(ctx, P, solid);
  gate(ctx, P, solid);
  breakerCabinet(ctx, P, solid);
  arrivalDoor(ctx, P, solid);
  clutter(ctx, P, solid);

  // ------------------------------------------------------------ cars
  const lite = !!ctx.quality.lite;
  const bake = (g) => { b.addObject(g); g.removeFromParent(); const e = new THREE.Group(); e.position.copy(g.position); e.rotation.copy(g.rotation); scene.add(e); return e; }; // into the big static meshes; the empty group still carries the hit boxes
  P.cars = PARKED.map(([row, i, type, color, mine], k) => {
    const R = ROWS[row], rnd = mulberry(100 + k), car = mergeCar(buildCar(M, type, M.cars[color], { lite, own: !!mine, seed: k + 1, flat: mine ? -1 : k % 4, plate: `${'ABCDEFGHJKLMN'[k]}${'WRTSPLKQ'[k % 8]} ${1000 + ((k * 773 + 421) % 8999)}` }), !!mine);
    const face = R.face + (rnd() - 0.5) * 0.09, x = col(i) + (rnd() - 0.5) * 0.18, z = R.z + (rnd() - 0.5) * 0.3;
    car.group.position.set(x, 0, z); car.group.rotation.y = face; scene.add(car.group);
    if (lite && !mine) car.group = bake(car.group);
    car.x = x; car.z = z; car.face = face; car.row = row; car.mine = !!mine; car.dir = V(Math.sin(face), 0, Math.cos(face));
    car.collider = solid(x - car.w - 0.05, x + car.w + 0.05, z - car.half - 0.05, z + car.half + 0.05, type === 'van' ? 2.0 : 1.4, true);
    car.occluder = occluders[occluders.length - 1];
    return car;
  });
  { // one more, abandoned mid-turn in front of the store with its doors locked and its nose in a cart
    const car = mergeCar(buildCar(M, 'sedan', M.cars.white, { lite, own: false, seed: 4, flat: 1, plate: 'GO HOME' }), false);
    car.group.position.set(8.6, 0, -15.2); car.group.rotation.y = 1.05; scene.add(car.group);
    for (const k of [-1.2, 0, 1.2]) solid(8.6 + Math.sin(1.05) * k - 1.05, 8.6 + Math.sin(1.05) * k + 1.05, -15.2 + Math.cos(1.05) * k - 1.0, -15.2 + Math.cos(1.05) * k + 1.0, 1.4);
    if (lite) car.group = bake(car.group);
    P.strayCar = car;
  }
  return P;
}

// ------------------------------------------------------------------ the store
function storefront({ b, M, scene }, P, solid) {
  const z = -22, H = 5.6;
  const wall = (x0, x1, y0, y1, m = M.brick) => boxFaces(b, x0, x1, y0, y1, z - 0.4, z, { pz: m, nx: m, px: m, ny: m, py: m }, {});
  // showroom opening x -6.5..6.5, y .55..3.3; chained doors 8.6..11.2; boarded windows
  wall(-21, -6.5, 0, H, M.stucco); wall(6.5, 8.6, 0, H, M.stucco); wall(11.2, 21, 0, H, M.stucco); wall(8.6, 11.2, 2.6, H, M.stucco);
  wall(-6.5, 6.5, 0, 0.55); wall(-6.5, 6.5, 3.3, H, M.stucco);
  for (const x of [-20.98, -14, -7.0, 6.9, 11.7, 17, 20.5]) b.add(boxMesh(M.brick, x, x + 0.5, 0, H + 0.15, z, z + 0.16));
  solid(-21.5, 21.5, z - 5, z + 0.18, 6, true);
  // sidewalk + painted curb
  b.add(boxMesh(M.concrete, -21, 21, 0, 0.13, z, -19.75)); b.add(boxMesh(M.curbRed, -21, 21, 0, 0.135, -19.75, -19.6));
  // canopy with a dead strip light
  b.add(boxMesh(M.metalGrey, -7, 12, 3.75, 3.95, z, -20.1)); for (const x of [-6.8, 0, 6.8, 11.8]) b.add(mesh(cyl(0.05, 0.05, 3.7, 10), M.galv, x, 1.9, -20.25));
  for (const x of [-6.8, 0, 6.8, 11.8]) solid(x - 0.07, x + 0.07, -20.32, -20.18, 0);
  // boarded windows
  for (const [x0, x1] of [[-19.6, -16.9], [-13.0, -8.2], [12.8, 16.2]]) {
    b.add(boxMesh(M.carBlack, x0, x1, 0.8, 3.0, z, z + 0.02));
    for (let y = 0.78, i = 0; y < 2.9; y += 0.47, i++) { const m = boxMesh(M.ply, x0 - 0.1, x1 + 0.1, y, y + 0.43, z + 0.03, z + 0.06); m.rotation.z = ((i * 31) % 5 - 2) * 0.009; b.add(m); }
  }
  // chained glass doors
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), dirtyGlass(7, [[0.3, 0.42, 1.0, 0.1, 0], [0.72, 0.5, 0.95, -0.12, 14]], 0.55)); g.position.set(9.9, 1.42, z - 0.11); g.renderOrder = 3; g.userData.noAO = true; scene.add(g); }
  for (const x of [8.6, 9.84, 11.12]) b.add(boxMesh(M.galv, x, x + 0.09, 0, 2.6, z - 0.14, z - 0.04)); b.add(boxMesh(M.galv, 8.6, 11.2, 2.5, 2.6, z - 0.14, z - 0.04)); b.add(boxMesh(M.galv, 8.6, 11.2, 0.13, 0.35, z - 0.14, z - 0.05));
  for (let i = 0; i < 26; i++) { const k = i / 25; b.add(mesh(new THREE.TorusGeometry(0.028, 0.007, 5, 10), M.steel, 9.5 + k * 0.8, 1.12 - Math.sin(k * PI) * 0.16, z + 0.01, 0, i % 2 ? PI / 2 : 0, k * 2)); }

  // showroom: the living room from level one, for sale
  const zi = z - 0.2, zb = z - 4.2, box = (m, ...a) => b.add(boxMesh(m, ...a));
  boxFaces(b, -6.5, 6.5, 0.4, 3.4, zb, zb, { pz: M.wallpaper }, {}); boxFaces(b, -6.5, 6.5, 0.4, 0.4, zb, zi, { py: M.carpet }, {});
  boxFaces(b, -6.5, 6.5, 3.4, 3.4, zb, zi, { ny: M.stucco }, {}); boxFaces(b, -6.496, -6.496, 0.4, 3.4, zb, zi, { px: M.wallpaper }, {}); boxFaces(b, 6.496, 6.496, 0.4, 3.4, zb, zi, { nx: M.wallpaper }, {});
  const sofa = new THREE.Group(); for (const [w, h, d, x, y, zz] of [[2.3, 0.34, 0.95, 0, 0.24, 0], [2.3, 0.6, 0.26, 0, 0.62, -0.38], [0.24, 0.56, 0.95, -1.12, 0.36, 0], [0.24, 0.56, 0.95, 1.12, 0.36, 0], [0.98, 0.17, 0.68, -0.5, 0.48, 0.1], [0.98, 0.17, 0.68, 0.5, 0.48, 0.1]]) sofa.add(mesh(rbox(w, h, d, 0.08, 3, 2), M.couch, x, y, zz));
  for (const x of [-1.12, 1.12]) for (const zz of [-0.38, 0.38]) sofa.add(mesh(cyl(0.035, 0.025, 0.1, 10), M.woodDark, x, 0.04, zz)); sofa.position.set(-0.6, 0.4, zb + 1.1); b.addObject(sofa);
  box(M.woodDark, -1.4, 0.2, 0.78, 0.83, zb + 1.95, zb + 2.55); for (const x of [-1.35, 0.1]) for (const zz of [zb + 2.0, zb + 2.48]) box(M.woodDark, x, x + 0.06, 0.4, 0.78, zz, zz + 0.05);
  b.add(mesh(cyl(0.16, 0.18, 0.03, 20), M.brass, 1.75, 0.42, zb + 0.9)); b.add(mesh(cyl(0.012, 0.012, 1.4, 8), M.brass, 1.75, 1.1, zb + 0.9));
  P.shadeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.85), side: THREE.DoubleSide });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.27, 0.34, 28, 1, true), P.shadeMat); shade.position.set(1.75, 1.92, zb + 0.9); scene.add(shade); for (const a of [0, PI / 2]) b.add(mesh(cyl(0.003, 0.003, 0.4, 5), M.brass, 1.75, 1.9, zb + 0.9, PI / 2, 0, a)); b.add(mesh(cyl(0.012, 0.012, 0.14, 8), M.brass, 1.75, 1.84, zb + 0.9));
  box(M.woodDark, 3.4, 4.7, 0.4, 0.95, zb + 0.5, zb + 1.05); b.add(mesh(rbox(0.86, 0.66, 0.5, 0.05, 3), M.plasticBlack, 4.05, 1.28, zb + 0.75));
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; P.storeTvCtx = cv.getContext('2d'); P.storeTvTex = new THREE.CanvasTexture(cv); P.storeTvTex.colorSpace = THREE.SRGBColorSpace;
  P.storeTv = crtMaterial(P.storeTvTex); P.storeTv.uniforms.bright.value = 1.6;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.5), P.storeTv); scr.position.set(4.05, 1.29, zb + 1.006); scene.add(scr);
  // price tags and window glass
  const sale = panel(512, 256, (x, w, h) => { x.fillStyle = '#d9cfa8'; x.fillRect(0, 0, w, h); x.fillStyle = '#8a1a12'; x.textAlign = 'center'; x.font = 'bold 74px Impact, "Arial Narrow", sans-serif'; x.fillText('EVERYTHING', w / 2, 104); x.fillText('MUST GO', w / 2, 186); x.font = '24px "Special Elite", serif'; x.fillText('(so must you)', w / 2, 228); weather(x, w, h, 0.8, 6); });
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshStandardMaterial({ map: sale, roughness: 0.9, side: THREE.DoubleSide })); sm.position.set(-4.4, 2.3, z - 0.112); sm.rotation.z = 0.05; scene.add(sm);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.75), M.glass); glass.position.set(0, 1.92, z - 0.1); glass.renderOrder = 3; glass.userData.noAO = true; scene.add(glass);
  for (const x of [-6.5, -2.2, 2.1, 6.42]) box(M.galv, x, x + 0.08, 0.55, 3.3, z - 0.14, z - 0.04); box(M.galv, -6.5, 6.5, 0.55, 0.63, z - 0.14, z - 0.02); box(M.galv, -6.5, 6.5, 3.22, 3.3, z - 0.14, z - 0.04);

  // neon
  const text = 'THE ABANDONED';
  P.neonTex = { dead: neonSign(text, '0000000000000'), half: neonSign(text, '1011100110101'), full: neonSign(text, '1111111011111') };
  P.neonMat = new THREE.MeshBasicMaterial({ map: P.neonTex.dead, color: new THREE.Color(1, 1, 1) });
  box(M.carBlack, -5.3, 5.3, 4.02, 5.45, z, z + 0.24);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 1.32), P.neonMat); sign.position.set(0, 4.74, z + 0.25); scene.add(sign);
  P.neonPos = V(0, 4.5, z + 1.2); P.windowPos = V(0.6, 2.0, z - 1.4);

  // spray paint on the stucco
  const tag = panel(1024, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#c9ccc4'; x.font = '150px "Special Elite", "Courier New", serif'; x.textAlign = 'center'; x.fillText("DON'T LOOK", w / 2, 160); x.lineWidth = 5; x.strokeStyle = '#c9ccc4'; for (let i = 0; i < 14; i++) { const a = 110 + i * 60; x.beginPath(); x.moveTo(a, 160); x.lineTo(a, 180 + ((i * 53) % 70)); x.stroke(); } });
  const tm = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshStandardMaterial({ map: tag, transparent: true, opacity: 0.75, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); tm.position.set(-10.6, 1.9, z + 0.085); scene.add(tm);
}

// ------------------------------------------------------------------ fences, trees, billboard, power lines
function perimeter({ b, M, scene, colliders, quality }, P, solid) {
  const FH = 2.9, s = M.chain.userData.uv;
  const run = (ax, at, a, c) => {
    const x = ax === 'x';
    b.addGeo(x ? faceGeo(V(a, 0.04, at), V(1, 0, 0), V(0, 1, 0), c - a, FH - 0.06, s) : faceGeo(V(at, 0.04, a), V(0, 0, 1), V(0, 1, 0), c - a, FH - 0.06, s), M.chain, { receive: false });
    for (let p = a; p <= c + 0.01; p += (c - a) / Math.round((c - a) / 2.8)) b.add(mesh(cyl(0.032, 0.032, FH + 0.35, 8), M.galv, x ? p : at, (FH + 0.35) / 2, x ? at : p));
    for (const y of [0.05, FH]) b.add(x ? mesh(cyl(0.022, 0.022, c - a, 6), M.galv, (a + c) / 2, y, at, 0, 0, PI / 2) : mesh(cyl(0.022, 0.022, c - a, 6), M.galv, at, y, (a + c) / 2, PI / 2));
    for (let k = 0; k < 3; k++) b.add(x ? boxMesh(M.galv, a, c, FH + 0.1 + k * 0.11, FH + 0.106 + k * 0.11, at + k * 0.05, at + 0.006 + k * 0.05) : boxMesh(M.galv, at + k * 0.05, at + 0.006 + k * 0.05, FH + 0.1 + k * 0.11, FH + 0.106 + k * 0.11, a, c));
    colliders.push(x ? { x0: a, x1: c, z0: at - 0.12, z1: at + 0.12 } : { x0: at - 0.12, x1: at + 0.12, z0: a, z1: c });
  };
  run('z', -21, -22, 22); run('z', 21, -22, 22); run('x', 22, -21, GATE.x0); run('x', 22, GATE.x1, 21);
  // the whole fence is live: insulators on the posts and a warning every few metres
  P.fences = [{ ax: 'z', at: -21, a: -21.5, c: 22, n: 1 }, { ax: 'z', at: 21, a: -21.5, c: 22, n: -1 }, { ax: 'x', at: 22, a: -21, c: GATE.x0, n: -1 }, { ax: 'x', at: 22, a: GATE.x1, c: 21, n: -1 }];
  const danger = panel(512, 384, (x, w, h) => {
    x.fillStyle = '#d8b21c'; x.fillRect(0, 0, w, h); x.fillStyle = '#14110b'; x.fillRect(0, 0, w, 96); x.strokeStyle = '#14110b'; x.lineWidth = 14; x.strokeRect(7, 7, w - 14, h - 14);
    x.fillStyle = '#e8c02a'; x.font = 'bold 78px Impact, "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.fillText('DANGER', w / 2, 80);
    x.fillStyle = '#14110b'; x.beginPath(); x.moveTo(104, 128); x.lineTo(52, 252); x.lineTo(88, 252); x.lineTo(62, 344); x.lineTo(140, 218); x.lineTo(100, 218); x.lineTo(134, 128); x.closePath(); x.fill();
    x.font = 'bold 58px Impact, "Arial Narrow", sans-serif'; x.fillText('ELECTRIC', 322, 186); x.fillText('FENCE', 322, 250); x.fillStyle = '#8a1a12'; x.font = 'bold 40px Impact, sans-serif'; x.fillText('DO NOT CLIMB', 322, 322); weather(x, w, h, 0.7, 31);
  });
  const dm = new THREE.MeshStandardMaterial({ map: danger, roughness: 0.55, side: THREE.DoubleSide }), white = new THREE.MeshStandardMaterial({ color: 0xbdb7a6, roughness: 0.3 });
  for (const f of P.fences) {
    for (let p = f.a + 3.2; p < f.c - 1; p += 7) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.54), dm); m.position.set(f.ax === 'x' ? p : f.at + f.n * 0.05, 1.62, f.ax === 'x' ? f.at + f.n * 0.05 : p); m.rotation.y = f.ax === 'x' ? PI : (f.n * PI) / 2; m.rotation.z = Math.sin(p * 9) * 0.05; scene.add(m); }
    for (let p = f.a; p <= f.c; p += 2.8) for (const y of [0.9, 1.9, 2.75]) b.add(mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.07, 10), white, f.ax === 'x' ? p : f.at + f.n * 0.06, y, f.ax === 'x' ? f.at + f.n * 0.06 : p, f.ax === 'x' ? PI / 2 : 0, 0, f.ax === 'x' ? 0 : PI / 2));
  }
  // weeds along the fence line
  const rnd = mulberry(9), blade = new THREE.ConeGeometry(0.012, 0.5, 3); blade.translate(0, 0.25, 0);
  const wm = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0x3a3c22, roughness: 1 }), quality.lite ? 260 : 1100), o = new THREE.Object3D();
  for (let i = 0; i < wm.count; i++) { const e = Math.floor(rnd() * 3), t = Math.pow(Math.abs(Math.sin(i * 0.013) * rnd()), 0.6); o.position.set(e === 0 ? -21 + rnd() * 0.5 : e === 1 ? 21 - rnd() * 0.5 : -21 + rnd() * 29.5, 0, e === 2 ? 22 - rnd() * 0.4 : -22 + rnd() * 44); o.rotation.set((rnd() - 0.5) * 0.7, rnd() * 6, (rnd() - 0.5) * 0.7); o.scale.setScalar(0.35 + t * 1.2); o.updateMatrix(); wm.setMatrixAt(i, o.matrix); }
  scene.add(wm);
  // dead trees beyond the fence: three recursive skeletons, instanced
  const skeleton = (seed) => {
    const r = mulberry(seed), out = [];
    const grow = (p, d, len, rad, depth) => {
      const e = p.clone().addScaledVector(d, len), g = new THREE.CylinderGeometry(rad * 0.62, rad, len, depth > 2 && !quality.lite ? 6 : 3, 1, true);
      g.applyMatrix4(new THREE.Matrix4().compose(p.clone().add(e).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), V(1, 1, 1))); out.push(g);
      if (depth <= 0) return;
      const n = depth > 3 ? 2 : 2 + (r() > 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) grow(e, d.clone().add(V((r() - 0.5) * 1.5, r() * 0.45, (r() - 0.5) * 1.5)).normalize(), len * (0.66 + r() * 0.2), rad * 0.62, depth - 1);
    };
    grow(V(0, -0.2, 0), V(0, 1, 0), 2.1, 0.17, quality.lite ? 4 : 5); return out;
  };
  const spots = [[-25, -14], [-27, -4], [-24.5, 9], [-26, 17], [25, -16], [26, -3], [24.6, 7], [27, 15], [-14, 27], [-4, 26], [4.5, 28], [20, 27], [-20, 29], [26, 24]];
  spots.forEach(([x, z], i) => { for (const g of skeleton(20 + (i % 3))) { const m = new THREE.Mesh(g, M.bark); m.position.set(x, 0, z); m.rotation.y = i * 1.7; m.scale.setScalar(1 + (i % 4) * 0.22); b.add(m, { receive: false }); } });
  // billboard over the west fence, still lit
  const ad = panel(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b2b3a'); g.addColorStop(1, '#0c141c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#d8d2bd'; x.beginPath(); x.moveTo(60, 235); x.quadraticCurveTo(300, 40, 540, 235); x.quadraticCurveTo(300, 400, 60, 235); x.fill();
    const ir = x.createRadialGradient(300, 222, 14, 300, 222, 88); ir.addColorStop(0, '#000'); ir.addColorStop(0.38, '#000'); ir.addColorStop(0.42, '#6e8a86'); ir.addColorStop(1, '#22383a'); x.fillStyle = ir; x.beginPath(); x.arc(300, 222, 86, 0, 7); x.fill();
    x.fillStyle = '#e9e2c8'; x.textAlign = 'left'; x.font = 'bold 66px Impact, "Arial Narrow", sans-serif'; x.fillText('SOMEONE IS', 590, 160); x.fillText('ALWAYS', 590, 232); x.fillText('WATCHING', 590, 304);
    x.font = '30px "Special Elite", serif'; x.fillStyle = '#b9ae8a'; x.fillText('LOTWATCH™ night security', 590, 356); x.fillText('please do not make eye contact', 300, 462); weather(x, w, h, 0.9, 12);
  });
  P.adMat = new THREE.MeshBasicMaterial({ map: ad, color: new THREE.Color(0.8, 0.78, 0.7) });
  const bb = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), P.adMat); bb.position.set(-24.4, 6.6, -2); bb.rotation.y = PI / 2; scene.add(bb);
  b.add(boxMesh(M.metalGrey, -24.7, -24.45, 4.2, 9.0, -6.65, 2.65)); for (const z of [-5, 1]) b.add(mesh(cyl(0.14, 0.16, 9, 10), M.rust, -24.8, 4.5, z));
  // power poles down the east side
  const tops = []; for (const z of [-26, -9, 8, 26]) { b.add(mesh(cyl(0.1, 0.15, 9, 9), M.bark, 23.4, 4.5, z)); b.add(boxMesh(M.bark, 22.4, 24.4, 8.2, 8.34, z - 0.06, z + 0.06)); tops.push(z); }
  for (const x of [22.5, 23.4, 24.3]) for (let i = 0; i < 3; i++) { const a = V(x, 8.38, tops[i]), c = V(x, 8.38, tops[i + 1]), m = a.clone().lerp(c, 0.5); m.y -= 1.1; b.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, c]), 14, 0.014, 4), M.carBlack)); }
}

// ------------------------------------------------------------------ pay station on its lit island
function payIsland({ b, M, scene }, P, solid) {
  b.add(mesh(rbox(3.4, 0.14, 3.3, 0.06, 3, 1 / 1.6), M.concrete, 0, 0.07, 9.0)); // low enough to step over
  const root = new THREE.Group(); root.position.set(0, 0.14, 7.95); root.rotation.y = PI; // faces the central aisle (-z)
  const add = (m) => { root.add(m); return m; };
  add(mesh(rbox(0.62, 1.62, 0.46, 0.05, 3), M.cars.blue, 0, 0.81, 0)); add(mesh(rbox(0.7, 0.08, 0.6, 0.03, 2), M.metalGrey, 0, 1.66, 0.05)); add(mesh(rbox(0.5, 0.86, 0.03, 0.02, 2), M.metalGrey, 0, 1.08, 0.235));
  const mk = (w, h, dw, dh, x, y, int = 1.3) => { const m = canvasMat(w, h, (c) => { c.fillStyle = '#050705'; c.fillRect(0, 0, w, h); }, { emissive: true, intensity: int, rough: 0.3 }), p = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), m); p.position.set(x, y, 0.253); add(p); return m; };
  P.pay = { root, screen: mk(256, 128, 0.36, 0.18, 0, 1.36), pos: V(0, 1.2, 7.7), buttons: [] };
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '✕', '0', '↵'].forEach((t, i) => {
    const bm = canvasMat(64, 64, (c) => { c.fillStyle = '#3b3e42'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#e4e4da'; c.font = 'bold 38px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 32, 35); }, { emissive: true, intensity: 0.12, rough: 0.5 });
    const k = add(mesh(new THREE.BoxGeometry(0.044, 0.036, 0.014), bm, -0.055 + (i % 3) * 0.055, 1.17 - Math.floor(i / 3) * 0.047, 0.255)); k.userData.key = t; P.pay.buttons.push(k);
  });
  add(mesh(rbox(0.17, 0.022, 0.03, 0.008, 1), M.carBlack, 0, 0.9, 0.252)); add(mesh(rbox(0.2, 0.05, 0.06, 0.015, 2), M.plasticRed, 0, 0.82, 0.255));
  P.pay.pass = add(mesh(new THREE.BoxGeometry(0.1, 0.003, 0.11), M.paper, 0, 0.9, 0.3)); P.pay.pass.visible = false;
  // blue "P" globe
  const pg = panel(256, 256, (x, w, h) => { x.fillStyle = '#12305e'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8ecf0'; x.font = 'bold 210px Arial, sans-serif'; x.textAlign = 'center'; x.fillText('P', w / 2, 204); weather(x, w, h, 0.5, 2); });
  add(mesh(cyl(0.03, 0.03, 0.9, 8), M.galv, 0, 2.1, -0.1)); P.pSign = new THREE.MeshStandardMaterial({ map: pg, emissiveMap: pg, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.4 }); add(mesh(new THREE.BoxGeometry(0.62, 0.62, 0.09), P.pSign, 0, 2.75, -0.1));
  scene.add(root);
  solid(-0.36, 0.36, 7.62, 8.26, 1.8);
  // rate board (drawn per seed) and the taped note, both facing the aisle
  const board = canvasMat(512, 640, (c, w, h) => { c.fillStyle = '#d8d2bc'; c.fillRect(0, 0, w, h); }, { rough: 0.7 });
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.25), board); bm.position.set(1.25, 1.55, 7.855); bm.rotation.y = PI; bm.receiveShadow = true; scene.add(bm); P.rateBoard = board;
  b.add(boxMesh(M.metalGrey, 0.72, 1.78, 0.9, 2.2, 7.86, 7.9)); for (const x of [0.8, 1.68]) b.add(boxMesh(M.galv, x, x + 0.05, 0.1, 2.25, 7.9, 7.95)); solid(0.72, 1.8, 7.82, 7.98, 0);
  const note = canvasMat(384, 512, (x, w, h) => {
    x.fillStyle = '#d6cfb6'; x.fillRect(0, 0, w, h); x.fillStyle = '#26221c'; x.font = 'bold 34px "Special Elite", "Courier New", serif'; x.fillText('NIGHT SHIFT RULES', 24, 58); x.fillRect(24, 72, w - 48, 3);
    x.font = '25px "Special Elite", "Courier New", serif'; ['1. They are always', '   standing there.', '2. Do NOT stare at', '   them. You get', '   TWO SECONDS.', '3. They can wait in', '   the dark. They', '   can\'t cross the', '   light.', '4. Don\'t run unless', '   it\'s to a lamp.'].forEach((t, i) => x.fillText(t, 24, 116 + i * 34));
    x.fillStyle = '#7a1a14'; x.font = 'bold 27px "Special Elite", serif'; x.fillText('5. count to one.', 24, 492); weather(x, w, h, 0.5, 8);
  }, { rough: 0.95 });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), note); nm.position.set(-0.62, 1.5, 7.845); nm.rotation.set(0, PI, 0.05); scene.add(nm); P.noteMat = note;
  b.add(boxMesh(M.galv, -0.88, -0.36, 1.16, 1.84, 7.855, 7.875)); b.add(boxMesh(M.galv, -0.65, -0.59, 0.1, 1.2, 7.86, 7.9));
}

// ------------------------------------------------------------------ attendant's booth beside the gate
function booth({ b, M, scene }, P, solid) {
  const x0 = 5.9, x1 = 8.1, z0 = 17.4, z1 = 19.8;
  b.add(boxMesh(M.concrete, x0 - 0.3, x1 + 0.3, 0, 0.16, z0 - 0.3, z1 + 0.3));
  const w = (a, c, y0, y1, d, e, m = M.stucco) => b.add(boxMesh(m, a, c, y0, y1, d, e));
  w(x0, x1, 0.16, 1.05, z1 - 0.08, z1); w(x0, x0 + 0.08, 0.16, 1.05, z0, z1); w(x1 - 0.08, x1, 0.16, 1.05, z0, z1); w(x0, x0 + 1.05, 0.16, 1.05, z0, z0 + 0.08); // door gap x 6.95..7.85
  for (const [x, z] of [[x0, z0], [x1 - 0.08, z0], [x0, z1 - 0.08], [x1 - 0.08, z1 - 0.08], [x0 + 1.0, z0]]) w(x, x + 0.08, 1.05, 2.3, z, z + 0.08, M.metalGrey);
  b.add(mesh(rbox(2.7, 0.2, 2.9, 0.06, 2, 1 / 1.6), M.metalGrey, 7, 2.42, 18.6)); w(x0, x1, 2.2, 2.32, z0, z1, M.metalGrey);
  const pane = [dirtyGlass(3, [[0.62, 0.6, 1.5, 0.05, 0]], 0.43), dirtyGlass(5, [[0.35, 0.5, 0.85, -0.1, 0], [0.62, 0.46, 0.82, 0.14, 12]]), dirtyGlass(6, [[0.32, 0.6, 2.3, -0.12, 0], [0.72, 0.56, 2.2, 0.1, 16]], 0.36)];
  for (const [gw, x, z, r] of [[1.06, 6.44, z1 - 0.04, 0], [2.3, x0 + 0.04, 18.6, PI / 2], [2.3, x1 - 0.04, 18.6, PI / 2], [1.0, x0 + 0.52, z0 + 0.04, 0]]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(gw, 1.16), pane[gw > 2 ? 1 : 0]); g.position.set(x, 1.63, z); g.rotation.y = r; g.renderOrder = 3; g.userData.noAO = true; scene.add(g); }
  const pivot = new THREE.Group(); pivot.position.set(6.97, 0, z0 + 0.04); for (const [a, c, y0, y1] of [[0, 0.9, 0.17, 1.15], [0, 0.9, 2.0, 2.2], [0, 0.14, 1.15, 2.0], [0.76, 0.9, 1.15, 2.0]]) pivot.add(boxMesh(M.metalGrey, a, c, y0, y1, -0.025, 0.025)); { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.85), pane[2]); g.position.set(0.45, 1.575, 0); g.renderOrder = 3; g.userData.noAO = true; pivot.add(g); } pivot.add(mesh(rbox(0.12, 0.025, 0.05, 0.01, 1), M.chrome, 0.8, 1.02, -0.05)); scene.add(pivot);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: 0x220202 })); led.position.set(6.88, 1.28, z0 - 0.02); scene.add(led);
  P.booth = { pivot, led, lightPos: V(7, 2.1, 18.6), doorPos: V(7.42, 1.1, z0), jumpPos: V(7.45, 1.13, 19.35), pack: null }; boothInside({ b, M, scene }, P, { x0, x1, z0, z1 });
  P.booth.tube = new THREE.MeshBasicMaterial({ color: 0x05070a }); const tube = new THREE.Mesh(cyl(0.02, 0.02, 1.1, 8), P.booth.tube); tube.rotation.z = PI / 2; tube.position.set(7, 2.17, 18.6); scene.add(tube);
  solid(x0 - 0.05, x1 + 0.05, z0 - 0.02, z1 + 0.05, 2.5, true);
  const lost = panel(384, 512, (x, w2, h) => { x.fillStyle = '#ded6c0'; x.fillRect(0, 0, w2, h); x.fillStyle = '#1c1a17'; x.textAlign = 'center'; x.font = 'bold 60px "Special Elite", serif'; x.fillText('MISSING', w2 / 2, 72); x.fillStyle = '#4b4740'; x.fillRect(72, 96, 240, 250); x.fillStyle = '#0c0b0a'; x.beginPath(); x.ellipse(192, 200, 50, 66, 0, 0, 7); x.fill(); x.fillRect(118, 268, 148, 78); x.fillStyle = '#1c1a17'; x.font = '26px "Special Elite", serif'; x.fillText('last seen looking', w2 / 2, 396); x.fillText('back.', w2 / 2, 430); weather(x, w2, h, 0.7, 15); });
  const pm = new THREE.MeshStandardMaterial({ map: lost, roughness: 0.9 }); for (const [x, y, z, r] of [[x0 - 0.006, 0.62, 18.2, -PI / 2], [6.4, 0.62, z0 - 0.006, PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), pm); m.position.set(x, y + 0.02, z); m.rotation.set(0, r, 0); m.rotation.z = 0.04; scene.add(m); }
}

// ------------------------------------------------------------------ the sliding gate + ticket reader
function gate({ b, M, scene, colliders }, P, solid) {
  const g = new THREE.Group(), w = GATE.x1 - GATE.x0, s = M.chain.userData.uv;
  const mk = (geo, mat, x, y, z, rz = 0, rx = 0) => { const m = mesh(geo, mat, x, y, z, rx, 0, rz); g.add(m); };
  const net = new THREE.Mesh(faceGeo(V(0, 0.2, 0), V(1, 0, 0), V(0, 1, 0), w, 2.7, s), M.chain); net.castShadow = true; g.add(net);
  for (const y of [0.18, 1.5, 2.92]) mk(cyl(0.04, 0.04, w, 8), M.galv, w / 2, y, 0, PI / 2); for (let i = 0; i <= 4; i++) mk(cyl(0.035, 0.035, 2.78, 8), M.galv, (w * i) / 4, 1.54, 0);
  for (const x of [0.6, w - 0.6]) { mk(cyl(0.09, 0.09, 0.05, 18), M.rubber, x, 0.09, 0, 0, PI / 2); for (const s of [-1, 1]) mk(new THREE.BoxGeometry(0.05, 0.16, 0.008), M.galv, x, 0.14, s * 0.03); }
  const warn = panel(512, 256, (x, W, H) => { x.fillStyle = '#c7a21c'; x.fillRect(0, 0, W, H); x.fillStyle = '#15120c'; x.font = 'bold 60px Impact, "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.fillText('EXIT PASS', W / 2, 96); x.fillText('REQUIRED', W / 2, 162); x.font = '27px "Special Elite", serif'; x.fillText('gate is LOUD — be ready to leave', W / 2, 214); weather(x, W, H, 0.7, 21); });
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshStandardMaterial({ map: warn, roughness: 0.6 })); wm.position.set(w / 2, 1.75, -0.04); for (const x of [-0.45, 0.45]) for (const y of [-0.22, 0.22]) mk(cyl(0.007, 0.007, 0.05, 6), M.galv, w / 2 + x, 1.75 + y, -0.022, 0, PI / 2); wm.rotation.y = PI; g.add(wm);
  g.position.set(GATE.x0, 0, GATE.z); scene.add(g);
  b.add(boxMesh(M.rust, GATE.x0 - 6, GATE.x1, 0, 0.03, GATE.z - 0.04, GATE.z + 0.04)); // track
  const collider = { x0: GATE.x0 - 0.1, x1: GATE.x1 + 0.1, z0: GATE.z - 0.2, z1: GATE.z + 0.2 }; colliders.push(collider);
  // reader post, motor box, beacon
  b.add(mesh(cyl(0.05, 0.05, 1.05, 10), M.yellow, 9.0, 0.52, 20.2)); b.add(mesh(rbox(0.24, 0.34, 0.18, 0.03, 2), M.metalGrey, 9.0, 1.2, 20.2));
  const rd = canvasMat(128, 64, (c) => { c.fillStyle = '#060806'; c.fillRect(0, 0, 128, 64); }, { emissive: true, intensity: 1.4, rough: 0.3 }); const rs = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085), rd); rs.position.set(9.0, 1.27, 20.105); rs.rotation.y = PI; scene.add(rs);
  b.add(mesh(rbox(0.13, 0.016, 0.02, 0.005, 1), M.carBlack, 9.0, 1.13, 20.108)); solid(8.85, 9.15, 20.05, 20.35, 0);
  b.add(mesh(rbox(0.5, 0.75, 0.4, 0.04, 2), M.yellow, 15.45, 0.38, 21.55)); solid(15.2, 15.7, 21.35, 21.75, 0);
  const beacon = new THREE.Mesh(cyl(0.08, 0.09, 0.14, 14), new THREE.MeshBasicMaterial({ color: 0x2a1202 })); beacon.position.set(15.45, 0.84, 21.55); scene.add(beacon);
  P.gate = { root: g, collider, reader: rd, readerPos: V(9.0, 1.22, 20.1), beacon, beaconPos: V(15.45, 1.1, 21.55), w };
}

// ------------------------------------------------------------------ breaker cabinet on the store wall
export const CIRCUITS = 7;
function breakerCabinet({ b, M, scene }, P) {
  const X = -15, Z = -21.98, root = new THREE.Group(); root.position.set(X, 1.5, Z);
  const add = (m, p = root) => { p.add(m); return m; };
  add(mesh(rbox(1.02, 1.12, 0.06, 0.02, 2), M.metalGrey, 0, 0, 0.03)); for (const [w, h, x, y] of [[1.02, 0.05, 0, 0.535], [1.02, 0.05, 0, -0.535], [0.05, 1.12, -0.485, 0], [0.05, 1.12, 0.485, 0]]) add(mesh(new THREE.BoxGeometry(w, h, 0.2), M.metalGrey, x, y, 0.13));
  add(mesh(new THREE.PlaneGeometry(0.92, 1.02), M.carBlack, 0, 0, 0.066));
  const label = canvasMat(1024, 1024, (c, w, h) => { c.fillStyle = '#15171a'; c.fillRect(0, 0, w, h); }, { emissive: true, intensity: 0.16, rough: 0.6 }); const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), label); lp.position.set(0, 0.04, 0.07); add(lp);
  const sw = []; for (let i = 0; i < CIRCUITS; i++) { const x = -0.36 + i * 0.12; add(mesh(rbox(0.075, 0.15, 0.03, 0.01, 2), M.plasticBlack, x, 0.02, 0.085)); const p = new THREE.Group(); p.position.set(x, 0.02, 0.1); p.add(mesh(rbox(0.03, 0.075, 0.045, 0.008, 2), M.plasticBeige, 0, 0.018, 0.018)); add(p); p.rotation.x = 0.5; sw.push(p); }
  const needle = new THREE.Group(); needle.position.set(0, 0.255, 0.078); needle.add(mesh(new THREE.BoxGeometry(0.007, 0.15, 0.004), M.plasticRed, 0, 0.075, 0)); add(needle);
  const main = new THREE.Group(); main.position.set(0, -0.36, 0.1); main.add(mesh(rbox(0.05, 0.2, 0.05, 0.012, 2), M.plasticRed, 0, 0.07, 0.03)); add(mesh(rbox(0.16, 0.12, 0.05, 0.01, 2), M.iron, 0, -0.36, 0.085)); add(main); main.rotation.x = 1.0;
  const door = new THREE.Group(); door.position.set(-0.5, 0, 0.235); door.add(mesh(rbox(1.0, 1.1, 0.025, 0.012, 2), M.metalGrey, 0.5, 0, 0));
  const hv = panel(256, 256, (x) => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#c7a21c'; x.beginPath(); x.moveTo(128, 20); x.lineTo(240, 220); x.lineTo(16, 220); x.closePath(); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.moveTo(140, 70); x.lineTo(100, 150); x.lineTo(126, 150); x.lineTo(112, 206); x.lineTo(160, 126); x.lineTo(132, 126); x.closePath(); x.fill(); });
  const hm = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshStandardMaterial({ map: hv, transparent: true, roughness: 0.6 })); hm.position.set(0.5, 0.15, 0.014); door.add(hm); add(door);
  const lock = new THREE.Group(); lock.position.set(0.93, -0.04, 0.03); lock.add(mesh(rbox(0.075, 0.075, 0.03, 0.01, 2), M.brass, 0, -0.05, 0)); lock.add(mesh(new THREE.TorusGeometry(0.027, 0.007, 8, 18, PI), M.steel, 0, -0.012, 0)); door.add(lock);
  scene.add(root); b.add(mesh(cyl(0.035, 0.035, 3.6, 10), M.galv, X + 0.3, 3.8, Z + 0.05)); b.add(mesh(cyl(0.035, 0.035, 1.0, 10), M.galv, X - 0.3, 0.45, Z + 0.05));
  P.panel = { root, door, lock, label, sw, needle, main, pos: V(X, 1.5, Z + 0.15) };
}

// ------------------------------------------------------------------ the front door, standing alone in the aisle
function arrivalDoor({ b, M, scene }, P, solid) {
  const root = new THREE.Group(); root.position.set(0, 0, 1.2);
  const paint = new THREE.MeshStandardMaterial({ color: 0x4a1512, roughness: 0.35 }), trim = new THREE.MeshStandardMaterial({ color: 0xc9bfa6, roughness: 0.45 });
  const box = (m, p, ...a) => p.add(boxMesh(m, ...a));
  box(trim, root, -0.62, -0.5, 0, 2.37, -0.08, 0.08); box(trim, root, 0.5, 0.62, 0, 2.37, -0.08, 0.08); box(trim, root, -0.62, 0.62, 2.25, 2.37, -0.08, 0.08); box(M.stucco, root, -0.62, 0.62, 0, 0.03, -0.14, 0.14);
  const pivot = new THREE.Group(); pivot.position.set(-0.5, 0, 0.03); box(paint, pivot, 0.005, 0.995, 0.035, 2.24, -0.022, 0.022);
  for (const [y0, y1] of [[0.15, 0.85], [1.0, 1.55], [1.65, 2.12]]) for (const x of [0.1, 0.53]) for (const s of [-1, 1]) box(paint, pivot, x, x + 0.37, y0, y1, s > 0 ? 0.022 : -0.032, s > 0 ? 0.032 : -0.022);
  for (const s of [-1, 1]) pivot.add(mesh(new THREE.SphereGeometry(0.032, 14, 10), M.brass, 0.9, 0.98, s * 0.065));
  root.add(pivot);
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.7, 1.25), fog: false })); light.position.set(0, 1.13, -0.07); light.visible = false; light.userData.noAO = true; root.add(light);
  scene.add(root); P.arrive = { root, pivot, light, pos: V(0, 1.1, 1.2), collider: solid(-0.66, 0.66, 1.05, 1.35, 2.3) };
}

// ------------------------------------------------------------------ carts, cones, bins, litter
function clutter({ b, M, scene }, P, solid) {
  const cart = () => {
    const g = new THREE.Group(), w = (x0, x1, y0, y1, z0, z1, m = M.galv) => g.add(boxMesh(m, x0, x1, y0, y1, z0, z1)), t = 0.007;
    for (let i = 0; i <= 8; i++) { const z = -0.42 + i * 0.105; for (const s of [-1, 1]) w(s * 0.26 - t / 2, s * 0.26 + t / 2, 0.52, 0.98, z, z + t); w(-0.26, 0.26, 0.52, 0.52 + t, z, z + t); }
    for (let i = 0; i <= 5; i++) { const x = -0.26 + i * 0.104, y = 0.52 + i * 0.092; w(x, x + t, 0.52, 0.98, -0.42, -0.42 + t); w(x, x + t, 0.52, 0.98, 0.42, 0.42 + t); w(x, x + t, 0.52, 0.52 + t, -0.42, 0.42); for (const s of [-1, 1]) w(s * 0.26 - t / 2, s * 0.26 + t / 2, y, y + t, -0.42, 0.42); for (const s of [-1, 1]) w(-0.26, 0.26, y, y + t, s * 0.42, s * 0.42 + t); }
    for (const s of [-1, 1]) { w(s * 0.24 - 0.012, s * 0.24 + 0.012, 0.12, 0.15, -0.4, 0.46); w(s * 0.24 - 0.012, s * 0.24 + 0.012, 0.13, 1.03, 0.44, 0.495); w(s * 0.24 - 0.012, s * 0.24 + 0.012, 0.13, 0.53, -0.3, -0.275); for (const z of [-0.36, 0.42]) g.add(mesh(cyl(0.055, 0.055, 0.025, 12), M.rubber, s * 0.24, 0.056, z, 0, 0, PI / 2)); }
    g.add(mesh(cyl(0.016, 0.016, 0.56, 8), M.plasticRed, 0, 1.03, 0.5, 0, 0, PI / 2)); return g;
  };
  for (const [x, z, r, tip] of [[-4.2, -18.2, 0.4], [-3.55, -18.35, 0.42], [-2.9, -18.5, 0.4], [6.4, -14.1, 2.1], [-9.2, 1.9, 1.2, 1], [15.6, -1.0, 2.6], [-17.8, 14.4, 0.2, 1], [3.8, 15.9, 1.9]]) {
    const g = cart(); g.position.set(x, tip ? 0.27 : 0, z); g.rotation.set(0, r, tip ? PI / 2 : 0, 'YXZ'); b.addObject(g); if (!tip) solid(x - 0.38, x + 0.38, z - 0.42, z + 0.42, 0); else solid(x - 0.5, x + 0.5, z - 0.4, z + 0.4, 0);
  }
  const cone = lathe([[0, 0.7], [0.03, 0.7], [0.14, 0.04], [0.14, 0.03]], 16), band = lathe([[0.066, 0.52], [0.1, 0.32]], 16); const org = new THREE.MeshStandardMaterial({ color: 0xb8420c, roughness: 0.6 });
  for (const [x, z, tip] of [[9.8, 16.4], [14.4, 16.6, 1], [8.2, 16.2], [-1.9, 5.6, 1], [8.9, 16.9]]) { const g = new THREE.Group(); g.add(mesh(cone, org)); g.add(mesh(band, M.paper)); g.add(mesh(rbox(0.36, 0.035, 0.36, 0.012, 1), org, 0, 0.02, 0)); g.position.set(x, tip ? 0.14 : 0, z); if (tip) g.rotation.set(0, 1.1, PI / 2 - 0.15); b.addObject(g); }
  // dumpster + bags
  b.add(boxMesh(M.cars.green, 17.4, 19.9, 0.15, 1.35, -19.2, -17.6)); for (const [x0, x1] of [[17.4, 18.62], [18.68, 19.9]]) { const l = boxMesh(M.carBlack, x0, x1, 1.36, 1.42, -19.2, -17.55); l.rotation.x = x0 > 18 ? -0.12 : 0; b.add(l); } for (const x of [17.8, 18.4, 19.0, 19.6]) b.add(boxMesh(M.cars.green, x - 0.04, x + 0.04, 0.2, 1.3, -17.6, -17.54)); solid(17.35, 19.95, -19.25, -17.5, 1.45);
  const bag = new THREE.SphereGeometry(0.34, 12, 9), bp = bag.attributes.position; for (let i = 0; i < bp.count; i++) { const k = 1 + Math.sin(bp.getX(i) * 21) * 0.07 + Math.cos(bp.getZ(i) * 17 + bp.getY(i) * 9) * 0.09; bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k * 0.82, bp.getZ(i) * k); } bag.computeVertexNormals();
  const bagM = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0b, roughness: 0.28, clearcoat: 0.6 }); for (const [x, y, z, s] of [[17.0, 0.27, -18.3, 1], [16.6, 0.22, -18.9, 0.8], [17.05, 0.25, -17.7, 0.9]]) { const m = mesh(bag, bagM, x, y, z, 0, x * 3, 0); m.scale.setScalar(s); b.add(m); }
  // payphone shell on the store wall, handset off the hook
  b.add(mesh(rbox(0.5, 0.9, 0.34, 0.05, 2), M.metalGrey, 18.4, 1.55, -21.8)); b.add(mesh(rbox(0.3, 0.5, 0.1, 0.03, 2), M.carBlack, 18.4, 1.55, -21.6));
  b.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(18.3, 1.45, -21.55), V(18.22, 0.9, -21.45), V(18.3, 0.55, -21.5)]), 14, 0.009, 5), M.steel)); b.add(mesh(rbox(0.05, 0.22, 0.05, 0.018, 2), M.plasticBlack, 18.3, 0.46, -21.5)); P.payphone = V(18.4, 1.4, -21.5);
  // litter
  const r = mulberry(5); for (let i = 0; i < 70; i++) { const m = mesh(new THREE.PlaneGeometry(0.1 + r() * 0.16, 0.12 + r() * 0.18), M.litter, -20 + r() * 40, 0.012, -19 + r() * 40, -PI / 2 + (r() - 0.5) * 0.15, 0, r() * 6); b.add(m, { cast: false }); }
  void scene;
}

export const haloSprite = () => radialSprite(128);
