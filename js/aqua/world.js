// Builds the aquarium as its own scene.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { makeAquaMaterials } from './materials.js';
import { buildAqua, zoneAt } from './aqua.js';
import { AquaLighting } from './lighting.js';
import { AquaFX } from './fx.js';

const ZONES = ['lobby', 'jelly', 'hall', 'tun', 'staff', 'pump', 'off', 'dive'], tick = () => new Promise((r) => setTimeout(r, 0));
class ZoneBatch {
  constructor() { this.b = {}; for (const z of ZONES) this.b[z] = new Batcher(); this.box = new THREE.Box3(); this.c = new THREE.Vector3(); }
  addGeo(geo, mat, o) { this.box.setFromBufferAttribute(geo.attributes.position).getCenter(this.c); const z = zoneAt(this.c.x, this.c.z); this.b[z === 'deep' ? 'hall' : z].addGeo(geo, mat, o); }
  add(m, o = {}, ...more) { if (o.isObject3D) { this.add(m); this.add(o, ...more); return; } m.updateMatrixWorld(true); this.addGeo(m.geometry.clone().applyMatrix4(m.matrixWorld), m.material, { cast: m.castShadow, receive: m.receiveShadow, ...o }); }
  addObject(obj, o = {}) { obj.updateMatrixWorld(true); obj.traverse((m) => { if (m.isMesh && !m.userData.dynamic) this.add(m, o); }); }
}
const PROBES = { lobby: [3.0, 1.8, 3.4], jelly: [0, 1.6, -8], hall: [0, 1.9, -23], tun: [-12, 1.5, -6], staff: [10.2, 1.5, -8], off: [6.8, 1.5, -11.6], pump: [7.4, 1.5, -4.4], dive: [11.4, 1.7, -25] };
export async function buildAquaWorld(gfx, M0, progress = () => {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020507); scene.fog = new THREE.FogExp2(0x06131a, 0.014);
  const M = await makeAquaMaterials(M0, progress), ctx = { scene, M, b: new ZoneBatch(), colliders: [], walls: [], quality: gfx.q }; progress('glass'); await tick();
  const P = buildAqua(ctx); await tick(); const groups = {}, free = new Set(P.dyn), box = new THREE.Box3(), c = new THREE.Vector3(); scene.updateMatrixWorld(true); const loose = scene.children.filter((o) => (o.isMesh || o.isGroup) && !free.has(o));
  for (const z of ZONES) { const g = (groups[z] = new THREE.Group()); ctx.b.b[z].build(g); scene.add(g); } for (const o of loose) { box.setFromObject(o); if (box.isEmpty()) continue; box.getCenter(c); const z = zoneAt(c.x, c.z); groups[z === 'deep' ? 'hall' : z].add(o); }
  // whatever moves belongs to the rooms it can be seen from
  const dynZone = P.dyn.map((o) => { box.setFromObject(o).getCenter(c); const z = zoneAt(c.x, c.z); return [o, z === 'deep' ? 'hall' : z]; });
  progress('fish'); await tick(); const lights = new AquaLighting(ctx, P), fx = new AquaFX(ctx, P, lights); progress('lights'); await tick(); const setQuality = (q) => { fx.setQuality(q); lights.setLite(!!q.lite); };
  const env = {}, hide = [fx.dust, fx.beam, fx.sheet];
  const cull = () => { const k = [...lights.vis].join(); if (k === fx.cullKey) return; fx.cullKey = k; for (const z of ZONES) groups[z].visible = lights.vis.has(z); for (const [o, z] of dynZone) if (!o.userData.own) o.visible = lights.vis.has(z) || o === P.staffDoor.root && (lights.vis.has('staff') || lights.vis.has('lobby')) || o === P.hallDoor.root && lights.vis.has('hall') || o === P.diveDoor.root && lights.vis.has('dive'); if (fx.onCull) fx.onCull(lights.vis); lights.markShadows(); };
  const probe = (only = null) => {
    if (gfx.q.lite) return; const r = gfx.renderer; if (!gfx.pmrem) gfx.pmrem = new THREE.PMREMGenerator(r); if (!fx.cubeRT) { fx.cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }); fx.cubeCam = new THREE.CubeCamera(0.05, 60, fx.cubeRT); } if (!gfx.blackEnv) gfx.blackEnv = gfx.pmrem.fromScene(new THREE.Scene()); const keep = scene.environment || gfx.blackEnv.texture, vis = hide.map((o) => o.visible), off = { on: false, pos: new THREE.Vector3(0, -50, 0), dir: new THREE.Vector3(0, -1, 0) }; hide.forEach((o) => { o.visible = false; });
    for (const [z, p] of Object.entries(PROBES)) { if (only && !only.includes(z)) continue; const at = new THREE.Vector3(...p); lights.snap(at); lights.update(0.016, 1, { position: at }); cull(); fx.update(0, fx.su.sT.value || 1, { position: at }, off); hide.forEach((o) => { o.visible = false; }); scene.environment = gfx.blackEnv.texture; fx.cubeCam.position.copy(at); fx.cubeCam.update(r, scene); const old = env[z]; env[z] = gfx.pmrem.fromCubemap(fx.cubeRT.texture); if (old) old.dispose(); }
    hide.forEach((o, i) => { o.visible = vis[i]; }); scene.environment = keep; fx.zoneEnv = null; lights.snap(gfx.camera.position); cull(); useEnv();
  };
  const useEnv = () => { const k = lights.zone === 'deep' ? 'hall' : lights.zone; if (k !== fx.zoneEnv && env[k]) { fx.zoneEnv = k; scene.environment = env[k].texture; scene.environmentIntensity = 0.8; } };
  const up = lights.update.bind(lights); lights.update = (dt, t, cam) => { up(dt, t, cam || gfx.camera); cull(); useEnv(); }; lights.vis = new Set([...ZONES, 'deep']);
  const dispose = () => { for (const k of Object.keys(env)) { env[k].dispose(); delete env[k]; } scene.environment = null; if (fx.cubeRT) fx.cubeRT.dispose(); };
  return { scene, ctx, P, M, lights, fx, setQuality, probe, dispose, groups };
}
