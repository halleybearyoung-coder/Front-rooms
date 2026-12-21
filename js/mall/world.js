// Builds the mall as its own scene.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { makeMallMaterials } from './materials.js';
import { buildMall, zoneAt } from './mall.js';
import { MallLighting } from './lighting.js';
import { MallFX } from './fx.js';
import { bustGeometry } from './mannequin.js';

const ZONES = ['h0', 'h1', 'h2', 'h3', 'arc', 'hf', 'off', 'show'], tick = () => new Promise((r) => setTimeout(r, 0));
class ZoneBatch {
  constructor() { this.b = {}; for (const z of ZONES) this.b[z] = new Batcher(); this.box = new THREE.Box3(); this.c = new THREE.Vector3(); }
  addGeo(geo, mat, o) { this.box.setFromBufferAttribute(geo.attributes.position).getCenter(this.c); this.b[zoneAt(this.c.x, this.c.z)].addGeo(geo, mat, o); }
  add(m, o = {}) { m.updateMatrixWorld(true); this.addGeo(m.geometry.clone().applyMatrix4(m.matrixWorld), m.material, { cast: m.castShadow, receive: m.receiveShadow, ...o }); }
  addObject(obj, o = {}) { obj.updateMatrixWorld(true); obj.traverse((m) => { if (m.isMesh && !m.userData.dynamic) this.add(m, o); }); }
}
const PROBES = { hall: [0, 1.9, -11.5], h0: [2.6, 1.8, 2.5], h3: [0, 1.8, -35], arc: [9.4, 1.6, -3], hf: [-9.4, 1.7, -25], off: [7.6, 1.5, -24.2], show: [0.6, 1.5, -44] };
export async function buildMallWorld(gfx, M0, progress = () => {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070c); scene.fog = new THREE.FogExp2(0x0a0b12, 0.016);
  const M = await makeMallMaterials(M0, progress), ctx = { scene, M, b: new ZoneBatch(), colliders: [], walls: [], quality: gfx.q }; progress('shops'); await tick();
  const P = buildMall(ctx); await tick(); const groups = {}, free = new Set([P.water, P.claw.root, P.officeDoor, P.hfSwitch, P.breaker, P.shutter, P.keypad.root, P.door.root, P.token, P.doorKey, P.toyTrain]); scene.updateMatrixWorld(true); const box = new THREE.Box3(), c = new THREE.Vector3(), loose = scene.children.filter((o) => (o.isMesh || o.isGroup) && !free.has(o));
  for (const z of ZONES) { const g = (groups[z] = new THREE.Group()); ctx.b.b[z].build(g); scene.add(g); } for (const o of loose) { box.setFromObject(o); if (box.isEmpty()) continue; box.getCenter(c); groups[zoneAt(c.x, c.z)].add(o); }
  P.glow.forEach((g) => { const o = loose.find((q) => q.material === g.m); if (o) g.z = o.position.z; }); progress('snow'); await tick();
  // eighteen heads in the wig shop window
  { const lite = !!gfx.q.lite, o = new THREE.Object3D(); P.wigs = [[0.05, 0.025, 0.014], [0.5, 0.36, 0.16], [0.42, 0.06, 0.03]].map((col, k) => { const list = P.wigSpots.filter((w) => w.i % 3 === k), m = new THREE.InstancedMesh(bustGeometry(col, lite), [M.dummy, M.cloth], list.length); m.castShadow = true; m.userData.list = list; list.forEach((w, i) => { o.position.copy(w.p); o.rotation.y = -Math.PI / 2; o.updateMatrix(); m.setMatrixAt(i, o.matrix); w.a = -Math.PI / 2; }); m.computeBoundingSphere(); groups.h1.add(m); return m; }); }
  const lights = new MallLighting(ctx, P), fx = new MallFX(ctx, P, lights); progress('lights'); await tick(); const setQuality = (q) => { fx.setQuality(q); lights.setLite(!!q.lite); };
  const env = {}, hide = [fx.dust, fx.beam, fx.snow, fx.jet, ...fx.shafts.map((s) => s.mesh)];
  const cull = () => { const k = [...lights.vis].join(); if (k === fx.cullKey) return; fx.cullKey = k; for (const z of ZONES) groups[z].visible = lights.vis.has(z); P.claw.root.visible = lights.vis.has('arc'); P.hfSwitch.visible = lights.vis.has('hf'); P.door.root.visible = P.doorKey.visible = lights.vis.has('show'); P.breaker.visible = lights.vis.has('off'); if (fx.onCull) fx.onCull(lights.vis); lights.markShadows(); };
  fx.onFilm = (on) => { if (on) { fx._v = ZONES.map((z) => groups[z].visible); for (const z of ZONES) groups[z].visible = z !== 'off' && z !== 'arc' && z !== 'show'; } else ZONES.forEach((z, i) => { groups[z].visible = fx._v[i]; }); };
  const probe = (only = null) => {
    if (gfx.q.lite) return; const r = gfx.renderer; if (!gfx.pmrem) gfx.pmrem = new THREE.PMREMGenerator(r); if (!fx.cubeRT) { fx.cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }); fx.cubeCam = new THREE.CubeCamera(0.05, 60, fx.cubeRT); } if (!gfx.blackEnv) gfx.blackEnv = gfx.pmrem.fromScene(new THREE.Scene()); const keep = scene.environment || gfx.blackEnv.texture, vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    for (const [z, p] of Object.entries(PROBES)) { if (only && !only.includes(z)) continue; const at = new THREE.Vector3(...p); lights.snap(at); lights.update(0.016, 1, { position: at }); cull(); scene.environment = gfx.blackEnv.texture; fx.cubeCam.position.copy(at); fx.cubeCam.update(r, scene); const old = env[z]; env[z] = gfx.pmrem.fromCubemap(fx.cubeRT.texture); if (old) old.dispose(); }
    hide.forEach((o, i) => { o.visible = vis[i]; }); scene.environment = keep; fx.zoneEnv = null; lights.snap(gfx.camera.position); cull(); useEnv();
  };
  const useEnv = () => { const z = lights.zone, k = z === 'h1' || z === 'h2' ? 'hall' : z; if (k !== fx.zoneEnv && env[k]) { fx.zoneEnv = k; scene.environment = env[k].texture; scene.environmentIntensity = 0.8; } };
  const up = lights.update.bind(lights); lights.update = (dt, t, cam) => { up(dt, t, cam || gfx.camera); cull(); useEnv(); }; lights.vis = new Set(ZONES);
  const dispose = () => { for (const k of Object.keys(env)) { env[k].dispose(); delete env[k]; } scene.environment = null; if (fx.cubeRT) fx.cubeRT.dispose(); fx.rts.forEach((r) => r.dispose()); };
  return { scene, ctx, P, M, lights, fx, setQuality, probe, dispose, groups };
}
