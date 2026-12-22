// All sound is synthesised with WebAudio at runtime. Positional sounds use HRTF panners.
export class Audio {
  constructor() { this.ctx = null; this.vol = +(localStorage.getItem('fr_vol') ?? 0.8); this.loops = {}; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.25;
    this.master.connect(comp); comp.connect(c.destination);
    this.bus = c.createGain(); this.bus.connect(this.master);
    this.duck = c.createGain(); this.duck.connect(this.bus);
    this.rev = c.createConvolver(); this.rev.buffer = this.impulse(2.4, 3);
    const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.bus);
    this.white = this.noise('white'); this.pink = this.noise('pink'); this.brown = this.noise('brown');
  }
  get ok() { return !!this.ctx; }
  get t() { return this.ctx.currentTime; }
  setVolume(v) { this.vol = v; localStorage.setItem('fr_vol', v); if (this.master) this.master.gain.setTargetAtTime(v, this.t, 0.05); }

  noise(type, sec = 3) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let l = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'white') d[i] = w;
      else if (type === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; }
      else { b0 = 0.997 * b0 + w * 0.0296; b1 = 0.985 * b1 + w * 0.0325; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.05) * 2.5; }
    }
    return b;
  }
  impulse(dur, decay) {
    const c = this.ctx, n = c.sampleRate * dur, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 200 ? i / 200 : 1); }
    return b;
  }

  listener(cam, fwd) {
    if (!this.ctx) return;
    const L = this.ctx.listener, p = cam.position, t = this.t;
    if (![p.x, p.y, p.z, fwd.x, fwd.y, fwd.z].every(Number.isFinite)) return;
    if (L.positionX) {
      L.positionX.setTargetAtTime(p.x, t, 0.02); L.positionY.setTargetAtTime(p.y, t, 0.02); L.positionZ.setTargetAtTime(p.z, t, 0.02);
      L.forwardX.setTargetAtTime(fwd.x, t, 0.02); L.forwardY.setTargetAtTime(fwd.y, t, 0.02); L.forwardZ.setTargetAtTime(fwd.z, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
  }

  // output node: optional 3D position + reverb send
  out(pos, rev = 0.2, ref = 1.2) {
    const c = this.ctx, g = c.createGain();
    if (pos) {
      const p = c.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.3; p.maxDistance = 40;
      p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
      g.connect(p); p.connect(this.duck);
      if (rev) { const s = c.createGain(); s.gain.value = rev; p.connect(s); s.connect(this.rev); }
      g.panner = p;
    } else {
      g.connect(this.duck);
      if (rev) { const s = c.createGain(); s.gain.value = rev; g.connect(s); s.connect(this.rev); }
    }
    return g;
  }
  src(buf, loop = false, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; s.playbackRate.value = rate; s.loopStart = Math.random(); return s; }
  filt(type, f, q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }

  // noise burst through a filter
  burst({ pos, type = 'white', f = 1000, q = 0.7, ft = 'bandpass', a = 0.003, d = 0.1, gain = 0.5, rev = 0.2, rate = 1, at = 0 }) {
    if (!this.ctx) return;
    const t = this.t + at, s = this.src(this[type], false, rate), fl = this.filt(ft, f, q), g = this.ctx.createGain();
    this.env(g, t, a, gain, d);
    s.connect(fl); fl.connect(g); g.connect(this.out(pos, rev));
    s.start(t, Math.random() * 2); s.stop(t + a + d + 0.05);
  }
  tone({ pos, f = 440, type = 'sine', a = 0.005, d = 0.3, gain = 0.2, rev = 0.2, at = 0, slide = 0 }) {
    if (!this.ctx) return;
    const t = this.t + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + a + d);
    this.env(g, t, a, gain, d);
    o.connect(g); g.connect(this.out(pos, rev)); o.start(t); o.stop(t + a + d + 0.05);
  }
  bell({ pos, f = 220, gain = 0.25, d = 4, rev = 0.5, at = 0, detune = 1 }) {
    const parts = [[1, 1], [2.0, 0.55], [2.41, 0.4], [2.98, 0.32], [4.16, 0.22], [5.43, 0.12], [0.5, 0.35]];
    for (const [m, a] of parts) this.tone({ pos, f: f * m * (m > 1 ? detune : 1), gain: gain * a, d: d * (m < 1.5 ? 1 : 0.5 / m * 2), a: 0.002, rev, at });
  }

  // ---------------------------------------------------------------- loops
  loop(name, build) {
    if (!this.ctx || this.loops[name]) return this.loops[name];
    this.loops[name] = build();
    return this.loops[name];
  }
  stopLoop(name, fade = 0.5) {
    const l = this.loops[name]; if (!l) return;
    l.g.gain.setTargetAtTime(0.0001, this.t, fade / 3);
    setTimeout(() => { try { l.nodes.forEach((n) => n.stop && n.stop()); } catch (e) { /* stopped */ } }, fade * 1000 + 200);
    delete this.loops[name];
  }
  setLoopGain(name, v, tc = 0.3) { const l = this.loops[name]; if (l) l.g.gain.setTargetAtTime(Math.max(0.0001, v), this.t, tc); }

  ambience() {
    const c = this.ctx; if (!c) return;
    this.loop('room', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.16, this.t, 1.5); g.connect(this.duck);
      const s = this.src(this.brown, true); const f = this.filt('lowpass', 160); s.connect(f); f.connect(g); s.start();
      const h = c.createOscillator(); h.frequency.value = 60; const hg = c.createGain(); hg.gain.value = 0.05; h.connect(hg); hg.connect(g); h.start();
      return { g, nodes: [s, h] };
    });
    this.loop('wind', () => {
      const g = c.createGain(); g.gain.value = 0.05; g.connect(this.duck);
      const s = this.src(this.pink, true, 0.5); const f = this.filt('bandpass', 380, 0.8); s.connect(f); f.connect(g); s.start();
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 220; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      return { g, nodes: [s, lfo] };
    });
    this.loop('drone', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.05, this.t, 3); g.connect(this.duck);
      const f = this.filt('lowpass', 420, 2); f.connect(g);
      const os = [55, 55.35, 82.4, 110.7].map((fr, i) => { const o = c.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'sine'; o.frequency.value = fr; const og = c.createGain(); og.gain.value = i < 2 ? 0.25 : 0.15; o.connect(og); og.connect(f); o.start(); return o; });
      const lfo = c.createOscillator(); lfo.frequency.value = 0.05; const lg = c.createGain(); lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      return { g, nodes: [...os, lfo], f };
    });
  }
  tension(v) { const l = this.loops.drone; if (l) { l.g.gain.setTargetAtTime(0.04 + v * 0.14, this.t, 1.5); l.f.frequency.setTargetAtTime(380 + v * 900, this.t, 1.5); } }

  fire(pos) {
    this.loop('fire', () => {
      const c = this.ctx, g = c.createGain(); g.gain.value = 0.3; g.connect(this.out(pos, 0.15, 1.5));
      const s = this.src(this.brown, true); const f = this.filt('lowpass', 260); s.connect(f); f.connect(g); s.start();
      return { g, nodes: [s] };
    });
    if (this._crackle) return;
    const tick = () => {
      if (!this.loops.fire) { this._crackle = null; return; }
      const lvl = this.fireLevel ?? 1;
      if (lvl > 0.1) this.burst({ pos, f: 1800 + Math.random() * 3000, q: 2, d: 0.01 + Math.random() * 0.03, gain: (0.06 + Math.random() * 0.18) * lvl, rev: 0.1 });
      this._crackle = setTimeout(tick, 40 + Math.random() * (Math.random() < 0.2 ? 600 : 160));
    };
    tick();
  }
  staticLoop(pos) {
    return this.loop('static', () => {
      const c = this.ctx, g = c.createGain(); g.gain.value = 0.12; g.connect(this.out(pos, 0.1, 1));
      const s = this.src(this.white, true); const f = this.filt('bandpass', 3200, 0.4); s.connect(f); f.connect(g); s.start();
      return { g, nodes: [s] };
    });
  }
  clockTicking(pos, on) {
    clearInterval(this._tick);
    if (!on || !this.ctx) return;
    let tock = false;
    this._tick = setInterval(() => {
      tock = !tock;
      this.burst({ pos, f: tock ? 1700 : 2400, q: 6, d: 0.03, gain: 0.25, rev: 0.25 });
      this.tone({ pos, f: tock ? 320 : 380, d: 0.05, gain: 0.05, rev: 0.1 });
    }, 1000);
  }
  hum(on) {
    if (on) this.loop('hum', () => {
      const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.03, this.t, 0.4); g.connect(this.duck);
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120; const f = this.filt('lowpass', 380); o.connect(f); f.connect(g); o.start();
      return { g, nodes: [o] };
    });
    else this.stopLoop('hum', 0.2);
  }

  // ---------------------------------------------------------------- the parking lot
  leaveHouse() { for (const n of ['fire', 'static', 'hum', 'room', 'dial']) this.stopLoop(n, 0.6); clearInterval(this._tick); }
  lotAmbience(windowPos) {
    const c = this.ctx; if (!c) return;
    this.ambience(); this.setLoopGain('room', 0.02); this.setLoopGain('wind', 0.13);
    this.loop('rain', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.085, this.t, 1.2); g.connect(this.duck);
      const s = this.src(this.pink, true), f = this.filt('highpass', 900), f2 = this.filt('lowpass', 7200); s.connect(f); f.connect(f2); f2.connect(g); s.start();
      const s2 = this.src(this.white, true, 0.7), h = this.filt('bandpass', 5200, 0.6), hg = c.createGain(); hg.gain.value = 0.12; s2.connect(h); h.connect(hg); hg.connect(g); s2.start();
      return { g, nodes: [s, s2] };
    });
    this.loop('buzz', () => { // the showroom's lights
      const g = c.createGain(); g.gain.value = 0.05; g.connect(this.out(windowPos, 0.1, 2.5)); const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 119; const f = this.filt('bandpass', 960, 1.4); o.connect(f); f.connect(g); o.start(); return { g, nodes: [o] };
    });
    // the sound of being looked back at: silent until a stare builds
    this.loop('stare', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.connect(this.duck); const f = this.filt('bandpass', 700, 3); f.connect(g);
      const os = [311, 329.6, 466.2, 493.9].map((fr) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const og = c.createGain(); og.gain.value = 0.2; o.connect(og); og.connect(f); o.start(); return o; });
      const tr = c.createOscillator(); tr.frequency.value = 9; const tg = c.createGain(); tg.gain.value = 260; tr.connect(tg); tg.connect(f.frequency); tr.start(); return { g, nodes: [...os, tr], f, os };
    });
  }
  stareLevel(k) { const l = this.loops.stare; if (!l) return; l.g.gain.setTargetAtTime(Math.max(0.0001, k * k * 0.2), this.t, 0.06); l.f.frequency.setTargetAtTime(600 + k * 2600, this.t, 0.08); l.os.forEach((o, i) => o.detune.setTargetAtTime(k * (i % 2 ? 180 : -140), this.t, 0.1)); }
  scream(pos, gain = 0.6) {
    if (!this.ctx) return; const c = this.ctx, t = this.t, g = c.createGain(), f = this.filt('bandpass', 1500, 1.1), sh = c.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 5); } sh.curve = cv;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.05); g.gain.setValueAtTime(gain, t + 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7); f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2900, t + 0.18); f.frequency.exponentialRampToValueAtTime(900, t + 1.6);
    for (const [a, b2] of [[420, 980], [447, 1043], [633, 1390], [211, 505]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b2, t + 0.16); o.frequency.exponentialRampToValueAtTime(a * 0.7, t + 1.7); const v = c.createOscillator(); v.frequency.value = 27 + Math.random() * 14; const vg = c.createGain(); vg.gain.value = 70; v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + 1.8); o.connect(sh); o.start(t); o.stop(t + 1.8); }
    sh.connect(f); f.connect(g); g.connect(this.out(pos, 0.7, 4)); this.burst({ pos, f: 2600, q: 0.6, a: 0.04, d: 1.1, gain: gain * 0.7, rev: 0.7 });
  }
  chirp(pos) { for (const at of [0, 0.19]) { this.tone({ pos, f: 1250, type: 'square', d: 0.085, gain: 0.32, slide: 1.35, at, rev: 0.5 }); this.tone({ pos, f: 2500, type: 'sine', d: 0.07, gain: 0.12, at, rev: 0.5 }); } }
  thunder(delay = 0.8, near = 0.6) { this.burst({ type: 'brown', f: 130, ft: 'lowpass', a: 0.12, d: 4.6, gain: 1.6 * near, rev: 0.8, at: delay }); this.burst({ type: 'brown', f: 320, ft: 'lowpass', a: 0.02, d: 1.1, gain: 1.0 * near, rev: 0.8, at: delay + 0.05 }); this.burst({ type: 'brown', f: 90, ft: 'lowpass', a: 0.7, d: 3.6, gain: 1.2 * near, rev: 0.6, at: delay + 1.1 }); }
  lampThunk(pos, on = true) { this.thud(pos, on ? 0.8 : 0.55); this.burst({ pos, f: on ? 2400 : 1200, q: 2, d: 0.08, gain: 0.4, rev: 0.7 }); if (on) this.tone({ pos, f: 118, type: 'sawtooth', a: 0.3, d: 1.6, gain: 0.05, rev: 0.4 }); }
  bang(pos) { this.burst({ pos, f: 1800, q: 0.4, d: 0.22, gain: 1.1, rev: 0.7 }); this.thud(pos, 1); this.sparks(pos); }
  metalHit(pos) { for (const f of [523, 1187, 1873, 2741]) this.tone({ pos, f, d: 0.5, gain: 0.11, rev: 0.4 }); this.burst({ pos, f: 3200, q: 1, d: 0.06, gain: 0.6, rev: 0.4 }); }
  gateMotor(pos, dur = 6) {
    if (!this.ctx) return; const c = this.ctx, t = this.t, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.3); g.gain.setValueAtTime(0.3, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3); g.connect(this.out(pos, 0.5, 5)); const f = this.filt('bandpass', 640, 0.8); f.connect(g);
    for (const fr of [73, 146.5, 221]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + dur + 0.4); }
    for (let i = 0; i < dur * 2.2; i++) this.creak(pos, 0.5, 0.13, 190 + Math.random() * 220, i * 0.45); for (let i = 0; i < dur * 1.3; i++) { this.tone({ pos, f: i % 2 ? 620 : 830, type: 'square', a: 0.02, d: 0.5, gain: 0.1, at: i * 0.75, rev: 0.6 }); }
  }
  zap(pos, dur = 1.1, gain = 0.8) { // mains through a person
    if (!this.ctx) return; const c = this.ctx, t = this.t, g = c.createGain(), sh = c.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.sign(x) * Math.min(1, Math.abs(x) * 6); } sh.curve = cv;
    g.gain.setValueAtTime(gain * 0.5, t); for (let k = 0; k < dur * 26; k++) g.gain.setValueAtTime(gain * (Math.random() < 0.25 ? 0.08 : 0.3 + Math.random() * 0.4), t + k / 26); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.1);
    const f = this.filt('highpass', 240); sh.connect(f); f.connect(g); g.connect(this.out(pos, 0.4, 3)); for (const fr of [60, 120, 240.5, 3650]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const og = c.createGain(); og.gain.value = fr > 1000 ? 0.12 : 0.5; o.connect(og); og.connect(sh); o.start(t); o.stop(t + dur + 0.15); }
    for (let i = 0; i < dur * 34; i++) this.burst({ pos, f: 2600 + Math.random() * 6000, q: 0.8, d: 0.012 + Math.random() * 0.03, gain: gain * (0.25 + Math.random() * 0.5), at: Math.random() * dur, rev: 0.25 });
  }
  arcSnap(pos) { for (let i = 0; i < 4; i++) this.burst({ pos, f: 3000 + Math.random() * 5000, q: 1, d: 0.015 + Math.random() * 0.03, gain: 0.35, at: Math.random() * 0.16, rev: 0.3 }); this.tone({ pos, f: 120, type: 'sawtooth', d: 0.14, gain: 0.06, rev: 0.2 }); }
  fenceHum(k) { this.loop('fence', () => { const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001; g.connect(this.duck); const f = this.filt('bandpass', 240, 1.2); f.connect(g); const os = [60, 120, 180.4].map((fr) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); return o; }); return { g, nodes: os }; }); this.setLoopGain('fence', k * 0.1, 0.12); }
  crank(pos, ok) { for (let i = 0; i < (ok ? 5 : 3); i++) this.burst({ pos, type: 'brown', f: 260, ft: 'lowpass', a: 0.03, d: 0.11, gain: ok ? 0.8 : 0.3, at: i * 0.17, rev: 0.1 }); if (!ok) this.click(pos); }
  engine(on) {
    if (on) this.loop('engine', () => { const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.2, this.t, 0.2); g.connect(this.duck); const f = this.filt('lowpass', 300, 1.5); f.connect(g); const os = [41, 82.6, 61.7].map((fr) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); return o; }); const s = this.src(this.brown, true); s.connect(f); s.start(); return { g, nodes: [...os, s], f, os }; }); else this.stopLoop('engine', 1.2);
  }
  throttle(k) { const l = this.loops.engine; if (l) { l.os.forEach((o, i) => o.frequency.setTargetAtTime([41, 82.6, 61.7][i] * (1 + k * 1.3), this.t, 0.25)); l.f.frequency.setTargetAtTime(300 + k * 900, this.t, 0.25); } }

  // ---------------------------------------------------------------- the motel
  leaveLot() { for (const n of ['rain', 'buzz', 'stare', 'fence', 'engine', 'room']) this.stopLoop(n, 0.8); }
  motelAmbience(P) {
    const c = this.ctx; if (!c) return; this.ambience(); this.setLoopGain('room', 0.05); this.setLoopGain('wind', 0.03);
    this.loop('patter', () => { const g = c.createGain(); g.gain.value = 0.02; g.connect(this.duck); const s = this.src(this.pink, true), f = this.filt('lowpass', 900); s.connect(f); f.connect(g); s.start(); return { g, nodes: [s] }; });
    this.loop('ice', () => { const g = c.createGain(); g.gain.value = 0.11; g.connect(this.out(P.ice, 0.1, 1.2)); const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 58; const f = this.filt('lowpass', 260); o.connect(f); f.connect(g); o.start(); const s = this.src(this.brown, true); s.connect(f); s.start(); return { g, nodes: [o, s] }; });
    this.loop('lap', () => { const g = c.createGain(); g.gain.value = 0.3; g.connect(this.out({ x: 9, y: 0, z: -24 }, 0.7, 3)); const s = this.src(this.pink, true, 0.6), f = this.filt('bandpass', 520, 1.4), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.31; lg.gain.value = 260; l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); s.start(); l.start(); return { g, nodes: [s, l] }; });
    // elevator music from a speaker over the desk: a slow vibraphone that is slightly the wrong speed
    if (!this._muzak) { const ch = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]], mel = [79, 76, 74, 72, 71, 72, 74, 76]; let n = 0; const play = () => { if (!this.loops.lap) { this._muzak = null; return; } const w = this.warp || 0, hz = (m) => 440 * Math.pow(2, (m - 69 - w * 5 + Math.sin(n * 0.7) * 0.12) / 12), pos = { x: -3.5, y: 2.9, z: 2.4 }; if (n % 4 === 0) ch[(n / 4) % 4].forEach((m, i) => this.tone({ pos, f: hz(m), type: 'triangle', a: 0.02, d: 2.4, gain: 0.045, at: i * 0.03, rev: 0.5 })); if (Math.random() < 0.8) this.tone({ pos, f: hz(mel[(n * 3) % 8]), a: 0.004, d: 1.1, gain: 0.07, rev: 0.6 }); n++; this._muzak = setTimeout(play, 620 * (1 + w * 0.6)); }; play(); }
  }
  // ---------------------------------------------------------------- the mall
  mallAmbience(P) {
    const c = this.ctx; if (!c) return; this.ambience(); this.setLoopGain('room', 0.05); this.setLoopGain('wind', 0.05);
    this.loop('hall', () => { const g = c.createGain(); g.gain.value = 0.16; g.connect(this.duck); const s = this.src(this.brown, true), f = this.filt('lowpass', 150, 1.2); s.connect(f); f.connect(g); s.start(); const o = c.createOscillator(), og = c.createGain(); o.frequency.value = 49; og.gain.value = 0.1; o.connect(og); og.connect(g); o.start(); return { g, nodes: [s, o] }; });
    this.loop('roof', () => { const g = c.createGain(); g.gain.value = 0.34; g.connect(this.out({ x: 0, y: 8, z: -15.5 }, 0.6, 4)); const s = this.src(this.pink, true, 0.7), f = this.filt('bandpass', 420, 2.6), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.13; lg.gain.value = 210; l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); s.start(); l.start(); return { g, nodes: [s, l] }; });
    this.loop('sign', () => { const g = c.createGain(); g.gain.value = 0.05; g.connect(this.out({ x: 0, y: 3.8, z: -39.6 }, 0.3, 3)); const f = this.filt('bandpass', 360, 2), os = [120, 240.6, 359].map((fr) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); return o; }); f.connect(g); return { g, nodes: os }; }); void P;
  }
  // the power comes back: water, arcade chatter, and a carol at slightly the wrong speed
  mallAwake() {
    const c = this.ctx; if (!c || this.loops.fount) return; this.loop('fount', () => { const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.2, this.t, 1.5); g.connect(this.out({ x: 0, y: 0.6, z: -15.5 }, 0.5, 2.5)); const s = this.src(this.white, true, 0.8), f = this.filt('bandpass', 2100, 0.5); s.connect(f); f.connect(g); s.start(); return { g, nodes: [s] }; });
    const mel = [[67, 3], [69, 1], [67, 2], [64, 6], [67, 3], [69, 1], [67, 2], [64, 6], [74, 4], [74, 2], [71, 6], [72, 4], [72, 2], [67, 6], [69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6], [69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6], [74, 4], [74, 2], [77, 3], [74, 1], [71, 2], [72, 6], [76, 6], [72, 3], [67, 1], [64, 2], [67, 3], [65, 1], [62, 2], [60, 10]], bass = [48, 48, 48, 48, 55, 48, 53, 48, 53, 48, 55, 48, 48, 55, 48]; let n = 0, beat = 0;
    const play = () => { if (!this.loops.fount) { this._carol = null; return; } const w = this.warp || 0, hz = (m) => 440 * Math.pow(2, (m - 69 - 3 - w * 4 + Math.sin(n * 0.9) * 0.1) / 12), [m, l] = mel[n % mel.length], pos = { x: 0, y: 5.5, z: -10 }, q = 0.27 * (1 + w * 0.5); this.tone({ pos, f: hz(m), type: 'triangle', a: 0.006, d: 0.7 + l * 0.22, gain: 0.1, rev: 0.8 }); this.tone({ pos, f: hz(m + 12), a: 0.003, d: 0.9, gain: 0.04, rev: 0.9 }); if (n % 3 === 0) { const b = bass[Math.floor(beat / 12) % bass.length]; for (const k of [0, 7, 16]) this.tone({ pos, f: hz(b + k), a: 0.05, d: 2.6, gain: 0.05, rev: 0.7 }); } beat += l; n++; this._carol = setTimeout(play, l * q * 1000 + (n % mel.length === 0 ? 5000 : 0)); }; clearTimeout(this._carol); play();
    const bleep = () => { if (!this.loops.fount) return; const b = 300 + Math.random() * 900, k = Math.random(); for (let i = 0; i < 4 + k * 5; i++) this.tone({ pos: { x: 8, y: 1.3, z: -3 + Math.random() * 3 }, f: b * (k < 0.5 ? 1 + i * 0.12 : 1.8 - i * 0.14), type: 'square', d: 0.07, gain: 0.02, at: i * 0.075, rev: 0.3 }); this._bleep = setTimeout(bleep, 900 + Math.random() * 3200); }; clearTimeout(this._bleep); bleep();
  }
  tok(pos, k = 1) { if (!this.ctx) return; const p = { x: pos.x, y: 0.1, z: pos.z }; this.tone({ pos: p, f: 210 + Math.random() * 60, type: 'triangle', d: 0.07, gain: 0.5 * k, slide: 0.6, rev: 0.6 }); this.burst({ pos: p, f: 1500 + Math.random() * 500, q: 2.5, d: 0.03, gain: 0.45 * k, rev: 0.6 }); if (Math.random() < 0.3) this.burst({ pos: p, f: 2900, q: 5, d: 0.09, a: 0.02, gain: 0.14 * k, rev: 0.4, at: 0.06 }); }
  scrape(pos) { this.creak({ x: pos.x, y: 0.1, z: pos.z }, 0.25, 0.1, 330 + Math.random() * 120); }
  clawMotor(on) { if (on) this.loop('claw', () => { const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001; g.connect(this.duck); const f = this.filt('bandpass', 900, 1.4); f.connect(g); const os = [220, 331].map((fr) => { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = fr; o.connect(f); o.start(); return o; }); return { g, nodes: os }; }); this.setLoopGain('claw', on ? 0.05 : 0.0001, 0.05); }
  section(pos) { this.thud(pos, 0.7); this.burst({ pos, f: 2200, q: 2, d: 0.08, gain: 0.35, rev: 0.8 }); this.tone({ pos, f: 120, type: 'sawtooth', d: 0.35, gain: 0.05, rev: 0.6 }); }
  leaveMall() { for (const n of ['hall', 'roof', 'sign', 'fount', 'claw']) this.stopLoop(n, 0.8); clearTimeout(this._carol); clearTimeout(this._bleep); }
  // ---------------------------------------------------------------- the aquarium
  aquaAmbience(P) {
    const c = this.ctx; if (!c) return; this.ambience(); this.setLoopGain('room', 0.06); this.setLoopGain('wind', 0.012);
    // the weight of the water: a very low hum that breathes, and pumps you can feel in the floor once they run
    this.loop('deepsea', () => { const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.3, this.t, 1.5); g.connect(this.duck); const s = this.src(this.brown, true, 0.6), f = this.filt('lowpass', 120, 2), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.06; lg.gain.value = 50; l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); s.start(); l.start(); const o = c.createOscillator(), og = c.createGain(); o.frequency.value = 38; og.gain.value = 0.16; o.connect(og); og.connect(g); o.start(); return { g, nodes: [s, l, o] }; });
    this.loop('moonpool', () => { const g = c.createGain(); g.gain.value = 0.3; g.connect(this.out({ x: 13.4, y: 0, z: -26.8 }, 0.7, 2)); const s = this.src(this.pink, true, 0.6), f = this.filt('bandpass', 480, 1.6), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.27; lg.gain.value = 240; l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); s.start(); l.start(); return { g, nodes: [s, l] }; });
    clearTimeout(this._bub); const bub = () => { if (!this.loops.deepsea) return; this.bubbles({ x: (Math.random() - 0.5) * 16, y: 2.5, z: -Math.random() * 28 }, 0.25 + Math.random() * 0.3, 4 + Math.random() * 7); this._bub = setTimeout(bub, 1800 + Math.random() * 4200); }; bub(); void P;
  }
  aquaAwake() { const c = this.ctx; if (!c) return; this.loop('pumps', () => { const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.2, this.t, 1.2); g.connect(this.out({ x: 6.1, y: 0.6, z: -2.9 }, 0.5, 3)); const o = c.createOscillator(), f = this.filt('lowpass', 210, 2), am = c.createOscillator(), ag = c.createGain(), m = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 47; am.frequency.value = 2.6; ag.gain.value = 0.45; m.gain.value = 0.55; am.connect(ag); ag.connect(m.gain); o.connect(f); f.connect(m); m.connect(g); o.start(); am.start(); return { g, nodes: [o, am] }; }); }
  leaveAqua() { for (const n of ['deepsea', 'moonpool', 'pumps', 'regulator', 'crank']) this.stopLoop(n, 0.8); clearTimeout(this._bub); }
  // ---------------------------------------------------------------- the pier
  pierAmbience(P) {
    const c = this.ctx; if (!c) return; this.ambience(); this.setLoopGain('room', 0.02); this.setLoopGain('wind', 0.09);
    // swell under the boards: two slow washes that drift in and out of step
    for (const [n, rate, lf, x, g0] of [['swell', 0.55, 0.085, -7, 0.5], ['swell2', 0.7, 0.117, 7, 0.42]]) this.loop(n, () => { const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(g0, this.t, 1.5); g.connect(this.out({ x, y: -3, z: -20 }, 0.35, 9)); const s = this.src(this.pink, true, rate), f = this.filt('lowpass', 520, 0.5), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(), lf2 = c.createGain(); l.frequency.value = lf; lg.gain.value = 0.38; am.gain.value = 0.55; lf2.gain.value = 260; l.connect(lg); lg.connect(am.gain); l.connect(lf2); lf2.connect(f.frequency); s.connect(f); f.connect(am); am.connect(g); s.start(); l.start(); return { g, nodes: [s, l] }; });
    this.loop('bulb', () => { const g = c.createGain(); g.gain.value = 0.03; g.connect(this.out({ x: -5.15, y: 2.7, z: -3.8 }, 0.2, 1.4)); const f = this.filt('bandpass', 400, 2), os = [120, 240.4].map((fr) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); return o; }); f.connect(g); return { g, nodes: os }; });
    clearTimeout(this._gull); const gull = () => { if (!this.loops.swell) return; const r = Math.random(), p = { x: (Math.random() - 0.5) * 40, y: 12, z: -30 + (Math.random() - 0.5) * 40 }; if (r < 0.4) for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone({ pos: p, f: 1250 + Math.random() * 160, type: 'triangle', a: 0.05, d: 0.26, gain: 0.05, slide: 0.62, at: i * 0.34, rev: 0.7 }); else if (r < 0.55) this.foghorn(0.5); else if (r < 0.85) this.creak({ x: (Math.random() - 0.5) * 14, y: 0, z: -Math.random() * 50 }, 1.6, 0.05, 62 + Math.random() * 30); else this.bell({ pos: { x: 26, y: 0, z: -70 }, f: 392, gain: 0.35, d: 3, rev: 0.8 }); this._gull = setTimeout(gull, 5000 + Math.random() * 9000); }; this._gull = setTimeout(gull, 4000); void P;
  }
  // the generator runs, and the carousel organ starts: a waltz of its own, played by something with a slow leak
  pierAwake() {
    const c = this.ctx; if (!c || this.loops.genny) return; this.loop('genny', () => { const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.26, this.t, 1); g.connect(this.out({ x: 7.6, y: 0.8, z: -29.7 }, 0.3, 2.4)); const o = c.createOscillator(), f = this.filt('lowpass', 260, 2), am = c.createOscillator(), ag = c.createGain(), m = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 52; am.type = 'square'; am.frequency.value = 9.5; ag.gain.value = 0.4; m.gain.value = 0.55; am.connect(ag); ag.connect(m.gain); o.connect(f); f.connect(m); m.connect(g); o.start(); am.start(); return { g, nodes: [o, am] }; });
    const mel = [[69, 2], [72, 1], [76, 2], [75, 1], [76, 1], [77, 1], [76, 1], [72, 3], [71, 2], [74, 1], [77, 2], [76, 1], [74, 1], [72, 1], [71, 1], [69, 3], [69, 2], [72, 1], [76, 2], [81, 1], [80, 1], [77, 1], [74, 1], [77, 3], [76, 1], [75, 1], [76, 1], [72, 1], [71, 1], [68, 1], [69, 5], [64, 1]], bass = [[45, 57, 60], [45, 57, 60], [40, 57, 60], [45, 57, 60], [40, 56, 59], [40, 56, 62], [44, 56, 62], [45, 57, 60], [45, 57, 60], [43, 58, 61], [38, 57, 62], [38, 57, 65], [40, 57, 60], [40, 56, 62], [45, 57, 60], [40, 56, 59]]; let i = 0, b = 0, left = 0;
    const play = () => { if (!this.loops.genny) { this._organ = null; return; } const w = this.warp || 0, hz = (m) => 440 * Math.pow(2, (m - 69 - 1 - w * 5 + 0.14 * Math.sin(b * 0.41)) / 12), pos = { x: 2.3, y: 2.6, z: -17 }, q = 0.245 * (1 + w * 0.6), pipe = (m, d, g) => { this.tone({ pos, f: hz(m), type: 'square', a: 0.022, d, gain: g * 0.5, rev: 0.5 }); this.tone({ pos, f: hz(m + 12) * 1.003, type: 'triangle', a: 0.02, d, gain: g, rev: 0.6 }); }; if (left <= 0) { const [m, l] = mel[i++ % mel.length]; left = l; pipe(m, 0.16 + l * q * 0.85, 0.075); if (i % 7 === 0) pipe(m + 4, 0.2, 0.03); } left--; const B = bass[Math.floor(b / 3) % 16]; if (b % 3 === 0) pipe(B[0], 0.3, 0.09); else for (const m of [B[1], B[2]]) pipe(m, 0.12, 0.034); if (b % 3 === 0) this.burst({ pos, f: 95, ft: 'lowpass', d: 0.13, gain: 0.35, rev: 0.4 }); else this.burst({ pos, f: 5200, q: 1.2, d: 0.03, gain: 0.05, rev: 0.4 }); b++; this._organ = setTimeout(play, q * 1000); }; clearTimeout(this._organ); this._organ = setTimeout(play, 900);
  }
  organ(on) { if (!on) { clearTimeout(this._organ); this._organ = null; } }
  leavePier() { for (const n of ['swell', 'swell2', 'bulb', 'genny', 'wheel']) this.stopLoop(n, 0.8); clearTimeout(this._gull); clearTimeout(this._organ); this.warp = 0; }
  foghorn(k = 1) { this.tone({ pos: { x: -20, y: 2, z: -90 }, f: 98, type: 'sawtooth', a: 0.3, d: 2.6, gain: 0.5 * k, rev: 1, slide: 0.94 }); this.tone({ pos: { x: -20, y: 2, z: -90 }, f: 147, type: 'triangle', a: 0.3, d: 2.4, gain: 0.5 * k, rev: 1, slide: 0.94 }); }
  wheelTurn(on) { if (on) this.loop('wheel', () => { const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001; g.connect(this.out({ x: 0, y: 6, z: -57 }, 0.6, 6)); const s = this.src(this.brown, true, 0.9), f = this.filt('bandpass', 210, 3), o = c.createOscillator(), og = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 73; og.gain.value = 0.06; l.frequency.value = 0.4; lg.gain.value = 9; l.connect(lg); lg.connect(o.frequency); o.connect(og); og.connect(f); s.connect(f); f.connect(g); s.start(); o.start(); l.start(); return { g, nodes: [s, o, l] }; }); this.setLoopGain('wheel', on ? 0.8 : 0.0001, 0.6); if (!on) this.stopLoop('wheel', 1); }
  // ---- the revolver
  gunshot(pos = null, k = 1) { if (!this.ctx) return; this.burst({ pos, type: 'white', f: 2600, q: 0.3, a: 0.0008, d: 0.07, gain: 1.5 * k, rev: 0.7 }); this.burst({ pos, type: 'white', f: 900, ft: 'lowpass', a: 0.001, d: 0.22, gain: 1.6 * k, rev: 0.8 }); this.burst({ pos, type: 'brown', f: 160, ft: 'lowpass', a: 0.001, d: 0.34, gain: 2.4 * k, rev: 0.5 }); this.tone({ pos, f: 150, a: 0.001, d: 0.16, gain: 0.8 * k, slide: 0.3, rev: 0.3 }); for (let i = 1; i < 4; i++) this.burst({ pos, type: 'pink', f: 900 / i, q: 0.4, a: 0.02, d: 0.5, gain: 0.34 * k / i, rev: 1, at: 0.11 * i + 0.05 * i * i }); }
  dryFire() { this.burst({ f: 3600, q: 3, d: 0.018, gain: 0.45 }); this.burst({ f: 1500, q: 4, d: 0.03, gain: 0.3, at: 0.012 }); }
  cock() { this.burst({ f: 2300, q: 5, d: 0.02, gain: 0.25 }); this.burst({ f: 3300, q: 5, d: 0.022, gain: 0.3, at: 0.07 }); }
  gunOpen() { this.burst({ f: 1900, q: 4, d: 0.03, gain: 0.4 }); this.burst({ f: 900, q: 3, d: 0.05, gain: 0.3, at: 0.05 }); }
  gunShell(i = 0) { this.burst({ f: 2700 + i * 90, q: 6, d: 0.025, gain: 0.3 }); this.tone({ f: 1900 + i * 60, d: 0.05, gain: 0.05 }); }
  gunClose() { this.burst({ f: 1300, q: 3, d: 0.05, gain: 0.55 }); this.burst({ f: 3000, q: 4, d: 0.025, gain: 0.4, at: 0.03 }); }
  casing(pos) { const f = 3900 + Math.random() * 1500; for (let i = 0; i < 3; i++) this.tone({ pos, f: f * (1 + i * 0.02), d: 0.09 / (i + 1), gain: 0.1 / (i + 1), at: i * (0.12 - i * 0.02), rev: 0.4 }); }
  impact(pos, kind = 'wood') { if (kind === 'metal') { this.metalHit(pos); this.tone({ pos, f: 2600, a: 0.002, d: 0.4, gain: 0.16, slide: 0.45, rev: 0.5 }); } else { this.burst({ pos, f: 700, q: 1.2, a: 0.001, d: 0.09, gain: 0.9, rev: 0.4 }); this.burst({ pos, f: 2400, q: 1, d: 0.05, gain: 0.4, rev: 0.3 }); } }
  // ---- sackcloth
  strawHit(pos) { this.burst({ pos, type: 'pink', f: 520, q: 0.8, a: 0.002, d: 0.14, gain: 1.1, rev: 0.3 }); this.burst({ pos, f: 4200, q: 0.8, a: 0.01, d: 0.2, gain: 0.3, rev: 0.2 }); }
  strawBurst(pos) { this.strawHit(pos); this.burst({ pos, f: 5200, q: 0.5, a: 0.02, d: 0.5, gain: 0.5, rev: 0.3 }); this.burst({ pos, type: 'pink', f: 1500, q: 0.6, a: 0.01, d: 0.32, gain: 0.7, rev: 0.3 }); for (let i = 0; i < 2; i++) this.tone({ pos, f: 1300 + i * 300, type: 'triangle', d: 0.05, gain: 0.12, at: 0.35 + i * 0.13, rev: 0.4 }); this.squeak(pos, 0.7, 0.5); }
  // the thing in their chests that used to say "I love you"
  squeak(pos, k = 1, slide = 1.35) { const f = 560 + Math.random() * 260; for (let i = 0; i < 2; i++) { this.tone({ pos, f: f * (1 + i * 0.5), type: i ? 'triangle' : 'sawtooth', a: 0.02, d: 0.16, gain: 0.09 * k, slide, at: 0, rev: 0.4 }); } }
  giggle(pos) { const f = 640 + Math.random() * 180; for (let i = 0; i < 5; i++) this.tone({ pos, f: f * (1 + 0.12 * Math.sin(i * 2)), type: 'sawtooth', a: 0.012, d: 0.07, gain: 0.075, slide: 0.8, at: i * 0.105, rev: 0.5 }); }
  patter(pos) { this.burst({ pos, type: 'pink', f: 330 + Math.random() * 120, q: 1.4, a: 0.002, d: 0.06, gain: 0.5, rev: 0.25 }); }
  pop(pos) { this.burst({ pos, f: 1700, q: 0.4, a: 0.0006, d: 0.05, gain: 1.4, rev: 0.6 }); this.tone({ pos, f: 420, d: 0.07, gain: 0.3, slide: 0.4, rev: 0.4 }); }
  // ---- the Barker: wood on boards, and a loudspeaker that has not been switched off since the season ended
  stilt(pos, k = 1) { const p = { x: pos.x, y: 0, z: pos.z }; this.tone({ pos: p, f: 118 + Math.random() * 16, type: 'triangle', d: 0.13, gain: 0.95 * k, slide: 0.6, rev: 0.5 }); this.burst({ pos: p, f: 850, q: 1.6, d: 0.04, gain: 0.7 * k, rev: 0.5 }); }
  squeal(pos, k = 1) { this.tone({ pos, f: 1850, a: 0.12, d: 0.7, gain: 0.2 * k, slide: 1.4, rev: 0.6 }); this.tone({ pos, f: 2790, a: 0.2, d: 0.5, gain: 0.1 * k, slide: 1.3, rev: 0.6 }); }
  tannoy(pos, n = 9, k = 1) { let t = 0; for (let i = 0; i < n; i++) { const f = 130 + Math.random() * 90, d = 0.09 + Math.random() * 0.12, v = 600 + Math.random() * 1500; this.tone({ pos, f, type: 'sawtooth', a: 0.01, d, gain: 0.12 * k, slide: 0.86, at: t, rev: 0.7 }); this.burst({ pos, type: 'pink', f: v, q: 5, a: 0.01, d, gain: 0.5 * k, at: t, rev: 0.7 }); t += d + 0.03 + (Math.random() < 0.2 ? 0.16 : 0); } return t; }
  bubbles(pos, gain = 0.5, n = 10, dur = 0.8) { for (let i = 0; i < n; i++) this.tone({ pos, f: 260 + Math.random() * 620, d: 0.05 + Math.random() * 0.07, gain: gain * 0.16, slide: 1.7 + Math.random(), at: Math.random() * dur, rev: 0.6 }); }
  splash(pos, k = 1) { this.burst({ pos, type: 'white', f: 1300, q: 0.5, a: 0.008, d: 0.5, gain: 0.5 * k, rev: 0.6 }); this.burst({ pos, type: 'pink', f: 420, ft: 'lowpass', a: 0.01, d: 0.7, gain: 0.8 * k, rev: 0.5 }); this.bubbles(pos, 0.7 * k, 14, 1.4); }
  // lead soles on terrazzo, and the slosh that comes after
  boot(pos, k = 0.5) { const p = { x: pos.x, y: 0.1, z: pos.z }; this.tone({ pos: p, f: 58, d: 0.3, gain: 0.9 * k, slide: 0.6, rev: 0.7 }); this.burst({ pos: p, type: 'brown', f: 260, ft: 'lowpass', d: 0.22, gain: 0.9 * k, rev: 0.6 }); this.tone({ pos: p, f: 610 + Math.random() * 90, type: 'triangle', d: 0.16, gain: 0.07 * k, rev: 0.7 }); this.burst({ pos: { x: pos.x, y: 1.6, z: pos.z }, type: 'pink', f: 640, q: 1.4, a: 0.12, d: 0.3, gain: 0.2 * k, rev: 0.4, at: 0.12 }); }
  // the air valve on a helmet with no air in it
  regulator(pos, k, fast) { const c = this.ctx; if (!c || (!k && !this.loops.regulator)) return; const l = this.loop('regulator', () => { const o = this.out(pos, 0.35, 1.8), g = c.createGain(); g.gain.value = 0.0001; g.connect(o); const s = this.src(this.white, true), f = this.filt('bandpass', 1250, 3.2), a = c.createGain(), l0 = c.createOscillator(), lg = c.createGain(), fm = c.createGain(); a.gain.value = 0.42; l0.frequency.value = 0.3; lg.gain.value = 0.42; fm.gain.value = 420; l0.connect(lg); lg.connect(a.gain); l0.connect(fm); fm.connect(f.frequency); s.connect(f); f.connect(a); a.connect(g); s.start(); l0.start(); return { g, nodes: [s, l0], p: o.panner, l0 }; }); if (l && l.p) { const t = this.t; l.p.positionX.setTargetAtTime(pos.x, t, 0.05); l.p.positionY.setTargetAtTime(1.7, t, 0.05); l.p.positionZ.setTargetAtTime(pos.z, t, 0.05); l.g.gain.setTargetAtTime(Math.max(0.0001, k * 0.75), t, 0.1); l.l0.frequency.setTargetAtTime(fast ? 0.85 : 0.3, t, 0.3); } if (fast && k > 0.2 && Math.random() < 0.02) this.bubbles({ x: pos.x, y: 1.9, z: pos.z }, 0.8 * k, 5, 0.4); }
  // something enormous, saying something
  whale(gain = 0.5, low = 1) { if (!this.ctx) return; const c = this.ctx, t = this.t, g = c.createGain(), f = this.filt('lowpass', 520, 3); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 1.6); g.gain.setValueAtTime(gain, t + 2.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 6.5); f.connect(g); g.connect(this.out(null, 0.9)); for (const [a, b, e, k] of [[62, 118, 44, 1], [93, 176, 67, 0.6], [31, 40, 26, 1.2]]) { const o = c.createOscillator(), og = c.createGain(); o.type = k === 0.6 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(a * low, t); o.frequency.exponentialRampToValueAtTime(b * low, t + 2.4); o.frequency.exponentialRampToValueAtTime(e * low, t + 6.3); og.gain.value = k; const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.5; vg.gain.value = 2.5; v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + 6.6); o.connect(og); og.connect(f); o.start(t); o.stop(t + 6.6); } }
  // turning something heavy by hand
  crank(on, pos, v = 1) { const c = this.ctx; if (!c) return; if (on) this.loop('crank', () => { const o = this.out(pos, 0.5, 2.5), g = c.createGain(); g.gain.value = 0.0001; g.connect(o); const s = this.src(this.brown, true), f = this.filt('bandpass', 300, 1.2); s.connect(f); f.connect(g); s.start(); return { g, nodes: [s], p: o.panner }; }); const l = this.loops.crank; if (l && l.p && pos) { l.p.positionX.setTargetAtTime(pos.x, this.t, 0.02); l.p.positionZ.setTargetAtTime(pos.z, this.t, 0.02); } this.setLoopGain('crank', on ? 0.6 * v : 0.0001, 0.08); }
  ratchet(pos) { this.burst({ pos, f: 2300, q: 4, d: 0.025, gain: 0.5, rev: 0.6 }); this.tone({ pos, f: 480, type: 'square', d: 0.03, gain: 0.06, rev: 0.5 }); }
  leaveMotel() { for (const n of ['patter', 'ice', 'lap', 'cart', 'breath']) this.stopLoop(n, 0.8); }
  // the cart: a rumble, and one wheel that needs oil
  cart(pos, speed) {
    const c = this.ctx; if (!c) return; const l = this.loop('cart', () => { const o = this.out(pos, 0.45, 2.2), g = c.createGain(); g.gain.value = 0.0001; g.connect(o); const s = this.src(this.brown, true), f = this.filt('lowpass', 340); s.connect(f); f.connect(g); s.start(); const q = c.createOscillator(), qg = c.createGain(), am = c.createOscillator(), ag = c.createGain(), fm = c.createGain(); q.type = 'triangle'; q.frequency.value = 1650; qg.gain.value = 0.0; am.frequency.value = 1.5; ag.gain.value = 0.075; am.connect(ag); ag.connect(qg.gain); fm.gain.value = 240; am.connect(fm); fm.connect(q.frequency); q.connect(qg); qg.connect(g); q.start(); am.start(); return { g, nodes: [s, q, am], p: o.panner, am }; });
    if (l && l.p) { const t = this.t; l.p.positionX.setTargetAtTime(pos.x, t, 0.05); l.p.positionZ.setTargetAtTime(pos.z, t, 0.05); l.g.gain.setTargetAtTime(Math.max(0.0001, Math.min(1, speed) * 0.95), t, 0.08); l.am.frequency.setTargetAtTime(0.6 + speed * 1.3, t, 0.1); }
  }
  // breath through wet cloth, loud when she is close
  breath(pos, k) { const c = this.ctx; if (!c) return; const l = this.loop('breath', () => { const o = this.out(pos, 0.25, 1.1), g = c.createGain(); g.gain.value = 0.0001; g.connect(o); const s = this.src(this.pink, true), f = this.filt('bandpass', 720, 1.6), a = c.createGain(), l0 = c.createOscillator(), lg = c.createGain(); a.gain.value = 0.5; l0.frequency.value = 0.42; lg.gain.value = 0.5; l0.connect(lg); lg.connect(a.gain); s.connect(f); f.connect(a); a.connect(g); s.start(); l0.start(); return { g, nodes: [s, l0], p: o.panner, l0 }; }); if (l && l.p) { const t = this.t; l.p.positionX.setTargetAtTime(pos.x, t, 0.05); l.p.positionY.setTargetAtTime(2.1, t, 0.05); l.p.positionZ.setTargetAtTime(pos.z, t, 0.05); l.g.gain.setTargetAtTime(Math.max(0.0001, k), t, 0.1); l.l0.frequency.setTargetAtTime(0.4 + k * 0.7, t, 0.2); } }
  knock(pos, n = 3) { for (let i = 0; i < n; i++) { this.tone({ pos, f: 150, d: 0.09, gain: 0.55, at: i * 0.32, slide: 0.7, rev: 0.6 }); this.burst({ pos, f: 900, q: 1.6, d: 0.04, gain: 0.5, at: i * 0.32, rev: 0.6 }); } }
  jingle(pos, k = 1) { for (let i = 0; i < 9 * k; i++) this.tone({ pos, f: 3200 + Math.random() * 3600, d: 0.09 + Math.random() * 0.12, gain: 0.05 * k, at: Math.random() * 0.4, rev: 0.3 }); }
  ding(pos) { for (const [f, g] of [[2093, 0.3], [4190, 0.16], [6300, 0.08], [2110, 0.2]]) this.tone({ pos, f, d: 1.9, gain: g, a: 0.002, rev: 0.6 }); this.click(pos); }
  shush(pos, d = 1.4, gain = 0.5) { this.burst({ pos, f: 5200, q: 0.5, a: d * 0.35, d: d * 0.65, gain, rev: 0.5 }); this.burst({ pos, type: 'pink', f: 2600, q: 0.8, a: d * 0.3, d: d * 0.6, gain: gain * 0.6, rev: 0.5 }); }
  gasp(pos) { if (!this.ctx) return; const c = this.ctx, t = this.t, s = this.src(this.pink), f = this.filt('bandpass', 500, 2.2), g = c.createGain(); f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(2300, t + 0.42); this.env(g, t, 0.36, 0.95, 0.16); s.connect(f); f.connect(g); g.connect(this.out(pos, 0.6, 2.5)); s.start(t); s.stop(t + 0.7); }
  valve(pos) { this.creak(pos, 0.5, 0.2, 310 + Math.random() * 60); this.burst({ pos, type: 'pink', f: 1500, q: 0.8, a: 0.1, d: 0.35, gain: 0.12, rev: 0.4 }); }
  drain(pos, dur = 9) { if (!this.ctx) return; const c = this.ctx, t = this.t, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.75, t + 1.2); g.gain.setValueAtTime(0.75, t + dur - 1.5); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4); g.connect(this.out(pos, 0.7, 6)); for (const [b, f0, f1, q] of [['brown', 300, 900, 0.8], ['white', 700, 2600, 0.7]]) { const s = this.src(this[b], true), f = this.filt('bandpass', f0, q); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const m = c.createGain(); m.gain.value = b === 'brown' ? 1.3 : 0.25; s.connect(f); f.connect(m); m.connect(g); s.start(t); s.stop(t + dur + 0.6); } for (let i = 0; i < dur * 5; i++) this.tone({ pos, f: 90 + Math.random() * 180, d: 0.12, gain: 0.16, slide: 1.9, at: dur * (0.35 + 0.65 * Math.random()), rev: 0.7 }); }

  // ---------------------------------------------------------------- one-shots
  step(surface, pos, run) {
    const k = run ? 1.25 : 1;
    if (surface === 'wet') { // grit underfoot, then a little splash
      this.burst({ pos, type: 'pink', f: 1500, ft: 'lowpass', d: 0.06, gain: 0.26 * k, rev: 0.12, rate: 0.9 + Math.random() * 0.3 });
      this.burst({ pos, f: 3600 + Math.random() * 1600, q: 0.9, a: 0.015, d: 0.12 + Math.random() * 0.08, gain: 0.075 * k, rev: 0.1, at: 0.02 });
    } else if (surface === 'tile') { this.burst({ pos, f: 1900 + Math.random() * 500, q: 1.1, d: 0.05, gain: 0.34 * k, rev: 0.6 }); this.tone({ pos, f: 190 + Math.random() * 30, d: 0.07, gain: 0.12 * k, rev: 0.6 }); if (run) this.burst({ pos, f: 3800, q: 2, d: 0.03, gain: 0.1, rev: 0.7, at: 0.03 }); }
    else if (surface === 'carpet') this.burst({ pos, type: 'pink', f: 420, ft: 'lowpass', d: 0.09, gain: 0.22 * k, rev: 0.05, rate: 0.8 + Math.random() * 0.4 });
    else {
      this.burst({ pos, type: 'pink', f: 1100, ft: 'lowpass', d: 0.07, gain: 0.28 * k, rev: 0.25, rate: 0.9 + Math.random() * 0.3 });
      this.tone({ pos, f: 85 + Math.random() * 20, d: 0.09, gain: 0.12 * k, rev: 0.2 });
      if (Math.random() < 0.07) this.creak(pos, 0.5, 0.06);
    }
  }
  creak(pos, dur = 1.2, gain = 0.12, base = 95, at = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = this.t + at, o = c.createOscillator(), g = c.createGain(), f = this.filt('bandpass', 700, 4);
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base, t);
    for (let i = 1; i < 12; i++) o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.8), t + (dur * i) / 12);
    const am = c.createOscillator(); am.frequency.value = 26 + Math.random() * 20; const ag = c.createGain(); ag.gain.value = 0.5; am.connect(ag); ag.connect(g.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.08); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.out(pos, 0.35));
    o.start(t); am.start(t); o.stop(t + dur + 0.1); am.stop(t + dur + 0.1);
  }
  thud(pos, gain = 0.5) { this.tone({ pos, f: 70, d: 0.25, gain, slide: 0.6, rev: 0.4 }); this.burst({ pos, type: 'brown', f: 300, ft: 'lowpass', d: 0.2, gain: gain * 0.8, rev: 0.4 }); }
  slam(pos) { this.thud(pos, 0.9); this.burst({ pos, f: 2400, q: 1, d: 0.05, gain: 0.3, rev: 0.6 }); }
  click(pos) { this.burst({ pos, f: 3500, q: 3, d: 0.015, gain: 0.35, rev: 0.1 }); }
  switchClick(pos) { this.click(pos); this.tone({ pos, f: 900, d: 0.02, gain: 0.05 }); }
  pickup() { this.burst({ type: 'pink', f: 900, d: 0.18, a: 0.04, gain: 0.15, rev: 0.1 }); this.tone({ f: 660, d: 0.25, gain: 0.04, at: 0.06, rev: 0.4 }); this.tone({ f: 990, d: 0.35, gain: 0.03, at: 0.12, rev: 0.4 }); }
  poof(pos) { this.burst({ pos, type: 'pink', f: 320, ft: 'lowpass', a: 0.04, d: 0.25, gain: 0.35, rev: 0.05 }); }
  drawer(pos, open = true) {
    this.burst({ pos, type: 'pink', f: open ? 700 : 600, q: 1.5, a: 0.05, d: 0.35, gain: 0.22, rev: 0.15, rate: 0.6 });
    this.tone({ pos, f: 140, d: 0.08, gain: 0.12, at: 0.38, rev: 0.2 });
    if (open) this.burst({ pos, f: 5000, q: 6, d: 0.04, gain: 0.08, at: 0.4 });
  }
  rattle(pos) { for (let i = 0; i < 6; i++) this.burst({ pos, f: 4000 + Math.random() * 3000, q: 8, d: 0.03, gain: 0.08, at: i * 0.05 + Math.random() * 0.03 }); }
  unlock(pos) { this.burst({ pos, f: 2200, q: 4, d: 0.03, gain: 0.4 }); this.burst({ pos, f: 1200, q: 3, d: 0.05, gain: 0.3, at: 0.12 }); this.tone({ pos, f: 180, d: 0.08, gain: 0.15, at: 0.12 }); }
  keyBeep(pos) { this.tone({ pos, f: 1850, type: 'square', d: 0.06, gain: 0.05, rev: 0.05 }); }
  keyError(pos) { this.tone({ pos, f: 220, type: 'square', d: 0.18, gain: 0.07 }); this.tone({ pos, f: 180, type: 'square', d: 0.25, gain: 0.07, at: 0.22 }); }
  keyOk(pos) { [880, 1175, 1760].forEach((f, i) => this.tone({ pos, f, type: 'square', d: 0.12, gain: 0.05, at: i * 0.1 })); }
  wheel(pos) { this.burst({ pos, f: 3200, q: 5, d: 0.02, gain: 0.2 }); }
  chime(pos, n, onEach) {
    for (let i = 0; i < n; i++) {
      const last = i === n - 1 && n > 12;
      this.bell({ pos, f: last ? 186 : 196, gain: 0.28, d: 5, at: i * 1.55, detune: last ? 1.07 : 1 });
      if (onEach) setTimeout(() => onEach(i), i * 1550);
    }
  }
  tvOn(pos) { this.thud(pos, 0.15); this.burst({ pos, f: 3000, d: 0.5, gain: 0.25, rev: 0.1 }); this.tone({ pos, f: 7800, d: 1.6, gain: 0.008 }); }
  channel(pos) { this.click(pos); this.burst({ pos, f: 2800, d: 0.25, gain: 0.15 }); }
  sparks(pos) { for (let i = 0; i < 14; i++) this.burst({ pos, f: 4000 + Math.random() * 4000, q: 1, d: 0.02 + Math.random() * 0.04, gain: 0.25, at: Math.random() * 0.6 }); }
  powerOn() {
    this.thud(null, 0.8);
    this.tone({ f: 40, d: 2.2, gain: 0.3, slide: 1.5, rev: 0.3 });
    this.tone({ f: 120, type: 'sawtooth', a: 0.6, d: 1.4, gain: 0.03, rev: 0.4 });
  }
  powerDown() { this.tone({ f: 120, type: 'sawtooth', d: 1.2, gain: 0.05, slide: 0.3 }); this.thud(null, 0.3); }
  stinger(gain = 0.25) {
    if (!this.ctx) return;
    const c = this.ctx, t = this.t, f = this.filt('lowpass', 200, 3), g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.3); f.frequency.exponentialRampToValueAtTime(300, t + 3);
    f.connect(g); g.connect(this.out(null, 0.6));
    for (const fr of [55, 58.27, 110.5, 116.5, 233]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + 3.6); }
    this.burst({ type: 'brown', f: 150, ft: 'lowpass', d: 1.2, gain: gain * 2, rev: 0.6 });
  }
  heartbeat(n = 4) { for (let i = 0; i < n; i++) { this.tone({ f: 55, d: 0.12, gain: 0.35, at: i * 0.9, slide: 0.7 }); this.tone({ f: 50, d: 0.14, gain: 0.25, at: i * 0.9 + 0.22, slide: 0.7 }); } }
  whisper(pos) {
    for (let i = 0; i < 5; i++) this.burst({ pos, type: 'pink', f: 1800 + Math.random() * 2400, q: 6, a: 0.08, d: 0.25 + Math.random() * 0.3, gain: 0.06, at: i * 0.35 + Math.random() * 0.2, rev: 0.6 });
  }
  footstepsAbove(points, interval = 0.62, cb) {
    points.forEach((p, i) => {
      setTimeout(() => { this.thud(p, 0.45); this.burst({ pos: p, type: 'brown', f: 200, ft: 'lowpass', d: 0.15, gain: 0.3, rev: 0.5 }); if (Math.random() < 0.4) this.creak(p, 0.6, 0.05, 70); cb && cb(i); }, i * interval * 1000);
    });
  }
  phoneRing(pos) {
    if (!this.ctx) return () => {};
    let alive = true;
    const ringOnce = () => {
      if (!alive) return;
      const c = this.ctx, t = this.t, g = c.createGain(); g.connect(this.out(pos, 0.35, 1.5));
      g.gain.value = 0;
      for (let i = 0; i < 40; i++) { const tt = t + i * 0.05; g.gain.setValueAtTime(0.22, tt); g.gain.setValueAtTime(0.02, tt + 0.025); }
      g.gain.setValueAtTime(0, t + 2);
      for (const [f, a] of [[1150, 1], [1480, 0.7], [2900, 0.3], [3600, 0.2]]) { const o = c.createOscillator(); o.frequency.value = f; const og = c.createGain(); og.gain.value = a * 0.5; o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.05); }
      this._ring = setTimeout(ringOnce, 4000);
    };
    ringOnce();
    return () => { alive = false; clearTimeout(this._ring); };
  }
  dialTone(on) {
    if (on) this.loop('dial', () => {
      const c = this.ctx, g = c.createGain(); g.gain.value = 0.03; g.connect(this.duck);
      const s = this.src(this.white, true); const f = this.filt('bandpass', 1400, 1.2); s.connect(f); f.connect(g); s.start();
      return { g, nodes: [s] };
    });
    else this.stopLoop('dial', 0.3);
  }
  musicBox(pos, slow = false) {
    // a small minor-key lullaby that winds down
    const notes = [[76, 1], [79, 1], [83, 2], [81, 1], [79, 1], [76, 2], [74, 1], [76, 1], [79, 2], [71, 2], [72, 1], [76, 1], [79, 1], [78, 1], [76, 3]];
    let t = 0;
    notes.forEach(([m, len], i) => {
      const f = 440 * Math.pow(2, (m - 69) / 12);
      const stretch = 1 + (i / notes.length) * (slow ? 1.4 : 0.6);
      this.tone({ pos, f, d: 1.2, gain: 0.08, at: t, rev: 0.6 });
      this.tone({ pos, f: f * 3.01, d: 0.3, gain: 0.02, at: t, rev: 0.6 });
      this.tone({ pos, f: f * 0.5, d: 0.8, gain: 0.015, at: t, rev: 0.6 });
      t += 0.34 * len * stretch;
    });
    return t;
  }
  duckAll(v, tc = 0.2) { if (this.duck) this.duck.gain.setTargetAtTime(v, this.t, tc); }
}
