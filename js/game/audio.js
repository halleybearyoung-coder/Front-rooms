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

  // ---------------------------------------------------------------- one-shots
  step(surface, pos, run) {
    const k = run ? 1.25 : 1;
    if (surface === 'carpet') this.burst({ pos, type: 'pink', f: 420, ft: 'lowpass', d: 0.09, gain: 0.22 * k, rev: 0.05, rate: 0.8 + Math.random() * 0.4 });
    else {
      this.burst({ pos, type: 'pink', f: 1100, ft: 'lowpass', d: 0.07, gain: 0.28 * k, rev: 0.25, rate: 0.9 + Math.random() * 0.3 });
      this.tone({ pos, f: 85 + Math.random() * 20, d: 0.09, gain: 0.12 * k, rev: 0.2 });
      if (Math.random() < 0.07) this.creak(pos, 0.5, 0.06);
    }
  }
  creak(pos, dur = 1.2, gain = 0.12, base = 95) {
    if (!this.ctx) return;
    const c = this.ctx, t = this.t, o = c.createOscillator(), g = c.createGain(), f = this.filt('bandpass', 700, 4);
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
  speak(text, { pitch = 0.2, rate = 0.72, volume = 1 } = {}) {
    return new Promise((res) => {
      if (!('speechSynthesis' in window)) { setTimeout(res, text.length * 70); return; }
      const u = new SpeechSynthesisUtterance(text);
      u.pitch = pitch; u.rate = rate; u.volume = volume * this.vol;
      const vs = speechSynthesis.getVoices();
      const v = vs.find((x) => /en[-_]/i.test(x.lang) && /male|daniel|fred|alex|google uk english male/i.test(x.name)) || vs.find((x) => /^en/i.test(x.lang));
      if (v) u.voice = v;
      let done = false; const fin = () => { if (!done) { done = true; res(); } };
      u.onend = fin; u.onerror = fin;
      setTimeout(fin, 2000 + text.length * 110);
      speechSynthesis.speak(u);
    });
  }
  duckAll(v, tc = 0.2) { if (this.duck) this.duck.gain.setTargetAtTime(v, this.t, tc); }
}
