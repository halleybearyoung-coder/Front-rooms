// The sound engine. Sits on top of audio.js (which knows what each thing in the game should sound like) and changes how it is
// heard: every room has its own echo, walls muffle what is behind them, distance dulls it, impacts are layered recordings-that-
// never-were from synth.js, characters speak with the voices in voice.js, and there is music that knows how much trouble you are in.
import { Audio } from './audio.js';
import { SPACES } from './synth.js';

const TWO = { thud: 3, knock: 3, tick: 4, latch: 3, casing: 3, gun: 3, creak: 4, stone: 3, straw: 3, burst: 2, slice: 3, stab: 3, metal: 3 };
const LINES = {
  barker: ['roll up. roll up!', 'everybody wins!', 'who wants a prize?', 'step right up!', 'don\'t be late.', 'come back!', 'where are you?', 'it is only the start of the season!'],
  prize: ['play with me.', 'everybody wins!', 'don\'t go.', 'hee hee hee.', 'you are my prize.', 'i like your heart.'],
  watcher: ['look at me.', 'behind you.', 'look.', 'i see you.', 'don\'t turn around.'],
  house: ['hello?', 'who is in the house?', 'listen.', 'behind you.'],
  housekeeper: ['housekeeping.', 'i hear you.', 'turn down service.', 'who is there?', 'do not disturb.'],
  diver: ['who left the light on?', 'i see your light.', 'turn it down.', 'it is so cold.'],
  dummy: ['how do i look?', 'please do not touch.', 'stay still.', 'you are next.'],
};
export class Sound extends Audio {
  init() {
    const fresh = !this.ctx; super.init(); if (!this.ctx || !fresh) return; const c = this.ctx; this.ear = { x: 0, y: 1.6, z: 0 }; this.live = new Map(); this.pool = {}; this.wait = {}; this.lib = {}; this.lastV = {}; this.said = {}; this.danger = 0; this.clock = 0;
    // out: gentle tape warmth, a little weight and air, then a limiter so a gunshot can be loud without breaking up
    this.master.disconnect(); const warm = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 1.25) / Math.tanh(1.25); } warm.curve = cv; const hp = this.filt('highpass', 28), low = this.filt('lowshelf', 110), high = this.filt('highshelf', 6500), glue = c.createDynamicsCompressor(), lim = c.createDynamicsCompressor(); low.gain.value = 2.5; high.gain.value = 1.5; glue.threshold.value = -20; glue.ratio.value = 2.2; glue.attack.value = 0.018; glue.release.value = 0.22; lim.threshold.value = -4; lim.ratio.value = 18; lim.knee.value = 3; lim.attack.value = 0.002; lim.release.value = 0.12; this.master.connect(hp); hp.connect(low); low.connect(high); high.connect(glue); glue.connect(warm); warm.connect(lim); lim.connect(c.destination); this.meterAt = lim;
    // two echo chambers, so walking from one room to the next can cross-fade
    this.rev.disconnect(); this.rev = c.createGain(); this.rooms = [0, 1].map(() => { const k = c.createConvolver(), g = c.createGain(); g.gain.value = 0; this.rev.connect(k); k.connect(g); g.connect(this.bus); return { k, g }; }); this.roomI = 0;
    this.music = c.createGain(); this.music.gain.value = 0.55; this.music.connect(this.duck); this.talk = c.createGain(); this.talk.connect(this.bus);
    try { this.worker = new Worker(new URL('./synthworker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = (e) => { const p = this.wait[e.data.id]; delete this.wait[e.data.id]; if (p) p(e.data.err ? null : e.data); }; this.worker.onerror = () => { this.worker = null; for (const k of Object.keys(this.wait)) { this.wait[k](null); delete this.wait[k]; } }; } catch { this.worker = null; }
    this.space('room'); for (const k of ['thud', 'knock', 'tick', 'latch', 'slam', 'creak', 'metal', 'stinger', 'heart']) this.stock(k);
  }
  // ask the worker for a sound; fall back to doing it here if workers aren't allowed
  async make(kind, a, b) { let o = null; if (this.worker) o = await new Promise((res) => { const id = (this._id = (this._id || 0) + 1); this.wait[id] = res; this.worker.postMessage({ id, kind, a, b }); setTimeout(() => { if (this.wait[id]) { delete this.wait[id]; res(null); } }, 9000); }); if (!o) o = (await import('./synthworker.js')).work({ kind, a, b }); const buf = this.ctx.createBuffer(o.ch.length, o.ch[0].length, o.sr); o.ch.forEach((d, i) => buf.copyToChannel(d, i)); return buf; }
  stock(name, kind = 'fx', arg = name, n = TWO[name] || 1) { if (this.lib[name]) return; const L = (this.lib[name] = []); for (let i = 0; i < n; i++) this.make(kind, arg).then((b) => L.push(b)); }
  // play one of the takes, never the same one twice running
  hit(name, { pos = null, gain = 0.5, rate = 1, rev = 0.3, ref = 1.6, at = 0, vary = 0.05, lp = 0 } = {}) {
    if (!this.ctx) return true; const L = this.lib[name]; if (!L) this.stock(name); if (!L || !L.length) return false; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === this.lastV[name]) i = (i + 1) % L.length; this.lastV[name] = i; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = L[i]; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary); g.gain.value = gain * (0.88 + Math.random() * 0.24); s.connect(g); if (lp) { const f = this.filt('lowpass', lp); g.connect(f); f.connect(this.out(pos, rev, ref)); } else g.connect(this.out(pos, rev, ref)); s.start(this.t + at); return true;
  }

  // ------------------------------------------------------------------ where things are heard from
  // Sounds from the same spot share one position in space. That is most of the cost of 3D sound, and most of what used to stutter.
  out(pos, rev = 0.2, ref = 1.2) {
    const c = this.ctx, g = c.createGain(), wet = () => { const s = c.createGain(); s.gain.value = rev; g.connect(s); return s; }; if (!pos) { g.connect(this.duck); if (rev) wet().connect(this.rev); return g; }
    const own = this._loop, key = own ? `L${own}${(this._n = (this._n || 0) + 1)}` : `${Math.round(pos.x * 3)},${Math.round(pos.y * 3)},${Math.round(pos.z * 3)},${ref}`; let e = this.live.get(key);
    if (!e) { const p = c.createPanner(), lp = c.createBiquadFilter(), w = c.createGain(), i = c.createGain(); p.panningModel = this.lite || this.live.size > 22 ? 'equalpower' : 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.25; p.maxDistance = 60; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; lp.type = 'lowpass'; lp.Q.value = 0.4; i.connect(lp); lp.connect(p); p.connect(this.duck); w.connect(this.rev); e = { p, lp, w, i, ref, own, end: 0 }; this.live.set(key, e); this.place(e, true); }
    e.end = this.t + 6; g.connect(e.i); if (rev) wet().connect(e.w); g.panner = e.p; return g;
  }
  place(e, now) {
    const p = e.p, E = this.ear, x = p.positionX.value, y = p.positionY.value, z = p.positionZ.value, d = Math.hypot(x - E.x, y - E.y, z - E.z), b = this.block && d > 0.7 ? this.block(E, { x, y: Math.max(0.3, y), z }) : 0, f = Math.max(320, (b ? 1150 : 19000) * Math.exp(-d / (b ? 26 : 42))), w = ((e.ref * 1.5) / (e.ref * 1.5 + d * 0.42)) * (b ? 0.75 : 1), k = b ? 0.62 : 1;
    if (now) { e.lp.frequency.value = f; e.w.gain.value = w; e.i.gain.value = k; } else { const t = this.t; e.lp.frequency.setTargetAtTime(f, t, 0.09); e.w.gain.setTargetAtTime(w, t, 0.12); e.i.gain.setTargetAtTime(k, t, 0.09); }
  }
  loop(name, build) { if (!this.ctx || this.loops[name]) return this.loops[name]; this._loop = name; try { return super.loop(name, build); } finally { this._loop = null; } }
  listener(cam, fwd) { super.listener(cam, fwd); if (this.ctx) { const p = cam.position; this.ear.x = p.x; this.ear.y = p.y; this.ear.z = p.z; const n = performance.now(); if (n - this.clock > 110) { this.clock = n; this.tend(); } } }
  tend() { const t = this.t; for (const [k, e] of this.live) { if (e.own ? !this.loops[e.own] : e.end < t) { this.live.delete(k); setTimeout(() => { e.p.disconnect(); e.w.disconnect(); }, 2500); } else this.place(e, false); } const s = this.where && this.where(this.ear); if (s) this.space(s); }
  space(name) {
    if (!this.ctx || this.spaceName === name || !SPACES[name]) return; this.spaceName = name; const go = (b) => { if (this.spaceName !== name) return; const o = this.rooms[this.roomI], n = this.rooms[(this.roomI ^= 1)], t = this.t; n.k.buffer = b; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(SPACES[name][3] * 0.62, t, 0.14); o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.22); };
    const k = `ir${name}${this.lite ? 1 : 0}`; if (this.pool[k]) go(this.pool[k]); else this.make('ir', name, !!this.lite).then((b) => { this.pool[k] = b = this.fit(b); go(b); });
  }
  // a convolver only takes a buffer at the sound card's own rate: 44.1 kHz on some machines, 48 on most
  fit(b) { const R = this.ctx.sampleRate, r = b.sampleRate / R; if (r === 1) return b; const n = Math.max(1, Math.floor(b.length / r)), o = this.ctx.createBuffer(b.numberOfChannels, n, R); for (let c = 0; c < b.numberOfChannels; c++) { const s = b.getChannelData(c), d = o.getChannelData(c); for (let i = 0; i < n; i++) { const x = i * r, j = Math.floor(x), f = x - j; d[i] = s[j] * (1 - f) + (s[j + 1] || 0) * f; } } return o; }

  // ------------------------------------------------------------------ music
  score(no) {
    if (!this.ctx) return; if (this.scoreNo === no) return; this.scoreNo = no; for (const b of this.beds || []) { const o = b; o.g.gain.setTargetAtTime(0, this.t, 0.8); setTimeout(() => o.s.stop(), 4000); } this.beds = []; if (!no) return; if (!this.lite) for (const k of ['swell', 'thunder', 'gun', 'casing']) this.stock(k);
    for (const [dread, v] of [[false, 0.34], [true, 0]]) this.make('bed', no, dread).then((buf) => { if (this.scoreNo !== no) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buf; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(v, this.t, 3); s.connect(g); g.connect(this.music); s.start(); this.beds.push({ s, g, dread }); if (dread) this.tension(this.danger); });
  }
  tension(v) { super.tension(v); this.danger = v; if (!this.ctx) return; for (const b of this.beds || []) b.g.gain.setTargetAtTime(b.dread ? Math.min(0.5, v * v * 0.62) : 0.34 - 0.14 * Math.min(1, v), this.t, b.dread && v > 0.4 ? 0.5 : 1.6); }

  // ------------------------------------------------------------------ voices
  // say(who, text): resolves when they have finished. Lines are kept once made.
  async say(who, text, { pos = null, gain = 0.9, rev = null, ref = 2.4, choir = 0, at = 0 } = {}) {
    if (!this.ctx) return 0; const key = `v${who}|${text}`; let b = this.pool[key]; const tk = this.tok_ || 0; if (!b) { b = await this.make('voice', who, text); this.pool[key] = b; } if ((this.tok_ || 0) !== tk) return 0; const o = this.out(pos, rev ?? (pos ? 0.55 : 0.12), ref), S = []; if (!pos) { o.disconnect(); o.connect(this.talk); }
    for (let i = 0; i <= choir; i++) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = i ? 1 + (Math.random() - 0.5) * 0.16 : 1; g.gain.value = gain / Math.sqrt(1 + choir); s.connect(g); g.connect(o); s.start(this.t + at + i * (0.03 + Math.random() * 0.05)); S.push(s); }
    this.talking = [...(this.talking || []).filter((q) => !q.over), ...S]; S.forEach((s) => { s.onended = () => { s.over = true; }; }); this.music.gain.setTargetAtTime(0.25, this.t, 0.1); this.music.gain.setTargetAtTime(0.55, this.t + b.duration, 0.6); return new Promise((res) => { S[0].addEventListener('ended', () => res(b.duration)); setTimeout(() => res(b.duration), b.duration * 1200 + 400 + at * 1000); });
  }
  learn(who, list) { if (this.ctx) for (const t of list || LINES[who] || []) { const k = `v${who}|${t}`; if (!this.pool[k]) this.make('voice', who, t).then((b) => { this.pool[k] = b; }); } }
  // something in character, not the same thing twice running, and not all the time
  mutter(who, pos, { every = 0, from = who, ...o } = {}) { if (!this.ctx) return null; const n = this.t; if (every && n - (this.said[who] || -99) < every) return null; this.said[who] = n; const L = LINES[from]; let i = Math.floor(Math.random() * L.length); if (i === this.lastV[`m${from}`]) i = (i + 1) % L.length; this.lastV[`m${from}`] = i; this.say(who, L[i], { pos, ...o }); return L[i]; }
  stopSpeech() { this.tok_ = (this.tok_ || 0) + 1; for (const s of this.talking || []) { try { s.stop(); } catch { /* finished */ } } this.talking = []; }
  speak(text, { pitch = 0.2, who = pitch < 0.1 ? 'housekeeper' : 'caller', pos = null, volume = 1 } = {}) { if (!this.ctx) return new Promise((r) => setTimeout(r, text.length * 70)); return this.say(who, text, { pos, gain: volume * 0.95 }); }
  whisper(pos) { const n = this.scoreNo; this.mutter('watcher', pos, { from: n === 1 || !n ? 'house' : 'watcher', gain: 0.8, ref: 2.2, rev: 0.9 }); }
  tannoy(pos, line = 9, k = 1) { if (typeof line === 'string') this.say('barker', line, { pos, gain: 0.95 * k, ref: 6, rev: 0.9 }); else this.mutter('barker', pos, { gain: 0.95 * k, ref: 6, rev: 0.9 }); return 1.8; }
  giggle(pos) { this.said.g = this.t; this.say('prize', Math.random() < 0.6 ? 'hee hee hee.' : 'ha ha ha.', { pos, gain: 0.6, ref: 1.8, rev: 0.6 }); }

  // ------------------------------------------------------------------ Level 7: the pier in a storm
  stormAmbience(P) {
    this.pierAmbience(P); if (!this.ctx) return; for (const k of ['stab', 'slice', 'straw', 'burst', 'splash']) this.stock(k);
    this.loop('rain7', () => { const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.42, this.t, 1.5); g.connect(this.duck); const nodes = [], lay = (b, type, f, q, k, rate = 1) => { const s = this.src(b, true, rate), l = this.filt(type, f, q), a = c.createGain(); a.gain.value = k; s.connect(l); l.connect(a); a.connect(g); nodes.push(s); return a; }; lay(this.white, 'highpass', 5200, 0.4, 0.07, 0.9); lay(this.pink, 'bandpass', 1500, 0.4, 0.22); lay(this.brown, 'lowpass', 240, 0.6, 0.5, 0.8); const gust = lay(this.pink, 'bandpass', 420, 1.6, 0.25, 0.7), o = c.createOscillator(), og = c.createGain(); o.frequency.value = 0.07; og.gain.value = 0.2; o.connect(og); og.connect(gust.gain); o.start(); nodes.push(o); return { g, nodes }; });
  }
  leavePier() { super.leavePier(); this.stopLoop('rain7', 0.8); }

  // ------------------------------------------------------------------ the same things, made of more
  step(surface, pos, run) { const k = run ? 1.3 : 1, s = ['carpet', 'tile', 'wet'].includes(surface) ? surface : 'wood', side = (this._foot = -(this._foot || 1)); if (!this.lib[`s${s}`]) this.stock(`s${s}`, 'step', s, this.lite ? 4 : 8); const g = { carpet: 0.3, tile: 0.36, wet: 0.36, wood: 0.38 }[s]; if (!this.hit(`s${s}`, { pos: pos && { x: pos.x + side * 0.12, y: pos.y, z: pos.z }, gain: g * k, rev: { carpet: 0.12, tile: 0.75, wet: 0.3, wood: 0.4 }[s], rate: run ? 1.06 : 0.98, vary: 0.07 })) super.step(surface, pos, run); if (s === 'wood' && Math.random() < 0.06) this.creak(pos, 0.5, 0.05); }
  thud(pos, gain = 0.5) { if (!this.hit('thud', { pos, gain: gain * 1.15, rev: 0.45 })) super.thud(pos, gain); }
  slam(pos) { if (!this.hit('slam', { pos, gain: 1.25, rev: 0.7, ref: 3 })) super.slam(pos); }
  knock(pos, n = 3) { if (!this.lib.knock || !this.lib.knock.length) return super.knock(pos, n); for (let i = 0; i < n; i++) this.hit('knock', { pos, gain: 0.85 + i * 0.06, at: i * (0.29 + Math.random() * 0.03), rev: 0.6, ref: 2 }); }
  click(pos) { if (!this.hit('tick', { pos, gain: 0.3, rev: 0.12 })) super.click(pos); }
  unlock(pos) { if (!this.hit('latch', { pos, gain: 0.6, rev: 0.3 })) super.unlock(pos); }
  metalHit(pos) { if (!this.hit('metal', { pos, gain: 0.7, rev: 0.45, ref: 2 })) super.metalHit(pos); }
  bang(pos) { this.stock('sheet'); if (this.hit('sheet', { pos, gain: 1, rev: 0.7, ref: 3 })) { this.thud(pos, 1); this.sparks(pos); } else super.bang(pos); }
  creak(pos, dur = 1.2, gain = 0.12, base = 95, at = 0) { if (!this.hit('creak', { pos, gain: gain * 2.4, rev: 0.4, at, rate: Math.pow(base / 95, 0.45) * Math.max(0.75, Math.min(1.7, 1 / Math.max(0.55, dur))) })) super.creak(pos, dur, gain, base, at); }
  thunder(delay = 0.8, near = 0.6) { if (!this.hit('thunder', { gain: 1.25 * near, rev: 0.5, at: delay, rate: 0.7 + near * 0.35 })) super.thunder(delay, near); }
  stinger(gain = 0.25) { if (!this.hit('stinger', { gain: gain * 2.3, rev: 0.4, vary: 0.03 })) super.stinger(gain); }
  heartbeat(n = 4) { if (!this.lib.heart || !this.lib.heart.length) return super.heartbeat(n); for (let i = 0; i < n; i++) this.hit('heart', { gain: 0.6, rev: 0.05, at: i * (0.86 - i * 0.02), vary: 0.02 }); }
  gunshot(pos = null, k = 1) { if (!this.hit('gun', { pos, gain: 1.5 * k, rev: 0.85, ref: 7, vary: 0.03 })) return super.gunshot(pos, k); this.duckAll(0.5, 0.02); clearTimeout(this._ears); this._ears = setTimeout(() => this.duckAll(1, 0.35), 160); if (!pos) this.tone({ f: 4100, a: 0.05, d: 1.1, gain: 0.006, rev: 0 }); }
  casing(pos) { if (!this.hit('casing', { pos, gain: 0.26, rev: 0.4, vary: 0.08 })) super.casing(pos); }
  dryFire() { this.hit('latch', { gain: 0.4, rate: 1.5 }) || super.dryFire(); } cock() { this.hit('latch', { gain: 0.35, rate: 1.25 }) || super.cock(); } gunClose() { this.hit('latch', { gain: 0.6, rate: 0.9 }) || super.gunClose(); }
  impact(pos, kind = 'wood') { if (kind === 'metal') { this.metalHit(pos); this.tone({ pos, f: 2900, a: 0.002, d: 0.5, gain: 0.13, slide: 0.4, rev: 0.6 }); } else if (!this.hit('knock', { pos, gain: 1, rev: 0.5, rate: 1.25, ref: 2.5 })) super.impact(pos, kind); }
  strawHit(pos) { if (!this.hit('straw', { pos, gain: 0.85, ref: 2 })) super.strawHit(pos); } strawBurst(pos) { if (!this.hit('burst', { pos, gain: 1.05, ref: 2.4 })) return super.strawBurst(pos); this.squeak(pos, 0.7, 0.5); }
  slice(pos = null) { this.hit('slice', { pos, gain: 0.5, rev: 0.15 }); } stab(pos) { this.hit('stab', { pos, gain: 0.95, rev: 0.3, ref: 2 }); }
  boot(pos, k = 0.5) { if (!this.hit('stone', { pos: { x: pos.x, y: 0.1, z: pos.z }, gain: 1.25 * k, rev: 0.8, ref: 2.6 })) super.boot(pos, k); } splash(pos, k = 1) { if (!this.hit('splash', { pos, gain: 0.8 * k, rev: 0.7 })) super.splash(pos, k); }
  stilt(pos, k = 1) { const p = { x: pos.x, y: 0.05, z: pos.z }; if (!this.hit('knock', { pos: p, gain: 1.05 * k, rate: 0.62, rev: 0.6, ref: 3 })) super.stilt(pos, k); }
  tok(pos, k = 1) { if (!this.hit('knock', { pos: { x: pos.x, y: 0.1, z: pos.z }, gain: 0.7 * k, rate: 1.45, rev: 0.75, ref: 1.8 })) super.tok(pos, k); }
}
export { LINES };
