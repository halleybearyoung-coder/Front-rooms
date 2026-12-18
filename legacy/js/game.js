// Game orchestration: levels, shared state (local or Firebase), interaction, timers, transitions.
import * as THREE from 'three';
import { Engine } from './engine.js';
import { Player } from './player.js';
import { UI } from './ui.js';
import { audio } from './audio.js';
import { Avatars } from './avatars.js';
import { mulberry32, randomSeed } from './rng.js';
import * as L1 from './levels/level1.js';
import * as L2 from './levels/level2.js';
import * as L3 from './levels/level3.js';

const LEVELS = { 1: L1, 2: L2, 3: L3 };
const COLORS = ['#e8c35a', '#6fd3ff', '#ff7a8a', '#9be38a', '#c49bff', '#ffa94d'];

export class Game {
  constructor(net) {
    this.net = net;
    this.audio = audio;
    this.engine = new Engine(document.getElementById('view'));
    this.ui = new UI(this);
    this.player = new Player(this.engine.camera, this.engine.renderer.domElement, audio);
    this.avatars = new Avatars(this.engine.scene);
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 2.4;
    this.mode = 'menu';
    this.state = {};
    this.level = null;
    this.levelNum = 0;
    this.levelTime = 0;
    this.timers = [];
    this.modal = false;
    this.paused = false;
    this.seed = randomSeed();
    this.runStart = 0;
    this.runFromStart = false;
    this.name = 'Stranger';
    this.color = COLORS[0];
    this.players = {};
    this.focus = null;
    this.debug = /[?&]debug\b/.test(location.search);
    this.player.freeLook = this.debug;
    this.clock = new THREE.Clock();
    this.attractT = 0;
    if (this.debug) window.__game = this;
    this.bindInput();
  }

  /* ---------------- helpers for levels ---------------- */
  rng(salt) { return mulberry32((this.seed ^ Math.imul(salt + 1, 2654435761)) >>> 0); }

  later(sec, fn) { this.timers.push({ at: this.levelTime + sec, fn }); }

  isLooking(pos, threshold = 0.5) {
    const cam = this.engine.camera;
    const dir = cam.getWorldDirection(new THREE.Vector3());
    const to = new THREE.Vector3().subVectors(pos, cam.position).normalize();
    return dir.dot(to) > threshold;
  }

  set(key, value, announce = null) {
    if (this.state[key] === value) return;
    this.applyState({ ...this.state, [key]: value });
    if (this.net.online) {
      this.net.setState({ [key]: value });
      if (announce) this.net.sendChat(this.name, announce, true);
    }
  }

  applyState(next, initial = false) {
    const changed = new Set();
    for (const k of new Set([...Object.keys(next), ...Object.keys(this.state)])) if (next[k] !== this.state[k]) changed.add(k);
    this.state = next;
    if (this.level && !this.attractMode && (changed.size || initial)) {
      this.level.apply(this.state, initial ? new Set(Object.keys(next)) : changed, initial);
      this.refreshHUD();
    }
  }

  refreshHUD() {
    if (!this.level) return;
    this.ui.setObjective(`LEVEL ${this.level.id} — ${this.level.title}`, this.level.objective(this.state));
    this.ui.setInventory(this.level.inventory(this.state));
  }

  /* ---------------- level lifecycle ---------------- */
  loadLevel(n, { attract = false } = {}) {
    this.unloadLevel();
    this.attractMode = attract;
    const mod = LEVELS[n];
    this.levelNum = n;
    this.levelTime = 0;
    this.timers = [];
    const lvl = mod.build(this);
    this.level = lvl;
    this.engine.scene.add(lvl.group);
    this.engine.scene.fog = new THREE.FogExp2(lvl.fog.color, lvl.fog.density);
    this.engine.scene.background = new THREE.Color(lvl.fog.color);
    const idx = this.net.online ? Object.keys(this.players).sort().indexOf(this.net.uid) : 0;
    const off = Math.max(0, idx) * 0.6;
    this.player.spawn(lvl.spawn.x + Math.cos(lvl.spawn.yaw) * off, lvl.spawn.z - Math.sin(lvl.spawn.yaw) * off, lvl.spawn.yaw);
    this.player.hasFlash = lvl.flashlight;
    this.player.flashOn = lvl.flashlight && !attract;
    this.applyState(this.state, true);
    if (!attract) {
      audio.ambient(lvl.ambient);
      lvl.scares();
      this.refreshHUD();
      if (this.debug) console.log('[debug] level', n, 'answer:', lvl.answer);
    }
    this.avatars.clear();
    if (this.net.online) this.avatars.sync(this.players, this.net.uid, this.levelNum);
  }

  unloadLevel() {
    if (!this.level) return;
    if (this.level.dispose) this.level.dispose();
    this.engine.scene.remove(this.level.group);
    this.level.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.isLight && o.shadow && o.shadow.map) o.shadow.map.dispose();
    });
    this.level = null;
  }

  attract() {
    this.mode = 'menu';
    this.state = {};
    this.loadLevel(1, { attract: true });
    this.player.enabled = false;
    this.ui.showHUD(false);
  }

  async startSolo(n) {
    this.seed = randomSeed();
    this.state = {};
    this.runStart = performance.now();
    this.pausedTotal = 0;
    this.triggeredFinish = false;
    this.runFromStart = n === 1;
    this.startLevel = n;
    await this.enterLevel(n, true);
  }

  async startOnline(meta) {
    this.seed = meta.seed;
    this.meta = meta;
    this.triggeredFinish = false;
    this.runFromStart = meta.startLevel === 1;
    this.startLevel = meta.startLevel;
    this.net.listen({
      meta: (m) => this.onMeta(m),
      state: (s) => this.applyState(s),
      players: (p) => this.onPlayers(p),
      chat: (m) => this.ui.chat(m.name, m.text, m.sys),
    });
    this.state = {};
    await this.enterLevel(meta.level, true);
    this.net.sendChat(this.name, 'entered the front room', true);
  }

  async enterLevel(n, first = false) {
    this.targetLevel = n;
    this.mode = 'transition';
    this.player.enabled = false;
    await this.ui.fade(1, { ms: first ? 400 : 1400 });
    this.loadLevel(n);
    document.getElementById('menu').classList.add('hidden');
    this.ui.showHUD(true);
    this.mode = 'playing';
    this.player.enabled = this.locked() || this.debug;
    if (!this.locked()) this.showGate(first ? 'CLICK TO ENTER' : 'CLICK TO CONTINUE');
    await this.ui.fade(0, { ms: 1800 });
    this.ui.toast(`LEVEL ${n} — ${this.level.title}`, 3.5);
  }

  completeLevel() {
    if (this.mode !== 'playing') return;
    const n = this.levelNum;
    markDone(n);
    if (this.net.online) {
      if (n < 3) this.net.updateMeta({ level: n + 1 });
      else { this.triggeredFinish = true; this.net.updateMeta({ finishedAt: this.net.f.serverTimestamp() }); }
      this.mode = 'transition';
      return;
    }
    if (n < 3) this.enterLevel(n + 1);
    else this.finish();
  }

  onMeta(m) {
    this.meta = m;
    if (m.finishedAt && this.mode !== 'ending') { this.finish(); return; }
    if (m.level !== this.targetLevel && this.mode !== 'ending') {
      if (m.level > this.levelNum) markDone(this.levelNum);
      this.enterLevel(m.level);
    }
  }

  onPlayers(p) {
    const before = this.players;
    this.players = p;
    for (const uid of Object.keys(before)) if (!p[uid] && uid !== this.net.uid) this.ui.chat(before[uid].name, 'left the room', true);
    this.avatars.sync(p, this.net.uid, this.levelNum);
    this.ui.setRoomInfo(this.net.code, Object.entries(p).map(([uid, q]) => (uid === this.net.uid ? '▸ ' : '') + q.name));
  }

  runTime() {
    if (this.net.online && this.meta) return (this.net.now() - this.meta.startedAt) / 1000;
    const pausedNow = this.paused && this.pauseStart ? performance.now() - this.pauseStart : 0;
    return (performance.now() - this.runStart - (this.pausedTotal || 0) - pausedNow) / 1000;
  }

  async finish() {
    if (this.mode === 'ending') return;
    this.mode = 'ending';
    this.player.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const time = this.net.online && this.meta && this.meta.finishedAt ? (this.meta.finishedAt - this.meta.startedAt) / 1000 : this.runTime();
    markDone(3);
    this.engine.flashScreen(1, 0xfffbf0);
    await this.ui.fade(1, { white: true, ms: 2200 });
    audio.stopAmbient();
    this.ui.showHUD(false);
    const names = this.net.online ? Object.values(this.players).map((p) => p.name).join(', ') : this.name;
    document.getElementById('ending-sub').textContent = this.net.online ? `${names} got out together.` : `${this.name} got out.`;
    document.getElementById('ending-time').textContent = this.runFromStart ? fmt(time) : `${fmt(time)} (started at level ${this.startLevel} — only full runs are ranked)`;
    document.getElementById('ending-epilogue').innerHTML = 'You step out of the front door into a living room.<br>Yellow wallpaper. A couch. A TV, on, showing static.<br><br>It looks a lot like home.';
    document.getElementById('ending').classList.remove('hidden');
    if (this.runFromStart && this.net.ready && (!this.net.online || this.triggeredFinish)) {
      this.net.submitScore({ names, time, mode: this.net.online ? 'coop' : 'solo' }).catch((e) => console.warn('score not saved', e));
    }
  }

  async quitToMenu() {
    this.ui.closeModal(true);
    this.modal = false;
    if (this.net.online) await this.net.leave();
    this.avatars.clear();
    this.ui.setRoomInfo(null);
    document.getElementById('pause').classList.add('hidden');
    document.getElementById('ending').classList.add('hidden');
    document.getElementById('clickgate').classList.add('hidden');
    this.paused = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.attract();
    audio.ambient('menu');
    await this.ui.fade(0, { ms: 600 });
    document.getElementById('menu').classList.remove('hidden');
    window.dispatchEvent(new Event('fr:menu'));
  }

  /* ---------------- input ---------------- */
  locked() { return document.pointerLockElement === this.engine.renderer.domElement; }

  requestLock() {
    const el = this.engine.renderer.domElement;
    audio.init();
    try {
      const p = el.requestPointerLock({ unadjustedMovement: false });
      if (p && p.catch) p.catch(() => this.showGate('CLICK TO CONTINUE'));
    } catch (e) { this.showGate('CLICK TO CONTINUE'); }
  }

  showGate(text) {
    if (this.debug) return;
    document.getElementById('gate-title').textContent = text;
    document.getElementById('clickgate').classList.remove('hidden');
  }

  setModal(on) {
    this.modal = on;
    this.player.enabled = !on && (this.locked() || this.debug);
    if (on) { this.ui.setPrompt(null); if (this.locked()) document.exitPointerLock(); }
    else if (this.mode === 'playing') this.requestLock();
  }

  pause(on) {
    if (on === this.paused) return;
    if (on) this.pauseStart = performance.now();
    else this.pausedTotal = (this.pausedTotal || 0) + (performance.now() - (this.pauseStart || performance.now()));
    this.paused = on;
    document.getElementById('pause').classList.toggle('hidden', !on);
    document.getElementById('pause-room').textContent = this.net.online ? `Room code: ${this.net.code} — the world keeps going while you're paused.` : '';
    if (on && document.pointerLockElement) document.exitPointerLock();
    this.player.enabled = !on && (this.locked() || this.debug);
  }

  bindInput() {
    const canvas = this.engine.renderer.domElement;
    document.getElementById('clickgate').addEventListener('click', () => {
      document.getElementById('clickgate').classList.add('hidden');
      this.requestLock();
    });
    canvas.addEventListener('mousedown', (e) => {
      if (this.mode !== 'playing' || this.modal || this.paused) return;
      if (!this.locked() && !this.debug) { this.requestLock(); return; }
      if (e.button === 0) this.interact();
    });
    document.addEventListener('pointerlockchange', () => {
      const locked = this.locked();
      if (locked) {
        document.getElementById('clickgate').classList.add('hidden');
        if (this.paused) this.pause(false);
        this.player.enabled = !this.modal;
      } else {
        this.player.enabled = this.debug && !this.modal;
        if (this.mode === 'playing' && !this.modal && !this.chatting) this.pause(true);
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (this.mode !== 'playing' || this.modal) return;
      if (e.code === 'Escape' && this.paused) {
        if (performance.now() - this.pauseStart > 400) { this.pause(false); this.requestLock(); }
        return;
      }
      if (this.paused) return;
      if (e.code === 'KeyE') this.interact();
      else if (e.code === 'KeyF') this.player.setFlash(!this.player.flashOn);
      else if (e.code === 'KeyH') this.ui.subtitle('<i>Hint:</i> ' + this.level.hint(this.state), 7);
      else if (e.code === 'KeyT' && this.net.online) { e.preventDefault(); this.openChat(); }
    });
    const ci = document.getElementById('chatinput');
    ci.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.code === 'Enter') {
        const t = ci.value.trim();
        if (t) { this.net.sendChat(this.name, t); }
        this.closeChat();
      } else if (e.code === 'Escape') this.closeChat();
    });
    document.getElementById('btn-resume').addEventListener('click', () => { this.pause(false); this.requestLock(); });
    document.getElementById('btn-quit').addEventListener('click', () => this.quitToMenu());
    document.getElementById('btn-ending').addEventListener('click', () => this.quitToMenu());
  }

  openChat() {
    const ci = document.getElementById('chatinput');
    this.chatting = true;
    this.player.enabled = false;
    ci.classList.remove('hidden');
    ci.value = '';
    setTimeout(() => ci.focus(), 0);
  }

  closeChat() {
    const ci = document.getElementById('chatinput');
    ci.blur();
    ci.classList.add('hidden');
    this.chatting = false;
    this.player.enabled = !this.modal && !this.paused && (this.locked() || this.debug);
  }

  interact() {
    if (!this.focus || this.mode !== 'playing') return;
    const def = this.level.interactables.get(this.focus);
    if (!def) return;
    const label = def.label(this.state);
    if (!label) return;
    audio.init();
    def.use(this.state);
    this.refreshHUD();
  }

  updateFocus() {
    this.focus = null;
    if (!this.level || this.modal || this.mode !== 'playing') { this.ui.setPrompt(null); return; }
    const cam = this.engine.camera;
    this.raycaster.setFromCamera({ x: 0, y: 0 }, cam);
    const hits = this.raycaster.intersectObject(this.level.group, true);
    let label = null;
    for (const h of hits) {
      if (h.object.isLight || h.object.isSprite || !visibleChain(h.object)) continue;
      if (h.object.material && h.object.material.transparent && h.object.material.opacity < 0.2) continue;
      let o = h.object;
      while (o && !o.userData.iid) o = o.parent;
      if (o) {
        const def = this.level.interactables.get(o.userData.iid);
        const l = def && def.label(this.state);
        if (l) { this.focus = o.userData.iid; label = l; }
      }
      break; // first solid hit wins: no interacting through walls
    }
    this.ui.setPrompt(label);
  }

  /* ---------------- main loop ---------------- */
  start() {
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.clock.getDelta());
      this.tick(dt);
    };
    loop();
  }

  tick(dt) {
    const frozen = this.paused && !this.net.online;
    if (this.mode === 'menu') {
      this.attractT += dt;
      const t = this.attractT;
      const cam = this.engine.camera;
      cam.position.set(Math.sin(t * 0.05) * 1.2 - 0.6, 1.5 + Math.sin(t * 0.3) * 0.03, 0.8 + Math.cos(t * 0.05) * 0.8);
      cam.rotation.set(-0.05 + Math.sin(t * 0.13) * 0.03, -Math.PI / 2 - 0.35 + Math.sin(t * 0.07) * 0.5, 0);
      if (this.level) this.level.update(dt, t, this.state);
    } else if (this.level && !frozen) {
      this.levelTime += dt;
      const due = this.timers.filter((tm) => tm.at <= this.levelTime);
      if (due.length) {
        this.timers = this.timers.filter((tm) => tm.at > this.levelTime);
        due.forEach((tm) => { try { tm.fn(); } catch (e) { console.error(e); } });
      }
      this.player.update(dt, this.level.colliders);
      this.level.update(dt, this.levelTime, this.state);
      if (this.mode === 'playing') {
        this.updateFocus();
        if (this.level.exitCheck(this.player.pos, this.state)) this.completeLevel();
      }
      this.avatars.tick(dt);
      if (this.net.online && this.mode === 'playing') {
        const p = this.player;
        this.net.sendPlayer({ x: +p.pos.x.toFixed(2), y: 0, z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(2), pitch: +p.pitch.toFixed(2), flash: p.flashOn, lvl: this.levelNum });
      }
      const rt = this.runTime();
      document.getElementById('vhs-time').textContent = fmt(rt, true);
    }
    audio.updateListener(this.engine.camera);
    this.engine.render(dt);
  }
}

function visibleChain(o) {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}

function fmt(sec, hms = false) {
  sec = Math.max(0, sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
  if (hms) return `${String(h).padStart(2, '0')}:${mm}:${ss}`;
  return h ? `${h}:${mm}:${ss}` : `${m}:${ss}.${Math.floor((sec % 1) * 10)}`;
}

export function markDone(n) {
  if (!n) return;
  try {
    const d = JSON.parse(localStorage.getItem('fr_done') || '[]');
    if (!d.includes(n)) d.push(n);
    localStorage.setItem('fr_done', JSON.stringify(d));
  } catch (e) { /* private mode */ }
}

export { COLORS, fmt };
