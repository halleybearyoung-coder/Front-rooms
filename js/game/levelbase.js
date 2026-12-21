// Everything a level needs that isn't specific to one: interaction hit boxes, synced state, tweens,
// item close-ups, puzzle close-ups (focus mode) and the HUD refresh.
import * as THREE from 'three';

export class LevelBase {
  constructor(game, { scene, items, defaults, label }) {
    this.g = game;
    this.scene = scene;
    this.items = items; this.defaults = defaults; this.label = label;
    this.S = { ...defaults };
    this.hits = [];
    this.tweens = [];
    this.ray = new THREE.Raycaster();
    this.ray.far = 2.5;
    this.hasTorch = false;
    this.focus = null;
    this.inspecting = null;
    this.hintLvl = 0; this.hintStage = '';
    this.time = 0;
    this.running = false;
    this.models = {};
    this.notes2 = new Map(); // the notebook: clues you have already seen, written down for you
    this.inspectLight = new THREE.PointLight(0xfff2e0, 0, 2.5, 2);
    scene.add(this.inspectLight);
  }

  hit(id, center, size, label, use, parent = this.scene, rotY = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.copy(center); m.rotation.y = rotY;
    m.userData.inter = { id, label, use };
    parent.add(m);
    this.hits.push(m);
    return m;
  }

  // ------------------------------------------------------------------ state sync
  set(k, v) {
    if (this.S[k] === v) return;
    const prev = this.S[k];
    this.S[k] = v;
    this.react(k, v, prev, true);
    if (this.g.net && this.g.net.online) this.g.net.setState({ [k]: v });
    if (this.g.autosave) this.g.autosave();
  }
  applyRemote(obj) {
    for (const [k, v] of Object.entries(obj || {})) {
      if (!(k in this.defaults) || this.S[k] === v) continue;
      const prev = this.S[k];
      this.S[k] = v;
      this.react(k, v, prev, false);
    }
  }
  react() {}

  // ------------------------------------------------------------------ notebook
  // note('clock', 'The TV says 5:45') — same key again replaces the line
  note(key, html, quiet = false) {
    if (this.notes2.get(key) === html) return; const fresh = !this.notes2.has(key); this.notes2.set(key, html); this.g.ui.notes([...this.notes2.values()], fresh && !quiet);
    if (this.g.autosave) this.g.autosave();
  }
  unnote(key) { if (this.notes2.delete(key)) this.g.ui.notes([...this.notes2.values()], false); }
  noted(key, lead = '✎ ') { const n = this.notes2.get(key); return n ? `<div class="note">${lead}${n}</div>` : ''; }

  // ------------------------------------------------------------------ save games (solo)
  save() { return { S: { ...this.S }, notes: [...this.notes2], torch: this.hasTorch, deaths: this.deaths || 0 }; }
  restore(d) {
    this.applyRemote(d.S); this.deaths = d.deaths || 0; if (this.catchUp) this.catchUp();
    this.notes2 = new Map(d.notes || []); this.g.ui.notes([...this.notes2.values()], false);
  }

  // ------------------------------------------------------------------ small helpers
  say(text, ms = 3600) { this.g.ui.say(text, ms); }
  tween(dur, fn, ez = (k) => k * k * (3 - 2 * k)) {
    return new Promise((res) => this.tweens.push({ t: 0, dur, fn, ez, res }));
  }
  wait(s) { return this.tween(s, () => {}); }
  hasItem(id) { return this.S[id] === 'inv'; }

  // ------------------------------------------------------------------ item close-up
  inspect(id) {
    return new Promise((res) => {
      const obj = this.models[id].clone(true);
      obj.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
      obj.scale.setScalar(this.items[id].scale ?? 2.6);
      this.scene.add(obj);
      this.inspecting = { obj, id, res, rx: 0.4, ry: 0, t: 0 };
      this.g.player.enabled = false;
      this.g.ui.subtitle(null);
      this.g.ui.inspectPanel(this.items[id].name, this.items[id].desc);
      this.g.ui.hud(false);
      this.g.gfx.bokeh.enabled = true;
      this.g.gfx.bokeh.uniforms.focus.value = 0.38;
      this.g.gfx.bokeh.uniforms.aperture.value = 0.02; this.g.gfx.bokeh.uniforms.maxblur.value = 0.012;
    });
  }
  inspectRotate(dx, dy) { if (this.inspecting) { this.inspecting.ry += dx * 0.01; this.inspecting.rx += dy * 0.01; } }
  closeInspect() {
    const I = this.inspecting; if (!I || I.t < 0.4) return;
    this.inspecting = null;
    I.obj.removeFromParent();
    this.inspectLight.intensity = 0;
    this.g.ui.inspectPanel(null);
    this.g.ui.hud(true);
    this.g.gfx.bokeh.enabled = false;
    this.g.player.enabled = true;
    this.g.audio.pickup();
    I.res();
  }

  // ------------------------------------------------------------------ puzzle close-up
  enterFocus(kind, pos, look) {
    this.focus = { kind };
    this.g.director.enterFocus(pos, look);
    this.g.ui.prompt(null);
  }
  leaveFocus() {
    if (!this.focus) return;
    this.focus = null;
    this.g.director.leaveFocus();
    this.g.ui.focusPanel(null);
  }
  leaveFocusSilently() { this.focus = null; this.g.ui.focusPanel(null); this.g.director.focus = null; if (!this.g.director.active) this.g.player.enabled = true; }

  // ------------------------------------------------------------------ hints
  hintFrom(table) {
    const st = this.stage();
    if (st !== this.hintStage) { this.hintStage = st; this.hintLvl = 0; }
    this.hintLvl = Math.min(3, this.hintLvl + 1);
    this.g.ui.hint(table[st][this.hintLvl - 1], this.hintLvl);
  }

  // ------------------------------------------------------------------ per frame
  updateTweens(dt) {
    if (!this.tweens.length) return false;
    for (const tw of this.tweens) { tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(tw.ez(k)); if (k >= 1) tw.done = true; }
    const done = this.tweens.filter((x) => x.done); this.tweens = this.tweens.filter((x) => !x.done); done.forEach((x) => x.res());
    return true;
  }
  updateCommon(dt, t) {
    const g = this.g;
    const I = this.inspecting;
    if (I) {
      I.t += dt;
      const cam = g.gfx.camera;
      const k = Math.min(1, I.t / 0.5), e = 1 - Math.pow(1 - k, 3);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      const target = cam.position.clone().addScaledVector(fwd, 0.38);
      I.obj.position.copy(target).add(new THREE.Vector3(0, -0.25 * (1 - e), 0));
      I.obj.quaternion.copy(cam.quaternion);
      I.obj.rotateX(I.rx); I.obj.rotateY(I.ry + t * 0.25);
      this.inspectLight.position.copy(cam.position).addScaledVector(fwd, 0.1).add(new THREE.Vector3(0.15, 0.2, 0));
      this.inspectLight.intensity = 0.9 * e;
    }
    // interaction ray
    if (g.player.enabled && !this.focus && !I && !g.director.active) {
      this.ray.setFromCamera(new THREE.Vector2(0, 0), g.gfx.camera);
      const hits = this.ray.intersectObjects(this.hits, false);
      this.nearDist = hits.length ? hits[0].distance : 9; // how close the thing in front of you is
      let found = null;
      for (const h of hits) { const lab = h.object.userData.inter.label(); if (lab) { found = { lab, it: h.object.userData.inter }; break; } }
      this.hover = found;
      g.ui.prompt(found ? found.lab : null);
    } else { this.hover = null; g.ui.prompt(null); }
    // HUD
    if (Math.floor(t * 2) !== this._hudT) {
      this._hudT = Math.floor(t * 2);
      g.ui.objective(this.objective());
      g.ui.inventory(this.inventoryList());
    }
  }
  // how far ahead the nearest solid thing is, up to 2.6 m (lets the torch ease off instead of bleaching a wall)
  wallDist() {
    const c = this.g.gfx.camera.position, f = this.g.player.fwd, L = this.g.player.colliders; for (let s = 0.3; s < 2.6; s += 0.18) { const x = c.x + f.x * s, y = c.y + f.y * s, z = c.z + f.z * s; if (y < (this.g.player.gy || 0) + 0.05) return s; for (const b of L) if (!b.off && x > b.x0 - 0.02 && x < b.x1 + 0.02 && z > b.z0 - 0.02 && z < b.z1 + 0.02) return s; } return 9;
  }
  interact() {
    if (this.inspecting) { this.closeInspect(); return; }
    if (this.focus) return;
    if (this.hover) this.hover.it.use();
  }
}
