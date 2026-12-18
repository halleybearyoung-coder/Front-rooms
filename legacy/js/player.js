// First-person controller: mouse look, WASD, head-bob, footsteps, circle-vs-AABB collision, torch.
import * as THREE from 'three';

export class Player {
  constructor(camera, dom, audio) {
    this.camera = camera;
    this.dom = dom;
    this.audio = audio;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.radius = 0.27;
    this.eye = 1.62;
    this.sens = 1;
    this.keys = new Set();
    this.enabled = false;
    this.freeLook = false; // debug: input without pointer lock
    this.bobT = 0; this.bobAmp = 0; this.lastStepSign = 1;
    this.moving = false;
    camera.rotation.order = 'YXZ';

    // torch
    this.hasFlash = false;
    this.flashOn = false;
    this.flashFlicker = 0;
    const fl = (this.flash = new THREE.SpotLight(0xfff0d0, 0, 24, 0.5, 0.5, 1.6));
    fl.castShadow = true;
    fl.shadow.mapSize.set(1024, 1024);
    fl.shadow.bias = -0.0015;
    fl.shadow.camera.near = 0.15;
    fl.shadow.camera.far = 24;
    fl.position.set(0.16, -0.16, 0.05);
    this.flashTarget = new THREE.Object3D();
    this.flashTarget.position.set(0.0, -0.08, -3);
    fl.target = this.flashTarget;
    camera.add(fl); camera.add(this.flashTarget);
    this.flashPower = 24;

    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement !== this.dom && !this.freeLook) return;
      if (document.pointerLockElement !== this.dom && this.freeLook && !(e.buttons & 1)) return;
      const k = 0.0021 * this.sens;
      this.yaw -= e.movementX * k;
      this.pitch -= e.movementY * k;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
    });
    window.addEventListener('keydown', (e) => { if (!isTyping(e)) this.keys.add(e.code); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  spawn(x, z, yaw) {
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw; this.pitch = 0;
    this.apply(0);
  }

  setFlash(on) {
    if (!this.hasFlash) on = false;
    if (on !== this.flashOn) this.audio.click();
    this.flashOn = on;
  }

  get forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }

  update(dt, colliders) {
    const k = this.keys;
    let fz = 0, fx = 0, turn = 0;
    if (this.enabled) {
      if (k.has('KeyW') || k.has('ArrowUp')) fz += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) fz -= 1;
      if (k.has('KeyD')) fx += 1;
      if (k.has('KeyA')) fx -= 1;
      if (k.has('ArrowLeft')) turn += 1;
      if (k.has('ArrowRight')) turn -= 1;
    }
    this.yaw += turn * dt * 2.2;
    const run = this.enabled && (k.has('ShiftLeft') || k.has('ShiftRight'));
    const speed = run ? 3.7 : 2.1;
    const f = this.forward, r = new THREE.Vector3(-f.z, 0, f.x);
    const want = new THREE.Vector3().addScaledVector(f, fz).addScaledVector(r, fx);
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(speed);
    const a = 1 - Math.exp(-dt * 11);
    this.vel.lerp(want, a);
    this.pos.addScaledVector(this.vel, dt);
    this.collide(colliders);

    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.moving = sp > 0.3;
    this.bobAmp += ((this.moving ? Math.min(1, sp / 2.1) : 0) - this.bobAmp) * Math.min(1, dt * 8);
    this.bobT += dt * sp * 2.9;
    const s = Math.sin(this.bobT);
    if (this.moving && Math.sign(s) !== this.lastStepSign && s < 0) this.audio.step(run);
    this.lastStepSign = Math.sign(s) || 1;
    this.roll += ((-fx * 0.012) - this.roll) * Math.min(1, dt * 6);

    // torch flicker
    let fp = this.flashOn ? this.flashPower : 0;
    if (this.flashOn && this.flashFlicker > 0) {
      this.flashFlicker -= dt;
      fp *= Math.random() < 0.5 ? 0.05 : 0.7;
    }
    this.flash.intensity = fp;
    this.apply(dt);
  }

  apply() {
    const s = Math.sin(this.bobT);
    const bobY = Math.abs(s) * 0.045 * this.bobAmp;
    const bobX = Math.cos(this.bobT) * 0.025 * this.bobAmp;
    const r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.camera.position.set(this.pos.x + r.x * bobX, this.eye + bobY - 0.02 * this.bobAmp, this.pos.z + r.z * bobX);
    this.camera.rotation.set(this.pitch, this.yaw, this.roll + Math.cos(this.bobT) * 0.004 * this.bobAmp);
  }

  collide(colliders) {
    const R = this.radius, p = this.pos;
    for (let it = 0; it < 3; it++) {
      for (const c of colliders) {
        if (!c.enabled) continue;
        const cx = Math.max(c.minX, Math.min(p.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= R * R) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2), push = R - d;
          p.x += (dx / d) * push; p.z += (dz / d) * push;
        } else {
          const l = p.x - c.minX, rr = c.maxX - p.x, t = p.z - c.minZ, b = c.maxZ - p.z;
          const m = Math.min(l, rr, t, b);
          if (m === l) p.x = c.minX - R; else if (m === rr) p.x = c.maxX + R; else if (m === t) p.z = c.minZ - R; else p.z = c.maxZ + R;
        }
      }
    }
  }
}

export function isTyping(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
}
