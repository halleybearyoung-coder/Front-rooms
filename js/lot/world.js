// Builds the parking lot as its own scene: materials → geometry → batching → lights → weather.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { makeLotMaterials } from './materials.js';
import { buildLot } from './lot.js';
import { LotLighting } from './lighting.js';
import { LotFX } from './fx.js';

export const FOG = 0.027;
export async function buildLotWorld(gfx, houseMaterials, progress = () => {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07080a); scene.fog = new THREE.FogExp2(0x0d0f13, FOG);
  const M = await makeLotMaterials(houseMaterials, progress);
  const ctx = { scene, M, b: new Batcher((x, z) => `${Math.floor((x + 21) / 14.1)},${Math.floor((z + 22) / 14.8)}`), colliders: [], occluders: [], quality: gfx.q };
  progress('cars'); await new Promise((r) => setTimeout(r, 0));
  const P = buildLot(ctx);
  ctx.b.build(scene);
  progress('rain'); await new Promise((r) => setTimeout(r, 0));
  const lights = new LotLighting(ctx, P), fx = new LotFX(ctx, P, lights);
  const setQuality = (q) => { fx.setQuality(q); lights.setLite(!!q.lite); };
  const probe = () => { if (!gfx.q.lite) { gfx.captureEnvironment(new THREE.Vector3(1.5, 2.2, 3.2), [fx.rain, fx.beam]); scene.environmentIntensity = 0.85; } };
  return { scene, ctx, P, M, lights, fx, setQuality, probe };
}
