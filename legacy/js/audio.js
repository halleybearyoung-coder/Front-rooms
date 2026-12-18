// All sound is synthesised live with WebAudio: hum, footsteps, knocks, static, radio tones.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.loops = [];
    this.timers = [];
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.amb = ctx.createGain(); this.amb.connect(this.master);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.6, 2.8);
    const rg = ctx.createGain(); rg.gain.value = 0.55;
    this.reverb.connect(rg); rg.connect(this.master);
    this.white = this.makeNoise('white');
    this.brown = this.makeNoise('brown');
    this.pink = this.makeNoise('pink');
  }

  get ok() { return !!this.ctx; }
  get t() { return this.ctx.currentTime; }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.t, 0.05);
  }

  makeNoise(type, seconds = 4) {
    const ctx = this.ctx, len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'white') d[i] = w;
      else if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.05) * 2.5; }
    }
    return buf;
  }

  makeImpulse(dur, decay) {
    const ctx = this.ctx, len = ctx.sampleRate * dur;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  updateListener(cam) {
    if (!this.ctx) return;
    const L = this.ctx.listener, p = cam.position;
    const f = cam.getWorldDirection(this._f || (this._f = cam.position.clone()));
    const t = this.t;
    if (L.positionX) {
      L.positionX.setTargetAtTime(p.x, t, 0.02); L.positionY.setTargetAtTime(p.y, t, 0.02); L.positionZ.setTargetAtTime(p.z, t, 0.02);
      L.forwardX.setTargetAtTime(f.x, t, 0.02); L.forwardY.setTargetAtTime(f.y, t, 0.02); L.forwardZ.setTargetAtTime(f.z, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else {
      L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }

  // Output chain: optional 3D position and reverb send. Returns the node to connect sources into.
  out({ pos = null, rev = 0.25, bus = null } = {}) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    let tail = g;
    if (pos) {
      const p = ctx.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.2; p.rolloffFactor = 1.3; p.maxDistance = 60;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
      else p.setPosition(pos.x, pos.y, pos.z);
      g.connect(p); tail = p;
    }
    tail.connect(bus || this.sfx);
    if (rev > 0) {
      const s = ctx.createGain(); s.gain.value = rev;
      tail.connect(s); s.connect(this.reverb);
    }
    return g;
  }

  noiseSrc(buf = this.white, loop = false) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = loop;
    if (!loop) s.playbackRate.value = 0.9 + Math.random() * 0.2;
    return s;
  }

  env(gainNode, t0, a, peak, d, sustainEnd = null) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t0);
    g.linearRampToValueAtTime(peak, t0 + a);
    g.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    return t0 + a + d;
  }

  osc(type, freq, dest, t0, dur, peak = 0.2, a = 0.005) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    o.connect(g); g.connect(dest);
    const end = this.env(g, t0, a, peak, dur);
    o.start(t0); o.stop(end + 0.05);
    return o;
  }

  filtered(buf, type, freq, Q, dest, t0, dur, peak, a = 0.005) {
    const s = this.noiseSrc(buf), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = Q;
    s.connect(f); f.connect(g); g.connect(dest);
    const end = this.env(g, t0, a, peak, dur);
    s.start(t0, Math.random() * 2); s.stop(end + 0.05);
    return { s, f, g };
  }

  /* ---------------- one-shots ---------------- */
  step(run = false, surface = 'carpet') {
    if (!this.ok) return;
    const t = this.t, d = this.out({ rev: 0.12 });
    const f = surface === 'carpet' ? 380 + Math.random() * 220 : 900 + Math.random() * 400;
    this.filtered(this.brown, 'lowpass', f, 0.8, d, t, run ? 0.11 : 0.15, run ? 0.9 : 0.6, 0.008);
    this.filtered(this.white, 'bandpass', 2400, 1.5, d, t + 0.01, 0.05, 0.03);
  }

  click() {
    if (!this.ok) return;
    const t = this.t, d = this.out({ rev: 0.1 });
    this.osc('square', 2200, d, t, 0.02, 0.05);
    this.filtered(this.white, 'highpass', 3000, 1, d, t, 0.03, 0.12);
  }

  pickup() {
    if (!this.ok) return;
    const t = this.t, d = this.out({ rev: 0.3 });
    const o = this.osc('triangle', 520, d, t, 0.35, 0.16);
    o.frequency.exponentialRampToValueAtTime(980, t + 0.12);
    this.osc('sine', 1320, d, t + 0.09, 0.4, 0.06);
  }

  beep(i = 0) {
    if (!this.ok) return;
    this.osc('square', 820 + i * 35, this.out({ rev: 0.05 }), this.t, 0.07, 0.06);
  }

  error() {
    if (!this.ok) return;
    const t = this.t, d = this.out({ rev: 0.1 });
    this.osc('sawtooth', 110, d, t, 0.4, 0.12);
    this.osc('sawtooth', 116, d, t, 0.4, 0.12);
  }

  success() {
    if (!this.ok) return;
    const t = this.t, d = this.out({ rev: 0.25 });
    this.osc('square', 660, d, t, 0.12, 0.05);
    this.osc('square', 990, d, t + 0.12, 0.25, 0.05);
  }

  thud(pos, big = false) {
    if (!this.ok) return;
    const t = this.t, d = this.out({ pos, rev: big ? 0.9 : 0.5 });
    const o = this.osc('sine', big ? 55 : 85, d, t, big ? 0.7 : 0.25, big ? 0.9 : 0.6);
    o.frequency.exponentialRampToValueAtTime(big ? 32 : 50, t + 0.3);
    this.filtered(this.brown, 'lowpass', big ? 500 : 280, 0.7, d, t, big ? 0.5 : 0.15, big ? 1.2 : 0.7);
  }

  unlock(pos) {
    if (!this.ok) return;
    const t = this.t, d = this.out({ pos, rev: 0.4 });
    this.filtered(this.white, 'bandpass', 1800, 3, d, t, 0.05, 0.4);
    this.filtered(this.brown, 'lowpass', 300, 1, d, t + 0.08, 0.2, 0.8);
    this.osc('sine', 75, d, t + 0.08, 0.25, 0.5);
    this.filtered(this.white, 'bandpass', 3200, 4, d, t + 0.25, 0.04, 0.25);
  }

  creak(pos, dur = 1.3) {
    if (!this.ok) return;
    const ctx = this.ctx, t = this.t, d = this.out({ pos, rev: 0.6 });
    const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    const n = 24, curve = new Float32Array(n);
    let f = 70 + Math.random() * 40;
    for (let i = 0; i < n; i++) { f += (Math.random() - 0.45) * 25; curve[i] = Math.max(40, f); }
    o.frequency.setValueCurveAtTime(curve, t, dur);
    bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 6;
    o.connect(bp); bp.connect(g); g.connect(d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.1);
    g.gain.setValueAtTime(0.3, t + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  }

  knock(pos, n = 3) {
    if (!this.ok) return;
    for (let i = 0; i < n; i++) {
      const t = this.t + i * 0.34 + Math.random() * 0.04, d = this.out({ pos, rev: 0.7 });
      const o = this.osc('sine', 110, d, t, 0.2, 0.7);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.15);
      this.filtered(this.brown, 'lowpass', 420, 1, d, t, 0.12, 1.0);
    }
  }

  slam(pos) { this.thud(pos, true); }

  tick(pos, vol = 0.25) {
    if (!this.ok) return;
    const t = this.t, d = this.out({ pos, rev: 0.5 });
    this.filtered(this.white, 'bandpass', 3800, 8, d, t, 0.03, vol);
    this.osc('sine', 1900, d, t, 0.03, vol * 0.3);
  }

  whisper(pos, dur = 2.2) {
    if (!this.ok) return;
    const ctx = this.ctx, t = this.t, d = this.out({ pos, rev: 0.8 });
    for (let band = 0; band < 2; band++) {
      const s = this.noiseSrc(this.white), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = 5 + band * 3;
      for (let k = 0; k * 0.09 < dur; k++) {
        f.frequency.setValueAtTime(1200 + Math.random() * 2800, t + k * 0.09);
        g.gain.setValueAtTime(Math.random() < 0.25 ? 0.0 : 0.1 + Math.random() * 0.25, t + k * 0.09);
      }
      g.gain.setValueAtTime(0, t + dur);
      s.connect(f); f.connect(g); g.connect(d);
      s.start(t, Math.random()); s.stop(t + dur + 0.1);
    }
  }

  staticBurst(dur = 0.6, vol = 0.25, pos = null) {
    if (!this.ok) return;
    const t = this.t, d = this.out({ pos, rev: 0.1 });
    this.filtered(this.white, 'highpass', 900, 0.7, d, t, dur, vol, 0.01);
  }

  tone(freq, dur = 0.6, vol = 0.18, pos = null) {
    if (!this.ok) return;
    const ctx = this.ctx, t = this.t, d = this.out({ pos, rev: 0.6 });
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = freq; o2.frequency.value = freq * 2.003;
    lfo.frequency.value = 5.5; lg.gain.value = freq * 0.01;
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol, t + dur - 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [o, o2, lfo].forEach((x) => { x.start(t); x.stop(t + dur + 0.05); });
  }

  phoneRing(pos) {
    if (!this.ok) return;
    const ctx = this.ctx, t = this.t, d = this.out({ pos, rev: 0.5 });
    for (let r = 0; r < 2; r++) {
      const t0 = t + r * 0.55;
      const g = ctx.createGain(); g.connect(d);
      const am = ctx.createOscillator(), amg = ctx.createGain();
      am.type = 'square'; am.frequency.value = 20; amg.gain.value = 0.08;
      am.connect(amg); amg.connect(g.gain);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.09, t0 + 0.02);
      g.gain.setValueAtTime(0.09, t0 + 0.42); g.gain.linearRampToValueAtTime(0.0001, t0 + 0.45);
      for (const f of [440, 480]) {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f * 2;
        o.connect(g); o.start(t0); o.stop(t0 + 0.5);
      }
      am.start(t0); am.stop(t0 + 0.5);
    }
  }

  clack(pos) {
    if (!this.ok) return;
    const t = this.t, d = this.out({ pos, rev: 0.4 });
    this.filtered(this.white, 'bandpass', 1500, 2, d, t, 0.04, 0.6);
    this.filtered(this.brown, 'lowpass', 200, 1, d, t, 0.12, 0.6);
  }

  powerOn() {
    if (!this.ok) return;
    const t = this.t, d = this.out({ rev: 0.9 });
    const o = this.osc('sawtooth', 40, d, t, 1.6, 0.25, 0.3);
    o.frequency.exponentialRampToValueAtTime(120, t + 1.2);
    this.filtered(this.brown, 'lowpass', 300, 1, d, t, 0.8, 1.2);
  }

  speak(text, { pitch = 0.2, rate = 0.72, volume = 0.9 } = {}) {
    try {
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(text);
      u.pitch = pitch; u.rate = rate; u.volume = volume * this.volume;
      const voices = speechSynthesis.getVoices();
      const v = voices.find((x) => /en[-_]GB/i.test(x.lang)) || voices.find((x) => /^en/i.test(x.lang));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { /* speech is optional */ }
  }

  /* ---------------- sustained sources (return a handle) ---------------- */
  staticLoop(pos = null, vol = 0.05) {
    if (!this.ok) return { set() {}, stop() {} };
    const ctx = this.ctx, d = this.out({ pos, rev: 0.15 });
    const s = this.noiseSrc(this.white, true), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 700;
    s.connect(hp); hp.connect(g); g.connect(d);
    g.gain.value = vol;
    s.start();
    return {
      set: (v) => g.gain.setTargetAtTime(v, this.t, 0.05),
      stop: () => { g.gain.setTargetAtTime(0, this.t, 0.05); setTimeout(() => { try { s.stop(); } catch (e) {} }, 300); },
    };
  }

  humLoop(pos = null, vol = 0.04) {
    if (!this.ok) return { set() {}, stop() {} };
    const ctx = this.ctx, d = this.out({ pos, rev: 0.2, bus: this.amb });
    const g = ctx.createGain(); g.gain.value = 0; g.connect(d);
    const oscs = [120, 240, 360].map((f, i) => {
      const o = ctx.createOscillator(); o.type = i ? 'sine' : 'sawtooth'; o.frequency.value = f + Math.random() * 0.6;
      const og = ctx.createGain(); og.gain.value = [0.25, 0.4, 0.15][i];
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      o.connect(og); og.connect(lp); lp.connect(g); o.start();
      return o;
    });
    const buzz = this.noiseSrc(this.white, true), bp = ctx.createBiquadFilter(), bg = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 6500; bp.Q.value = 3; bg.gain.value = 0.05;
    buzz.connect(bp); bp.connect(bg); bg.connect(g); buzz.start();
    g.gain.setTargetAtTime(vol, this.t, 0.3);
    return {
      set: (v) => g.gain.setTargetAtTime(v, this.t, 0.05),
      stop: () => { g.gain.setTargetAtTime(0, this.t, 0.1); setTimeout(() => { oscs.forEach((o) => o.stop()); buzz.stop(); }, 600); },
    };
  }

  /* ---------------- ambience beds ---------------- */
  stopAmbient() {
    this.loops.forEach((l) => l.stop());
    this.loops = [];
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  bed(buf, type, freq, vol) {
    const ctx = this.ctx, s = this.noiseSrc(buf, true), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.frequency.value = freq;
    s.connect(f); f.connect(g); g.connect(this.amb);
    g.gain.value = 0; g.gain.setTargetAtTime(vol, this.t, 1.5);
    s.start();
    const h = { set: (v) => g.gain.setTargetAtTime(v, this.t, 0.4), stop: () => { g.gain.setTargetAtTime(0, this.t, 0.3); setTimeout(() => s.stop(), 1500); }, f };
    this.loops.push(h);
    return h;
  }

  drone(freqs, vol, cutoff = 180) {
    const ctx = this.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 4;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.07; lg.gain.value = cutoff * 0.5; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const oscs = freqs.map((f) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    lp.connect(g); g.connect(this.amb);
    g.gain.value = 0; g.gain.setTargetAtTime(vol, this.t, 2);
    const h = { set: (v) => g.gain.setTargetAtTime(v, this.t, 0.5), stop: () => { g.gain.setTargetAtTime(0, this.t, 0.3); setTimeout(() => { oscs.forEach((o) => o.stop()); lfo.stop(); }, 1500); } };
    this.loops.push(h);
    return h;
  }

  ambient(kind) {
    if (!this.ok) return;
    this.stopAmbient();
    if (kind === 'menu') {
      this.bed(this.brown, 'lowpass', 160, 0.25);
      this.drone([41.2, 41.5], 0.05, 120);
    } else if (kind === 'house') {
      this.bed(this.brown, 'lowpass', 180, 0.28);
      this.drone([50, 100.3], 0.018, 300);
    } else if (kind === 'maze') {
      this.bed(this.brown, 'lowpass', 120, 0.32);
      this.drone([36.7, 37.1, 55], 0.05, 140);
    } else if (kind === 'last') {
      this.bed(this.brown, 'lowpass', 140, 0.3);
      this.bed(this.pink, 'bandpass', 600, 0.015);
      this.drone([27.5, 27.8, 41.2, 55.1], 0.09, 160);
    }
  }

  later(ms, fn) { this.timers.push(setTimeout(fn, ms)); }
}

export const audio = new AudioSys();
