// It can hear you for real. Off until the player turns it on, and only open while they are in a level that listens (or trying it out in the menu).
// The browser hands us the microphone and we work out one number from it: how much louder than the room the player is. Nothing is kept, saved or sent.
const RISE = 13, FULL = 34; // decibels above the room: where it starts to count, and what counts as a shout
export class Mic {
  constructor() { this.want = false; this.state = 'off'; this.level = 0; this.room = -58; this.peak = 0; this.told = 0; this.wait = 0; this.onState = () => {}; }
  get can() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  get open() { return this.state === 'on'; }
  set(s) { if (this.state !== s) { this.state = s; this.onState(s); } }
  // chosen before, and the browser still remembers the player's yes? Then it needs no asking. Otherwise it goes back to off
  async recall() {
    if (localStorage.getItem('fr_mic') !== '1' || !this.can) return; let ok = false;
    try { ok = (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch { /* this browser won't say */ }
    if (ok) { this.want = true; this.onState(this.state); } else localStorage.removeItem('fr_mic');
  }
  // the switch in the settings. Turning it on is the only thing that ever makes the browser ask
  async choose(on, ctx) {
    this.want = false; if (!on) { localStorage.removeItem('fr_mic'); this.close(); this.set('off'); return false; }
    this.want = true; const ok = await this.start(ctx); if (ok) localStorage.setItem('fr_mic', '1'); else { this.want = false; localStorage.removeItem('fr_mic'); } this.onState(this.state); return ok;
  }
  async start(ctx) {
    if (this.open) return true; if (!this.can) { this.set('none'); return false; } if (this.asking) return this.asking; this.set('ask');
    this.asking = (async () => {
      try {
        const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false }, video: false }); if (!this.want) { st.getTracks().forEach((t) => t.stop()); this.set('off'); return false; }
        const src = ctx.createMediaStreamSource(st), lo = ctx.createBiquadFilter(), hi = ctx.createBiquadFilter(), an = ctx.createAnalyser(); lo.type = 'highpass'; lo.frequency.value = 140; hi.type = 'lowpass'; hi.frequency.value = 5000; an.fftSize = 1024;
        src.connect(lo); lo.connect(hi); hi.connect(an); // (and it stops there: it never reaches the speakers)
        this.st = st; this.nodes = [src, lo, hi, an]; this.an = an; this.buf = new Float32Array(an.fftSize); this.room = -58; this.warm = 0.8; this.level = this.peak = 0; st.getAudioTracks()[0].onended = () => { this.close(); this.set('off'); }; this.set('on'); return true;
      } catch (e) { this.set(e && e.name === 'NotFoundError' ? 'none' : 'no'); return false; }
    })(); const r = await this.asking; this.asking = null; return r;
  }
  close() { if (this.st) this.st.getTracks().forEach((t) => { t.onended = null; t.stop(); }); for (const n of this.nodes || []) n.disconnect(); this.st = this.an = null; this.nodes = []; this.level = this.peak = 0; if (this.state === 'on') this.set('off'); }
  // own: how loud the game itself is just now, 0 to 1, so that its own speakers don't give the player away
  update(dt, own = 0) {
    if (!this.an) { this.level = this.peak = 0; return 0; } this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += v * v; const db = 10 * Math.log10(s / this.buf.length + 1e-9);
    if (this.warm > 0) { this.warm -= dt; this.room += (Math.max(-75, db) - this.room) * Math.min(1, dt * 6); return 0; }
    this.room += (db - this.room) * Math.min(1, dt * (db < this.room ? 2.5 : 0.045)); this.room = Math.max(-75, Math.min(-30, this.room)); // a fan or a fridge is soon ignored; a voice is not
    const k = Math.max(0, Math.min(1, (db - this.room - RISE - 12 * own) / (FULL - RISE))); this.level = k > this.level ? k : Math.max(k, this.level - dt * 3); this.peak = Math.max(this.level, this.peak - dt * 0.9); return this.level;
  }
}
