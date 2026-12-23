// Planar reflections for anything flat and shiny: wet asphalt, polished boards, tiles, water.
// One mirrored render per frame at reduced resolution; each surface's own shader decides how blurry it looks.
import * as THREE from 'three';
import { lowDetail } from './cull.js';

export const reflUniforms = () => ({ tRefl: { value: null }, reflMat: { value: new THREE.Matrix4() }, reflOn: { value: 0 } });

export class Reflector {
  constructor(uniforms) { this.u = uniforms; this.cam = new THREE.PerspectiveCamera(); this.cam.userData.mirror = true; this.rt = null; this.d = new THREE.Vector3(); this.up = new THREE.Vector3(); this.pl = new THREE.Plane(); this.k = new THREE.Vector4(); this.q = new THREE.Vector4(); }
  off() { this.u.reflOn.value = 0; if (this.rt) { this.rt.dispose(); this.rt = null; } }
  render(renderer, scene, camera, scale, pixelRatio, hide, planeY = 0) {
    const u = this.u; if (!scale || camera.position.y < planeY + 0.05) { u.reflOn.value = 0; return; }
    const w = Math.max(64, Math.round(innerWidth * pixelRatio * scale)), h = Math.max(64, Math.round(innerHeight * pixelRatio * scale));
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: false }); else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    if (!this.blank) { this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.blank.needsUpdate = true; }
    u.tRefl.value = this.blank; camera.updateMatrixWorld(); // a surface must never read the picture while it is being drawn
    const c = this.cam, d = this.d.set(0, 0, -1).applyQuaternion(camera.quaternion), up = this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    c.position.set(camera.position.x, 2 * planeY - camera.position.y, camera.position.z); d.y *= -1; up.y *= -1;
    c.up.copy(up).negate(); c.lookAt(d.add(c.position)); c.near = camera.near; c.far = camera.far; c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.updateMatrixWorld();
    u.reflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // tilt the near plane on to the mirror itself, so nothing below it (a pool, a kerb's foundations) leaks into the picture
    { const pm = c.projectionMatrix.elements, pl = this.pl.set(this.up.set(0, 1, 0), -(planeY - 0.015)).applyMatrix4(c.matrixWorldInverse), k = this.k.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), q = this.q.set((Math.sign(k.x) + pm[8]) / pm[0], (Math.sign(k.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]); k.multiplyScalar(2 / k.dot(q)); pm[2] = k.x; pm[6] = k.y; pm[10] = k.z + 1; pm[14] = k.w; }
    const vis = hide.map((o) => o.visible), sa = renderer.shadowMap.autoUpdate, tgt = renderer.getRenderTarget(); hide.forEach((o) => { o.visible = false; });
    u.reflOn.value = 0; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.clear(); lowDetail(true); renderer.render(scene, c); lowDetail(false); renderer.setRenderTarget(tgt); renderer.shadowMap.autoUpdate = sa;
    hide.forEach((o, i) => { o.visible = vis[i]; }); u.tRefl.value = this.rt.texture; u.reflOn.value = 1;
  }
}

// Add a second shader patch to a material without losing the one it already has.
export function patch(m, key, fn) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '', had = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? pk() : prev.toString().length;
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r); fn(s); }; m.customProgramCacheKey = () => `${had}|${key}`; m.needsUpdate = true; return m;
}
// Make a floor reflective. gloss: how strong; blur: how smeared (0 mirror … 1 satin); base: reflectance seen from straight above.
export function glossy(m, u, { gloss = 1, blur = 0.4, base = 0.04, bump = 0.05 } = {}) {
  return patch(m, `gloss${gloss}_${blur}_${base}_${bump}`, (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vRP; uniform mat4 reflMat;').replace('#include <project_vertex>', '#include <project_vertex>\nvRP = reflMat*modelMatrix*vec4(transformed,1.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vRP; uniform sampler2D tRefl; uniform float reflOn; float rh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }')
      .replace('#include <opaque_fragment>', `if (reflOn > 0.5) {
        vec3 up = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), up), 0.0, 1.0), 4.0);
        vec2 ruv = vRP.xy/vRP.w + (normal - up).xy*${bump.toFixed(3)}; vec3 acc = vec3(0.0); float j = rh(gl_FragCoord.xy);
        for (int i = 0; i < 7; i++) { float f = (float(i)+j)/7.0 - 0.5; float a = rh(gl_FragCoord.xy + float(i)*7.1) - 0.5; acc += min(texture2D(tRefl, ruv + vec2(a*0.022, f*0.11)*${blur.toFixed(3)}).rgb, vec3(5.0)); }
        outgoingLight += acc/7.0 * (${base.toFixed(3)} + ${(0.62 * gloss).toFixed(3)}*fres) * (1.0 - 0.55*clamp(roughnessFactor, 0.0, 1.0));
      }
      #include <opaque_fragment>`);
  });
}

// light scattered in air: bright core, very long soft tail, no edge
let GLOW = null;
export function glowTexture2D(S = 256) {
  if (GLOW) return GLOW;
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const r = Math.min(1, Math.hypot(i - S / 2 + 0.5, j - S / 2 + 0.5) / (S / 2)), v = (0.75 * Math.exp(-r * r * 60) + 0.42 * Math.exp(-r * 5.2)) * Math.pow(1 - r, 1.5), k = (j * S + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = Math.min(255, v * 255); }
  x.putImageData(im, 0, 0); GLOW = new THREE.CanvasTexture(c); GLOW.colorSpace = THREE.SRGBColorSpace; return GLOW;
}
export function glowSprite(scene, pos, color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture2D(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 })); s.position.copy(pos); s.scale.setScalar(size); s.renderOrder = 7; scene.add(s); return s;
}
