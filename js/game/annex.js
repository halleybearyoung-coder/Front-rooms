// A big place added on to a level that didn't have one: doors that open and shut, rooms that are only there while you could see them, lamps
// that belong to their rooms, and the level's own monsters, who can follow you in and open the doors.
import { V } from './mob.js';
import { RoomLights } from '../gfx/roomlights.js';

export class Annex {
  // U: { plan, lamps, amb, colliders, ways, plates, start }. up: what to hide while you are in here (a group), can be null
  constructor(lv, U, up = null) {
    this.lv = lv; this.g = lv.g; this.U = U; this.plan = U.plan; this.up = up; this.on = this.seen = false; this.t = 0; const R = Object.values(U.plan.rooms); U.plan.box = [Math.min(...R.map((r) => r.ox0)) - 0.5, Math.min(...R.map((r) => r.oz0)) - 0.5, Math.max(...R.map((r) => r.ox1)) + 0.5, Math.max(...R.map((r) => r.oz1)) + 0.5];
    const b = U.plan.box; this.map = { grid: { X0: b[0], Z0: b[1], C: 0.3, NX: Math.ceil((b[2] - b[0]) / 0.3), NZ: Math.ceil((b[3] - b[1]) / 0.3) }, colliders: U.colliders, plan: U.plan, ways: U.ways, plates: U.plates, inside: (p) => this.inside(p) }; lv.L.rooms = this.lights = new RoomLights(lv.L, U); this.plan.root.visible = false; this.plan.who = () => (this.on ? lv.g.player.pos : null);
    const own = new Set(U.colliders); lv.homeWalls = lv.W.ctx.colliders.filter((c) => !own.has(c)); for (const d of this.plan.leaves) { d.start = d.want === 1; d.lock0 = d.locked; lv.defaults['d_' + d.id] = lv.S['d_' + d.id] = d.start; }
  }
  get S() { return this.lv.S; }
  inside(p) { return this.lights.inside(p); }
  zone(p = this.g.player.pos) { return this.plan.at(p.x, p.z); }
  leaf(id) { return this.plan.leaves.find((d) => d.id === id); }

  // ------------------------------------------------------------------ doors. locked(d) → what to say, or true if it was dealt with
  doors(label, locked) {
    const lv = this.lv, A = this.g.audio; for (const d of this.plan.leaves) { const h = lv.hit('leaf_' + d.id, d.at.clone(), d.X ? V(0.16, 2, d.gap.a1 - d.gap.a0) : V(d.gap.a1 - d.gap.a0, 2, 0.16), () => (!this.on ? null : d.locked ? label(d) || 'Try the door' : d.want ? 'Close the door' : 'Open the door'), () => { if (d.locked) { const s = locked(d); if (s === true) return; A.rattle(d.at); d.jolt = 0.03; if (s) lv.say(s, 4400); return; } lv.set('d_' + d.id, !d.want); }); if (h && h.userData) h.userData.door = d; }
  }
  react(k, v, local) {
    if (!k.startsWith('d_')) return false; const d = this.leaf(k.slice(2)); if (!d) return false; const lv = this.lv, A = this.g.audio, live = lv.running && this.on, w = this.by || (local ? this.g.player.pos : { x: d.at.x + 1, z: d.at.z + 1 }); if (v) { if (live) { d.open(w.x, w.z, this.by ? 5 : 2.4); if (!this.by) { A.hit('latch', { pos: d.at, gain: 0.5 }); A.creak(d.at, 0.8, 0.13, 105); } } else d.set(true, w.x, w.z); } else if (live) { d.close(); d.onShut = () => { d.onShut = null; A.hit('slam', { pos: d.at, gain: 0.45, rate: 1.35, ref: 3 }); }; } else d.set(false); return true;
  }
  // one of them opens it
  shove(d, p, hot) { this.by = { x: p.x, z: p.z }; this.g.audio.hit('slam', { pos: d.at, gain: hot ? 1.5 : 0.6, rate: hot ? 0.75 : 1.2, ref: hot ? 6 : 3 }); if (this.S['d_' + d.id] !== true) this.lv.set('d_' + d.id, true); else d.open(p.x, p.z, 5); this.by = null; }
  unlock(id) { const d = this.leaf(id); d.locked = false; if (this.lv.running && this.on) { this.g.audio.unlock(d.at); } }
  reset() { for (const d of this.plan.leaves) { d.locked = d.lock0; d.set(d.start, d.at.x + 1, d.at.z + 1); this.S['d_' + d.id] = d.start; } }

  // ------------------------------------------------------------------ every frame
  update(dt, t, live) {
    this.t += dt; const lv = this.lv, ai = lv.ai, p = this.g.player.pos, cam = this.g.gfx.camera.position, on = this.inside(p), seen = this.inside(cam);
    if (on !== this.on) { this.on = on; if (ai.use && (ai.sim || !this.g.net.online)) ai.use(on ? this.map : null); if (this.onSide) this.onSide(on); lv._hudT = -1; }
    if (seen !== this.seen) { this.seen = seen; this.plan.root.visible = seen; if (this.up) this.up.visible = !seen; if (!seen) this.lights.leave(); else lv.L.snap && this.plan.look(cam.x, cam.z); }
    if (seen) this.plan.update(dt, cam, null); else if (on) this.plan.update(dt, null);
    if (seen && ai.list) for (const d of ai.list) if (d.state !== 'off' && d.m && d.m.root) { const z = this.plan.at(d.pos.x, d.pos.z); d.m.root.visible = !z || this.plan.sees(z) || d.state === 'dead' || d.state === 'cut'; }
  }
}
