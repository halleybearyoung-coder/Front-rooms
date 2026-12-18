// Renderer + post-processing (bloom, then a VHS/camcorder pass with grain, aberration, tracking noise).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { setMaxAnisotropy } from './textures.js';

const VHSShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    resolution: { value: new THREE.Vector2(1, 1) },
    amount: { value: 1 },
    glitch: { value: 0 },
    flash: { value: 0 },
    flashColor: { value: new THREE.Color(1, 1, 1) },
    darkness: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time, amount, glitch, flash, darkness;
    uniform vec2 resolution;
    uniform vec3 flashColor;
    varying vec2 vUv;
    float rand(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      vec2 cc = uv - 0.5;
      float r2 = dot(cc, cc);
      // camcorder lens barrel
      uv = 0.5 + cc * (1.0 + 0.06 * amount * r2);
      // line jitter + tracking wobble
      float line = floor(uv.y * 270.0);
      float jit = (rand(vec2(line, floor(time * 24.0))) - 0.5);
      uv.x += jit * (0.0009 * amount + 0.02 * glitch);
      float band = fract(uv.y * 0.6 - time * 0.045);
      float bandMask = smoothstep(0.0, 0.015, band) * (1.0 - smoothstep(0.015, 0.05, band));
      uv.x += bandMask * 0.004 * amount * (0.5 + glitch * 4.0);
      // glitch block tears
      if (glitch > 0.0) {
        float blk = rand(vec2(floor(uv.y * 18.0), floor(time * 15.0)));
        if (blk < glitch * 0.35) uv.x += (rand(vec2(blk, time)) - 0.5) * 0.12 * glitch;
      }
      float ab = (0.0012 + 0.004 * r2) * amount + glitch * 0.01;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + vec2(ab, 0.0)).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - vec2(ab, 0.0)).b;
      // chroma bleed / softness
      vec3 blur = texture2D(tDiffuse, uv + vec2(0.003, 0.0)).rgb * 0.5 + texture2D(tDiffuse, uv - vec2(0.003, 0.0)).rgb * 0.5;
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 chroma = blur - dot(blur, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(luma) + chroma, 0.45 * amount);
      // grain
      float n = rand(uv * resolution + fract(time * 7.13) * 100.0);
      col += (n - 0.5) * (0.075 * amount + glitch * 0.25);
      col += bandMask * 0.06 * amount * (n - 0.3);
      // scanlines
      col *= 1.0 - 0.06 * amount * (0.5 + 0.5 * sin(vUv.y * resolution.y * 1.7));
      // warm, slightly sick grade
      col = mix(col, col * vec3(1.06, 1.0, 0.82), 0.6);
      col = pow(max(col, 0.0), vec3(1.02));
      // vignette
      float v = smoothstep(0.95, 0.25, length(cc * vec2(1.0, 1.15)));
      col *= mix(1.0, v, 0.85);
      col *= 1.0 - darkness;
      col = mix(col, flashColor, flash);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec3(0.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class Engine {
  constructor(container) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    r.setSize(window.innerWidth, window.innerHeight);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    setMaxAnisotropy(Math.min(8, r.capabilities.getMaxAnisotropy()));

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 80);
    this.scene.add(this.camera);

    this.composer = new EffectComposer(r);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.65, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.vhs = new ShaderPass(VHSShader);
    this.composer.addPass(this.vhs);

    this.quality = 'high';
    this.flash = 0;
    this.glitch = 0;
    this.time = 0;
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  setQuality(high) {
    this.quality = high ? 'high' : 'low';
    this.renderer.setPixelRatio(high ? Math.min(window.devicePixelRatio, 1.5) : Math.min(window.devicePixelRatio, 1) * 0.75);
    this.renderer.shadowMap.enabled = high;
    this.bloom.enabled = high;
    this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    this.vhs.uniforms.resolution.value.set(w * pr, h * pr);
  }

  flashScreen(strength = 1, color = 0xffffff) {
    this.flash = Math.max(this.flash, strength);
    this.vhs.uniforms.flashColor.value.set(color);
  }

  render(dt) {
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.glitch = Math.max(0, this.glitch - dt * 1.5);
    const u = this.vhs.uniforms;
    u.time.value = this.time;
    u.flash.value = this.flash;
    u.glitch.value = this.glitch;
    this.composer.render(dt);
  }
}
