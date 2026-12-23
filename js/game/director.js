// Cutscene director: scripted camera moves (Catmull-Rom paths), depth of field, letterbox, subtitles,
// fades and blinks. Scripts are async functions; everything resolves instantly while skipping.
import * as THREE from 'three';

const ease = {
  linear: (k) => k,
  inOut: (k) => k * k * (3 - 2 * k),
  out: (k) => 1 - Math.pow(1 - k, 3),
  in: (k) => k * k * k,
  sine: (k) => 0.5 - 0.5 * Math.cos(Math.PI * k),
};

export class Director {
  constructor({ gfx, player, ui, audio }) {
    this.gfx = gfx; this.player = player; this.ui = ui; this.audio = audio;
    this.cam = gfx.camera;
    this.active = false;
    this.skipping = false;
    this.tasks = [];
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(0, 1.5, -1);
    this.roll = 0; this.fov = 72; this.hand = 0; this.ht = 0; // hand: how badly somebody is holding the camera
    this.grip(); this.rt = 0;
    this.handback = 0;
    this.blendFrom = null;
    this.focus = null; // focus-mode pose, persists until released
    addEventListener('keydown', (e) => {
      // (not the very key press that started it: ENTER on a keypad must not skip the door opening)
      if (this.active && this.skippable && (e.code === 'Space' || e.code === 'Enter') && !e.repeat && performance.now() - this.born > 450) this.skip();
    });
  }

  // ------------------------------------------------------------ timing primitives
  task(dur, onUpdate, ez = 'inOut') {
    return new Promise((resolve) => {
      const t = { t: 0, dur: Math.max(dur, 1e-4), onUpdate, ez: ease[ez] || ease.inOut, resolve };
      if (this.skipping) { onUpdate && onUpdate(1); resolve(); return; }
      this.tasks.push(t);
    });
  }
  wait(s) { return this.task(s, null); }
  skip() {
    if (!this.active) return;
    this.skipping = true;
    for (const t of this.tasks) { t.onUpdate && t.onUpdate(1); t.resolve(); }
    this.tasks = [];
    this.audio.stopSpeech && this.audio.stopSpeech();
  }

  // ------------------------------------------------------------ camera
  // a cut also cancels any camera move still running from the previous shot
  setShot(pos, look, roll = 0) { this.quat = null; this.shot = (this.shot || 0) + 1; this.pos.copy(pos); this.look.copy(look); this.roll = roll; }
  move({ path, look, dur = 3, ez = 'inOut', roll = null, fov = null }) {
    const pc = path.length > 1 ? new THREE.CatmullRomCurve3(path.map((p) => p.clone()), false, 'centripetal') : null;
    const lk = Array.isArray(look) ? (look.length > 1 ? new THREE.CatmullRomCurve3(look.map((p) => p.clone()), false, 'centripetal') : look[0]) : look;
    const r0 = this.roll, f0 = this.fov, shot = this.shot;
    return this.task(dur, (k) => {
      if (shot !== this.shot) return;
      if (pc) pc.getPoint(k, this.pos); else this.pos.copy(path[0]);
      if (lk && typeof lk.getPoint === 'function') lk.getPoint(k, this.look); else if (lk) this.look.copy(lk);
      if (roll !== null) this.roll = r0 + (roll - r0) * k;
      if (fov !== null) this.fov = f0 + (fov - f0) * k;
    }, ez);
  }
  orbit(center, radius, y, a0, a1, dur, lookY = null) {
    return this.task(dur, (k) => {
      const a = a0 + (a1 - a0) * k;
      this.pos.set(center.x + Math.cos(a) * radius, y, center.z + Math.sin(a) * radius);
      this.look.set(center.x, lookY ?? center.y, center.z);
    }, 'sine');
  }
  dof(focus, aperture = 0.004, maxblur = 0.01) {
    const b = this.gfx.bokeh;
    if (focus === null) { b.enabled = false; return; }
    b.enabled = true;
    b.uniforms.focus.value = focus; b.uniforms.aperture.value = aperture; b.uniforms.maxblur.value = maxblur;
  }
  // what has hold of you. punch: degrees the lens jumps in by · rattle: a shake too fast to follow · glow: a light on its chest, { p, i, c } ·
  // quat: which way your head has been put, when that isn't up to you any more · late: runs once the level has had its say
  grip() { this.punch = 0; this.rattle = 0; this.glow = null; this.quat = null; this.late = null; }
  shake(a) { this.player.shake = Math.max(this.player.shake, a); this._shake = a; }

  // ------------------------------------------------------------ presentation
  sub(text, dur = 3, who = null) {
    this.ui.subtitle(text, who);
    return this.wait(dur).then(() => this.ui.subtitle(null));
  }
  async type(text, dur = 3, perChar = 0.045) {
    this.ui.subtitle('');
    let shown = '';
    for (const ch of text) {
      if (this.skipping) break;
      shown += ch; this.ui.subtitle(shown);
      if (ch !== ' ') this.audio.burst && this.audio.ok && this.audio.burst({ f: 3000, q: 4, d: 0.01, gain: 0.03 });
      await this.wait(perChar);
    }
    this.ui.subtitle(text);
    await this.wait(dur);
    this.ui.subtitle(null);
  }
  fade(to, dur = 1) {
    const u = this.gfx.film.uniforms.fade, from = u.value;
    return this.task(dur, (k) => { u.value = from + (to - from) * k; }, 'linear');
  }
  flash(a = 1, dur = 0.6) {
    const u = this.gfx.film.uniforms.flash;
    return this.task(dur, (k) => { u.value = a * (1 - k); }, 'out');
  }
  glitch(a, dur) {
    const u = this.gfx.film.uniforms.glitch;
    return this.task(dur, (k) => { u.value = a * (1 - k); }, 'linear');
  }
  async blink(times = 1, open = 'open') {
    for (let i = 0; i < times; i++) {
      this.ui.eyes('closed'); await this.wait(0.45);
      this.ui.eyes(open); await this.wait(0.55);
    }
  }

  // ------------------------------------------------------------ run a script
  async play(script, { skippable = true, letterbox = true, keepVhs = false } = {}) {
    if (this.active) return;
    this.active = true; this.skipping = false; this.skippable = skippable; this.born = performance.now();
    this.player.enabled = false;
    clearTimeout(this.ui._sayT); this.ui.subtitle(null);
    this.pos.copy(this.cam.position);
    this.cam.getWorldDirection(this.look); this.look.multiplyScalar(2).add(this.cam.position);
    this.roll = 0; this.fov = 72; this.hand = 0; this.grip();
    if (letterbox) this.ui.letterbox(true);
    this.ui.hud(false);
    this.ui.vhs(keepVhs ? 'on' : 'on');
    // a script that throws, or one waiting for something that never comes, must not lock the game up
    this.idle = 0; const stuck = new Promise((r) => { this._abort = r; });
    try { await Promise.race([script(this), stuck]); }
    catch (e) { console.error('cutscene error', e); }
    this._abort = null;
    this.ui.subtitle(null);
    this.ui.letterbox(false);
    this.dof(null);
    this.gfx.film.uniforms.glitch.value = 0;
    this.gfx.film.uniforms.flash.value = 0;
    this.skipping = false;
    // blend back into the player's eyes
    this.blendFrom = { pos: this.pos.clone(), look: this.look.clone(), roll: this.roll, fov: this.fov };
    this.handback = 0.0001;
    this.tasks = [];
    this.active = false; this.grip();
    this.ui.hud(true);
    this.ui.vhs('dim');
  }

  // ------------------------------------------------------------ focus mode (puzzle close-ups)
  enterFocus(pos, look, dur = 0.8) {
    this.focus = { from: { pos: this.cam.position.clone(), look: this.cam.position.clone().add(this.player.fwd) }, pos: pos.clone(), look: look.clone(), t: 0, dur, out: false };
    this.player.enabled = false;
  }
  leaveFocus() {
    if (!this.focus) return;
    this.focus.out = true; this.focus.t = 0;
    this.player.enabled = true;
  }

  // ------------------------------------------------------------ per frame (after player.update)
  update(dt) {
    if (this.active && !this.tasks.length) { if ((this.idle += dt) > 12 && this._abort) { console.warn('cutscene stalled: moving on'); this._abort(); } } else this.idle = 0;
    if (this.tasks.length) {
      const done = [];
      for (const t of this.tasks) {
        t.t += dt;
        const k = Math.min(1, t.t / t.dur);
        t.onUpdate && t.onUpdate(t.ez(k));
        if (k >= 1) done.push(t);
      }
      if (done.length) { this.tasks = this.tasks.filter((t) => !done.includes(t)); done.forEach((t) => t.resolve()); }
    }
    const c = this.cam;
    if (this.active) {
      const sh = this.player.shake;
      c.position.copy(this.pos);
      if (sh) c.position.add(new THREE.Vector3(Math.sin(performance.now() * 0.05) * 0.01 * sh, Math.sin(performance.now() * 0.043) * 0.01 * sh, 0));
      c.up.set(0, 1, 0);
      if (this.quat) c.quaternion.copy(this.quat); else { c.lookAt(this.look); c.rotateZ(this.roll); }
      if (this.rattle) { const a = this.rattle, t = (this.rt += dt), n = (f, q) => Math.sin(t * f + q) * 0.6 + Math.sin(t * f * 1.71 + q * 2.1) * 0.4; c.translateX(0.0085 * a * n(118, 0)); c.translateY(0.01 * a * n(139, 2)); c.rotateX(0.0085 * a * n(127, 4)); c.rotateY(0.0075 * a * n(109, 1)); c.rotateZ(0.013 * a * n(97, 5)); }
      if (this.hand) { const h = this.hand, t = (this.ht += dt), n = (a, b, q) => Math.sin(t * a + q) * 0.6 + Math.sin(t * b + q * 2.3) * 0.4; c.translateX(0.011 * h * n(1.3, 3.1, 0)); c.translateY(0.013 * h * n(1.7, 4.3, 2)); c.rotateX(0.0062 * h * n(1.1, 5.2, 4)); c.rotateY(0.0074 * h * n(0.9, 4.1, 1)); c.rotateZ(0.0058 * h * n(0.7, 3.3, 5)); }
      const fov = Math.max(12, this.fov + this.punch); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
      return;
    }
    if (this.focus) {
      const f = this.focus;
      f.t += dt;
      const k = ease.inOut(Math.min(1, f.t / f.dur));
      const P = new THREE.Vector3(), L = new THREE.Vector3();
      if (!f.out) { P.lerpVectors(f.from.pos, f.pos, k); L.lerpVectors(f.from.look, f.look, k); }
      else {
        const eye = c.position.clone(), look = c.position.clone().add(this.player.fwd);
        P.lerpVectors(f.pos, eye, k); L.lerpVectors(f.look, look, k);
        if (k >= 1) { this.focus = null; return; }
      }
      // tiny breathing parallax
      const t = performance.now() * 0.001;
      P.y += Math.sin(t * 1.3) * 0.002;
      c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(L);
      return;
    }
    if (this.handback > 0) {
      this.handback += dt / 0.9;
      const k = ease.inOut(Math.min(1, this.handback));
      const b = this.blendFrom;
      const eye = c.position.clone(), look = c.position.clone().add(this.player.fwd);
      const roll = c.rotation.z;
      c.position.lerpVectors(b.pos, eye, k);
      c.up.set(0, 1, 0);
      c.lookAt(new THREE.Vector3().lerpVectors(b.look, look, k));
      c.rotateZ(b.roll * (1 - k) + roll * k);
      const fov = b.fov + (72 - b.fov) * k;
      if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
      if (k >= 1) { this.handback = 0; this.player.enabled = true; }
      else this.player.enabled = false;
    }
  }
}
