// Renderer + post-processing chain with quality presets, and a room-probe environment capture (cheap bounce light).
import * as THREE from 'three';
import { Culler } from './cull.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { FilmShader, ageFor } from './shaders.js';
import { setAnisotropy, setTextureScale } from './textures.js';
import { LiteSwap } from './lite.js';
import { guessQuality } from '../safety.js';
import { upgradeShading, GRADES } from './shading.js';
import { Air } from './air.js';

export const QUALITY = {
  // Chromebook mode: half resolution, no post-processing, no PBR, one static shadow map
  xlow: { ratio: 0.55, ao: false, shadowRes: 512, bloom: false, shafts: false, mirror: 64, reflect: 0, rain: 260, lite: true, label: 'XLOW' },
  low: { ratio: 0.75, msaa: 0, ao: false, shadowRes: 512, bloom: true, shafts: false, mirror: 256, reflect: 0, rain: 900, label: 'LOW' },
  medium: { ratio: 1.0, msaa: 2, ao: false, shadowRes: 1024, bloom: true, shafts: true, mirror: 384, reflect: 0.35, rain: 1800, air: 14, bounce: 12, label: 'MEDIUM' },
  high: { ratio: 1.25, msaa: 4, ao: true, shadowRes: 2048, bloom: true, shafts: true, mirror: 512, reflect: 0.42, rain: 3000, air: 20, bounce: 16, label: 'HIGH' },
  ultra: { ratio: 2.0, msaa: 4, ao: true, shadowRes: 4096, bloom: true, shafts: true, mirror: 768, reflect: 0.75, rain: 4500, air: 28, bounce: 22, label: 'ULTRA' },
};

function lensDirt() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const x = c.getContext('2d'); let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 576);
  const blob = (px, py, rad, a, soft) => { const g = x.createRadialGradient(px, py, rad * soft, px, py, rad); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill(); };
  for (let i = 0; i < 26; i++) blob(r() * 1024, r() * 576, 40 + r() * 130, 0.05 + r() * 0.07, 0.1); for (let i = 0; i < 170; i++) blob(r() * 1024, r() * 576, 2 + r() * r() * 20, 0.10 + r() * 0.25, 0.72); for (let i = 0; i < 700; i++) blob(r() * 1024, r() * 576, 0.8 + r() * 1.8, 0.2 + r() * 0.5, 0.3);
  x.lineCap = 'round'; for (let i = 0; i < 34; i++) { x.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.12})`; x.lineWidth = 0.6 + r() * 1.2; let px = r() * 1024, py = r() * 576, a = r() * 7; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * 9; py += Math.sin(a) * 9; x.lineTo(px, py); } x.stroke(); }
  return new THREE.CanvasTexture(c);
}

const STEPS = ['low', 'medium', 'high', 'ultra'];
// A preset somebody picked always wins; otherwise go by the graphics chip (Chromebooks get Chromebook mode).
export function defaultQuality(gl) {
  const saved = localStorage.getItem('fr_quality');
  if (saved && QUALITY[saved]) return saved;
  return guessQuality(gl);
}

export class Gfx {
  constructor(container) {
    RectAreaLightUniformsLib.init(); upgradeShading();
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }));
    this.auto = !localStorage.getItem('fr_quality'); // nobody has chosen: free to ease down if it runs badly
    this.qualityName = defaultQuality(r.getContext());
    this.q = QUALITY[this.qualityName]; this.dyn = 1;
    setTextureScale(this.q.lite ? 0.25 : 1);
    this.texLite = !!this.q.lite; // what the textures were built for
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap; this.cull = new Culler(r);
    container.appendChild(r.domElement);
    setAnisotropy(Math.min(this.q.lite ? 2 : 16, r.capabilities.getMaxAnisotropy()));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 120);
    this.frame = 0;
    this.lite = new LiteSwap();
    this.liteOverlay = document.getElementById('liteov');
    this.buildComposer();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  buildComposer() {
    const r = this.renderer, w = innerWidth, h = innerHeight;
    const c = (this.composer = new EffectComposer(r));
    this.renderPass = new RenderPass(this.scene, this.camera);
    c.addPass(this.renderPass);
    this.air = new Air(this); this.air.adopt(this.scene, 1); c.addPass(this.air.first);

    this.gtao = new GTAOPass(this.scene, this.camera, w, h);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    // light cones, glass, halos and fences must not write into the AO depth, or they shade whatever is behind them
    this.gtao.overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverse((o) => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (o.isMesh && o.material && !Array.isArray(o.material) && (o.material.transparent || o.material.userData.noAO))) o.visible = false; });
    };
    this.gtao.blendIntensity = 0.85;
    this.gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    c.addPass(this.gtao);
    c.addPass(this.air.last);

    this.bokeh = new BokehPass(this.scene, this.camera, { focus: 2.0, aperture: 0.004, maxblur: 0.008 });
    this.bokeh.enabled = false;
    c.addPass(this.bokeh);

    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.55, 0.55, 0.82);
    // a lamp a few centimetres from its own glass can reach values in the hundreds; without a ceiling that floods the frame
    const hp = this.bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = min(texture2D( tDiffuse, vUv ), vec4(7.0));'); hp.needsUpdate = true;
    // a lens that has been in a pocket: smudges and dust that only show where something bright is shining on them
    { const cm = this.bloom.compositeMaterial; cm.uniforms.tDirt = { value: lensDirt() }; this.streak = cm.uniforms.streak = { value: 0.085 }; cm.fragmentShader = `uniform sampler2D tDirt; uniform float streak;\n${cm.fragmentShader}`.replace(/\}\s*$/, 'vec3 wide = lerpBloomFactor(bloomFactors[3])*texture2D(blurTexture4, vUv).rgb + lerpBloomFactor(bloomFactors[4])*texture2D(blurTexture5, vUv).rgb; gl_FragColor.rgb += wide*texture2D(tDirt, vUv).r*1.5; vec3 stk = vec3(0.0); for (int i = -9; i < 10; i++) { float o = float(i); stk += max(texture2D(blurTexture3, vUv + vec2(o*0.021, 0.0)).rgb - 0.035, vec3(0.0))*exp(-abs(o)*0.30); } float sl = dot(stk, vec3(0.3, 0.5, 0.2)); gl_FragColor.rgb += mix(stk, vec3(0.42, 0.70, 1.25)*sl, 0.62)*streak; }'); cm.needsUpdate = true; }
    c.addPass(this.bloom);

    c.addPass(new OutputPass());
    this.fxaa = new ShaderPass(FXAAShader);
    c.addPass(this.fxaa);
    this.film = new ShaderPass(FilmShader);
    c.addPass(this.film);
    this.applyQuality();
  }

  // one preset down, without making it the player's saved choice
  lower() { const i = STEPS.indexOf(this.qualityName); if (i <= 0) return false; this.setQuality(STEPS[i - 1], false); return true; }
  // draw fewer pixels (0.6 … 1 of the preset's resolution)
  setScale(k) { this.dyn = k; this.resize(); }
  setQuality(name, keep = true) {
    this.qualityName = name;
    this.q = QUALITY[name]; this.dyn = 1;
    if (keep) { this.auto = false; localStorage.setItem('fr_quality', name); }
    this.applyQuality();
    this.resize();
    if (this.onQuality) this.onQuality(this.q);
  }

  applyQuality() {
    // multisample only the buffer the scene itself is drawn into; the full-screen passes don't need it
    const rt = this.composer.renderTarget2, want = this.q.lite ? 0 : this.q.msaa || 0; if (rt.samples !== want) { rt.samples = want; rt.dispose(); }
    this.fxaa.enabled = !want || want < 4;
    this.gtao.enabled = this.q.ao; this.air.setQuality(this.q);
    this.bloom.enabled = this.q.bloom;
    const type = this.q.lite ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    if (this.renderer.shadowMap.type !== type) {
      this.renderer.shadowMap.type = type;
      this.scene.traverse((o) => { if (o.isMesh && o.material) for (const m of [o.material].flat()) m.needsUpdate = true; if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; o.shadow.needsUpdate = true; } });
    }
    document.body.classList.toggle('lite', !!this.q.lite);
    if (!this.q.lite) { this.lite.restore(this.scene); this.renderer.domElement.style.transform = ''; }
  }

  // Swap the scene everything renders (each level is its own scene).
  setScene(scene, no) {
    this.scene = scene; this.air.adopt(scene, no);
    this.renderPass.scene = this.gtao.scene = this.bokeh.scene = scene;
  }

  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    // ratio is in CSS pixels; never exceed the display's real density
    const w0 = Math.max(1, w), h0 = Math.max(1, h), cap = Math.sqrt(5.2e6 / (w0 * h0)); // never more than 5 megapixels, however big the screen
    this.pixelRatio = Math.max(0.4, Math.min(this.q.ratio, window.devicePixelRatio || 1, 2, cap) * this.dyn);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h);
    // lite mode never touches the composer, so keep its render targets tiny
    this.composer.setPixelRatio(this.q.lite ? 1 : this.pixelRatio);
    this.composer.setSize(this.q.lite ? 8 : w, this.q.lite ? 8 : h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pw = w * this.pixelRatio, ph = h * this.pixelRatio;
    this.fxaa.material.uniforms.resolution.value.set(1 / pw, 1 / ph);
    this.film.uniforms.res.value.set(pw, ph); this.air.resize(pw, ph);
    if (this.gtao && !this.q.lite) this.gtao.setSize(Math.round(pw * 0.6), Math.round(ph * 0.6)); // soft by nature: 60% is plenty, and it was the dearest pass
  }

  // Capture the room around a point into scene.environment, so glossy surfaces reflect the actual room
  // and diffuse surfaces get a little bounce light. Re-run whenever the lighting changes.
  captureEnvironment(pos, hide = []) {
    const r = this.renderer;
    if (!this.cubeRT) {
      this.cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
      this.cubeCam = new THREE.CubeCamera(0.05, 60, this.cubeRT);
      this.pmrem = new THREE.PMREMGenerator(r);
    }
    const vis = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const env = this.scene.environment;
    this.scene.environment = null;
    this.cubeCam.position.copy(pos);
    this.cubeCam.update(r, this.scene);
    hide.forEach((o, i) => (o.visible = vis[i]));
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromCubemap(this.cubeRT.texture);
    this.scene.environment = this.envRT.texture;
    if (env && env !== this.envRT.texture) { /* previous disposed above */ }
  }

  // One probe per room: each room's own surfaces reflect/bounce that room's light, not the living room's.
  captureProbes(M, probes, hide = []) {
    const r = this.renderer;
    if (!this.pmrem) this.pmrem = new THREE.PMREMGenerator(r);
    if (!this.probeRT) this.probeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
    if (!this.probeCam) this.probeCam = new THREE.CubeCamera(0.05, 60, this.probeRT);
    this.probes = this.probes || {};
    const vis = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    for (const [room, pos] of Object.entries(probes)) {
      this.probeCam.position.copy(pos);
      this.probeCam.update(r, this.scene);
      const old = this.probes[room];
      const rt = this.pmrem.fromCubemap(this.probeRT.texture);
      this.probes[room] = rt;
      for (const m of M.probe[room]) { m.envMap = rt.texture; m.envMapIntensity = m.userData.envI ?? 1; m.needsUpdate = !old; }
      if (room === 'living') this.scene.environment = rt.texture;
      if (old) old.dispose();
    }
    hide.forEach((o, i) => (o.visible = vis[i]));
  }

  // for scenes whose backdrop the corner-shading pass can't see
  ao() { if (this.gtao) this.gtao.enabled = this.q.ao && !this.scene.userData.noAO; }
  grade(no) { ageFor(no); const g = GRADES[no] || GRADES[1], u = this.film.uniforms; u.tintLo.value.set(...g.lo); u.tintHi.value.set(...g.hi); u.sat.value = g.sat; u.contrast.value = g.con; }
  // how far the picture slid since the last frame, for motion blur (a cut is not a pan)
  panVelocity() {
    const c = this.camera, p = this._pf || (this._pf = new THREE.Vector3()), v = this.film.uniforms.vel.value, n = this._nf || (this._nf = new THREE.Vector3()); n.copy(p).project(c); const back = this._pw && n.z < 1 && Math.abs(n.x) < 0.5 && Math.abs(n.y) < 0.5;
    v.set(back ? n.x * 0.5 : 0, back ? n.y * 0.5 : 0); const l = v.length(); if (l > 0.12) v.set(0, 0); else if (l > 0.035) v.multiplyScalar(0.035 / l); v.multiplyScalar(0.55); this._pw = true;
    p.set(0, 0, -1).applyQuaternion(c.quaternion).multiplyScalar(40).add(c.position);
  }
  dropProbes(M) { for (const [room, rt] of Object.entries(this.probes || {})) { for (const m of M.probe[room] || []) m.envMap = null; rt.dispose(); } this.probes = {}; }

  render(dt, t) {
    this.frame++;
    const u = this.film.uniforms;
    u.time.value = t;
    this.camera.updateMatrixWorld(); this.scene.updateMatrixWorld(); this.scene.matrixWorldAutoUpdate = false; this.cull.begin(this.scene, this.camera); // everything is where it will be: no need to work it out again for every pass
    if (this.preRender) this.preRender(this.q); this.ao();
    if (this.q.lite) { this.renderLite(u); this.cull.end(); this.scene.matrixWorldAutoUpdate = true; return; }
    this.panVelocity();
    // the scene must always be drawn into the multisampled buffer; left alone, the composer swaps the two every frame
    this.composer.readBuffer = this.composer.renderTarget2; this.composer.writeBuffer = this.composer.renderTarget1; this.composer.render(dt); this.cull.end(); this.scene.matrixWorldAutoUpdate = true;
  }
  // No post chain: fades, flashes and glitches become a DOM overlay and a CSS nudge.
  renderLite(u) {
    this.lite.sync(this.scene);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
    const o = this.liteOverlay, flash = u.flash.value, fade = u.fade.value;
    if (o) {
      const css = fade > 0.004 ? `rgba(0,0,0,${fade.toFixed(3)})` : flash > 0.004 ? `rgba(255,250,242,${flash.toFixed(3)})` : 'transparent';
      if (css !== this._ov) { this._ov = css; o.style.backgroundColor = css; }
    }
    const g = u.glitch.value;
    const tf = g > 0.08 && this.frame % 2 ? `translate(${((Math.random() - 0.5) * 26 * g).toFixed(1)}px,0)` : '';
    if (tf !== this._tf) { this._tf = tf; this.renderer.domElement.style.transform = tf; }
  }
}
