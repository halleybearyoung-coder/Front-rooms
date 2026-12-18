// Builds the whole house: materials → shell → props → batching → lights → atmosphere.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { makeMaterials } from './materials.js';
import { buildHouse } from './house.js';
import { buildProps } from './props.js';
import { Lighting } from './lighting.js';
import { FX } from './fx.js';

export async function buildWorld(gfx, progress) {
  const scene = gfx.scene;
  scene.background = new THREE.Color(0x05070b);
  scene.fog = new THREE.FogExp2(0x0a0d13, 0.032);
  const M = await makeMaterials((label) => progress(label));
  const ctx = { scene, M, b: new Batcher(), colliders: [], glassPanes: [], quality: gfx.q };
  progress('house');
  buildHouse(ctx);
  progress('furniture');
  const P = buildProps(ctx);
  ctx.static = ctx.b.build(scene);
  progress('lights');
  const lights = new Lighting(ctx, P);
  const fx = new FX(ctx);
  // night sky dome + moon
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = max(vP.y, 0.0); vec3 c = mix(vec3(0.045,0.055,0.075), vec3(0.008,0.012,0.025), pow(h, 0.5)); gl_FragColor = vec4(c, 1.0); }',
  }));
  scene.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.5, 2.8), fog: false }));
  moon.position.set(-12, 40, 70); moon.lookAt(0, 0, 0); scene.add(moon);
  return { ctx, P, M, lights, fx };
}
