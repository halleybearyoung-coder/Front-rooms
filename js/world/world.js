// Builds the whole house: materials → shell → props → batching → lights → atmosphere.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { makeMaterials } from './materials.js';
import { buildHouse } from './house.js';
import { buildProps } from './props.js';
import { Lighting } from './lighting.js';
import { FX } from './fx.js';
import { buildDetails } from './details.js';
import { Reflector, reflUniforms, glossy, glowSprite } from '../gfx/reflect.js';

export async function buildWorld(gfx, progress) {
  const scene = gfx.scene;
  scene.background = new THREE.Color(0x05070b);
  scene.fog = new THREE.FogExp2(0x0a0d13, 0.032);
  const M = await makeMaterials((label) => progress(label));
  // waxed boards in the foyer and dining room mirror the room
  const ru = reflUniforms(), refl = new Reflector(ru); glossy(M.floorWood, ru, { gloss: 1.25, blur: 0.5, base: 0.1 }); glossy(M.floorWood2, ru, { gloss: 1.25, blur: 0.45, base: 0.1 }); M.floorWood.envMapIntensity = M.floorWood2.envMapIntensity = 0.5;
  const ctx = { scene, M, b: new Batcher((x, z) => (x < 3 ? 'l' : z > -1 ? 'f' : 'd')), colliders: [], glassPanes: [], quality: gfx.q };
  progress('house');
  buildHouse(ctx);
  progress('furniture');
  const P = buildProps(ctx); buildDetails(ctx);
  ctx.static = ctx.b.build(scene);
  progress('lights');
  const lights = new Lighting(ctx, P);
  const fx = new FX(ctx);
  // night sky dome + moon
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = max(vP.y, 0.0); vec3 c = mix(vec3(0.045,0.055,0.075), vec3(0.008,0.012,0.025), pow(h, 0.5)); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  scene.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.5, 2.8), fog: false }));
  moon.position.set(-12, 40, 70); moon.lookAt(0, 0, 0); scene.add(moon);
  // every fixture gets a soft bloom of lit air around it
  const V3 = (p, y = 0) => new THREE.Vector3(p.x, p.y + y, p.z), warm = new THREE.Color(1, 0.66, 0.34);
  const glows = [[P.lamp.pos, 2.2, 0.2, () => lights.levels.lamp], [P.fan.pos, 1.9, 0.13, () => lights.levels.fan], [P.pendant.pos, 1.3, 0.12, () => lights.levels.pendant], [P.dining.lightPos, 1.7, 0.12, () => lights.levels.chand], [P.fire.lightPos, 1.6, 0.2, () => lights.fireLevel ?? 1]].map(([p, size, k, lv]) => ({ s: glowSprite(scene, V3(p), warm, size), k, lv }));
  glows.push({ s: glowSprite(scene, V3(P.tv.pos, 0).add(new THREE.Vector3(0, 0, 0.12)), new THREE.Color(0.55, 0.68, 1), 1.5), k: 0.14, lv: () => lights.tvLevel });
  fx.halos = glows; const hide = [fx.dust, fx.beam, ...fx.shafts.map((s) => s.mesh)]; scene.traverse((o) => { if (o.isMesh && (o.material === M.floorWood || o.material === M.floorWood2)) hide.push(o); });
  const baseUpdate = fx.update.bind(fx); fx.update = (dt, t, cam, torch) => { baseUpdate(dt, t, cam, torch); for (const g of glows) { const d = g.s.position.distanceTo(cam.position); g.s.material.opacity = g.k * Math.min(1, g.lv() || 0) * Math.min(1, Math.max(0, d - 0.7) / 2.5); } };
  fx.hideInReflection = hide; let Q = gfx.q; fx.renderReflection = (renderer, camera, pr) => refl.render(renderer, scene, camera, Q.reflect * 0.8, pr, hide);
  const setQuality = (q) => {
    Q = q; if (!q.reflect) refl.off();
    const lite = !!q.lite;
    fx.shafts.forEach((s) => { s.mesh.visible = q.shafts; });
    fx.lite = lite; fx.dust.visible = !lite;
    P.fire.mirror.visible = !lite; P.fire.mirrorLite.visible = lite;
    lights.setLite(lite, q);
  };
  return { ctx, P, M, lights, fx, setQuality };
}
