// Renderer + post-processing chain with quality presets, and a room-probe environment capture (cheap bounce light).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { FilmShader } from './shaders.js';
import { setAnisotropy } from './textures.js';

export const QUALITY = {
  low: { ratio: 0.75, ao: false, shadowRes: 512, bloom: true, shafts: false, mirror: 256, label: 'LOW' },
  medium: { ratio: 1.0, ao: false, shadowRes: 1024, bloom: true, shafts: true, mirror: 384, label: 'MEDIUM' },
  high: { ratio: 1.25, ao: true, shadowRes: 2048, bloom: true, shafts: true, mirror: 512, label: 'HIGH' },
  ultra: { ratio: 2.0, ao: true, shadowRes: 2048, bloom: true, shafts: true, mirror: 768, label: 'ULTRA' },
};

export class Gfx {
  constructor(container) {
    RectAreaLightUniformsLib.init();
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    setAnisotropy(Math.min(8, r.capabilities.getMaxAnisotropy()));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 120);
    this.frame = 0;
    this.qualityName = localStorage.getItem('fr_quality') || 'high';
    this.q = QUALITY[this.qualityName] || QUALITY.high;
    this.buildComposer();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  buildComposer() {
    const r = this.renderer, w = innerWidth, h = innerHeight;
    const c = (this.composer = new EffectComposer(r));
    this.renderPass = new RenderPass(this.scene, this.camera);
    c.addPass(this.renderPass);

    this.gtao = new GTAOPass(this.scene, this.camera, w, h);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.gtao.blendIntensity = 0.85;
    this.gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    c.addPass(this.gtao);

    this.bokeh = new BokehPass(this.scene, this.camera, { focus: 2.0, aperture: 0.004, maxblur: 0.008 });
    this.bokeh.enabled = false;
    c.addPass(this.bokeh);

    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.55, 0.55, 0.82);
    c.addPass(this.bloom);

    c.addPass(new OutputPass());
    this.fxaa = new ShaderPass(FXAAShader);
    c.addPass(this.fxaa);
    this.film = new ShaderPass(FilmShader);
    c.addPass(this.film);
    this.applyQuality();
  }

  setQuality(name) {
    this.qualityName = name;
    this.q = QUALITY[name];
    localStorage.setItem('fr_quality', name);
    this.applyQuality();
    this.resize();
    if (this.onQuality) this.onQuality(this.q);
  }

  applyQuality() {
    this.gtao.enabled = this.q.ao;
    this.bloom.enabled = this.q.bloom;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    // ratio is in CSS pixels; never exceed the display's real density
    this.pixelRatio = Math.max(0.5, Math.min(this.q.ratio, window.devicePixelRatio || 1, 2));
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pw = w * this.pixelRatio, ph = h * this.pixelRatio;
    this.fxaa.material.uniforms.resolution.value.set(1 / pw, 1 / ph);
    this.film.uniforms.res.value.set(pw, ph);
    if (this.gtao) this.gtao.setSize(pw, ph);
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

  render(dt, t) {
    this.frame++;
    const u = this.film.uniforms;
    u.time.value = t;
    this.composer.render(dt);
  }
}
