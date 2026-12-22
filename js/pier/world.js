// Builds the pier as its own scene: materials → fairground → batching → lights → sea and sky.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { makePierMaterials } from './materials.js';
import { buildPier, inTent, inHut } from './pier.js';
import { buildStorm, Rain } from './storm.js';
import { PierLighting } from './lighting.js';
import { PierFX } from './fx.js';
import { Hung } from './doll.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
export async function buildPierWorld(gfx, M0, progress = () => {}, storm = false) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070c); scene.fog = new THREE.FogExp2(0x0b0f18, 0.0135);
  const M = await makePierMaterials(M0, progress), ctx = { scene, M, b: new Batcher((x, z) => Math.floor((z + 63) / 12)), colliders: [], quality: gfx.q }; progress('fairground'); await tick();
  const P = buildPier(ctx); if (storm) { buildStorm(ctx, P); scene.fog.density = 0.026; scene.fog.color.setHex(0x0c1413); } await tick(); P.hung = new Hung(scene, M.crowd, P.hooks, !!gfx.q.lite); ctx.b.build(scene); progress('the sea'); await tick();
  const lights = new PierLighting(ctx, P), fx = new PierFX(ctx, P, lights); if (storm) { const rain = (fx.rain = new Rain(scene, !!gfx.q.lite)), up = fx.update.bind(fx); fx.hideInReflection.push(rain.m); fx.update = (dt, t, cam, torch) => { up(dt, t, cam, torch); rain.update(t, cam, torch, inTent(cam.position) || inHut(cam.position), lights.bolt, dt); }; } progress('light bulbs'); await tick();
  const setQuality = (q) => { fx.setQuality(q); lights.setLite(!!q.lite); };
  const probe = () => { if (gfx.q.lite) return; gfx.captureEnvironment(new THREE.Vector3(0.6, 2.4, -10), [fx.beam, fx.straw, fx.sparkPts, ...fx.mist.map((m) => m.s)]); scene.environmentIntensity = 0.8; };
  const dispose = () => { fx.refl.off(); }; return { scene, ctx, P, M, lights, fx, setQuality, probe, dispose };
}
