// The Watchers' behaviour.
//  · They stand still. They only ever turn to face you while you aren't looking.
//  · Hold your gaze on one for STARE seconds and it wakes, and it hunts whoever looked.
//  · They pass through cars, but they can't enter the pool of a working lamp. Wait there and they give up.
// Each client simulates the Watcher it woke; in co-op its position is broadcast so everyone sees the chase.
import * as THREE from 'three';
import { WatcherModel } from '../lot/watcher.js';
import { POOL } from '../lot/lot.js';
import { Habit } from './habit.js';

export const STARE = 2.0;
const SEE = 21, KILL = 0.95, SPEED = 4.45, EYE_H = 2.15;

// does the segment a→b pass through any box {x0,x1,z0,z1,h}?
export function blocked(a, b, boxes) {
  const d = [b.x - a.x, b.y - a.y, b.z - a.z], o = [a.x, a.y, a.z];
  for (const k of boxes) {
    const lo = [k.x0, 0, k.z0], hi = [k.x1, k.h, k.z1]; let t0 = 0, t1 = 1;
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) t0 = 2; continue; }
      let u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i]; if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    }
    if (t0 <= t1) return true;
  }
  return false;
}

export class Watchers {
  constructor(level) {
    this.lv = level; this.g = level.g; this.L = level.L; this.boxes = level.W.ctx.occluders;
    this.list = []; this.stare = 0; this.v = new THREE.Vector3(); this.inv = new THREE.Quaternion(); this.enabled = false; this.habit = new Habit();
  }
  // homes: [x, z] for every Watcher that should exist right now. Existing ones keep their index.
  place(homes) {
    homes.forEach(([x, z], i) => {
      let w = this.list[i];
      if (!w) {
        const model = new WatcherModel(!!this.g.gfx.q.lite); this.lv.scene.add(model.root);
        w = { i, model, home: new THREE.Vector3(), pos: new THREE.Vector3(), state: 'still', stare: 0, t: 0, cool: 0, wake: 0, dis: 0, remote: null, seen: false }; this.list.push(w);
      }
      w.home.set(x, 0, z); w.first = [x, z]; if (w.state === 'still' || w.state === 'gone') { w.pos.copy(w.home); w.state = 'still'; w.dis = 0; }
      w.model.root.visible = true;
    });
    this.reset();
  }
  reset() { for (const w of this.list) { w.state = 'still'; w.home.set(w.first[0], 0, w.first[1]); w.pos.copy(w.home); w.stare = 0; w.wake = 0; w.dis = 0; w.cool = 2.5; w.remote = null; w.cut = null; this.face(w); this.draw(w, 0); } this.stare = 0; }
  face(w) { const p = this.g.player.pos; w.rot = Math.atan2(p.x - w.pos.x, p.z - w.pos.z); }
  get hunting() { return this.list.find((w) => w.state === 'wake' || w.state === 'chase' || w.state === 'held') || null; }

  // Where a Watcher sits in the view: how far off-centre, and whether anything is in the way.
  look(w, cam) {
    const v = this.v.set(w.pos.x, 1.45, w.pos.z).sub(cam.position), dist = v.length(); v.applyQuaternion(this.inv);
    if (v.z > -0.2) return { dist, on: false, centred: false };
    const x = Math.abs(v.x / v.z), y = Math.abs(v.y / v.z);
    const on = x < 1.35 && y < 1.2, centred = x < 0.5 / dist + 0.075 && y < 1.15 / dist + 0.075;
    return { dist, on, centred, clear: on && dist < SEE + 4 && !blocked(cam.position, { x: w.pos.x, y: EYE_H, z: w.pos.z }, this.boxes) };
  }

  wakeUp(w, why) {
    if (w.state !== 'still') return;
    w.state = 'wake'; w.t = 0; w.stare = STARE; this.lv.onWoken(w, why);
  }

  update(dt, t, live) {
    const frozen = this.g.frozen, god = this.g.cheat.god; if (frozen) live = false;
    const g = this.g, p = g.player.pos, cam = g.gfx.camera; cam.updateMatrixWorld(); this.inv.copy(cam.quaternion).invert();
    const canLook = live && g.player.enabled && !this.lv.focus; let worst = 0;
    for (const w of this.list) {
      const s = this.look(w, cam); w.cool = Math.max(0, w.cool - dt); w.t += dt;
      if (w.remote && w.state === 'still') { w.state = 'remote'; w.t = 0; }
      if (w.state === 'still') {
        w.wake = Math.max(0, w.wake - dt * 2); w.dis = Math.max(0, w.dis - dt * 0.8);
        if (!s.on && !frozen) this.face(w); // never while you could see it happen
        const staring = canLook && s.centred && s.clear && s.dist < SEE && w.dis < 0.4 && w.cool <= 0;
        w.stare = staring ? w.stare + dt : Math.max(0, w.stare - dt * 1.4);
        if (canLook && s.clear && s.dist < SEE && !w.seen && s.centred) { w.seen = true; this.lv.onSeen(w); }
        if (live && w.stare >= STARE) this.wakeUp(w, 'stare');
        else if (live && w.cool <= 0 && Math.hypot(p.x - w.pos.x, p.z - w.pos.z) < 1.05) this.wakeUp(w, 'touch');
        worst = Math.max(worst, w.stare / STARE);
      } else if (!live && w.state !== 'remote') { /* frozen while a cutscene or item close-up is open */ }
      else if (w.state === 'wake') { // the moment before: it lifts its arms
        this.face(w); w.wake = Math.min(1, w.t / 0.7); if (w.t > 0.85) { w.state = 'chase'; w.t = 0; }
      } else if (w.state === 'chase' || w.state === 'held') {
        this.face(w); w.wake = 1; worst = 1;
        const lamp = this.L.safeLamp(p), dx = p.x - w.pos.x, dz = p.z - w.pos.z, d = Math.hypot(dx, dz), sp = SPEED * Math.min(1, 0.45 + w.t * 0.9) * dt;
        if (d > 1e-3) { w.pos.x += (dx / d) * Math.min(sp, d); w.pos.z += (dz / d) * Math.min(sp, d); }
        // light is a wall: slide along the edge of every lit pool
        for (const l of this.L.lamps) if (l.level > 0.55) { const ex = w.pos.x - l.x, ez = w.pos.z - l.z, e = Math.hypot(ex, ez), R = POOL + 0.35; if (e < R) { const k = R / Math.max(e, 1e-3); w.pos.x = l.x + ex * k; w.pos.z = l.z + ez * k; } }
        if (lamp && Math.hypot(w.pos.x - lamp.x, w.pos.z - lamp.z) < POOL + 0.7) { if (w.state === 'chase') { w.state = 'held'; w.hold = 0; this.lv.onHeld(w); } w.hold += dt; if (w.hold > 3.4) { w.state = 'gone'; w.t = 0; this.lv.onGaveUp(w); this.learn(w, lamp); } }
        else if (w.state === 'held') w.state = 'chase';
        if (!lamp && Math.hypot(p.x - w.pos.x, p.z - w.pos.z) < KILL && !god) { this.lv.die(w); return; }
      } else if (w.state === 'gone') {
        w.dis = Math.min(1, w.t / 0.9); w.wake = Math.max(0, w.wake - dt * 1.5);
        if (w.t > 3.5) { w.pos.copy(w.home); if (!this.look(w, cam).on || w.t > 12) { w.state = 'still'; w.stare = 0; w.cool = 5; this.face(w); } }
      } else if (w.state === 'remote' && !frozen) {
        if (w.remote) { const r = w.remote; w.rot = Math.atan2(r.x - w.pos.x, r.z - w.pos.z) || w.rot; w.pos.lerp(this.v.set(r.x, 0, r.z), 1 - Math.exp(-dt * 9)); w.wake = Math.min(1, w.wake + dt * 2); } else { w.state = 'gone'; w.t = 0; }
      }
      this.draw(w, t);
    }
    this.stare += (worst - this.stare) * Math.min(1, dt * 9);
  }
  // the same lamp for the third time: this one doesn't go home. It will be standing at the edge of the light
  learn(w, l) { if (!this.habit.lost(l.x, l.z)) return; const a = Math.atan2(w.pos.x - l.x, w.pos.z - l.z), k = POOL + 1.0; for (const d of [0, 0.5, -0.5, 1, -1]) { const x = l.x + Math.sin(a + d) * k, z = l.z + Math.cos(a + d) * k; if (!this.boxes.some((b) => x > b.x0 - 0.4 && x < b.x1 + 0.4 && z > b.z0 - 0.4 && z < b.z1 + 0.4)) { w.home.set(x, 0, z); return; } } }
  draw(w, t) {
    const m = w.model, cam = this.g.gfx.camera.position, dx = cam.x - w.pos.x, dz = cam.z - w.pos.z, far = Math.hypot(dx, dz), side = Math.atan2(dx, dz) - (w.rot || 0), hunting = w.state === 'chase' || w.state === 'held' || w.state === 'remote', q = Math.floor(t * 13);
    if (!hunting || q !== w.q) { w.q = q; m.root.position.copy(w.pos); m.root.rotation.y = w.rot || 0; } // the chase plays back like dropped frames
    // the lid gives for as long as you look, what is behind it keeps its eye on you, and when it is near enough it brings the edges round
    m.pose(w.wake, w.dis, t + w.i * 3.7, { stare: Math.min(1, w.stare / STARE), look: [Math.atan2(Math.sin(side), Math.cos(side)), Math.atan2(cam.y - 2.3, far)], wrap: hunting ? Math.max(0, Math.min(1, (3.4 - far) / 2)) : 0, ...w.cut }); m.eyesGlow(hunting ? 1 : Math.pow(w.stare / STARE, 1.5));
    m.root.visible = w.dis < 0.985; if (this.g.gfx.q.lite) m.root.visible = w.dis < 0.5;
    if (m.smokeMat) { m.smokeMat.uniforms.scale.value = innerHeight * this.g.gfx.pixelRatio * 0.72; }
  }
  // what other players need to draw the one hunting me
  broadcast() { const w = this.hunting; return w ? { wi: w.i, wx: +w.pos.x.toFixed(2), wz: +w.pos.z.toFixed(2) } : { wi: null, wx: null, wz: null }; }
  applyPlayers(players, me) {
    const busy = new Map(); for (const [uid, q] of Object.entries(players || {})) if (uid !== me && q && q.wi != null && q.lvl === 2) busy.set(q.wi, { x: q.wx, z: q.wz });
    for (const w of this.list) w.remote = busy.get(w.i) || null;
  }
}
