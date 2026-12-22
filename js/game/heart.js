// Your heart. It knows before you do: it starts when something is near, quickens as it closes in, pounds when it is after you, and
// takes its time to settle. Once in every level it says nothing at all, and that is the time you should have turned round.
// Levels only say what is out there (threats()); everything you hear, see and feel of it is worked out here.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), gone = new Set(['off', 'dead', 'cut', 'gone', 'pinned']);

// a crowd and the one in charge of it, as most levels have them. k: how much each kind matters · r: from how many metres
export function crowd(ai, { k = 0.75, r = 9, calm = {}, hot = ['hunt'], boss = 1, br = 17, by = 0 } = {}) {
  const out = []; for (const d of ai.list || []) if (!gone.has(d.state)) { const w = d.state in calm ? calm[d.state] : k; if (w > 0) out.push({ x: d.pos.x, z: d.pos.z, k: w, r }); }
  const B = ai.B; if (B && !gone.has(B.state)) out.push({ x: B.pos.x, z: B.pos.z, k: B.state === 'stun' ? 0.6 : boss, r: br, hot: hot.includes(B.state) && !by }); return out;
}

export class Heart {
  constructor(audio) { this.A = audio; this.on = true; this.reset(); }
  reset() { this.fear = 0; this.goal = 0; this.look = 0; this.wait = 0.2; this.since = 9; this.gap2 = 0.3; this.amp = 0; this.throb = 0; this.bpm = 58; this.near = 99; this.hot = false; this.n = 0; this.stopped = false; if (this.mute > 0 && this.A.duckAll) this.A.duckAll(1, 0.1); this.mute = 0; }
  // 0 … 1: how much there is to be afraid of from here. A wall in between makes it feel further off, but it doesn't hide it
  sense(list, p, low) {
    let f = 0; this.near = 99; this.hot = false; const E = this.A.ear || { x: p.x, y: 1.6, z: p.z }, block = this.A.block;
    for (const o of list) { let d = Math.hypot(o.x - p.x, o.z - p.z); const R = o.r * (o.hot ? 1.5 : 1); if (d > R && !o.hot) continue; if (d < this.near) { this.near = d; this.at = o; } if (block && d > 1.2 && d < R && block(E, { x: o.x, y: 1.4, z: o.z })) d *= 1.4; const c = clamp(1 - (d - 0.9) / (R - 0.9)), v = o.hot ? 0.62 + 0.38 * c : o.k * Math.pow(c, 1.15); if (o.hot) this.hot = true; if (v > f) f = v; }
    return Math.max(f, low > 0 ? 0.14 + 0.2 * low : 0);
  }
  // something is close, it is behind you, and your heart stops telling you. It starts again when you look, or when it is much too late
  lie(dt, p, yaw) {
    this.age += dt; const o = this.at, d = o && this.near < 90 ? Math.hypot(o.x - p.x, o.z - p.z) : 99, back = d < 90 ? ((o.x - p.x) * -Math.sin(yaw) + (o.z - p.z) * -Math.cos(yaw)) / (d || 1) : 1;
    if (this.mute > 0) { this.mute -= dt; if (back > 0.55 || d < 1.5 || d > 12 || this.mute <= 0) { this.mute = 0; if (d < 9) { this.fear = 0.92; this.wait = 0; if (back > 0.55 && this.A.hit) this.A.hit('stinger', { gain: 0.8, rate: 0.8 }); } if (this.A.duckAll) this.A.duckAll(1, 0.05); } }
    else if (!this.lied && this.age > this.pick && back < -0.35 && d > 2.2 && d < 7.5 && this.goal > 0.2) { this.lied = true; this.mute = 9; if (this.A.duckAll) this.A.duckAll(0.3, 0.9); }
  }
  // threats: a function, asked eight times a second · low: how badly hurt, 0 … 1 · quiet: a cutscene has the floor · dead: it stops
  update(dt, { threats, pos, low = 0, quiet = false, dead = false, yaw = 0, level = null }) {
    if (dt <= 0) return; this.since += dt; if (level !== this.lv) { this.lv = level; this.age = 0; this.lied = false; this.pick = 45 + Math.random() * 60; }
    if (!quiet && !dead) this.lie(dt, pos, yaw); if (dead) { this.goal = 0; if (!this.stopped) { this.stopped = true; this.fear = Math.min(this.fear, 0.6); } } else this.stopped = false;
    if ((this.look -= dt) <= 0) { this.look = 0.125; this.goal = dead || quiet || !threats || !this.on ? 0 : this.sense(threats() || [], pos, low); }
    if (this.mute > 0) { this.goal = 0; this.fear *= Math.exp(-dt * 5); }
    const up = this.goal > this.fear; this.fear += (this.goal - this.fear) * (1 - Math.exp(-dt * (up ? (this.hot ? 5 : 2.6) : quiet || dead ? 3 : 0.42))); if (this.fear < 0.004) this.fear = 0;
    const f = this.fear; this.bpm = 46 + 72 * Math.pow(f, 0.9); this.amp = f < 0.09 ? 0 : clamp(0.28 + 0.8 * Math.pow(f, 0.8));
    if (this.amp && !quiet && !dead && (this.wait -= dt) <= 0) { const I = (60 / this.bpm) * (0.97 + Math.random() * 0.06); this.wait += I; if (this.wait < 0) this.wait = I; this.gap2 = 0.31 * Math.sqrt(I); this.since = 0; this.n++; if (this.A.beat) this.A.beat(this.amp, f, this.gap2); }
    const s = this.since, q = s - this.gap2; this.throb = this.amp * Math.max(Math.min(1, s * 40) * Math.exp(-s * 9), q > 0 ? 0.62 * Math.min(1, q * 40) * Math.exp(-q * 11) : 0); if (this.throb < 0.002) this.throb = 0;
  }
}
