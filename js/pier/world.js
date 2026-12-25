// Builds the pier as its own scene: materials → fairground → batching → lights → sea and sky.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { makePierMaterials } from './materials.js';
import { buildPier } from './pier.js';
import { PierLighting } from './lighting.js';
import { PierFX } from './fx.js';
import { Hung } from './doll.js';
import { buildFun, buildFront } from './funhouse.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
export async function buildPierWorld(gfx, M0, progress = () => {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070c); scene.fog = new THREE.FogExp2(0x0b0f18, 0.0135);
  const M = await makePierMaterials(M0, progress), ctx = { scene, M, b: new Batcher((x, z) => Math.floor((z + 63) / 12)), colliders: [], quality: gfx.q }; progress('fairground'); await tick();
  const P = buildPier(ctx); await tick(); P.hung = new Hung(scene, M.crowd, P.hooks, !!gfx.q.lite); buildFront(ctx, P); ctx.b.build(scene); P.house = new THREE.Group(); for (const o of scene.children.slice()) if (!o.isLight && !o.target) P.house.add(o); scene.add(P.house); progress('the house of fun'); await tick(); P.fun = buildFun({ ...ctx, M0, P }); P.plans = [P.fun.plan]; const had = new Set(scene.children); progress('the sea'); await tick();
  const lights = new PierLighting(ctx, P), fx = new PierFX(ctx, P, lights); { const keep = new Set([fx.beam, fx.straw, fx.sparkPts, ...fx.mist.map((m) => m.s), ...fx.smoke.map((m) => m.s)]); for (const o of scene.children.slice()) if (!had.has(o) && !keep.has(o) && !o.isLight && !(o.isObject3D && !o.isMesh && !o.isSprite && !o.isPoints && !o.isGroup && !o.children.length)) P.house.add(o); } progress('light bulbs'); await tick();
  const setQuality = (q) => { fx.setQuality(q); lights.setLite(!!q.lite); };
  const probe = () => { if (gfx.q.lite) return; gfx.captureEnvironment(new THREE.Vector3(0.6, 2.4, -10), [fx.beam, fx.straw, fx.sparkPts, ...fx.mist.map((m) => m.s)]); scene.environmentIntensity = 0.8; };
  const dispose = () => { fx.refl.off(); }; return { scene, ctx, P, M, lights, fx, setQuality, probe, dispose };
}
