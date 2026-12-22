// First-person controller: smoothed look, weighty movement, head bob, footsteps, circle-vs-box collision,
// and a hand-held torch that lags slightly behind the view.
import * as THREE from 'three';
import { areaAt } from '../world/house.js';

const EYE = 1.62, R = 0.27;

export class Player {
  constructor(camera, colliders) {
    this.cam = camera;
    this.colliders = colliders;
    this.pos = new THREE.Vector3(-2, 0, 0.45);
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;           // smoothed
    this.tYaw = 0; this.tPitch = 0;         // targets from mouse
    this.keys = {};
    this.enabled = false;
    this.bob = 0; this.bobAmt = 0; this.lastStepPhase = 0;
    this.sens = +(localStorage.getItem('fr_sens') ?? 1);
    this.onStep = () => {};
    this.torch = { on: false, has: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), yaw: 0, pitch: 0 };
    this.shake = 0; this.shakeT = 0;
    this.extraRoll = 0;
    this.eye = EYE; this.crouch = 0;
    this.fwd = new THREE.Vector3();
    this.noclip = false; this.speedK = 1; this.lift = 0; // dev panel
    this.groundAt = null; this.gy = 0; // set by levels whose floor isn't flat
    addEventListener('keydown', (e) => { this.keys[e.code] = true; });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
  }

  look(dx, dy) {
    if (!this.enabled) return;
    const s = 0.0022 * this.sens * (1 - 0.45 * (this.aimK || 0));
    this.tYaw -= dx * s;
    this.tPitch = Math.max(-1.45, Math.min(1.45, this.tPitch - dy * s));
  }
  setView(yaw, pitch) { this.yaw = this.tYaw = yaw; this.pitch = this.tPitch = pitch; }

  collide(p) {
    if (this.noclip) return;
    for (let it = 0; it < 3; it++) {
      for (const b of this.colliders) {
        if (b.off) continue;
        const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 < R * R) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; p.x += dx * k; p.z += dz * k; }
          else {
            const l = p.x - b.x0, r = b.x1 - p.x, n = p.z - b.z0, s = b.z1 - p.z, m = Math.min(l, r, n, s);
            if (m === l) p.x = b.x0 - R; else if (m === r) p.x = b.x1 + R; else if (m === n) p.z = b.z0 - R; else p.z = b.z1 + R;
          }
        }
      }
    }
  }

  surface() {
    const x = this.pos.x, z = this.pos.z;
    if (Math.abs(x + 2) < 1.7 && Math.abs(z + 0.15) < 1.25) return 'carpet';
    if (Math.abs(x - 6.5) < 1.6 && Math.abs(z + 4) < 1.15) return 'carpet';
    if (Math.abs(x - 4.75) < 0.47 && Math.abs(z - 2.25) < 1.45) return 'carpet';
    return areaAt(x, z) === 'living' ? 'carpet' : 'wood';
  }

  update(dt, t) {
    const k = this.keys;
    const lookK = 1 - Math.exp(-dt * 22);
    this.yaw += (this.tYaw - this.yaw) * lookK;
    this.pitch += (this.tPitch - this.pitch) * lookK;
    let mx = 0, mz = 0;
    if (this.enabled) {
      if (k.KeyW || k.ArrowUp) mz -= 1;
      if (k.KeyS || k.ArrowDown) mz += 1;
      if (k.KeyA) mx -= 1;
      if (k.KeyD) mx += 1;
      // arrow keys turn the view (works even when the mouse can't be captured)
      const turn = (k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0);
      if (turn) this.tYaw += turn * 1.75 * dt;
    }
    const run = this.enabled && (k.ShiftLeft || k.ShiftRight);
    const crouch = this.enabled && !this.noclip && (k.ControlLeft || k.KeyC);
    if (this.noclip) { if (this.enabled) this.lift = Math.max(-1.2, Math.min(20, this.lift + ((k.Space ? 1 : 0) - (k.KeyC || k.ControlLeft ? 1 : 0)) * 3 * this.speedK * dt)); } else if (this.lift) { this.lift *= Math.max(0, 1 - dt * 8); if (Math.abs(this.lift) < 0.005) this.lift = 0; }
    this.crouch += ((crouch ? 1 : 0) - this.crouch) * Math.min(1, dt * 8);
    const speed = (run ? 3.3 : 1.85) * (1 - this.crouch * 0.5) * this.speedK;
    const len = Math.hypot(mx, mz) || 1;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = (mx * cos + mz * sin) / len, wz = (-mx * sin + mz * cos) / len;
    const acc = mx || mz ? 10 : 8;
    this.vel.x += (wx * speed - this.vel.x) * Math.min(1, dt * acc);
    this.vel.z += (wz * speed - this.vel.z) * Math.min(1, dt * acc);
    const np = this.pos.clone().addScaledVector(this.vel, dt);
    this.collide(np);
    const moved = Math.hypot(np.x - this.pos.x, np.z - this.pos.z);
    this.pos.copy(np);
    const sp = moved / Math.max(dt, 1e-4);
    this.bobAmt += ((sp > 0.3 ? Math.min(1, sp / 3) : 0) - this.bobAmt) * Math.min(1, dt * 6);
    this.bob += moved * (run ? 3.6 : 4.2);
    const phase = Math.floor(this.bob / Math.PI);
    if (phase !== this.lastStepPhase && sp > 0.4) { this.lastStepPhase = phase; this.onStep(this.surface(), run); }
    // breathing + bob
    const breathe = Math.sin(t * 1.3) * 0.006;
    const by = Math.abs(Math.sin(this.bob)) * 0.045 * this.bobAmt;
    const bx = Math.cos(this.bob) * 0.025 * this.bobAmt;
    this.shakeT += dt;
    const sh = this.shake * (Math.sin(this.shakeT * 37) * 0.6 + Math.sin(this.shakeT * 23 + 1) * 0.4);
    this.shake = Math.max(0, this.shake - dt * 1.5);
    const eye = EYE - this.crouch * 0.55;
    const c = this.cam;
    const gt = this.groundAt ? this.groundAt(this.pos.x, this.pos.z) : 0; this.gy += (gt - this.gy) * Math.min(1, dt * 9);
    c.position.set(this.pos.x + cos * bx, this.gy + this.lift + eye + by + breathe + sh * 0.02, this.pos.z - sin * bx);
    c.rotation.set(0, 0, 0);
    c.rotation.order = 'YXZ';
    c.rotation.y = this.yaw + sh * 0.01;
    c.rotation.x = this.pitch + by * 0.15 + sh * 0.012;
    c.rotation.z = Math.cos(this.bob) * 0.006 * this.bobAmt + this.extraRoll + sh * 0.01;
    this.fwd.set(0, 0, -1).applyEuler(c.rotation);
    // torch follows with lag + sway
    const T = this.torch, tk = 1 - Math.exp(-dt * 9);
    T.yaw += (this.yaw - T.yaw) * tk;
    T.pitch += (this.pitch - T.pitch) * tk;
    const sway = Math.sin(t * 0.9) * 0.012 + Math.sin(this.bob) * 0.02 * this.bobAmt;
    const e = new THREE.Euler(T.pitch + sway * 0.5 - 0.02, T.yaw + sway, 0, 'YXZ');
    T.dir.set(0, 0, -1).applyEuler(e);
    const right = new THREE.Vector3(1, 0, 0).applyEuler(c.rotation);
    T.pos.copy(c.position).addScaledVector(right, T.side < 0 ? -0.2 : 0.2).add(new THREE.Vector3(0, -0.2, 0)).addScaledVector(this.fwd, 0.15);
  }
}
