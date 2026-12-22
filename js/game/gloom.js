// How dark it is. The whole picture is turned down and your torch is turned up to match, so whatever the torch isn't on is nearly
// black. Now and then the lamps sag, or a cloud crosses the moon; and your torch can't be trusted. When it comes back, look again.
const R = Math.random, r = (a, b) => a + R() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// how much of the level's own light is left, level by level (and in some places less)
const LEFT = { 1: 0.44, 2: 0.5, 3: 0.27, 4: 0.55, 5: 0.52, 6: 0.42, 7: 0.7, 8: 0.29, 9: 0.27, 9.5: 0.32, 10: 0.3 }, ZONE = { 3: { pool: 0.22, out: 0.42 } }, SKY = { 2: 1, 6: 1 };
export class Gloom {
  constructor(g) { this.g = g; this.user = clamp(+(localStorage.getItem('fr_bright') ?? 1) || 1, 0.6, 2); this.k = 1; this.shut = 0; this.flick = 1; this.on = true; this.begin(1); }
  setUser(v) { this.user = clamp(v, 0.6, 2); localStorage.setItem('fr_bright', this.user); }
  begin(no) { this.no = no; this.dip = 1; this.dq = null; this.nextDip = r(35, 70); this.fault = null; this.again = 0; this.nextFault = r(50, 95); this.flick = 1; this.base = LEFT[no] || 0.5; }
  // the lamps go, for a moment. n: how long they are out
  sag(n = r(0.7, 2)) { if (this.dq) return; const q = []; if (SKY[this.no]) q.push([1.6, 0.3, 1], [n * 2.2, 0.26, 1], [1.8, 1, 1]); else { for (let i = 0; i < 3; i++) q.push([r(0.03, 0.09), r(0.2, 0.5)], [r(0.04, 0.16), 1]); q.push([n, 0.09], [0.06, 0.7], [0.08, 0.15], [0.5, 1, 1]); if (this.g.audio.ok) this.g.audio.hit('tick', { gain: 0.5, rate: 0.7, rev: 0.7 }); } this.dq = q; this.dt0 = 0; this.from = this.dip; }
  // the torch goes. then: what to do in the dark, just before it comes back
  fail(secs = r(2.2, 4.2), then = null) { if (this.fault) return; this.fault = { t: 0, a: r(0.5, 0.9), off: secs, then }; this.again = 0; this.click(0.5); }
  click(v) { const A = this.g.audio; if (A.ok) A.hit('tick', { gain: v, rate: r(1.2, 1.5), rev: 0.2 }); }
  update(dt, { mode, level, cut, fear, torch, calm }) {
    const g = this.g, play = mode === 'play', busy = play && level && (level.inspecting || level.focus), free = play && !cut && !busy && level && level.running && !level.dying && !g.frozen;
    // lamps
    if (free && (this.nextDip -= dt) <= 0) { this.nextDip = r(45, 110); if (!level.noSag) this.sag(); }
    if (this.dq) { const [d, v, soft] = this.dq[0]; this.dt0 += dt; this.dip = soft ? this.from + (v - this.from) * clamp(this.dt0 / d) : v; if (this.dt0 >= d) { this.from = v; this.dq.shift(); this.dt0 = 0; if (!this.dq.length) { this.dq = null; this.dip = 1; } } }
    // torch
    if (!torch && !this.fault) this.flick = 1; else if (free && !this.fault && (this.nextFault -= dt * (fear > 0.12 && fear < 0.7 ? 2.2 : 1)) <= 0) { this.nextFault = r(60, 130); this.fail(undefined, () => this.g.moved && this.g.moved.back()); }
    const f = this.fault; if (f) {
      if (!free && !cut) f.t += dt; else f.t += dt; const q = f.t; if (cut || !play) { this.fault = null; this.flick = 1; }
      else if (q < f.a) this.flick = Math.sin(q * 61) * Math.sin(q * 23.7) > -0.1 ? 0.85 : 0.08; else if (q < f.a + f.off) { this.flick = 0; if (!f.out) { f.out = true; if (g.moved) g.moved.gone(f.off); } if (!f.said && q > f.a + f.off * 0.35) { f.said = true; if (g.audio.ok && calm && g.audio.omen) g.audio.omen(); } if (!f.did && q > f.a + f.off - 0.25) { f.did = true; if (f.then) f.then(); } }
      else if (q < f.a + f.off + 0.5) { if (!f.lit) { f.lit = true; this.click(0.6); } this.flick = Math.sin((q - f.a - f.off) * 70) > -0.2 ? 0.9 : 0.05; } else if (this.again && q < f.a + f.off + this.again + 0.3) this.flick = q > f.a + f.off + this.again ? 0 : 1; else { this.fault = null; this.flick = 1; }
    }
    // a cutscene is lit by hand, and anything you are holding up to your eyes has to be readable
    const base = (ZONE[this.no] && level && ZONE[this.no][level.L && level.L.zone]) || this.base, want = !play ? (mode === 'index' ? 0.95 : 0.62) : cut ? base ** 0.5 : busy ? Math.max(base, 0.8) : base * (1 - 0.12 * clamp(fear || 0)) * (level && level.adapt || 1); // adapt: your eyes get used to a wardrobe
     this.k += (want - this.k) * Math.min(1, dt * (cut ? 6 : 2.5));
    const e = (this.now = this.k * (play && !cut && !busy ? this.dip : 1)); g.gfx.renderer.toneMappingExposure = (g.exposure || 1) * g.cheat.bright * this.user * e; this.torch = (0.82 / Math.max(0.05, e)) * this.flick;
    // the edges close in as you get more frightened
    this.shut += ((play && !cut && !busy ? (0.32 + 0.5 * clamp(fear || 0)) * (level && level.adapt ? 0.45 : 1) : 0.05) - this.shut) * Math.min(1, dt * 2); g.gfx.film.uniforms.shut.value = this.shut; const s = Math.round(this.shut * 25) / 25; if (g.gfx.q.lite && s !== this._s) { this._s = s; document.body.style.setProperty('--shut', s); }
  }
}
