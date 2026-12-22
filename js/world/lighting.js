// Every light in the house, their flicker behaviour, and the power / master-switch states.
// The number of lights never changes at runtime (avoids shader recompiles); lights are dimmed instead.
import * as THREE from 'three';
import { flashlightCookie } from '../gfx/textures.js';
import { H } from './house.js';

export const MOON_DIR = new THREE.Vector3(0.28, -0.52, -0.8).normalize();

export class Lighting {
  constructor(ctx, P) {
    const { scene, M, quality } = ctx;
    this.scene = scene; this.M = M; this.P = P;
    this.power = 0;      // 0 = only the separate circuit (lamp, TV) works; 1 = mains restored
    this.master = true;  // the ALL switch by the front door
    this.lampOn = true;
    this.flick = 0;      // global brown-out flicker amount (scares)
    this.levels = { fan: 0, pendant: 0, chand: 0, closet: 0, lamp: 1 };
    this.targets = { fan: 0, pendant: 0, chand: 0, closet: 0, lamp: 1 };
    this.shadowLights = [];

    // moon
    const moon = (this.moon = new THREE.DirectionalLight(0x8fa6dd, 3.2));
    const c = new THREE.Vector3(-1.5, 0, 0.5);
    moon.position.copy(c).addScaledVector(MOON_DIR, -30);
    moon.target.position.copy(c);
    scene.add(moon, moon.target);
    moon.castShadow = true;
    const sc = moon.shadow.camera;
    sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 5; sc.far = 60;
    moon.shadow.mapSize.set(quality.shadowRes, quality.shadowRes);
    moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.025;
    this.static(moon);

    this.hemi = new THREE.HemisphereLight(0x2e3a55, 0x17110c, 0.35);
    scene.add(this.hemi);

    // street lamp (down-facing cone so it never reaches inside)
    const st = (this.street = new THREE.SpotLight(0xffa25a, 90, 16, 0.85, 0.6, 1.6));
    st.position.set(-3.5, 4.55, 10.95); st.target.position.set(-3.5, 0, 11.6);
    scene.add(st, st.target);

    // floor lamp: shadowed (the shade throws light pools up and down) + a soft fill for the glowing shade
    this.lamp = this.point(0xffae63, 5.5, 9, P.lamp.pos, 1024);
    this.lamp.shadow.normalBias = 0.0; this.lamp.shadow.bias = -0.004;
    this.lampFill = new THREE.PointLight(0xffa458, 1.6, 6, 2);
    this.lampFill.position.copy(P.lamp.pos).add(new THREE.Vector3(0, 0.05, 0));
    scene.add(this.lampFill);

    // fireplace embers
    this.fire = this.point(0xff6a1e, 2.6, 8, P.fire.lightPos, 512);
    this.fire.position.x += 0.25;

    // CRT glow
    this.tv = new THREE.RectAreaLight(0x9ab8ff, 2.5, 0.62, 0.47);
    this.tv.position.copy(P.tv.pos);
    this.tv.lookAt(P.tv.pos.x, P.tv.pos.y - 0.1, P.tv.pos.z + 3);
    scene.add(this.tv);
    this.tvLevel = 1; this.tvColor = new THREE.Color(0x9ab8ff);

    // mains fixtures (dark until power returns)
    this.fan = this.point(0xffc993, 0, 12, P.fan.pos, 512);
    this.pendant = this.point(0xffc386, 0, 10, P.pendant.pos, 512);
    this.chand = this.point(0xffb877, 0, 11, P.dining.lightPos, 512);
    { const g = P.pendant.glass, m = g.material, c = (g.material = m.clone()); for (const k of ['onBeforeCompile', 'customProgramCacheKey']) if (Object.prototype.hasOwnProperty.call(m, k)) c[k] = m[k]; } // the two of them can be on or off separately
    this.closet = new THREE.PointLight(0xffd7a0, 0, 2.6, 2);
    this.closet.position.copy(P.closet.bulbPos);
    scene.add(this.closet);

    // the kitchen: cold light under a nailed-shut door
    this.kitchen = new THREE.PointLight(0xbcd6ff, 0.22, 2.0, 2);
    this.kitchen.position.copy(P.kitchen.pos);
    scene.add(this.kitchen);

    // torch
    const fl = (this.torch = new THREE.SpotLight(0xfff0d8, 0, 20, 0.46, 0.55, 2));
    fl.castShadow = true;
    fl.shadow.mapSize.set(1024, 1024);
    fl.shadow.camera.near = 0.08; fl.shadow.camera.far = 20;
    fl.shadow.bias = -0.0002; fl.shadow.normalBias = 0.02;
    fl.map = this.cookie = flashlightCookie();
    scene.add(fl, fl.target);

    // remote players' torches (pre-allocated)
    this.remoteTorches = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.SpotLight(0xfff0d8, 0, 14, 0.42, 0.6, 2);
      scene.add(r, r.target); this.remoteTorches.push(r);
    }
    this.markShadows();
  }

  point(color, intensity, dist, pos, res) {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.copy(pos);
    l.castShadow = true;
    l.shadow.mapSize.set(res, res);
    l.shadow.camera.near = 0.05; l.shadow.bias = -0.002; l.shadow.normalBias = 0.03; l.shadow.radius = 3;
    this.scene.add(l);
    this.static(l);
    return l;
  }
  static(l) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; this.shadowLights.push(l); }
  markShadows() { for (const l of this.shadowLights) l.shadow.needsUpdate = true; }

  // Chromebook mode: only the moon keeps a (static, hard-edged) shadow; small fill lights go away entirely.
  setLite(on, q) {
    for (const l of this.shadowLights) if (l !== this.moon) l.castShadow = !on;
    this.torch.castShadow = !on; this.torch.map = on ? null : this.cookie;
    for (const l of [this.street, this.lampFill, this.tv, this.closet, this.kitchen, ...this.remoteTorches]) l.visible = !on;
    this.hemi.intensity = on ? 1.5 : 0.35;
    const ms = this.moon.shadow;
    if (ms.mapSize.x !== q.shadowRes) { ms.mapSize.set(q.shadowRes, q.shadowRes); if (ms.map) { ms.map.dispose(); ms.map = null; } }
    this.markShadows();
  }

  setPower(p) { this.power = p; this.refresh(); }
  setMaster(on) { this.master = on; this.refresh(); }
  refresh() {
    const on = this.master ? 1 : 0;
    this.targets.fan = this.power * on;
    this.targets.pendant = this.power * on;
    this.targets.chand = this.power * on;
    this.targets.closet = this.power * on;
    this.targets.lamp = (this.lampOn ? 1 : 0) * on;
  }
  snap() { Object.assign(this.levels, this.targets); }

  // how lit the house is right now (0..1), used for glow paint charge/visibility
  get houseLight() {
    const L = this.levels;
    return Math.min(1, L.fan * 0.5 + L.pendant * 0.25 + L.chand * 0.35 + L.lamp * 0.3);
  }

  update(dt, t) {
    const P = this.P, M = this.M;
    // ease levels toward targets (bulbs warm up, die quickly)
    for (const k of Object.keys(this.levels)) {
      const a = this.targets[k] > this.levels[k] ? 3.5 : 9;
      this.levels[k] += (this.targets[k] - this.levels[k]) * Math.min(1, dt * a);
    }
    const L = this.levels;
    const fl = this.flick;
    const jitter = (seed, amt) => (fl > 0 ? 1 - amt * fl * (Math.sin(t * 61 + seed) > 0.4 ? 1 : 0) * (Math.sin(t * 13.7 + seed * 3) > -0.2 ? 1 : 0.3) : 1);
    // floor lamp: an occasional brown-out stutter even when calm
    const lampSt = Math.sin(t * 0.37) > 0.995 ? (Math.random() < 0.5 ? 0.25 : 1) : 1;
    const lampK = L.lamp * lampSt * jitter(1, 1);
    this.lamp.intensity = 5.5 * lampK;
    this.lampFill.intensity = 2.2 * lampK;
    M.lampshade.emissiveIntensity = 0.9 * lampK;
    P.lamp.bulb.material = lampK > 0.05 ? M.bulb : M.bulbOff;
    // fire
    const f = 0.75 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1) + 0.12 * Math.sin(t * 17.1);
    this.fire.intensity = 2.6 * f * (this.fireLevel ?? 1);
    const em = P.fire.ember.userData.shader;
    if (em) em.uniforms.time.value = t;
    P.fire.ember.emissiveIntensity = (0.8 + 0.2 * f) * (this.fireLevel ?? 1);
    // mains fixtures
    const fanK = L.fan * jitter(2, 0.9), penK = L.pendant * jitter(3, 0.9), chK = L.chand * jitter(4, 0.9);
    this.fan.intensity = this.fanAt ?? 16 * fanK; // (borrowed as the cutscene light when the house has none of its own)
    this.pendant.intensity = 9 * penK;
    this.chand.intensity = 12 * chK;
    this.closet.intensity = 1.2 * L.closet;
    M.fixtureGlass.emissiveIntensity = 1.4 * fanK; P.pendant.glass.material.emissiveIntensity = 1.4 * penK;
    P.fan.bulb.material = fanK > 0.05 ? M.bulb : M.bulbOff;
    P.pendant.bulb.material = penK > 0.05 ? M.bulb : M.bulbOff;
    P.closet.bulb.material = L.closet > 0.05 ? M.bulb : M.bulbOff;
    for (const b of P.dining.bulbs) b.material = chK > 0.05 ? M.bulb : M.bulbOff;
    // kitchen light under the door buzzes
    const kz = this.kitchenOff ? 0 : Math.sin(t * 50) > 0.97 || Math.sin(t * 0.9) > 0.98 ? 0.2 : 1;
    this.kitchen.intensity = 0.22 * kz;
    P.kitchen.gapMat.color.setRGB(1.6 * kz, 2.2 * kz, 2.6 * kz);
    P.kitchen.spillMat.opacity = kz;
    // CRT
    this.tv.intensity = 2.6 * this.tvLevel;
    this.tv.color.copy(this.tvColor);
  }
}
