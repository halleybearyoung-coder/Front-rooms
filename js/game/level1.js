// LEVEL 1 — THE FRONT ROOM
// Puzzle chain (seeded per run / per co-op room):
//  torch → couch cushion: remote (dead) → sideboard drawer: batteries → TV ch.3: mirrored home video of the clock
//  → set the grandfather clock to the REAL (un-mirrored) time → clock case: fuse → closet under the stairs: fuse box
//  → power → the phone rings: three digits, read out of order → music box → brass key (deadbolt)
//  → TV ch.9 shows four symbols → hit the ALL switch: glow paint (6 symbols, 2 decoys) → keypad → front door.
import * as THREE from 'three';
import { mulberry, STAIRS } from '../world/house.js';
import { glowTexture, SYMBOLS } from '../world/fx.js';
import { flashlightModel, fuseModel, keyModel } from '../world/props.js';
import { rbox, mesh } from '../gfx/builder.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const ITEMS = {
  torch: { name: 'FLASHLIGHT', desc: 'Heavy. The batteries rattle a little. Press F to switch it on.' },
  remote: { name: 'TV REMOTE', desc: 'Sticky. Too light in the hand. The battery cover is missing, and so are the batteries.' },
  batteries: { name: 'BATTERIES', desc: 'Two AA batteries, still in the blister pack. Best before 12/96.' },
  fuse: { name: 'FUSE', desc: 'A glass cartridge fuse, 60 amp. The wire inside is intact. Someone hid this on purpose.' },
  key: { name: 'BRASS KEY', desc: 'Heavy and old, and somehow warm. It smells like the fireplace.' },
};
const DEFAULT_STATE = {
  remote: 'none', batteries: 'none', fuse: 'none', key: 'none', remoteLoaded: false,
  tvOn: false, tvCh: 3, clockSolved: false, closetOpen: false, fuseDoor: false, power: false,
  phone: 'idle', music: false, master: true, deadbolt: false, keypad: false, doorOpen: false,
  drawer0: false, drawer1: false, drawer2: false, lightsOutSeen: false, triedDoor: false,
};
const CHANNELS = [3, 5, 9, 2, 7];
const pad = (n) => String(n).padStart(2, '0');

export class Level1 {
  constructor(game) {
    this.g = game;
    const { W } = game;
    this.W = W; this.P = W.P; this.L = W.lights; this.fx = W.fx; this.M = W.M;
    this.scene = game.gfx.scene;
    this.hits = [];
    this.tweens = [];
    this.ray = new THREE.Raycaster();
    this.ray.far = 2.5;
    this.S = { ...DEFAULT_STATE };
    this.hasTorch = false;
    this.glowCharge = 0;
    this.focus = null;
    this.inspecting = null;
    this.hintLvl = 0; this.hintStage = '';
    this.nextEvent = 40;
    this.time = 0;
    this.running = false;
    this.models = {
      torch: flashlightModel(this.M), fuse: fuseModel(this.M), key: keyModel(this.M),
      remote: this.remoteModel(), batteries: this.batteryModel(),
    };
    this.inspectLight = new THREE.PointLight(0xfff2e0, 0, 2.5, 2);
    this.scene.add(this.inspectLight);
    this.build();
  }

  // ===================================================================== setup
  remoteModel() {
    const g = new THREE.Group();
    g.add(mesh(rbox(0.05, 0.022, 0.18, 0.008, 2), this.M.plasticBlack));
    const btn = new THREE.MeshStandardMaterial({ color: 0x8a8a80, roughness: 0.6 });
    const red = new THREE.MeshStandardMaterial({ color: 0xaa2222, roughness: 0.5 });
    for (let i = 0; i < 12; i++) g.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8), btn, -0.013 + (i % 3) * 0.013, 0.012, -0.02 + Math.floor(i / 3) * 0.018));
    g.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 10), red, 0, 0.012, -0.065));
    return g;
  }
  batteryModel() {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.4, metalness: 0.3 });
    const cap = new THREE.MeshStandardMaterial({ color: 0xc08a3a, roughness: 0.3, metalness: 0.8 });
    for (const x of [-0.008, 0.008]) {
      g.add(mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.04, 14), body, x, 0, 0, PI / 2, 0, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.0073, 0.0073, 0.012, 14), cap, x, 0, -0.016, PI / 2, 0, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.003, 8), this.M.steel, x, 0, -0.0215, PI / 2, 0, 0));
    }
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.06), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.1 }));
    g.add(pack);
    return g;
  }

  hit(id, center, size, label, use, parent = this.scene, rotY = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.copy(center); m.rotation.y = rotY;
    m.userData.inter = { id, label, use };
    parent.add(m);
    this.hits.push(m);
    return m;
  }

  build() {
    const P = this.P, S = this.S;
    // world copies of items
    this.worldRemote = this.models.remote.clone();
    this.scene.add(this.worldRemote);
    // TV content canvas defaults
    this.drawTV();
    // ---------------- living room
    this.hit('torch', V(-2.25, 0.48, -0.37), V(0.3, 0.12, 0.3), () => (!this.hasTorch ? 'Pick up the flashlight' : null), () => this.takeTorch());
    P.couch.cushions.forEach((piv, i) => {
      this.hit(`cushion${i}`, V(0, 0.09, -0.35), V(0.66, 0.2, 0.7), () => 'Search under the cushion', () => this.searchCushion(i), piv);
    });
    this.hit('tv', V(-2.0, 0.6, -3.35), V(1.2, 0.9, 0.3), () => this.tvLabel(), () => this.useTV());
    this.hit('clock', V(2.66, 1.3, -0.45), V(0.3, 2.0, 0.52), () => this.clockLabel(), () => this.useClock());
    this.hit('fireplace', V(-6.3, 0.5, 0), V(0.5, 1.0, 1.0), () => 'Look at the fire', () => this.say('The embers are still warm. Nobody lit this. Nobody has been here for years.'));
    this.hit('mirror', V(-6.45, 1.86, 0), V(0.06, 0.8, 1.0), () => 'Look in the mirror', () => this.say(this.S.lightsOutSeen ? 'In the dark, the mirror is brighter than the room.' : 'You look tired. Your reflection takes a moment too long to blink back.'));
    this.hit('shelf', V(1.4, 1.0, -3.62), V(1.6, 2.0, 0.4), () => 'Look at the books', () => this.say('Every book on the shelf has the same title. THE FRONT ROOMS. The pages are blank.'));
    this.hit('armchair', V(-5.15, 0.6, -1.7), V(0.9, 1.0, 0.9), () => 'Touch the armchair', () => this.say('The cushion is still warm.'));
    this.hit('lamp', V(-3.55, 1.6, 1.95), V(0.5, 0.4, 0.5), () => 'Lamp', () => this.say('A lamp on a different circuit to the rest of the house. It flickers when you look at it.'));
    for (const [x0, x1] of [[-5.3, -3.5], [-0.6, 1.2]]) this.hit('window', V((x0 + x1) / 2, 1.55, 3.92), V(x1 - x0, 1.45, 0.2), () => 'Look outside', () => this.lookOutside());
    // ---------------- dining room
    P.sideboard.drawers.forEach((d, i) => {
      this.hit(`drawer${i}`, V(d.x + 0.1, 0.77, (d.za + d.zc) / 2), V(0.3, 0.16, d.zc - d.za), () => (this.S[`drawer${i}`] ? 'Close the drawer' : 'Open the drawer'), () => this.useDrawer(i), d.g);
    });
    this.batteriesMesh = this.models.batteries.clone();
    const bd = P.sideboard.drawers[0];
    bd.g.add(this.batteriesMesh);
    this.music = P.dining.music;
    const mp = this.music.root.position;
    this.hit('music', V(mp.x, mp.y + 0.08, mp.z), V(0.36, 0.25, 0.3), () => this.musicLabel(), () => this.useMusic());
    this.hit('kitchen', V(9.85, 1.0, -4.15), V(0.25, 2.0, 0.95), () => 'Try the kitchen door', () => { this.g.audio.rattle(V(9.9, 1, -4.1)); this.say('Nailed shut. From this side. Behind it, the light buzzes and something drips.'); });
    this.hit('china', V(3.35, 1.3, -5.6), V(0.5, 2.0, 1.3), () => 'Try the cabinet', () => this.say('Locked. Six place settings of the good china. One of the plates has your initials on it.'));
    this.hit('window', V(6.5, 1.55, -6.95), V(1.8, 1.45, 0.2), () => 'Look outside', () => this.say('The back yard ends in fog after ten feet. The fence keeps going.'));
    // ---------------- foyer
    this.hit('closet', V(-0.02, 0.95, -0.45), V(0.1, 1.9, 0.9), () => (this.S.closetOpen ? 'Close the closet' : 'Open the closet'), () => this.useCloset(), P.closet.pivot);
    this.hit('fusebox', V(7.82, 1.4, -0.25), V(0.18, 0.55, 0.42), () => this.fuseLabel(), () => this.useFuseBox());
    this.hit('phone', V(5.4, 0.9, -0.74), V(0.3, 0.2, 0.3), () => this.phoneLabel(), () => this.usePhone());
    this.hit('switch', V(3.12, 1.25, 3.35), V(0.08, 0.2, 0.16), () => (this.S.power ? (this.S.master ? 'Switch ALL lights off' : 'Switch ALL lights on') : 'Flip the light switch'), () => this.useSwitch());
    this.hit('keypad', V(6.3, 1.38, 3.88), V(0.18, 0.25, 0.1), () => (this.S.keypad ? null : 'Use the keypad'), () => this.useKeypad());
    this.hit('door', V(5.0, 1.1, 3.95), V(1.0, 2.2, 0.15), () => this.doorLabel(), () => this.useDoor());
    this.hit('stairs', V(7.4, 0.6, 3.2), V(1.2, 1.2, 0.8), () => 'Go upstairs', () => this.tryStairs());
    this.hit('bowl', V(5.9, 0.86, -0.76), V(0.2, 0.1, 0.2), () => 'Check the bowl', () => this.say('A key bowl. Empty. Of course it is.'));
    this.hit('coat', V(3.5, 1.3, 3.55), V(0.5, 1.2, 0.5), () => 'Check the coat', () => this.say('A coat in exactly your size. The pockets are sewn shut.'));
    this.hit('photo', V(5.0, 1.55, -0.88), V(0.5, 0.6, 0.08), () => 'Look at the photo', () => this.say('This house, from the street. Every window is lit. Tonight, only one is.'));
  }

  // ===================================================================== seeded puzzle data
  setup(seed) {
    this.seed = seed;
    const r = mulberry(seed);
    const pick = (n) => Math.floor(r() * n);
    this.cushionIdx = pick(3);
    this.drawerIdx = pick(3);
    let T;
    do { T = (pick(12)) * 60 + 5 * (1 + pick(11)); } while (T === 0 || T === 360 || (720 - T) % 720 === T || T % 60 === 30);
    this.clockT = T; // real minutes past 12
    this.phoneDigits = [pick(10), pick(10), pick(10)];
    const syms = SYMBOLS.slice();
    for (let i = syms.length - 1; i > 0; i--) { const j = pick(i + 1); [syms[i], syms[j]] = [syms[j], syms[i]]; }
    this.spotSym = syms;
    this.spotDigit = syms.map(() => pick(10));
    const idx = [0, 1, 2, 3, 4, 5];
    for (let i = 5; i > 0; i--) { const j = pick(i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    this.order = idx.slice(0, 4);
    this.code = this.order.map((i) => this.spotDigit[i]).join('');
    // place the batteries in the chosen drawer
    const d = this.P.sideboard.drawers[this.drawerIdx];
    this.batteriesMesh.removeFromParent();
    d.g.add(this.batteriesMesh);
    this.batteriesMesh.position.set(d.x + 0.2, 0.725, (d.za + d.zc) / 2);
    this.batteriesMesh.rotation.set(0, 0.4, 0);
    // remote under the chosen cushion
    const cx = -2 + (this.cushionIdx - 1) * 0.68;
    this.worldRemote.position.set(cx + 0.1, 0.41, 1.33); this.worldRemote.rotation.set(0, 0.5, 0);
    // glow paint
    for (const gm of this.glows || []) gm.removeFromParent();
    this.fx.glows = [];
    this.glows = this.P.glowSpots.map((s, i) => {
      const tex = glowTexture(this.spotSym[i], this.spotDigit[i]);
      if (s.door) {
        const m = this.fx.addGlow(tex, this.P.door.glowLocal.clone(), null, this.P.door.pivot);
        m.rotation.set(0, PI, 0);
        return m;
      }
      return this.fx.addGlow(tex, s.pos, s.n);
    });
    if (new URLSearchParams(location.search).has('debug')) console.log('[debug] cushion', this.cushionIdx, 'drawer', this.drawerIdx, 'clock', Math.floor(T / 60) || 12, ':', T % 60, 'phone', this.phoneDigits.join(''), 'code', this.code, this.order.map((i) => this.spotSym[i]));
  }

  // ===================================================================== state sync
  set(k, v) {
    if (this.S[k] === v) return;
    const prev = this.S[k];
    this.S[k] = v;
    this.react(k, v, prev, true);
    if (this.g.net && this.g.net.online) this.g.net.setState({ [k]: v });
  }
  applyRemote(obj) {
    for (const [k, v] of Object.entries(obj || {})) {
      if (!(k in DEFAULT_STATE) || this.S[k] === v) continue;
      const prev = this.S[k];
      this.S[k] = v;
      this.react(k, v, prev, false);
    }
  }
  // world reactions to a state change; local = this client caused it
  react(k, v, prev, local) {
    const P = this.P, A = this.g.audio;
    if (k.startsWith('drawer')) {
      const i = +k.slice(6), d = P.sideboard.drawers[i];
      this.tween(0.45, (e) => { d.g.position.x = (v ? -0.32 : 0) * e + (v ? 0 : -0.32) * (1 - e); });
      A.drawer(V(d.x, 0.77, (d.za + d.zc) / 2), v);
    }
    if (k === 'closetOpen') {
      this.tween(1.1, (e) => { P.closet.pivot.rotation.y = v ? 1.5 * e : 1.5 * (1 - e); });
      A.creak(V(6.8, 1, 0), 1.0, 0.12, v ? 90 : 120);
    }
    if (k === 'fuseDoor') { this.tween(0.6, (e) => { P.closet.fuseDoor.rotation.y = v ? -1.9 * e : -1.9 * (1 - e); }); A.creak(V(7.8, 1.4, -0.25), 0.5, 0.08, 220); }
    if (k === 'tvOn') { if (v) { A.tvOn(this.P.tv.pos); this.drawTV(); } }
    if (k === 'tvCh') { A.channel(this.P.tv.pos); this.drawTV(); }
    if (k === 'remote' || k === 'batteries' || k === 'fuse' || k === 'key') {
      if (v !== 'none' && !local) this.g.ui.toast(`${ITEMS[k].name} found`);
      if (k === 'remote') this.worldRemote.visible = v === 'none';
      if (k === 'batteries') this.batteriesMesh.visible = v === 'none';
      if (k === 'fuse') P.clock.fuse.visible = v === 'none';
      if (k === 'key') this.music.key.visible = v === 'none';
      this.checkCombine();
    }
    if (k === 'clockSolved' && v && !local) { this.openClockCase(); A.clockTicking(this.P.clock.dialPos, true); }
    if (k === 'power' && v && !local) this.powerOnWorld(false);
    if (k === 'master') this.applyMaster(v, local);
    if (k === 'phone') this.phoneReact(v, local);
    if (k === 'music' && v && !local) this.openMusicBox();
    if (k === 'deadbolt' && v) this.unlockDeadbolt();
    if (k === 'keypad' && v) this.keypadOpen();
    if (k === 'doorOpen' && v && !local) this.g.onEscape(false);
  }

  checkCombine() {
    if (this.S.remote === 'inv' && this.S.batteries === 'inv' && !this.S.remoteLoaded) {
      this.S.remoteLoaded = true;
      if (this.g.net && this.g.net.online) this.g.net.setState({ remoteLoaded: true, batteries: 'used' });
      this.S.batteries = 'used';
      this.g.ui.toast('You load the batteries into the remote.');
      this.g.audio.click();
    }
  }

  // ===================================================================== small helpers
  say(text, ms = 3600) { this.g.ui.say(text, ms); }
  tween(dur, fn, ez = (k) => k * k * (3 - 2 * k)) {
    return new Promise((res) => this.tweens.push({ t: 0, dur, fn, ez, res }));
  }
  hasItem(id) { return this.S[id] === 'inv'; }

  inventoryList() {
    const ui = this.g.ui, list = [];
    if (this.hasTorch) list.push({ id: 'torch', name: this.g.player.torch.on ? 'TORCH · ON' : 'TORCH', icon: ui.icon('torch', this.models.torch) });
    for (const id of ['remote', 'fuse', 'key', 'batteries']) {
      if (this.S[id] === 'inv') list.push({ id, name: id === 'remote' && !this.S.remoteLoaded ? 'REMOTE (DEAD)' : ITEMS[id].name, icon: ui.icon(id, this.models[id]) });
    }
    return list;
  }

  // ===================================================================== interactions
  takeTorch() {
    this.hasTorch = true;
    this.P.coffee.torch.visible = false;
    this.g.audio.pickup();
    this.inspect('torch').then(() => {
      this.g.player.torch.on = true;
      this.g.audio.click();
      this.g.ui.toast('F — toggle flashlight');
    });
  }

  searchCushion(i) {
    if (this._cushionBusy) return;
    this._cushionBusy = true;
    const piv = this.P.couch.cushions[i];
    this.g.audio.poof(piv.position);
    this.tween(0.5, (e) => { piv.rotation.x = 0.85 * e; }).then(async () => {
      if (i === this.cushionIdx && this.S.remote === 'none') {
        this.set('remote', 'inv');
        this.worldRemote.visible = false;
        this.g.audio.pickup();
        await this.inspect('remote');
      } else {
        const lines = ['Crumbs. A hair tie. A single baby tooth.', 'Nothing. The fabric underneath is warm, like someone was just sitting here.', 'A penny from 1996, and a lot of dust.'];
        this.say(i === this.cushionIdx ? 'Just the outline of where the remote used to be.' : lines[i]);
        await this.wait(1.4);
      }
      await this.tween(0.6, (e) => { piv.rotation.x = 0.85 * (1 - e); });
      this.g.audio.poof(piv.position);
      this._cushionBusy = false;
    });
  }
  wait(s) { return this.tween(s, () => {}); }

  useDrawer(i) {
    const open = !this.S[`drawer${i}`];
    this.set(`drawer${i}`, open);
    if (!open) return;
    setTimeout(async () => {
      if (i === this.drawerIdx && this.S.batteries === 'none') {
        this.set('batteries', 'inv');
        this.batteriesMesh.visible = false;
        this.g.audio.pickup();
        await this.inspect('batteries');
        this.checkCombine();
      } else {
        const t = ['Silverware, tarnished black. Every fork is bent the same way.', 'Napkins, folded into small triangles. Hundreds of them.', 'Birthday candles. All of them burnt down to the same length.'];
        this.say(i === this.drawerIdx ? 'Empty, apart from the torn blister pack.' : t[i]);
        if (i === 0 || i === 1) this.g.audio.rattle(V(9.5, 0.8, -2));
      }
    }, 450);
  }

  tvLabel() {
    if (!this.S.remoteLoaded) return 'Look at the TV';
    if (!this.S.tvOn) return 'Use the remote on the TV';
    return `Change channel (CH ${this.S.tvCh})`;
  }
  useTV() {
    const S = this.S;
    if (!S.remoteLoaded) {
      if (S.remote === 'inv') { this.say('You point the remote and press every button. Nothing. It weighs nothing.'); this.g.audio.click(); }
      else this.say('Stuck on static. Every button on the set has been pried off. There must be a remote.');
      return;
    }
    if (!S.tvOn) { this.tvCutscene(); return; }
    const i = CHANNELS.indexOf(S.tvCh);
    this.set('tvCh', CHANNELS[(i + 1) % CHANNELS.length]);
  }

  clockLabel() {
    if (!this.S.clockSolved) return 'Set the clock';
    if (this.S.fuse === 'none') return 'Take the fuse from the clock case';
    return null;
  }
  useClock() {
    if (this.S.clockSolved) {
      if (this.S.fuse === 'none') { this.set('fuse', 'inv'); this.P.clock.fuse.visible = false; this.g.audio.pickup(); this.inspect('fuse'); }
      return;
    }
    const c = this.P.clock;
    this.enterFocus('clock', c.dialPos.clone().add(V(-0.62, -0.02, 0)), c.dialPos.clone());
    this.focus.h = this.focus.h0 ?? 3; this.focus.m = 35;
    this.renderFocus();
  }

  musicLabel() {
    if (this.S.music) return this.S.key === 'none' ? 'Take the key' : null;
    return 'Look at the music box';
  }
  useMusic() {
    if (this.S.music) {
      if (this.S.key === 'none') { this.set('key', 'inv'); this.music.key.visible = false; this.g.audio.pickup(); this.inspect('key'); }
      return;
    }
    const r = this.music.root.position;
    this.enterFocus('music', V(r.x, r.y + 0.11, r.z + 0.34), V(r.x, r.y + 0.05, r.z + 0.06));
    this.focus.w = this.focus.w || [0, 0, 0]; this.focus.sel = 0;
    this.renderFocus();
  }

  useCloset() {
    const v = !this.S.closetOpen;
    this.set('closetOpen', v);
    if (v && !this._closetSeen) {
      this._closetSeen = true;
      setTimeout(() => { this.g.audio.whisper(V(7.5, 1.6, -0.6)); this.g.audio.tension(0.4); }, 900);
      setTimeout(() => this.say('Coats. A vacuum. A fuse box on the back wall. It smells like someone else\'s house.'), 1200);
    }
  }
  fuseLabel() {
    if (!this.S.closetOpen) return null;
    if (!this.S.fuseDoor) return 'Open the fuse box';
    if (this.S.power) return null;
    return this.hasItem('fuse') ? 'Insert the fuse' : 'Look at the fuses';
  }
  useFuseBox() {
    if (!this.S.fuseDoor) { this.set('fuseDoor', true); return; }
    if (this.S.power) return;
    if (!this.hasItem('fuse')) { this.say('Four slots. Three fuses. The empty one is labelled MAIN.'); return; }
    this.powerCutscene();
  }

  phoneLabel() {
    if (this.S.phone === 'ringing') return 'Answer the phone';
    return 'Pick up the phone';
  }
  usePhone() {
    if (this.S.phone === 'ringing' || this.S.phone === 'answered') { this.phoneCutscene(this.S.phone === 'answered'); return; }
    this.g.audio.click(V(5.4, 0.9, -0.75));
    this.say(this.S.power ? 'No dial tone. Just your own breathing, coming back down the line a second late.' : 'Dead. No power, no dial tone.');
  }

  useSwitch() {
    this.g.audio.switchClick(V(3.1, 1.25, 3.35));
    const tog = this.P.switch.toggle;
    if (!this.S.power) {
      tog.rotation.x = 0.45; setTimeout(() => { tog.rotation.x = -0.45; }, 250);
      this.say('Click. Nothing. The power\'s out — only the lamp and the TV seem to work.');
      return;
    }
    this.set('master', !this.S.master);
  }

  useKeypad() {
    if (!this.S.power) { this.say('An electronic lock. The keypad is dark — no power.'); this.set('triedDoor', true); return; }
    this.enterFocus('keypad', V(6.3, 1.38, 3.5), V(6.3, 1.36, 3.92));
    this.focus.entry = '';
    this.renderFocus();
  }

  doorLabel() {
    if (this.S.doorOpen) return null;
    if (!this.S.deadbolt && this.hasItem('key')) return 'Unlock the deadbolt';
    if (this.S.deadbolt && this.S.keypad) return 'Open the front door';
    return 'Try the front door';
  }
  useDoor() {
    const S = this.S;
    if (!S.deadbolt && this.hasItem('key')) { this.set('key', 'used'); this.set('deadbolt', true); this.say('The key turns. The deadbolt slides back with a heavy clack.'); return; }
    if (S.deadbolt && S.keypad) { this.set('doorOpen', true); this.g.onEscape(true); return; }
    this.set('triedDoor', true);
    this.g.audio.rattle(V(5.3, 1, 3.95));
    this.g.audio.thud(V(5, 1, 4), 0.3);
    const need = [];
    if (!S.deadbolt) need.push('a deadbolt (keyed, from the inside)');
    if (!S.keypad) need.push(S.power ? 'an electronic lock with a keypad' : 'an electronic lock (keypad dark, no power)');
    this.say(`It won't budge. ${need.join(' and ')}.`, 4800);
  }

  tryStairs() {
    this.g.audio.creak(V(7.4, 3.5, -1), 1.4, 0.1, 70);
    this.say('Your legs simply refuse. Something up there is listening for the first step.');
  }

  lookOutside() {
    const lines = this.S.lightsOutSeen
      ? 'Across the street, their front room is dark now too. Their curtains are moving.'
      : 'Fog. A street lamp. Across the road, a house exactly like this one. Its front room light is on.';
    this.say(lines, 4200);
  }

  // ===================================================================== inspect (item close-up)
  inspect(id) {
    return new Promise((res) => {
      const obj = this.models[id].clone(true);
      obj.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
      const scale = id === 'torch' ? 1.6 : id === 'remote' ? 1.5 : 2.6;
      obj.scale.setScalar(scale);
      this.scene.add(obj);
      this.inspecting = { obj, id, res, rx: 0.4, ry: 0, t: 0 };
      this.g.player.enabled = false;
      this.g.ui.inspectPanel(ITEMS[id].name, ITEMS[id].desc);
      this.g.ui.hud(false);
      this.g.gfx.bokeh.enabled = true;
      Object.assign(this.g.gfx.bokeh.uniforms.focus, { value: 0.38 });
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

  // ===================================================================== focus puzzles
  enterFocus(kind, pos, look) {
    this.focus = { kind };
    this.g.director.enterFocus(pos, look);
    this.g.ui.prompt(null);
  }
  leaveFocus() {
    if (!this.focus) return;
    if (this.focus.kind === 'clock') this.focusMemory = { h: this.focus.h, m: this.focus.m };
    if (this.focus.kind === 'music') this.musicMemory = this.focus.w;
    this.focus = null;
    this.g.director.leaveFocus();
    this.g.ui.focusPanel(null);
  }
  renderFocus() {
    const f = this.focus, ui = this.g.ui; if (!f) return;
    if (f.kind === 'clock') {
      if (this.focusMemory && f.h === 3 && f.m === 35 && !f.init) { f.h = this.focusMemory.h; f.m = this.focusMemory.m; }
      f.init = true;
      ui.focusPanel('THE GRANDFATHER CLOCK', `<div class="ctl"><span>HOUR</span><span class="val">${f.h}</span></div><div class="ctl"><span>MINUTE</span><span class="val">${pad(f.m)}</span></div>`,
        'A / D — hour · W / S — minutes<br>E — set the time · Q — step back');
      this.setClockHands(f.h, f.m);
    } else if (f.kind === 'music') {
      if (this.musicMemory && !f.init) f.w = this.musicMemory.slice();
      f.init = true;
      ui.focusPanel('THE MUSIC BOX', `<div class="ctl">${f.w.map((d, i) => `<span class="val ${i === f.sel ? 'sel' : ''}">${d}</span>`).join('')}</div><div class="note">A brass plate: <i>"for the one who listens"</i></div>`,
        'A / D — choose wheel · W / S — turn it<br>E — try the lid · Q — step back');
      f.w.forEach((d, i) => { this.music.wheels[i].userData.target = (d + 0.3) * (PI * 2 / 10); });
    } else if (f.kind === 'keypad') {
      ui.focusPanel('KEYPAD', `<div class="ctl"><span class="val">${(f.entry + '____').slice(0, 4).split('').join(' ')}</span></div>`, '0–9 — type · BACKSPACE — delete<br>ENTER — submit · Q — step back');
      this.drawLCD(f.entry, 'normal');
    }
  }
  focusKey(code, key) {
    const f = this.focus; if (!f) return false;
    if (code === 'KeyQ' || code === 'Escape') { this.leaveFocus(); return true; }
    const A = this.g.audio;
    if (f.kind === 'watch') return true;
    if (f.kind === 'clock') {
      if (code === 'KeyA' || code === 'ArrowLeft') f.h = ((f.h + 10) % 12) + 1;
      else if (code === 'KeyD' || code === 'ArrowRight') f.h = (f.h % 12) + 1;
      else if (code === 'KeyW' || code === 'ArrowUp') f.m = (f.m + 5) % 60;
      else if (code === 'KeyS' || code === 'ArrowDown') f.m = (f.m + 55) % 60;
      else if (code === 'KeyE' || code === 'Enter') { this.trySetClock(); return true; }
      else return false;
      A.click(this.P.clock.dialPos);
      this.renderFocus();
      return true;
    }
    if (f.kind === 'music') {
      if (code === 'KeyA' || code === 'ArrowLeft') f.sel = (f.sel + 2) % 3;
      else if (code === 'KeyD' || code === 'ArrowRight') f.sel = (f.sel + 1) % 3;
      else if (code === 'KeyW' || code === 'ArrowUp') { f.w[f.sel] = (f.w[f.sel] + 1) % 10; A.wheel(this.music.root.position); }
      else if (code === 'KeyS' || code === 'ArrowDown') { f.w[f.sel] = (f.w[f.sel] + 9) % 10; A.wheel(this.music.root.position); }
      else if (code === 'KeyE' || code === 'Enter') { this.tryMusic(); return true; }
      else return false;
      this.renderFocus();
      return true;
    }
    if (f.kind === 'keypad') {
      const kp = this.P.door.keypad;
      if (/^Digit\d$|^Numpad\d$/.test(code)) {
        if (f.entry.length < 4) f.entry += code.slice(-1);
        A.keyBeep(V(6.3, 1.38, 3.9));
        const btn = kp.buttons.find((b) => b.userData.key === code.slice(-1));
        if (btn) { btn.position.z = 0.034; setTimeout(() => { btn.position.z = 0.038; }, 120); }
      } else if (code === 'Backspace') { f.entry = f.entry.slice(0, -1); A.keyBeep(V(6.3, 1.38, 3.9)); }
      else if (code === 'Enter' || code === 'KeyE' || code === 'NumpadEnter') { this.tryKeypad(); return true; }
      else return false;
      this.renderFocus();
      return true;
    }
    return false;
  }
  setClockHands(h, m) {
    const c = this.P.clock;
    c.hourHand.rotation.z = (((h % 12) + m / 60) / 12) * PI * 2;
    c.minuteHand.rotation.z = (m / 60) * PI * 2;
  }
  trySetClock() {
    const f = this.focus;
    const T = (f.h % 12) * 60 + f.m;
    if (T === this.clockT) { this.leaveFocusSilently(); this.clockCutscene(); return; }
    this.g.audio.thud(this.P.clock.dialPos, 0.25);
    this.g.player.shake = 0.3;
    this.say(T === (720 - this.clockT) % 720 ? 'The clock shudders, as if it almost agreed. Almost.' : 'A dull clunk inside the case. The hands drift back a little.');
  }
  tryMusic() {
    const f = this.focus, d = this.phoneDigits;
    if (f.w[0] === d[0] && f.w[1] === d[1] && f.w[2] === d[2]) {
      f.kind = 'watch';
      this.g.ui.focusPanel(null);
      this.set('music', true);
      this.openMusicBox(true);
      setTimeout(() => { if (this.focus === f) this.leaveFocus(); }, 3200);
      return;
    }
    this.g.audio.rattle(this.music.root.position);
    this.say(this.S.phone === 'answered' ? 'The lid stays shut. Remember the order the voice used.' : 'The lid won\'t lift. Three numbers. Somebody must know them.');
  }
  tryKeypad() {
    const f = this.focus, A = this.g.audio, pos = V(6.3, 1.38, 3.9);
    if (f.entry === this.code) {
      A.keyOk(pos);
      this.drawLCD('OPEN', 'ok');
      this.set('keypad', true);
      setTimeout(() => this.leaveFocus(), 900);
      return;
    }
    A.keyError(pos);
    this.drawLCD('ERROR', 'err');
    this.g.player.shake = 0.2;
    f.entry = '';
    setTimeout(() => { if (this.focus && this.focus.kind === 'keypad') this.renderFocus(); }, 900);
  }
  leaveFocusSilently() { this.focus = null; this.g.ui.focusPanel(null); this.g.director.focus = null; if (!this.g.director.active) this.g.player.enabled = true; }

  drawLCD(text, mode) {
    const kp = this.P.door.keypad, m = kp.lcd, c = m.userData.ctx;
    c.fillStyle = mode === 'err' ? '#200606' : '#061206'; c.fillRect(0, 0, 256, 64);
    c.font = '44px VT323, monospace'; c.textBaseline = 'middle';
    c.fillStyle = mode === 'err' ? '#ff5544' : mode === 'ok' ? '#66ff88' : '#7dff8a';
    c.fillText(mode === 'normal' ? (text + '____').slice(0, 4).split('').join(' ') : text, 18, 34);
    m.userData.tex.needsUpdate = true;
    kp.led.material.color.setRGB(mode === 'ok' ? 0.1 : mode === 'err' ? 3 : 0.3, mode === 'ok' ? 3 : 0.05, 0.05);
  }

  // ===================================================================== TV
  drawTV() {
    const tv = this.P.tv, c = tv.ctx, w = 320, h = 240, S = this.S, u = tv.smat.uniforms;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    let st = 1;
    if (this.tvOverride) { this.tvOverride(c, w, h); st = 0.35; }
    else if (S.tvOn) {
      const ch = S.tvCh;
      if (ch === 3) { this.drawHomeVideo(c, w, h); st = 0.22; }
      else if (ch === 5) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a3a8a'); g.addColorStop(1, '#0a1a4a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = '#fff'; c.font = '28px VT323'; c.fillText('LOCAL WEATHER', 20, 36);
        c.font = '24px VT323';
        c.fillText('TONIGHT ........ FOG', 20, 90); c.fillText('TOMORROW ....... FOG', 20, 120); c.fillText('FOREVER ........ FOG', 20, 150);
        c.fillStyle = '#ffd24a'; c.font = '56px VT323'; c.fillText('33°', 210, 215);
        st = 0.12;
      } else if (ch === 7) {
        const cols = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
        cols.forEach((col, i) => { c.fillStyle = col; c.fillRect((i * w) / 7, 0, w / 7 + 1, h * 0.7); });
        c.fillStyle = '#111'; c.fillRect(0, h * 0.7, w, h * 0.3);
        c.fillStyle = '#fff'; c.font = '26px VT323'; c.fillText('PLEASE STAND BY', 70, h * 0.86);
        st = 0.08;
      } else if (ch === 9) {
        c.fillStyle = '#05060a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#d8e0ff'; c.font = '24px VT323';
        if (!S.power) { c.fillText('CH 09', 20, 36); c.fillText('THE HOUSE IS ASLEEP.', 60, 130); c.fillText('WAKE IT UP.', 100, 160); st = 0.45; }
        else {
          c.fillText('CH 09 · THE ORDER', 20, 34);
          this.order.forEach((si, i) => {
            c.strokeStyle = '#9fffc8'; c.lineWidth = 5; c.fillStyle = '#9fffc8';
            drawSymbol(c, this.spotSym[si], 48 + i * 75, 118, 24);
            c.font = '20px VT323'; c.fillStyle = '#5a7a6a'; c.fillText(String(i + 1), 44 + i * 75, 170);
          });
          c.fillStyle = '#d8e0ff'; c.font = '22px VT323'; c.fillText('READ THEM WHEN THE LIGHTS GO OUT', 14, 215);
          st = 0.25;
        }
      } else st = 1;
      if (ch !== 2) { c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '26px VT323'; c.fillText(`CH ${pad(ch)}`, w - 74, 30); }
    }
    u.staticAmt.value = st;
    tv.tex.needsUpdate = true;
  }
  drawHomeVideo(c, w, h) {
    // filmed IN THE MIRROR above the fireplace: the whole frame is reversed
    const off = this._hv || (this._hv = document.createElement('canvas'));
    off.width = w; off.height = h;
    const o = off.getContext('2d');
    const g = o.createRadialGradient(w * 0.45, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.7);
    g.addColorStop(0, '#5a4630'); g.addColorStop(1, '#120d08'); o.fillStyle = g; o.fillRect(0, 0, w, h);
    // the clock, seen across the room
    o.fillStyle = '#3a1a10'; o.fillRect(w * 0.32, h * 0.08, w * 0.26, h * 0.95);
    o.fillStyle = '#2a1208'; o.fillRect(w * 0.34, h * 0.62, w * 0.22, h * 0.4);
    const cx = w * 0.45, cy = h * 0.32, R = 34;
    o.fillStyle = '#d8c9a0'; o.beginPath(); o.arc(cx, cy, R, 0, 7); o.fill();
    o.strokeStyle = '#1a120a'; o.lineWidth = 2; o.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; o.lineWidth = i % 3 ? 1.5 : 3; o.beginPath(); o.moveTo(cx + Math.sin(a) * R * 0.92, cy - Math.cos(a) * R * 0.92); o.lineTo(cx + Math.sin(a) * R * 0.75, cy - Math.cos(a) * R * 0.75); o.stroke(); }
    o.fillStyle = '#1a120a'; o.font = 'bold 11px serif'; o.textAlign = 'center'; o.fillText('XII', cx, cy - R * 0.5);
    const T = this.clockT, hh = Math.floor(T / 60), mm = T % 60;
    const ha = ((hh + mm / 60) / 12) * PI * 2, ma = (mm / 60) * PI * 2;
    o.lineCap = 'round';
    o.lineWidth = 4; o.beginPath(); o.moveTo(cx, cy); o.lineTo(cx + Math.sin(ha) * R * 0.5, cy - Math.cos(ha) * R * 0.5); o.stroke();
    o.lineWidth = 2.5; o.beginPath(); o.moveTo(cx, cy); o.lineTo(cx + Math.sin(ma) * R * 0.82, cy - Math.cos(ma) * R * 0.82); o.stroke();
    // the pendulum, frozen
    o.fillStyle = '#b8963a'; o.beginPath(); o.arc(cx, h * 0.82, 10, 0, 7); o.fill(); o.fillRect(cx - 1, cy + R, 2, h * 0.82 - cy - R);
    // a lamp glow, the couch arm, the gilt mirror frame
    o.fillStyle = 'rgba(255,190,110,0.35)'; o.beginPath(); o.arc(w * 0.85, h * 0.3, 30, 0, 7); o.fill();
    o.fillStyle = '#2a3422'; o.fillRect(w * 0.66, h * 0.7, w * 0.4, h * 0.3);
    o.strokeStyle = '#b08a3a'; o.lineWidth = 12; o.strokeRect(6, 6, w - 12, h - 12);
    o.fillStyle = '#fff'; o.font = '22px VT323'; o.textAlign = 'left';
    o.fillText('REC ●', 20, 34); o.fillText('DEC 16 1996', 20, h - 22); o.fillText('THE CLOCK STOPPED', w - 200, h - 22);
    c.save(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(off, 0, 0); c.restore();
  }
  updateVCR(t) {
    const m = this.P.tv.vcr, c = m.userData.ctx;
    const blink = Math.floor(t * 2) % 2;
    const text = !this.S.power ? (blink ? '12:00' : '') : this.S.clockSolved ? `${Math.floor(this.clockT / 60) || 12}:${pad(this.clockT % 60)}` : ' 3:33';
    if (text === this._vcrText) return;
    this._vcrText = text;
    c.fillStyle = '#020502'; c.fillRect(0, 0, 128, 32);
    c.fillStyle = '#5aff7a'; c.font = '28px VT323'; c.fillText(text, 30, 26);
    m.userData.tex.needsUpdate = true;
  }

  // ===================================================================== world events
  openClockCase() {
    const c = this.P.clock;
    this.setClockHands(Math.floor(this.clockT / 60) || 12, this.clockT % 60);
    this.tween(1.6, (e) => { c.door.rotation.y = -1.7 * e; });
    this.g.audio.creak(c.dialPos.clone().setY(1), 1.2, 0.08, 160);
    this.clockRunning = true;
  }
  powerOnWorld(local) {
    const L = this.L, A = this.g.audio;
    const fb = this.P.closet;
    fb.slots[3].visible = true;
    fb.lever.rotation.x = -PI * 0.9;
    L.setPower(1);
    L.levels.fan = 0; L.levels.pendant = 0; L.levels.chand = 0;
    L.flick = 1;
    setTimeout(() => { L.flick = 0.4; }, 1600);
    setTimeout(() => { L.flick = 0; this.g.reprobe(); }, 3200);
    A.powerOn(); A.hum(true);
    this.fanSpeed = 0.3;
    this.drawTV();
    if (!local) this.g.ui.toast('The power is back on.');
    // a little later, the phone
    if (local || this.g.isHost()) setTimeout(() => { if (this.S.phone === 'idle') this.set('phone', 'ringing'); }, local ? 9000 : 10000);
  }
  applyMaster(on, local) {
    const L = this.L, A = this.g.audio;
    if (!on) {
      A.powerDown();
      L.setMaster(false);
      this.L.lampOn = false; L.refresh();
      if (!this.S.lightsOutSeen && local) this.lightsOutEvent();
      if (this.W.ctx.neighborLit) setTimeout(() => this.W.ctx.neighborLit.color.setRGB(0.012, 0.014, 0.02), 2500);
    } else {
      L.lampOn = true; L.setMaster(true);
      L.flick = 0.6; setTimeout(() => { L.flick = 0; }, 700);
      A.switchClick();
      if (this.W.ctx.neighborLit) this.W.ctx.neighborLit.color.setRGB(2.2, 1.35, 0.6);
    }
    setTimeout(() => this.g.reprobe(), 1500);
  }
  lightsOutEvent() {
    this.set('lightsOutSeen', true);
    const A = this.g.audio;
    A.stinger(0.18);
    A.tension(0.8);
    setTimeout(() => A.heartbeat(5), 600);
    this.tvOverride = (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8ffe8'; c.font = '48px VT323'; c.fillText('LOOK AROUND', 52, 130); };
    this.drawTV();
    setTimeout(() => { this.tvOverride = null; this.drawTV(); }, 7000);
    setTimeout(() => A.footstepsAbove([V(4, 3.6, -3), V(5, 3.6, -2.4), V(6, 3.6, -1.8), V(7, 3.6, -1.4), V(7.4, 3.6, -1.1)], 0.7), 2500);
    setTimeout(() => this.say('The paint on the walls… it\'s glowing.', 3800), 4200);
    setTimeout(() => A.tension(0.35), 14000);
  }
  phoneReact(v, local) {
    const A = this.g.audio;
    if (v === 'ringing') {
      this.stopRing = A.phoneRing(V(5.4, 0.9, -0.76));
      this.ringing = true;
      if (!local) this.g.ui.toast('The phone is ringing.');
    } else {
      if (this.stopRing) this.stopRing();
      this.ringing = false;
    }
  }
  openMusicBox(local) {
    const mb = this.music;
    this.tween(2.2, (e) => { mb.lid.rotation.x = -1.95 * e; }, (k) => 1 - Math.pow(1 - k, 3));
    const dur = this.g.audio.musicBox(mb.root.position, true);
    this.g.audio.tension(0.15);
    if (local) setTimeout(() => this.say('A little song, winding down. Something brass glints on the velvet.'), 1500);
    setTimeout(() => { this.g.audio.tension(0.3); }, dur * 1000);
  }
  unlockDeadbolt() {
    const d = this.P.door;
    this.g.audio.unlock(V(5.4, 1.2, 3.95));
    this.tween(0.5, (e) => { d.thumb.rotation.z = (PI / 2) * e; d.bolt.position.x = 1.03 - 0.05 * e; });
  }
  keypadOpen() {
    this.drawLCD('OPEN', 'ok');
    this.g.audio.unlock(V(6.3, 1.38, 3.9));
  }

  ambientEvent() {
    const A = this.g.audio, S = this.S, L = this.L;
    const pool = [
      () => { L.flick = 0.8; setTimeout(() => { L.flick = 0; }, 600 + Math.random() * 600); A.burst({ pos: V(-3.55, 1.6, 1.95), f: 120, q: 2, d: 0.4, gain: 0.08 }); },
      () => A.footstepsAbove([V(-4, 3.6, 1), V(-3, 3.6, 0.6), V(-2, 3.6, 0.2), V(-1, 3.6, -0.2)], 0.75),
      () => A.whisper(this.g.player.pos.clone().add(V(0, 1.6, 0)).sub(this.g.player.fwd.clone().multiplyScalar(1.5))),
      () => { for (let i = 0; i < 3; i++) setTimeout(() => A.thud(V(5, 1.2, 4.3), 0.55), i * 420); },
      () => A.creak(V(7.4, 3.4, -1.5), 1.6, 0.12, 60),
      () => { if (S.tvOn) { const keep = this.tvOverride; this.tvOverride = (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); }; this.drawTV(); setTimeout(() => { this.tvOverride = keep; this.drawTV(); }, 1800); A.channel(this.P.tv.pos); } },
      () => A.burst({ pos: V(9.6, 1, -4.1), type: 'brown', f: 400, ft: 'lowpass', d: 0.6, gain: 0.25, rev: 0.6 }),
    ];
    pool[Math.floor(Math.random() * pool.length)]();
  }

  // ===================================================================== cutscenes
  async intro() {
    const D = this.g.director, ui = this.g.ui, A = this.g.audio, P = this.P;
    const glow = this.g.gfx.film.uniforms.glitch;
    await D.play(async (d) => {
      d.fov = 55;
      ui.eyes('open');
      ui.vhsText('PLAY ▶');
      d.setShot(V(-0.2, 1.7, 9.5), V(0.3, 1.5, 4));
      d.fade(1, 0.001);
      await d.wait(0.6);
      glow.value = 1.0;
      d.glitch(1, 1.6);
      d.fade(0, 2.2);
      d.type('DECEMBER 16, 1996 · 3:33 AM', 1.6, 0.05);
      await d.move({ path: [V(-0.2, 1.7, 9.5), V(0.1, 1.72, 7.0), V(0.3, 1.76, 4.6)], look: [V(0.3, 1.6, 4), V(0.3, 1.5, 2)], dur: 6.5, ez: 'inOut' });
      ui.titlecard('THE FRONT ROOMS', 'LEVEL ONE');
      await d.move({ path: [V(0.3, 1.76, 4.6), V(0.28, 1.76, 3.2), V(-0.6, 1.9, 1.0), V(-2.6, 2.0, -0.6)], look: [V(-0.5, 1.4, 0), V(-2, 1.0, -2), V(-2, 0.7, -3.6)], dur: 7, ez: 'inOut', fov: 50 });
      ui.titlecard(null);
      d.dof(1.3, 0.006, 0.012);
      await d.move({ path: [V(-2.6, 2.0, -0.6), V(-2.1, 1.25, -2.2)], look: [V(-2, 0.62, -3.32)], dur: 3, ez: 'out' });
      d.glitch(0.8, 0.8);
      await d.wait(0.9);
      // cut: lying on the couch, looking up at the fan
      d.fade(1, 0.25); await d.wait(0.3);
      d.dof(null);
      ui.eyes('closed');
      d.fov = 70;
      d.setShot(V(-2.65, 0.68, 1.42), V(-2.0, 2.9, 0.2), 0.35);
      d.fade(0, 0.1);
      await d.wait(1.2);
      ui.eyes('half'); A.heartbeat(2); await d.wait(1.2);
      ui.eyes('closed'); await d.wait(0.5);
      ui.eyes('open');
      d.sub('You fell asleep on a couch you don\'t own…', 3.2);
      await d.move({ path: [V(-2.65, 0.68, 1.42)], look: [V(-2.0, 2.9, 0.2), V(-1.8, 2.6, -0.4)], dur: 3.2, ez: 'sine' });
      await d.blink(1);
      d.sub('…in a house you have never seen before.', 3);
      await d.move({ path: [V(-2.65, 0.68, 1.42), V(-2.5, 1.05, 1.15), V(-2.2, 1.62, 0.5)], look: [V(-1.8, 2.6, -0.4), V(-2.0, 1.2, -2.5), V(-2, 1.0, -3.5)], dur: 3.6, ez: 'inOut', roll: 0 });
      await d.wait(0.4);
    }, { skippable: true });
    ui.eyes('open');
    this.g.player.pos.set(-2.2, 0, 0.5);
    this.g.player.setView(0.04, -0.12);
    this.say('Find a way out. Start with something to see by.', 4200);
  }

  async tvCutscene() {
    const D = this.g.director, A = this.g.audio, tv = this.P.tv;
    await D.play(async (d) => {
      d.fov = 60;
      await d.move({ path: [d.pos.clone(), V(-1.9, 1.05, -1.9)], look: [d.look.clone(), V(-2.17, 0.62, -3.33)], dur: 1.6 });
      d.dof(1.45, 0.006, 0.01);
      A.click();
      await d.wait(0.4);
      this.set('tvOn', true);
      this.set('tvCh', 3);
      tv.smat.uniforms.roll.value = 0.5;
      await d.task(1.2, (k) => { tv.smat.uniforms.roll.value = 0.5 * (1 - k); });
      await d.move({ path: [V(-1.9, 1.05, -1.9), V(-2.05, 0.8, -2.7)], look: [V(-2.17, 0.6, -3.33)], dur: 3.5, ez: 'sine', fov: 50 });
      d.sub('Channel 3. A home video of this room… filmed in a mirror?', 3.2);
      await d.wait(3.2);
    });
    this.say('Click the TV again to change channel.', 3000);
  }

  async clockCutscene() {
    const D = this.g.director, A = this.g.audio, c = this.P.clock, L = this.L;
    this.set('clockSolved', true);
    await D.play(async (d) => {
      d.fov = 55;
      d.setShot(c.dialPos.clone().add(V(-0.55, -0.02, 0)), c.dialPos.clone());
      d.dof(0.55, 0.008, 0.012);
      this.setClockHands(Math.floor(this.clockT / 60) || 12, this.clockT % 60);
      this.clockRunning = true;
      A.clockTicking(c.dialPos, true);
      await d.wait(1.0);
      await d.move({ path: [d.pos.clone(), c.dialPos.clone().add(V(-1.4, -0.3, 0.35))], look: [c.dialPos.clone().add(V(0, -0.4, 0))], dur: 2.5, fov: 60 });
      d.dof(1.5, 0.004, 0.008);
      const n = 13;
      for (let i = 0; i < n; i++) {
        const last = i === n - 1;
        A.bell({ pos: c.dialPos, f: last ? 183 : 196, gain: last ? 0.36 : 0.26, d: 4, detune: last ? 1.07 : 1 });
        d.shake(last ? 1.2 : 0.25);
        L.flick = last ? 1 : 0.25;
        setTimeout(() => { L.flick = 0; }, 180);
        if (last) { this.L.fireLevel = 0.25; A.fireLevel = 0.2; A.stinger(0.2); d.glitch(0.9, 1.2); }
        if (i === 9 && !d.skipping) d.sub('…eleven… twelve…', 2.4);
        await d.wait(last ? 1.6 : 0.82);
      }
      d.sub('Thirteen.', 2.2);
      await d.wait(0.6);
      this.openClockCase();
      await d.move({ path: [d.pos.clone(), V(c.dialPos.x - 0.95, 1.0, c.dialPos.z + 0.1)], look: [V(c.dialPos.x, 0.62, c.dialPos.z - 0.02)], dur: 2.4 });
      d.dof(0.95, 0.008, 0.012);
      d.sub('Something glints at the bottom of the case.', 2.6);
      await d.wait(2.6);
    });
    setTimeout(() => { this.L.fireLevel = 0.6; this.g.audio.fireLevel = 0.6; }, 4000);
  }

  async powerCutscene() {
    const D = this.g.director, A = this.g.audio, fb = this.P.closet, fx = this.fx;
    const fuse = fb.slots[3];
    fuse.visible = true;
    const fuseHome = fuse.position.clone();
    fuse.position.z = 0.4;
    this.set('fuse', 'used');
    await D.play(async (d) => {
      d.fov = 55;
      const box = new THREE.Vector3(); fb.fuseBox.getWorldPosition(box);
      d.setShot(V(7.1, 1.55, -0.1), box.clone().add(V(0.1, 0, 0)));
      d.dof(0.75, 0.008, 0.012);
      await d.task(1.2, (k) => { fuse.position.z = 0.4 + (fuseHome.z - 0.4) * k; });
      A.click(box); A.burst({ pos: box, f: 1200, q: 3, d: 0.05, gain: 0.3 });
      await d.wait(0.5);
      d.sub('The lever.', 1.2);
      await d.move({ path: [d.pos.clone(), V(7.15, 1.5, 0.15)], look: [box.clone().add(V(0, 0, 0.2))], dur: 1 });
      await d.task(0.35, (k) => { fb.lever.rotation.x = -PI * 0.9 * k; }, 'in');
      A.sparks(box); fx.burst(box.clone().add(V(-0.1, 0, 0.2)), 70);
      d.flash(0.8, 0.5); d.shake(1.2); d.glitch(1, 0.8);
      this.set('power', true);
      this.powerOnWorld(true);
      d.dof(null);
      await d.wait(0.6);
      // wide: the house wakes
      d.fov = 62;
      d.setShot(V(2.3, 1.75, 2.8), V(-2.5, 1.6, -0.5));
      await d.move({ path: [V(2.3, 1.75, 2.8), V(1.6, 1.6, 2.2)], look: [V(-2.5, 1.6, -0.5), V(-2.2, 2.4, 0.2)], dur: 4.2, ez: 'sine' });
      A.footstepsAbove([V(-4, 3.6, 1.5), V(-3, 3.6, 1.0), V(-2, 3.6, 0.5), V(-1, 3.6, 0), V(0, 3.6, -0.4)], 0.62, () => d.shake(0.35));
      d.sub('…', 3.2);
      await d.move({ path: [V(1.6, 1.6, 2.2)], look: [V(-2.2, 2.4, 0.2), V(0.2, 2.9, -0.4)], dur: 3.3, ez: 'sine' });
      await d.wait(0.6);
      A.tension(0.25);
    });
    this.say('The power is back. Somewhere upstairs, the floor settles.', 3500);
  }

  async phoneCutscene(replay) {
    const D = this.g.director, A = this.g.audio, ph = this.P.hall;
    if (!replay) this.set('phone', 'answered');
    const d0 = this.phoneDigits;
    const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const handset = ph.handset;
    const home = handset.position.clone(), homeR = handset.rotation.clone();
    await D.play(async (d) => {
      d.fov = 58;
      d.setShot(V(5.15, 1.5, 0.15), V(5.4, 0.9, -0.76));
      d.dof(1.1, 0.006, 0.012);
      await d.task(0.8, (k) => { handset.position.y = home.y + k * 0.25; handset.rotation.z = -0.6 * k; });
      await d.move({ path: [d.pos.clone(), V(5.35, 1.45, -0.35)], look: [V(5.6, 1.4, -0.95)], dur: 1.2 });
      d.dof(null);
      A.duckAll(0.35);
      A.dialTone(true);
      const line = async (text, speech, dur = 2.4) => {
        d.ui = this.g.ui;
        this.g.ui.subtitle(text, 'VOICE');
        if (!d.skipping) await Promise.race([A.speak(speech), d.wait(dur + 4)]);
        await d.wait(0.35);
      };
      await line('…hello? …is somebody in the house?', 'hello. is somebody in the house.');
      await line('Listen. Mother\'s box. Three wheels.', 'listen. mothers box. three wheels.');
      await line(`The first is ${words[d0[0]]}.`, `the first is ${words[d0[0]]}.`);
      await line(`The last is ${words[d0[2]]}.`, `the last is ${words[d0[2]]}.`);
      await line(`And the middle… ${words[d0[1]]}.`, `and the middle. ${words[d0[1]]}.`);
      await line('Don\'t let it finish the song.', 'dont let it finish the song.');
      this.g.ui.subtitle(null);
      A.dialTone(false);
      A.click(); A.duckAll(1);
      d.sub('The line goes dead.', 2);
      await d.task(0.8, (k) => { handset.position.y = home.y + (1 - k) * 0.25; handset.rotation.z = -0.6 * (1 - k); });
      handset.position.copy(home); handset.rotation.copy(homeR);
      await d.wait(0.8);
    });
    A.duckAll(1);
    this.say(`First ${d0[0]}, middle ${d0[1]}, last ${d0[2]}… the music box.`, 4200);
  }

  // ===================================================================== hints / objective
  stage() {
    const S = this.S;
    if (!this.hasTorch) return 'torch';
    if (S.remote === 'none') return 'remote';
    if (!S.remoteLoaded) return 'batteries';
    if (!S.tvOn) return 'tv';
    if (!S.clockSolved) return 'clock';
    if (S.fuse === 'none') return 'takefuse';
    if (!S.power) return 'fusebox';
    if (S.phone !== 'answered') return 'phone';
    if (!S.music) return 'music';
    if (S.key === 'none') return 'takekey';
    if (!S.deadbolt) return 'deadbolt';
    if (!S.keypad) return 'code';
    return 'door';
  }
  hint() {
    const st = this.stage();
    if (st !== this.hintStage) { this.hintStage = st; this.hintLvl = 0; }
    this.hintLvl = Math.min(3, this.hintLvl + 1);
    const H = {
      torch: ['It is dark. Check the coffee table.', 'There is a flashlight on the coffee table.', 'Look at the coffee table and press E.'],
      remote: ['The TV is stuck on static. Every set like that has a remote somewhere.', 'Where do remotes always end up?', 'Search the couch cushions (all three).'],
      batteries: ['The remote is dead. This house must have batteries somewhere.', 'Old houses keep everything in the dining room sideboard.', 'Open the sideboard drawers in the dining room.'],
      tv: ['You have a working remote now.', 'Use it on the TV.', 'Look at the TV and press E.'],
      clock: ['Flip through the channels. One of them is a home video.', 'The home video was filmed in the mirror over the fireplace. Everything in it is reversed — even the clock.', `Mirror the hands: the real time is 12:00 minus what you see on screen. Set the grandfather clock to that.`],
      takefuse: ['The clock case swung open.', 'Something fell to the bottom of the case.', 'Take the fuse from the bottom of the grandfather clock.'],
      fusebox: ['A house with no power has a fuse box somewhere.', 'Closets under stairs are where these things live.', 'Open the closet under the stairs in the foyer, open the fuse box, insert the fuse.'],
      phone: ['Listen.', 'Something in the foyer is ringing.', 'Answer the red phone on the hall table.'],
      music: ['The voice said three numbers, but not in order.', 'First, last, then middle — the wheels go first, middle, last.', 'Set the music box wheels (dining table) to the numbers in first-middle-last order. You can pick up the phone again to replay.'],
      takekey: ['The music box is open.', 'There is something on the velvet.', 'Take the brass key from the music box.'],
      deadbolt: ['The front door has a deadbolt.', 'You have a key.', 'Use the brass key on the front door.'],
      code: ['Channel 9 shows four symbols, in order.', 'Glow paint needs light to charge, then darkness to show. The ALL switch is by the front door.', 'Charge the paint with the lights on, then switch ALL off. Six symbols are painted around the house — only the four from channel 9 count, in that order. Type their digits on the keypad.'],
      door: ['Both locks are open.', 'Go.', 'Open the front door.'],
    }[st];
    this.g.ui.hint(H[this.hintLvl - 1], this.hintLvl);
  }
  objective() {
    const S = this.S;
    const st = this.stage();
    if (st === 'torch') return 'It\'s dark. Find something to see by.';
    const lines = [];
    if (!S.triedDoor && !S.deadbolt) lines.push('Find a way out of the house.');
    else {
      lines.push('Get the front door open.');
      lines.push(`${S.deadbolt ? '☒' : '☐'} deadbolt — needs a key`);
      lines.push(`${S.keypad ? '☒' : '☐'} electronic lock — needs ${S.power ? 'a 4-digit code' : 'power, then a code'}`);
    }
    if (st === 'phone' && this.ringing) lines.push('The phone is ringing.');
    return lines.join('<br>');
  }

  // ===================================================================== per-frame
  update(dt, t) {
    const g = this.g, P = this.P, L = this.L, S = this.S;
    this.time += dt;
    // tweens
    if (this.tweens.length) {
      L.markShadows();
      for (const tw of this.tweens) { tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(tw.ez(k)); if (k >= 1) tw.done = true; }
      const done = this.tweens.filter((x) => x.done); this.tweens = this.tweens.filter((x) => !x.done); done.forEach((x) => x.res());
    }
    // TV
    P.tv.smat.uniforms.time.value = t;
    if (S.tvOn && S.tvCh === 3 && Math.floor(t * 4) !== this._hvf) { this._hvf = Math.floor(t * 4); }
    this.updateVCR(t);
    L.tvLevel = S.tvOn || true ? (P.tv.smat.uniforms.staticAmt.value > 0.9 ? 0.7 : 1) * (S.master || !S.power ? 1 : 1) : 0.4;
    L.tvColor.setRGB(...(S.tvOn && S.tvCh === 3 ? [1, 0.8, 0.6] : S.tvOn && S.tvCh === 5 ? [0.4, 0.5, 1] : [0.6, 0.72, 1]));
    // clock: pendulum
    const c = P.clock;
    if (this.clockRunning) { c.pend.rotation.z = Math.sin(t * PI) * 0.12; }
    // ceiling fan
    this.fanSpeed = this.fanSpeed ?? 0.25;
    const fanT = S.power && S.master ? 3.2 : 0.25;
    this.fanSpeed += (fanT - this.fanSpeed) * Math.min(1, dt * 0.4);
    P.fan.rotor.rotation.y += dt * this.fanSpeed;
    P.fan.rotor.rotation.z = Math.sin(t * this.fanSpeed * 1.0) * 0.008 * this.fanSpeed;
    // curtains breathe
    for (const cu of P.curtains) cu.rotation.z = Math.sin(t * 0.45 + cu.userData.phase) * 0.006;
    // phone handset rattles while ringing
    if (this.ringing) { const r = Math.sin(t * 120) * (Math.sin(t * PI / 2) > 0 ? 1 : 0); P.hall.handset.rotation.x = r * 0.03; P.hall.handset.position.y = 0.125 + Math.abs(r) * 0.004; }
    // music box wheels ease
    for (const w of this.music.wheels) if (w.userData.target !== undefined) w.rotation.x += (w.userData.target - w.rotation.x) * Math.min(1, dt * 12);
    // glow paint: charges with mains light, shows in darkness
    const mainsLight = (L.levels.fan + L.levels.pendant + L.levels.chand) / 3;
    this.glowCharge = Math.min(1, Math.max(0, this.glowCharge + (mainsLight * 0.12 - 0.003) * dt));
    const dark = Math.max(0, Math.min(1, 1 - L.houseLight * 1.8));
    (this.glows || []).forEach((m, i) => { m.material.opacity = this.glowCharge * dark * (0.82 + 0.18 * Math.sin(t * 1.7 + i * 2)); });
    // ambient scares
    if (this.running && !g.director.active) {
      this.nextEvent -= dt;
      if (this.nextEvent <= 0) { this.ambientEvent(); this.nextEvent = 35 + Math.random() * 45; }
    }
    // inspect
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
      g.audio.fireLevel = this.L.fireLevel ?? 1;
    }
  }
  interact() {
    if (this.inspecting) { this.closeInspect(); return; }
    if (this.focus) return;
    if (this.hover) this.hover.it.use();
  }
}

export function drawSymbol(x, symbol, cx, cy, R) {
  x.save(); x.translate(cx, cy); x.beginPath();
  if (symbol === 'triangle') { x.moveTo(0, -R); x.lineTo(R * 0.9, R * 0.6); x.lineTo(-R * 0.9, R * 0.6); x.closePath(); }
  else if (symbol === 'moon') { x.arc(0, 0, R, 0.6, Math.PI * 2 - 0.6); x.arc(R * 0.55, 0, R * 0.75, Math.PI * 2 - 1.1, 1.1, true); }
  else if (symbol === 'cross') { x.moveTo(0, -R); x.lineTo(0, R); x.moveTo(-R, 0); x.lineTo(R, 0); }
  else if (symbol === 'circle') { x.arc(0, 0, R * 0.85, 0, Math.PI * 2); }
  else if (symbol === 'diamond') { x.moveTo(0, -R); x.lineTo(R * 0.7, 0); x.lineTo(0, R); x.lineTo(-R * 0.7, 0); x.closePath(); }
  else if (symbol === 'star') { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4 / 5); i ? x.lineTo(Math.cos(a) * R, Math.sin(a) * R) : x.moveTo(Math.cos(a) * R, Math.sin(a) * R); } x.closePath(); }
  x.stroke(); x.restore();
}
