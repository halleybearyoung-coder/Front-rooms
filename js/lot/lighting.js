// Lights for the lot. As in the house, the number of lights never changes while playing; they are only dimmed.
import * as THREE from 'three';
import { flashlightCookie } from '../gfx/textures.js';
import { POOL, LAMP_H } from './lot.js';

const SODIUM = 0xff9a3c;
export class LotLighting {
  constructor(ctx, P) {
    const { scene, quality } = ctx; this.scene = scene; this.P = P; this.shadowLights = [];
    this.moon = new THREE.DirectionalLight(0x8fa6d4, 1.5); this.moon.position.set(-18, 30, 14); scene.add(this.moon, this.moon.target);
    this.hemi = new THREE.HemisphereLight(0x50648c, 0x201c18, 1.65); scene.add(this.hemi);
    this.bolt = 0; // lightning 0..1
    this.blackout = false; this.power = 0;
    this.lamps = P.lamps.map((l, i) => {
      const s = new THREE.SpotLight(SODIUM, 0, 17, Math.atan((POOL * 1.18) / LAMP_H), 0.55, 1.35);
      s.position.set(l.x, l.y, l.z); s.target.position.set(l.x, 0, l.z); s.castShadow = true;
      s.shadow.mapSize.set(Math.min(1024, quality.shadowRes), Math.min(1024, quality.shadowRes)); s.shadow.camera.near = 0.4; s.shadow.camera.far = 14; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03; s.shadow.radius = 3;
      s.shadow.autoUpdate = false; s.shadow.needsUpdate = true; this.shadowLights.push(s); scene.add(s, s.target);
      const lv = l.first ? 1 : 0;
      return { ...l, i, spot: s, level: lv, target: lv, flick: 0, trip: 0 };
    });
    this.window = new THREE.PointLight(0xffb46a, 26, 15, 1.7); this.window.position.copy(P.windowPos); scene.add(this.window);
    this.neon = new THREE.PointLight(0xff3018, 0, 15, 1.6); this.neon.position.copy(P.neonPos); scene.add(this.neon);
    this.booth = new THREE.PointLight(0xbfe0ff, 0, 7, 1.8); this.booth.position.copy(P.booth.lightPos); scene.add(this.booth);
    this.car = new THREE.PointLight(0xffa030, 0, 12, 1.6); this.car.position.set(0, 1, 0); scene.add(this.car); // fob flash, cabin light, gate beacon
    // the light behind the arrival door; later, the car's headlights
    this.key = new THREE.SpotLight(0xffe9c4, 0, 34, 0.62, 0.5, 1.5); this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.camera.near = 0.15; this.key.shadow.camera.far = 34; this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.03; this.key.shadow.autoUpdate = false; scene.add(this.key, this.key.target);
    const fl = (this.torch = new THREE.SpotLight(0xfff0d8, 0, 26, 0.46, 0.55, 1.8)); fl.castShadow = true; fl.shadow.mapSize.set(1024, 1024); fl.shadow.camera.near = 0.08; fl.shadow.camera.far = 24; fl.shadow.bias = -0.0002; fl.shadow.normalBias = 0.02; fl.map = this.cookie = flashlightCookie(); scene.add(fl, fl.target);
    this.torchPower = 62;
    this.remoteTorches = []; for (let i = 0; i < 3; i++) { const r = new THREE.SpotLight(0xfff0d8, 0, 18, 0.42, 0.6, 1.8); scene.add(r, r.target); this.remoteTorches.push(r); }
    this.neonLevel = 0;
  }
  markShadows() { for (const l of this.shadowLights) l.shadow.needsUpdate = true; }
  setLite(on) {
    for (const l of [...this.shadowLights, this.key, this.torch]) l.castShadow = !on;
    this.torch.map = on ? null : this.cookie;
    for (const l of [this.neon, this.booth, ...this.remoteTorches]) l.visible = !on;
    this.hemiBase = on ? 3.3 : 1.65; this.markShadows();
  }
  lampOn(i, on) { this.lamps[i].target = on ? 1 : 0; if (on) this.lamps[i].flick = 1; }
  // a lamp's pool is safe ground while it is properly lit
  safeLamp(p, pad = 0) { for (const l of this.lamps) if (l.level > 0.55 && Math.hypot(p.x - l.x, p.z - l.z) < POOL - 0.25 + pad) return l; return null; }

  update(dt, t) {
    this.bolt = Math.max(0, this.bolt - dt * 2.6);
    const bk = this.bolt > 0 ? this.bolt * (0.55 + 0.45 * Math.sin(t * 71)) : 0; this.boltNow = bk;
    this.hemi.intensity = (this.hemiBase ?? 1.65) + bk * 5; this.moon.intensity = 1.5 + bk * 5;
    for (const l of this.lamps) {
      if (l.trip > 0) l.trip -= dt;
      const tgt = this.blackout || l.trip > 0 ? 0 : l.target;
      l.level += (tgt - l.level) * Math.min(1, dt * (tgt > l.level ? 2.6 : 12)); l.flick = Math.max(0, l.flick - dt * 0.55);
      const stut = l.flick > 0 ? (Math.sin(t * 47 + l.i * 9) * Math.sin(t * 19.3 + l.i) > l.flick - 0.72 ? 1 : 0.12) : 1;
      const buzz = 0.965 + 0.035 * Math.sin(t * 113 + l.i) - (Math.sin(t * 0.31 + l.i * 2.4) > 0.992 ? 0.55 : 0), k = l.level * stut * buzz; l.k = k;
      l.spot.intensity = 210 * k; l.bulbMat.color.setRGB(9 * k + 0.02, 5 * k + 0.015, 1.9 * k + 0.01); l.beamMat.uniforms.strength.value = 0.17 * k; l.beamMat.uniforms.time.value = t; l.beam.visible = k > 0.02;
    }
    const nk = this.neonLevel * (Math.sin(t * 2.3) > 0.96 || Math.sin(t * 41) > 0.985 ? 0.25 : 1); this.neon.intensity = 26 * nk; this.neonNow = nk;
    this.window.intensity = 26 * (Math.sin(t * 0.7) > 0.995 ? 0.35 : 1) * (this.windowLevel ?? 1);
    this.booth.intensity = (this.boothLevel ?? 0) * 7 * (Math.sin(t * 37) > 0.97 ? 0.4 : 1); this.P.booth.cam.color.setRGB(0.04, 0.05, 0.04).multiplyScalar(1 + (this.boothLevel ?? 0) * (Math.sin(t * 71) * Math.sin(t * 13) > 0.8 ? 11 : 17));
  }
}
