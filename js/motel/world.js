// Builds the motel as its own scene.
import * as THREE from 'three';
import { ZoneBatcher, seenFrom } from './zones.js';
import { makeLotMaterials } from '../lot/materials.js';
import { makeMotelMaterials } from './materials.js';
import { buildMotel } from './motel.js';
import { MotelLighting } from './lighting.js';
import { MotelFX } from './fx.js';

const PROBES = { lobby: [0.5, 1.6, 4.4], hall: [0, 1.5, -11], pool: [9, 1.4, -19.6], pass: [7.55, 1.4, -8], room: [-3.6, 1.4, -2.6], pump: [-4, 1.5, -23.4], out: [2, 2, 14] };
export async function buildMotelWorld(gfx, M0, lotMaterials, progress = () => {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030406); scene.fog = new THREE.FogExp2(0x0a0b0d, 0.018);
  const LM = lotMaterials || (await makeLotMaterials(M0, progress)), M = await makeMotelMaterials(M0, LM, LM.wet, progress);
  const ctx = { scene, M, b: new ZoneBatcher(), colliders: [], walls: [], quality: gfx.q }; progress('rooms'); await new Promise((r) => setTimeout(r, 0));
  const P = buildMotel(ctx); const groups = ctx.b.build(scene, [P.cart.root, P.suitcase.root, P.water, P.sunk.root]); progress('water'); await new Promise((r) => setTimeout(r, 0));
  const lights = new MotelLighting(ctx, P), fx = new MotelFX(ctx, P, lights);
  const setQuality = (q) => { fx.setQuality(q); lights.setLite(!!q.lite); };
  // one environment capture per area, swapped as you walk between them
  const env = {}, hide = [fx.dust, fx.beam, fx.cartBeam, fx.rain, fx.splash, ...fx.steam.map((s) => s.s)];
  const probe = (only = null) => {
    if (gfx.q.lite) return; const r = gfx.renderer; if (!gfx.pmrem) gfx.pmrem = new THREE.PMREMGenerator(r); if (!fx.cubeRT) { fx.cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }); fx.cubeCam = new THREE.CubeCamera(0.05, 60, fx.cubeRT); } if (!gfx.blackEnv) gfx.blackEnv = gfx.pmrem.fromScene(new THREE.Scene()); const keep = scene.environment || gfx.blackEnv.texture, vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    for (const [z, p] of Object.entries(PROBES)) { if (only && !only.includes(z)) continue; const at = new THREE.Vector3(...p); lights.update(0.016, 1, { position: at }); lights.snap(at); cull(); lights.pool.intensity = z === 'pool' ? 17 * lights.poolLevel : 0; scene.environment = gfx.blackEnv.texture; /* never null: that would compile every shader twice */ fx.cubeCam.position.copy(at); fx.cubeCam.update(r, scene); const old = env[z]; env[z] = gfx.pmrem.fromCubemap(fx.cubeRT.texture); if (old) old.dispose(); }
    hide.forEach((o, i) => { o.visible = vis[i]; }); scene.environment = keep; fx.zoneEnv = null; lights.snap(gfx.camera.position); cull(); useEnv();
  };
  const cull = () => { const k = lights.zone + [...lights.open].join(); if (k === fx.cullKey) return; fx.cullKey = k; lights.markShadows(); const s = seenFrom(lights.zone, lights.open); for (const [z, g] of Object.entries(groups)) g.visible = s.has(z); P.suitcase.root.visible = [...s].some((z) => /^r1/.test(z)); const pool = s.has('pool'); P.sunk.root.visible = pool; fx.poolSeen = pool; };
  const useEnv = () => { const z = /^r1/.test(lights.zone) ? 'room' : lights.zone; if (z !== fx.zoneEnv && env[z]) { fx.zoneEnv = z; scene.environment = env[z].texture; scene.environmentIntensity = z === 'pool' ? 0.9 : z === 'out' ? 0.8 : 0.7; } };
  const up = lights.update.bind(lights); lights.update = (dt, t, cam) => { up(dt, t, cam || gfx.camera); cull(); useEnv(); };
  const dispose = () => { for (const k of Object.keys(env)) { env[k].dispose(); delete env[k]; } scene.environment = null; if (fx.cubeRT) fx.cubeRT.dispose(); };
  return { scene, ctx, P, M, lights, fx, setQuality, probe, dispose };
}
