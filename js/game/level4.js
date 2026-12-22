// LEVEL 4 — THE MALL
// Puzzle chain (seeded per run / per co-op room):
//  arcade token in the fountain (and now two of them are awake) → claw machine in Pixel Palace: the guard's keys
//  → security office → main switch: the mall comes back to life → cameras 1-3 show a number on a roof each, camera 4 needs
//  the lights on in Hollis & Finch (switch at the back) → four digits, in camera order, on the furniture shop's keypad
//  → the shutter goes up on a living room with one wall missing → the key is in his hand → the front door.
// They only move while nobody is looking. See dummies.js.
import * as THREE from 'three';
import { mulberry } from '../world/house.js';
import { flashlightModel } from '../world/props.js';
import { TREE, OFFICE, CLAW, KIOSKS, zoneAt, tokenModel, guardKeys, doorKey } from '../mall/mall.js';
import { LevelBase } from './levelbase.js';
import { Dummies } from './dummies.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const ITEMS = {
  torch: { scale: 1.6, name: 'FLASHLIGHT', desc: '' }, aToken: { scale: 3.2, name: 'ARCADE TOKEN', desc: 'PIXEL PALACE. GOOD FOR ONE GO. Somebody threw it in and wished. It is still wet.' },
  aKeys: { scale: 1.7, name: 'GUARD\'S KEYS', desc: 'Ray\'s keys. The tag says SECURITY. The plastic is warm, as if he had only just let go.' }, aKey: { scale: 2.6, name: 'FRONT DOOR KEY', desc: 'It was in his hand. He was holding it out to you.' },
};
const DEFAULTS = { aToken: 'none', aKeys: 'none', aOffice: false, aPower: false, aHF: false, aShut: false, aKey: 'none', aGone: false };
const PLACES = ['ENTRANCE', 'WEST SIDE', 'FURNITURE', 'HOLLIS & FINCH'];

export class Level4 extends LevelBase {
  constructor(game, W) {
    super(game, { scene: W.scene, items: { ...ITEMS }, defaults: DEFAULTS, label: 'LEVEL 4 · THE MALL' });
    Object.assign(this, { W, P: W.P, L: W.lights, fx: W.fx, M: W.M, hasTorch: true, deaths: 0, nextEvent: 30, glitchBase: 0, doorA: 0, shutY: 0, camSeen: new Set(), claw: { x: -0.24, z: 0.16, y: 1.55, open: false, st: 'idle', t: 0 }, told: {} });
    this.models = { torch: flashlightModel(game.W.M), aToken: tokenModel(this.M), aKeys: guardKeys(this.M), aKey: doorKey(this.M) }; this.ai = new Dummies(this); this.fx.onCull = (vis) => this.ai.show(vis); this.cue = document.getElementById('faces'); this.build();
  }
  zone() { const p = this.g.player.pos; return zoneAt(p.x, p.z); }
  surface() { const z = this.zone(); return z === 'arc' || z === 'show' || (z === 'hf' && !(this.g.player.pos.x > -8.4 && this.g.player.pos.z > -26.6 && this.g.player.pos.z < -24.4)) ? 'carpet' : 'tile'; }
  // how many of them are awake
  menace() { const S = this.S; return S.aKey !== 'none' ? 6 : S.aShut ? 5 : S.aHF ? 4 : S.aPower ? 3 : S.aKeys !== 'none' ? 2 : S.aToken !== 'none' ? 1 : 0; }

  // ===================================================================== things to touch
  build() {
    const P = this.P, S = () => this.S, A = this.g.audio, say = (t, ms) => () => this.say(t, ms), clawAt = P.claw.world;
    this.hit('map', P.mapPos.clone(), V(0.14, 1.4, 1.15), () => 'Read the directory', () => { this.read(V(-3.62, 1.72, 5.2), V(-4.9, 1.72, 5.2), 'YOU ARE HERE'); this.note('map', 'Arcade: near the entrance, on the right. Security: past the fountain, on the right. Hollis & Finch: opposite Security. The Front Room: the far end.'); });
    this.hit('doorsS', V(0, 1.3, 7.95), V(4.0, 2.5, 0.16), () => 'Try the doors', () => { A.rattle(V(0, 1.1, 7.9)); this.say('Chained, from the inside. Past the glass it is snowing on an empty parking lot. You know that parking lot.', 4600); });
    this.tokenHit = this.hit('token', V(TREE.x + 0.7, 0.44, TREE.z + 2.32), V(0.5, 0.3, 0.42), () => (S().aToken === 'none' ? 'Take the token' : null), () => this.takeToken()); this.hit('fountain', V(TREE.x, 0.42, TREE.z), V(4.6, 0.16, 4.6), () => 'Look in the fountain', () => this.say(this.S.aToken === 'none' ? 'Pennies, mostly. Something bigger is shining on the rim.' : 'Every coin in here is a wish. You can guess what they wished for.'));
    this.hit('claw', V(clawAt.x - 0.45, 1.3, clawAt.z), V(0.3, 1.6, 1.0), () => (S().aKeys !== 'none' ? null : S().aToken === 'inv' ? 'Play the claw machine' : 'Look in the claw machine'), () => this.useClaw());
    this.hit('office', V(0, 1.1, -0.46), V(0.16, 2.1, 0.92), () => (S().aOffice ? null : S().aKeys === 'inv' ? 'Unlock the security office' : 'Read the note on the door'), () => this.useOffice(), P.officeDoor);
    this.hit('breaker', V(7.4, 1.35, OFFICE.z1 - 0.22), V(0.9, 1.3, 0.3), () => (S().aPower ? null : 'Throw the main switch'), () => { if (!this.S.aPower) { this.set('aPower', true); this.powerCutscene(); } });
    this.hit('cams', P.screenPos.clone().add(V(-0.05, 0, 0)), V(0.2, 1.3, 1.9), () => (S().aPower ? 'Watch the cameras' : 'Look at the screens'), () => { if (!this.S.aPower) { this.say('Four dead screens. In the glass, the door behind you. It is still closed.', 3600); return; } this.enterFocus('cams', V(8.62, 1.57, -24.3), V(10.02, 1.56, -24.3)); this.focus.t = 0; this.camPanel(); });
    this.hit('rules', P.rulesPos.clone(), V(0.5, 0.66, 0.12), () => 'Read the night shift rules', () => this.read(V(8.6, 1.6, -21.95), V(8.6, 1.6, -21.1), 'NIGHT SHIFT'));
    this.hit('lights', V(-13.86, 1.35, -23.9), V(0.2, 0.6, 0.5), () => (S().aHF ? null : 'Turn on the shop lights'), () => { if (!this.S.aPower) { A.switchClick(V(-13.8, 1.35, -23.9)); this.say('Click. Nothing. The whole building is off.'); return; } this.set('aHF', true); });
    this.hit('keypad', P.keypad.pos.clone(), V(0.3, 0.4, 0.14), () => (S().aShut ? null : 'Use the keypad'), () => { if (!this.S.aPower) { this.say('Dead. No power anywhere in the building.'); return; } this.enterFocus('keypad', V(4.52, 1.42, -39.42), V(4.55, 1.41, -39.9)); this.focus.entry = ''; this.renderFocus(); });
    this.hit('shutter', V(0, 1.4, -39.95), V(8.0, 2.7, 0.14), () => (S().aShut ? null : 'Look through the shutter'), () => this.say(this.S.aPower ? 'A lamp is on in there. A couch. A television. You know that couch. The keypad is on the right.' : 'Too dark to see. You can smell somebody\'s house.', 4200));
    this.hit('father', V(-3.6, 0.95, -44.75), V(0.55, 0.6, 0.55), () => (S().aShut && S().aKey === 'none' ? 'Take the key from his hand' : null), () => this.takeKey());
    this.hit('door', P.door.pos.clone(), V(0.95, 2.1, 0.2), () => (!S().aShut ? null : S().aKey === 'inv' ? 'Open the front door' : 'Try the front door'), () => { if (this.S.aKey !== 'inv') { A.rattle(P.door.pos); this.say('Locked. The man in the armchair is holding something out.', 3600); return; } this.set('aGone', true); });
    this.hit('mother', V(-1.0, 0.9, -46.4), V(0.6, 1.0, 0.5), () => (S().aShut && S().aKey === 'none' ? 'Look at her' : null), say('She has been dusted recently.', 3000));
    for (const [id, c, sz, lab, txt] of [
      ['toys', V(-5.0, 1.7, -1), V(0.2, 2.4, 8.2), 'Look in the window', 'Bears, blocks, a train. The bears are all facing the glass. There are small hand prints on it, from the inside.'], ['clocks', V(-5.0, 1.7, -13.7), V(0.2, 2.0, 7.6), 'Look in the window', 'Thirty-four clocks. It is 3:33 on every one of them. None of them are ticking. You can hear ticking.'], ['wigs', V(5.0, 1.7, -15.7), V(0.2, 2.0, 6.4), 'Look at the wigs', 'Eighteen heads. They were facing the glass. You are almost sure they were facing the glass.'],
      ['stairs', V(0, 0.8, -0.05), V(1.4, 0.7, 0.2), 'Read the sign', 'CLOSED. There is no upstairs. You can hear somebody walking around on it.'], ['photo', V(-4.95, 1.5, -36.2), V(0.16, 1.6, 4.6), 'Read the notice', 'YOUR PHOTOS ARE READY. YOU LOOK SURPRISED.'], ['noodle', V(4.8, 1.3, -31.6), V(0.5, 0.8, 4.4), 'Lean over the counter', 'The pans are still hot.'], ['kiosk0', V(KIOSKS[0][0], 1.0, KIOSKS[0][1]), V(1.7, 0.6, 1.7), 'Look at the pretzels', 'Still soft. There is something painted on the roof up there, but you would need to be on the ceiling to read it.'],
      ['kiosk1', V(KIOSKS[1][0], 1.0, KIOSKS[1][1]), V(1.7, 0.6, 1.7), 'Look at the sunglasses', 'Every pair has eyes drawn on the inside of the lenses.'], ['kiosk2', V(KIOSKS[2][0], 1.0, KIOSKS[2][1]), V(1.7, 0.6, 1.7), 'Read a Christmas card', '"Wishing you were here." It is signed by everyone who ever has been.'], ['fit', V(-11.0, 1.1, -29.7), V(0.2, 2.0, 2.0), 'Look behind the curtain', 'A stool. A mirror. In the mirror, the curtain is already open.'], ['santa', V(0, 0.9, -26.1), V(1.4, 1.2, 0.5), 'Talk to Santa', null],
    ]) this.hit(id, c, sz, () => (id === 'santa' && !this.ai.list[7].home ? null : lab), () => { if (id === 'santa') this.say(this.S.aPower ? '"HO," says a speaker in his chest. Just the once. His hand has moved to the arm of the chair.' : 'His lap is worn shiny. There is a queue rope, and no queue.', 4400); else this.say(txt, 4400); });
  }

  // ===================================================================== seeded puzzle data
  setup(seed) {
    this.seed = seed; const r = mulberry((seed ^ 0x44d00d) >>> 0), pick = (n) => Math.floor(r() * n), P = this.P; this.code = []; while (this.code.length < 4) { const d = 1 + pick(9); if (!this.code.includes(d)) this.code.push(d); } this.code.forEach((d, i) => this.drawRoof(i, d));
    const a = [0.3, -0.75, 0.9, -2.4, 2.5][pick(5)], R = TREE.R - 0.15; P.token.position.set(TREE.x + Math.sin(a) * R, 0.535, TREE.z + Math.cos(a) * R); P.token.rotation.set(-0.35, a + 0.4, 0); this.tokenHit.position.copy(P.token.position);
    this.keyAt = { x: 0.02 + r() * 0.22, z: -0.17 + r() * 0.2 }; P.claw.keys.position.set(this.keyAt.x, 1.0, this.keyAt.z); this.camSeen = new Set(); this.told = {}; Object.assign(this.claw, { x: -0.24, z: 0.16, y: 1.55, open: false, st: 'idle', t: 0 }); this.ai.reset(true); this.world();
  }
  drawRoof(i, d) { const m = this.P.roofs[i], c = m.userData.ctx; c.fillStyle = ['#5a1612', '#123c3a', '#17402c', '#2a2226'][i]; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#e9e2cc'; c.lineWidth = 9; c.strokeRect(12, 12, 232, 232); c.fillStyle = '#f6f0dc'; c.font = 'bold 226px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d, 128, 142); m.userData.tex.needsUpdate = true; m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.16; m.needsUpdate = true; }
  world() {
    const S = this.S, P = this.P, L = this.L; P.token.visible = S.aToken === 'none'; P.claw.keys.visible = S.aKeys === 'none'; L.power = S.aPower ? 1 : 0; L.hf = S.aHF ? 1 : 0; L.wave = S.aPower ? -99 : 99; L.cut = 1; P.mainLever.rotation.x = S.aPower ? -2.5 : 0; P.mainLamp.material.color.setRGB(...(S.aPower ? [0.1, 3, 0.5] : [3, 0.1, 0.05])); P.hfLever.rotation.x = S.aHF ? -0.5 : 0.5; P.hfLamp.material.color.setRGB(...(S.aHF ? [0.2, 4, 0.6] : [4, 0.3, 0.1])); this.camLive(S.aHF);
    this.raise(S.aShut ? 1 : 0); this.keyInHand(); this.lcd('', 'normal'); this.ai.buildGrid(); L.markShadows(); if (S.aPower) this.g.audio.mallAwake();
  }
  camLive(on) { const m = this.P.monitors[3].material.uniforms, tex = this.fx.label(3, !on); if (m.lab.value) m.lab.value.dispose(); m.lab.value = tex; m.live.value = on ? 1 : 0; }
  raise(k) { const P = this.P; this.shutY = k; P.shutter.position.y = 2.86 * k; P.shutter.visible = k < 0.995; P.shutterCollider.off = k > 0.75; this.L.shut = k < 0.02; }
  keyInHand() { const P = this.P, d = this.ai.list[8]; P.doorKey.visible = this.S.aKey === 'none'; d.m.root.updateMatrixWorld(true); d.m.bones[8].localToWorld(P.doorKey.position.set(0.0, -0.115, 0.03)); P.doorKey.rotation.set(0.4, 0.6, 1.3); }
  resumePose() { this.respawn(true); this.g.player.torch.on = true; }
  catchUp() { this.world(); this.ai.reset(true); }

  // ===================================================================== using things
  read(pos, look, title) { this.enterFocus('read', pos, look); this.g.ui.focusPanel(title, '', 'E or Q — step back'); }
  async takeToken() { if (this.S.aToken !== 'none') return; this.g.audio.ding(this.P.token.position); this.set('aToken', 'inv'); await this.inspect('aToken'); this.wakeCutscene(); }
  useOffice() {
    const S = this.S, A = this.g.audio, at = V(5, 1.1, OFFICE.doorZ); if (S.aOffice) return; if (S.aKeys !== 'inv') { A.rattle(at); this.note('ray', 'Ray, the guard, lost his keys in the arcade.'); this.say('Locked. A note: "Gone to the arcade. Got the keys. DON\'T turn your back on the display models. — Ray"', 5600); return; } A.unlock(at); this.set('aKeys', 'used'); this.set('aOffice', true); this.say('They can\'t open doors. It is on the wall in here somewhere.', 3600);
  }
  takeKey() { if (!this.S.aShut || this.S.aKey !== 'none') return; const A = this.g.audio; A.jingle(this.P.doorKey.position, 0.5); this.set('aKey', 'inv'); this.L.surge = 0.8; setTimeout(() => { this.L.surge = 0; }, 900); A.stinger(0.4); this.g.player.shake = 0.9; this.glitchBase = 0.8; this.ai.hold = 1.2; for (const i of [8, 9]) this.ai.list[i].m.lookAt(this.g.player.pos.x, this.g.player.pos.z, 1.5); this.say('His fingers close. They were holding hands with it. <b>GO.</b>', 3000); }

  // ---- the claw machine. Hold the keys to steer, E to drop; it never runs out of goes
  useClaw() {
    const S = this.S; if (S.aKeys !== 'none') return; if (S.aToken !== 'inv') { this.say('It is still switched on. In with the bears, a ring of keys with a SECURITY tag. It wants a token.', 4600); this.note('claw', 'The guard\'s keys are inside the claw machine. It takes a token.'); return; }
    const c = this.P.claw.world; this.enterFocus('claw', V(c.x - 1.16, 1.66, c.z), V(c.x + 0.1, 1.2, c.z)); Object.assign(this.claw, { st: 'aim', t: 0, open: true }); this.g.audio.ding(c); this.renderFocus();
  }
  clawStep(dt) {
    const C = this.claw, P = this.P.claw, k = this.g.player.keys, f = this.focus && this.focus.kind === 'claw', A = this.g.audio; C.t += dt; let mv = false; const near = Math.hypot(C.x - this.keyAt.x, C.z - this.keyAt.z);
    if (C.st === 'aim' && f) { const dx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), dz = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0); if (dx || dz) { C.x = Math.max(-CLAW.x, Math.min(CLAW.x, C.x + dx * 0.24 * dt)); C.z = Math.max(-CLAW.z, Math.min(CLAW.z, C.z + dz * 0.24 * dt)); mv = true; } C.y += (1.55 - C.y) * Math.min(1, dt * 4); C.open = true; }
    else if (C.st === 'down') { C.y = 1.55 - (1.55 - 1.115) * Math.min(1, C.t / 0.8); mv = true; if (C.t > 0.9) { C.st = 'grip'; C.t = 0; C.open = false; A.click(P.world); C.got = near < 0.085; } } else if (C.st === 'grip') { if (C.t > 0.4) { C.st = 'up'; C.t = 0; } }
    else if (C.st === 'up') { mv = true; C.y = 1.115 + (1.55 - 1.115) * Math.min(1, C.t / 1.0); if (C.t > 1.05) { C.t = 0; if (C.got) { C.st = 'carry'; C.from = [C.x, C.z]; } else { C.st = f ? 'aim' : 'idle'; if (f) this.say(near < 0.16 ? 'So close. The machine gives you another go.' : 'It closes on nothing. The machine gives you another go.', 2400); } } }
    else if (C.st === 'carry') { const q = Math.min(1, C.t / 0.8); C.x = C.from[0] + (0.26 - C.from[0]) * q; C.z = C.from[1] + (0.24 - C.from[1]) * q; mv = q < 1; if (C.t > 1.0) { C.st = 'done'; C.open = true; A.jingle(P.world, 1); A.keyOk(P.world); if (this.focus) this.leaveFocusSilently(); this.S.aToken === 'inv' && this.set('aToken', 'used'); this.set('aKeys', 'inv'); this.inspect('aKeys').then(() => this.say('SECURITY. That door is on the right, past the fountain.', 3800)); } }
    A.clawMotor(mv); if (C.got && (C.st === 'up' || C.st === 'carry' || C.st === 'grip')) P.keys.position.set(C.x, C.y - 0.13, C.z); else if (this.S.aKeys === 'none') P.keys.position.set(this.keyAt.x, 1.0, this.keyAt.z); P.place(C.x, C.z, C.y + (mv ? Math.sin(C.t * 40) * 0.001 : 0), C.open); P.dot.visible = C.st === 'aim' && f; P.dot.position.set(C.x, 1.02, C.z); P.dot.material.color.setRGB(...(near < 0.085 ? [0.4, 7, 1.2] : [6, 0.4, 0.3]));
  }

  // ===================================================================== close-ups
  camPanel() { const on = this.S.aHF; this.g.ui.focusPanel('SECURITY CAMERAS', `<div class="ctl">${[0, 1, 2, 3].map((i) => `<span style="text-align:center">CAM ${i + 1}<br><span class="val">${this.camSeen.has(i) ? this.code[i] : '?'}</span></span>`).join('')}</div>${on ? '' : '<div class="note">CAM 4 can\'t see. Somebody has to turn on the lights in Hollis &amp; Finch, straight across from this office.</div>'}`, 'E or Q — step back'); }
  renderFocus() {
    const f = this.focus, ui = this.g.ui; if (!f) return; if (f.kind === 'keypad') { ui.focusPanel('THE FRONT ROOM', `<div class="ctl"><span class="val">${(f.entry + '____').slice(0, 4).split('').join(' ')}</span></div>${this.noted('code') || '<div class="note">Four digits.</div>'}`, '0–9 — type · BACKSPACE — delete<br>ENTER — open · Q — step back'); this.lcd(f.entry, 'normal'); }
    else if (f.kind === 'claw') ui.focusPanel('LUCKY GRAB', '<div class="note">Put the light on the keys. It turns green when you are over them.</div>', 'hold A / D — left and right<br>hold W / S — back and forward<br>E — drop the claw · Q — step back');
  }
  lcd(t, mode) { const K = this.P.keypad, c = K.lcd.userData.ctx; c.fillStyle = mode === 'err' ? '#200606' : '#061206'; c.fillRect(0, 0, 256, 64); c.font = '44px VT323, monospace'; c.textBaseline = 'middle'; c.fillStyle = mode === 'err' ? '#ff5544' : '#7dff8a'; if (this.S.aPower) c.fillText(mode === 'normal' ? (this.S.aShut ? 'OPEN' : (t + '____').slice(0, 4).split('').join(' ')) : t, 18, 34); K.lcd.userData.tex.needsUpdate = true; K.led.material.color.setRGB(...(this.S.aShut ? [0.1, 3, 0.2] : this.S.aPower ? [3, 0.05, 0.05] : [0.05, 0.02, 0.02])); }
  focusKey(code) {
    const f = this.focus, A = this.g.audio; if (!f) return false; if (f.kind === 'claw' && this.claw.st !== 'aim' && this.claw.st !== 'idle') return true; if (code === 'KeyQ' || code === 'Escape') { if (f.kind === 'claw') this.claw.st = 'idle'; this.leaveFocus(); return true; }
    if (f.kind === 'read' || f.kind === 'cams') { if (code === 'KeyE' || code === 'Enter' || code === 'Space') { this.leaveFocus(); return true; } return false; }
    if (f.kind === 'claw') { if (code === 'KeyE' || code === 'Enter' || code === 'Space') { this.claw.st = 'down'; this.claw.t = 0; this.claw.got = false; A.click(this.P.claw.world); } return true; }
    if (f.kind === 'keypad') { const K = this.P.keypad; if (/^Digit\d$|^Numpad\d$/.test(code)) { if (f.entry.length < 4) f.entry += code.slice(-1); A.keyBeep(K.pos); const m = K.keys[code.slice(-1)]; if (m) { m.position.z = 0.022; setTimeout(() => { m.position.z = 0.026; }, 120); } } else if (code === 'Backspace') { f.entry = f.entry.slice(0, -1); A.keyBeep(K.pos); } else if (code === 'Enter' || code === 'KeyE' || code === 'NumpadEnter') { this.tryCode(); return true; } else return false; this.renderFocus(); return true; }
    return false;
  }
  tryCode() { const f = this.focus, A = this.g.audio, K = this.P.keypad; if (f.entry === this.code.join('')) { A.keyOk(K.pos); this.leaveFocusSilently(); this.set('aShut', true); this.shutterCutscene(); return; } A.keyError(K.pos); this.lcd('ERROR', 'err'); this.g.player.shake = 0.2; f.entry = ''; this.say(this.camSeen.size < 4 ? 'The night shift rules say the code is on the roofs. The cameras can see the roofs.' : 'Camera order: 1, 2, 3, 4.', 3600); setTimeout(() => { if (this.focus === f) this.renderFocus(); }, 800); }
  codeNote() { this.note('code', `Furniture shop code: ${[0, 1, 2, 3].map((i) => `<b>${this.camSeen.has(i) ? this.code[i] : '?'}</b>`).join(' ')}${this.camSeen.has(3) ? '' : ' (CAM 4 needs the lights on in Hollis & Finch)'}`); }
  save() { return { ...super.save(), cams: [...this.camSeen] }; }
  restore(d) { super.restore(d); this.camSeen = new Set(d.cams || []); }

  // ===================================================================== the world reacts
  react(k, v, prev, local) {
    const P = this.P, A = this.g.audio, L = this.L, live = this.running, note = (t) => { if (!local && live) this.g.ui.toast(t); };
    if (k === 'aToken') { P.token.visible = v === 'none'; if (v === 'inv') { note('Got the arcade token. Two of the mannequins are awake.'); this.told.move = true; } }
    else if (k === 'aKeys') { P.claw.keys.visible = v === 'none'; if (v === 'inv') note('Got the guard\'s keys.'); }
    else if (k === 'aOffice' && v) { note('The security office is open. They can\'t open doors.'); this.ai.buildGrid(); }
    else if (k === 'aPower' && v) { if (!local && live) { this.wakeMall(3); note('The mall is waking up.'); } }
    else if (k === 'aHF' && v) { P.hfLever.rotation.x = -0.5; P.hfLamp.material.color.setRGB(0.2, 4, 0.6); L.hf = 1; this.camLive(true); if (live) { A.section(V(-10, 3, -25)); this.g.reprobe(['hf']); if (local) { A.stinger(0.25); this.ai.hold = 1.6; this.say('The lights come up. Every one of them is looking at you. Camera 4 can see now.', 4400); } else note('The lights are on in Hollis & Finch. Camera 4 can see now.'); } }
    else if (k === 'aShut' && v) { this.lcd('OPEN', 'ok'); if (!local && live) { this.openShutter(4); note('THE SHUTTER IS GOING UP.'); } }
    else if (k === 'aKey') { P.doorKey.visible = v === 'none'; if (v === 'inv') note('Got the front door key. GO.'); } else if (k === 'aGone' && v) this.g.onEscape(local);
  }
  wakeMall(secs) { const L = this.L, P = this.P; L.power = 1; L.wave = 9; P.mainLever.rotation.x = -2.5; P.mainLamp.material.color.setRGB(0.1, 3, 0.5); this.lcd('', 'normal'); let last = 9; this.g.audio.mallAwake(); return this.tween(secs, (k) => { L.wave = 9 - 60 * k; if (last - L.wave > 5.4) { last = L.wave; this.g.audio.section(V(0, 4, Math.max(-42, L.wave))); L.markShadows(); } }, (k) => k).then(() => { L.wave = -99; L.markShadows(); this.g.reprobe(); }); }
  openShutter(secs) { this.g.audio.gateMotor(V(0, 2.8, -40), secs); return this.tween(secs, (k) => this.raise(k), (k) => k).then(() => { this.raise(1); this.ai.buildGrid(); this.L.markShadows(); this.g.reprobe(['show', 'h3']); }); }

  // ===================================================================== being touched
  async die(who) {
    if (this.g.cheat.god) return;
    if (this.dying) return; this.dying = true; this.deaths++; const g = this.g, A = g.audio, D = g.director, ply = g.player, film = g.gfx.film.uniforms, key = this.L.key, m = who.m; if (this.focus) { if (this.focus.kind === 'claw') this.claw.st = 'idle'; this.leaveFocus(); this.leaveFocusSilently(); } A.clawMotor(false);
    await D.play(async (d) => {
      const eye = V(ply.pos.x, 1.6, ply.pos.z), a0 = ply.yaw, a1 = Math.atan2(-(who.pos.x - eye.x), -(who.pos.z - eye.z)), dir = V(-Math.sin(a1), 0, -Math.cos(a1)), hd = V(0, 0, 0), put = (k) => { who.pos.set(eye.x + dir.x * k, 0, eye.z + dir.z * k); who.rot = Math.atan2(-dir.x, -dir.z); who.home = false; this.ai.draw(who); return m.face(hd); }; d.fov = 72; g.ui.vhs('on'); m.set('reach2'); m.head.rotation.set(0, 0, 0); put(0.95);
      // a hand on the shoulder, and you turn round
      A.tok(who.pos, 1); film.glitch.value = 0.2; d.setShot(eye, eye.clone().add(V(-Math.sin(a0), 0, -Math.cos(a0)))); await d.wait(0.35); const turn = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); key.color.setHex(0xffe9d0); key.angle = 0.75; const light = (i) => { key.position.copy(eye).add(V(0.3, 0.25, 0)).addScaledVector(dir, -0.1); key.target.position.copy(hd); key.intensity = i; };
      A.stinger(0.5); await d.task(0.26, (k) => { const a = a0 + turn * k; d.look.set(eye.x - Math.sin(a) * 2, eye.y + (hd.y - eye.y) * k, eye.z - Math.cos(a) * 2); light(3 * k); }, 'in'); d.look.copy(put(0.95)); A.scream(null, 0.55);
      // it does not hurry. It never moves while you watch, so the lights do the moving
      for (let i = 0; i < 4; i++) { m.blend('reach2', 'grab', (i + 1) / 4); m.head.rotation.z = 0.42 * (i % 2 ? 1 : -1); d.look.copy(put(0.95 - 0.14 * i)); d.fov = 72 - i * 9; light(3.4 - i * 0.6); A.tok(who.pos, 1); film.glitch.value = 0.3 + i * 0.15; d.shake(0.8); await d.wait(0.2); key.intensity = 0; film.fade.value = 0.93; await d.wait(0.09); film.fade.value = 0; }
      film.fade.value = 1; film.glitch.value = 0; key.intensity = 0; g.gfx._ov = null; A.thud(null, 0.8); A.tension(0); await d.wait(0.9); g.ui.titlecard('SOLD.', this.deaths > 1 ? `YOU LOOKED AWAY · ${this.deaths} TIMES NOW` : 'YOU LOOKED AWAY'); await d.wait(2.8); g.ui.titlecard(null); this.respawn(); d.fov = 72; d.setShot(V(ply.pos.x, 1.62, ply.pos.z), V(ply.pos.x - Math.sin(ply.yaw) * 3, 1.5, ply.pos.z - Math.cos(ply.yaw) * 3)); this.L.snap(d.pos); await d.wait(0.4); await d.fade(0, 1);
    }, { skippable: false, letterbox: false }); film.fade.value = 0; key.intensity = 0; this.dying = false; this.ai.hold = 3; this.say(this.deaths === 1 ? 'Everything you did is still done. Keep them in front of you. Back away if you have to.' : this.S.aOffice ? 'The office again. The chair is still spinning.' : 'The entrance again. The doors are still chained.', 4600);
  }
  respawn(quiet = false) { const p = this.g.player; if (this.S.aOffice) { p.pos.set(7.6, 0, -24.6); p.setView(PI / 2 - 0.1, -0.05); } else { p.pos.copy(this.P.start); p.setView(0, -0.04); } p.gy = 0; p.vel.set(0, 0, 0); if (this.ai.sim || !this.g.net.online) this.ai.reset(); this.keyInHand(); void quiet; }

  // ===================================================================== cutscenes
  startPose() { const p = this.g.player; p.pos.copy(this.P.start); p.gy = 0; p.vel.set(0, 0, 0); p.setView(0, -0.03); p.torch.on = true; p.torch.yaw = 0; }
  async intro() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, film = g.gfx.film.uniforms, ply = g.player, ai = this.ai; this.startPose(); ply.torch.on = false; film.fade.value = 1; g.ui.vhs('on');
    await D.play(async (d) => {
      // 1. down through the broken roof with the snow
      d.fov = 52; d.setShot(V(0.5, 8.6, -14.0), V(0, 3.2, -15.7)); L.snap(V(0, 2, -11)); L.key.color.setHex(0xb4c8ff); L.key.angle = 0.62; L.key.position.set(0.8, 9.2, -11.6); L.key.target.position.set(0, 2.4, -15.4); L.key.intensity = 20; d.fade(0, 2.2); await d.move({ path: [V(0.5, 8.6, -14.0), V(1.6, 6.0, -11.4), V(2.6, 2.6, -9.9)], look: [V(0, 3.2, -15.7), V(0, 3.4, -15.5), V(0, 2.6, -15.5)], dur: 7.0, ez: 'sine' }); const pan = d.move({ path: [V(2.6, 2.6, -9.9), V(3.0, 1.6, -10.4), V(2.9, 1.3, -11.4)], look: [V(0, 2.6, -15.5), V(-0.2, 1.4, -15.5)], dur: 5.2, ez: 'sine' }); await d.wait(0.4); g.ui.titlecard('THE MALL', 'LEVEL FOUR'); await d.wait(3.6); g.ui.titlecard(null); await pan;
      // 2. the staff
      d.fov = 34; d.setShot(V(-4.4, 1.45, -23.6), V(-6.3, 1.45, -21.3)); L.snap(d.pos); L.key.color.setHex(0xa8c0ff); L.key.angle = 0.5; L.key.position.set(-3.6, 2.6, -20.4); L.key.target.position.set(-6.3, 1.3, -21.3); L.key.intensity = 7.5; d.dof(2.9, 0.004, 0.009); ai.list[3].m.set('hip'); await d.move({ path: [V(-4.4, 1.45, -23.6), V(-4.2, 1.5, -22.4)], look: [V(-6.3, 1.45, -21.3), V(-6.3, 1.6, -21.3)], dur: 4.2, ez: 'sine' });
      d.fov = 40; d.setShot(V(1.5, 1.0, -23.4), V(0, 1.35, -27.2)); L.key.position.set(1.4, 3.2, -24); L.key.target.position.set(0, 1.0, -27.2); L.snap(d.pos); L.key.intensity = 8; d.dof(4.0, 0.003, 0.008); d.sub('They left everything exactly where it was.', 3.2); await d.move({ path: [V(1.5, 1.0, -23.4), V(1.0, 1.1, -24.0)], look: [V(0, 1.35, -27.2)], dur: 3.6, ez: 'sine' }); L.key.intensity = 0; d.dof(null);
      // 3. in, and the door goes behind you
      d.fov = 66; d.setShot(V(0, 1.62, 7.3), V(0, 1.6, 0)); L.snap(d.pos); d.fade(1, 0.001); await d.wait(0.2); A.slam(V(0, 1.2, 8)); A.rattle(V(0, 1.1, 8)); d.shake(0.8); d.fade(0, 0.8); await d.wait(0.8); d.sub('The door at the bottom of the pool. It opened onto this.', 3.4); await d.move({ path: [V(0, 1.62, 7.3), V(0, 1.62, 6.2)], look: [V(0, 1.6, 0), V(-3.8, 1.5, -4.0)], dur: 2.8, ez: 'sine' }); await d.move({ path: [V(0, 1.62, 6.2), V(1.6, 1.62, 6.0)], look: [V(-3.8, 1.5, -4.0), V(1.5, 2.2, -20)], dur: 2.2, ez: 'sine' }); d.fov = 50; d.setShot(V(2.5, 2.9, -20.6), V(0, 3.5, -39.7)); L.snap(d.pos); d.move({ path: [V(2.5, 2.9, -20.6), V(1.5, 3.05, -25)], look: [V(0, 3.5, -39.7)], dur: 4.6, fov: 30, ez: 'sine' }); await d.wait(1.6); d.sub('One sign still lit. <i>The Front Room.</i>', 3); await d.wait(2.4);
      // 4. back to the one by the toy shop
      d.fov = 34; const s = ai.list[1]; d.setShot(V(1.4, 1.62, 1.8), V(s.pos.x, 1.2, s.pos.z)); L.snap(d.pos); L.key.color.setHex(0xfff0d8); L.key.angle = 0.22; L.key.position.set(1.6, 1.6, 1.6); L.key.target.position.set(s.pos.x, 1.2, s.pos.z); L.key.intensity = 30; s.m.head.rotation.y = 0.2; await d.wait(1.3); L.key.intensity = 0; d.fade(1, 0.001); await d.wait(0.28); s.rot = Math.atan2(1.4 - s.pos.x, 1.8 - s.pos.z) + 0.5; ai.draw(s); s.m.lookAt(1.4, 1.8, 1.4); d.fade(0, 0.001); L.key.intensity = 30; A.tok(s.pos, 1); A.stinger(0.16); d.glitch(0.6, 0.5); await d.wait(1.7);
    }); L.key.intensity = 0; film.fade.value = 0; g.ui.titlecard(null); this.startPose(); ply.torch.on = true; A.click(); L.snap(V(0, 1.6, 6.2)); this.ai.hold = 1; this.say('There is a directory on the left. Get to the furniture shop at the far end.', 5200);
  }
  async wakeCutscene() {
    const D = this.g.director, A = this.g.audio, L = this.L, ai = this.ai, s = ai.list[0], ply = this.g.player; if (D.active) return; ai.hold = 99;
    await D.play(async (d) => {
      const from = V(TREE.x - 0.2, 1.5, TREE.z + 4.1), at = V(s.at[0], 1.3, s.at[1]); s.m.set('stand'); s.rot = PI + 0.4; ai.draw(s); d.fov = 42; d.setShot(from, at); L.snap(d.pos); L.key.color.setHex(0xfff0d8); L.key.angle = 0.34; L.key.position.copy(from).add(V(0.2, 0.1, 0)); L.key.target.position.copy(at); L.key.intensity = 8; d.sub('It had its back to you.', 1.8); await d.wait(1.9);
      for (const [p, r, gap] of [['step', 0.6, 0.35], ['reach', 0, 0.5]]) { L.key.intensity = 0; d.fade(1, 0.001); await d.wait(0.22); A.tok(s.pos, 1); await d.wait(0.16); A.tok(s.pos, 1); const a = Math.atan2(from.x - s.pos.x, from.z - s.pos.z); s.pos.x += Math.sin(a) * gap; s.pos.z += Math.cos(a) * gap; s.home = false; s.rot = a + r; s.m.set(p); ai.draw(s); s.m.lookAt(from.x, from.z, 1.3); d.look.set(s.pos.x, 1.4, s.pos.z); L.key.target.position.copy(d.look); d.fade(0, 0.001); L.key.intensity = 8; A.stinger(p === 'reach' ? 0.32 : 0.12); d.glitch(0.5, 0.4); await d.wait(1.25); } d.sub('<b>They move when you are not looking.</b>', 3); await d.move({ path: [from, from.clone().lerp(V(s.pos.x, 1.6, s.pos.z), 0.35)], look: [V(s.pos.x, 1.62, s.pos.z)], dur: 2.8, fov: 30, ez: 'sine' });
    }); L.key.intensity = 0; this.g.gfx.film.uniforms.fade.value = 0; ai.reset(true); ai.hold = 2.2; this.note('rule', 'They only move when nobody is looking. Keep them in front of you.', true); this.say('Keep them in front of you. The arcade is back by the entrance.', 5200); void ply;
  }
  async powerCutscene() {
    const g = this.g, D = g.director, A = g.audio, P = this.P, L = this.L, ai = this.ai, film = g.gfx.film.uniforms; ai.hold = 99; await D.play(async (d) => {
      const at = V(7.4, 1.4, OFFICE.z1 - 0.2); d.fov = 46; d.setShot(V(6.5, 1.62, -23.3), at); L.power = 0; L.snap(d.pos); L.key.color.setHex(0xffe6c8); L.key.angle = 0.6; L.key.position.set(6.3, 1.9, -23.2); L.key.target.position.copy(at); L.key.intensity = 3.2; await d.wait(0.5); await d.task(0.55, (k) => { P.mainLever.rotation.x = -2.5 * k; }, 'in'); A.thud(at, 0.9); A.powerOn(); A.sparks(at); this.fx.burst(at.clone().add(V(0, -0.3, -0.2)), 60); d.shake(1.1); d.flash(0.7, 0.5); P.mainLamp.material.color.setRGB(0.1, 3, 0.5); await d.wait(0.9); L.key.intensity = 0;
      // the whole length of it, one section at a time
      d.fov = 58; d.setShot(V(0.0, 3.0, 6.6), V(0, 2.9, -12)); L.snap(d.pos); await d.wait(0.7); const wave = this.wakeMall(4.6); await d.move({ path: [V(0, 3.0, 6.6), V(1.9, 2.7, 1.2), V(2.6, 2.5, -4.2)], look: [V(0, 2.9, -12), V(0, 2.8, -20)], dur: 5.4, ez: 'sine' }); void wave;
      d.fov = 50; d.setShot(V(2.9, 0.75, -11.2), V(0, 3.0, -15.6)); L.snap(d.pos); d.dof(5, 0.0016, 0.006); await d.move({ path: [V(2.9, 0.75, -11.2), V(-2.7, 1.2, -11.3)], look: [V(0, 3.0, -15.6), V(0, 2.4, -15.6)], dur: 5.0, ez: 'sine' }); d.dof(null);
      // and everyone who works here
      const c = V(3.9, 1.7, -25.5); d.fov = 56; d.setShot(c, V(-6.3, 1.45, -25.4)); L.snap(d.pos); for (const i of [3, 4, 6]) { const q = ai.list[i]; q.rot = Math.atan2(c.x - q.pos.x, c.z - q.pos.z); ai.draw(q); q.m.lookAt(c.x, c.z, 1.3); } A.tension(0.7); d.sub('Welcome back, shoppers.', 2.6); await d.move({ path: [c, V(2.6, 1.68, -25.5)], look: [V(-6.3, 1.45, -25.4)], dur: 2.6, ez: 'sine' }); A.stinger(0.25); d.glitch(0.6, 0.5); await d.wait(0.6);
    }); L.key.intensity = 0; L.wave = -99; L.power = 1; L.cut = 1; P.mainLever.rotation.x = -2.5; film.flash.value = 0; ai.reset(true); ai.hold = 2; L.snap(g.gfx.camera.position); A.tension(0.2); this.note('cams', 'The furniture shop code is painted on four roofs. The cameras can see them.'); this.say('The screens are on. Watch the cameras.', 4400); g.reprobe();
  }
  async shutterCutscene() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, ai = this.ai, ply = g.player; ai.hold = 99; await D.play(async (d) => {
      d.fov = 52; d.setShot(V(2.6, 0.7, -36.6), V(0, 0.9, -40)); L.snap(d.pos); d.shake(0.5); const up = this.openShutter(4.4); d.move({ path: [V(2.6, 0.7, -36.6), V(0.7, 1.35, -37.2)], look: [V(0, 0.9, -40), V(-1.4, 0.9, -45)], dur: 4.6, ez: 'sine' }); await d.wait(4.6); void up; d.sub('A living room, with one wall missing.', 3); await d.move({ path: [V(0.7, 1.35, -37.2), V(-0.5, 1.4, -40.6)], look: [V(-1.4, 0.9, -45), V(-3.8, 0.95, -44.9)], dur: 4.2, ez: 'sine' });
      // what the noise brought
      const b = V(0.3, 1.62, -38.4); const line = [[-2.6, -33.0, 3], [2.4, -32.2, 4], [-0.6, -31.4, 0], [3.4, -34.4, 6], [-3.6, -30.6, 1]]; for (const [x, z, i] of line) { const q = ai.list[i]; q.home = false; q.pos.set(x, 0, z); q.rot = Math.atan2(b.x - x, b.z - z); q.m.set(i % 2 ? 'step' : 'stand'); ai.draw(q); q.m.lookAt(b.x, b.z, 1); } const st = ai.list[7]; st.home = false; st.pos.set(0.7, 0, -29.6); st.rot = PI; st.m.set('stand'); ai.draw(st); d.fov = 50; d.setShot(b, V(0, 1.3, -30)); L.snap(b); A.stinger(0.42); d.glitch(0.8, 0.6); A.tension(1); await d.move({ path: [b, V(0.3, 1.62, -38.9)], look: [V(0, 1.3, -30)], dur: 2.4, ez: 'sine' }); d.sub('Santa got up.', 2); await d.move({ path: [V(0.3, 1.62, -38.9)], look: [V(0, 1.3, -30), V(0.7, 1.6, -29.6)], dur: 1.9, fov: 20 });
    }); this.raise(1); L.snap(g.gfx.camera.position); ply.pos.set(3.0, 0, -38.9); ply.setView(0.3, -0.04); ai.hold = 2.5; ai.buildGrid(); this.keyInHand(); this.say('Get inside. The man in the armchair has the key. Don\'t turn your back for long.', 5400);
  }
  async ending() {
    const g = this.g, D = g.director, A = g.audio, P = this.P, L = this.L, ai = this.ai, film = g.gfx.film.uniforms, key = L.key; this.running = false; if (this.focus) { this.leaveFocus(); this.leaveFocusSilently(); } this.raise(1); if (this.cue) this.cue.classList.add('hidden'); ai.hold = 999;
    const white = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 2.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7.6, 7), fog: false })); white.position.set(2, 1.05, -49.06); this.scene.add(white); await D.play(async (d) => {
      d.fov = 60; d.setShot(V(2.0, 1.6, -46.6), V(2.0, 1.2, -49)); L.snap(d.pos); A.unlock(P.door.pos); await d.wait(0.7); A.creak(P.door.pos, 3.2, 0.18, 85); key.color.setHex(0xfff2dc); key.angle = 1.0; key.position.set(2, 1.3, -48.9); key.target.position.set(2, 0.8, -44); d.task(3.2, (k) => { P.door.pivot.rotation.y = 1.5 * k; key.intensity = 26 * k; }, 'sine'); await d.wait(1.2);
      // one look back
      for (const [x, z, i, p] of [[-3.4, -44.4, 8, 'reach'], [-0.4, -45.0, 9, 'reach2'], [0.6, -42.4, 3, 'step'], [3.6, -42.0, 7, 'step2'], [-1.8, -41.6, 4, 'reach'], [2.0, -40.6, 6, 'stand']]) { const q = ai.list[i]; q.home = false; q.pos.set(x, 0, z); q.rot = Math.atan2(2 - x, -47.6 - z); q.m.set(p); ai.draw(q); q.m.root.visible = true; q.m.lookAt(2, -47.6, 1); } A.stinger(0.4); d.fov = 58; d.setShot(V(2.05, 1.62, -47.7), V(0.6, 1.3, -42)); await d.wait(1.0); film.fade.value = 1; await d.wait(0.12); for (const i of [8, 9, 3, 7]) { const q = ai.list[i], dx = 2 - q.pos.x, dz = -47.6 - q.pos.z, l = Math.hypot(dx, dz), m = Math.min(l - 0.9, 1.7); q.pos.x += (dx / l) * m; q.pos.z += (dz / l) * m; q.m.set(i % 2 ? 'grab' : 'reach2'); ai.draw(q); A.tok(q.pos, 1); } film.fade.value = 0; A.scream(null, 0.5); d.shake(1); await d.wait(0.75);
      d.sub('Go.', 0.8); d.fov = 66; d.setShot(V(2.0, 1.6, -47.7), V(2.0, 1.4, -50)); d.task(1.5, (k) => { film.flash.value = k * k; }, 'in'); await d.move({ path: [V(2.0, 1.6, -47.7), V(2.0, 1.6, -49.3)], look: [V(2.0, 1.4, -50), V(2.0, 1.4, -56)], dur: 1.5, ez: 'in' }); A.slam(P.door.pos); A.tension(0); key.intensity = 0; await d.wait(1.3);
      // you are sitting down. There is glass where the wall should be
      P.door.pivot.rotation.y = 0; white.visible = false; const eye = V(-1.75, 1.12, -46.35), row = [[-3.1, 3], [-2.1, 0], [-1.2, 7], [-0.2, 4], [0.9, 6], [1.9, 1]]; ai.list[8].home = ai.list[9].home = true; ai.put(ai.list[8], -4.05, -44.92, 1.25, 'sit'); ai.put(ai.list[9], -0.6, -46.52, 0, 'sit'); for (const [x, i] of row) { const q = ai.list[i]; q.home = false; q.pos.set(x, 0, -39.2 + (i % 2) * 0.35); q.rot = PI; q.m.set(['stand', 'shop', 'hip', 'stand', 'model', 'wave'][i % 6]); ai.draw(q); q.m.lookAt(eye.x, eye.z, 1); } const gl = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.9), this.M.shopGlass); gl.position.set(0, 1.45, -40); this.scene.add(gl); d.fov = 58; d.setShot(eye, V(-1.3, 0.5, -42)); L.snap(d.pos); d.task(2.4, (k) => { film.flash.value = 1 - k; }, 'out'); await d.wait(1.6); d.sub('You are sitting down. It is a very comfortable couch.', 3.4); await d.move({ path: [eye], look: [V(-1.3, 0.5, -42), V(-1.2, 1.45, -39.2)], dur: 3.6, ez: 'sine' }); await d.wait(0.5); d.sub('You can\'t seem to turn your head.', 2.8); await d.move({ path: [eye, V(-1.6, 1.12, -45.9)], look: [V(-1.2, 1.45, -39.2)], dur: 3.0, fov: 34, ez: 'sine' }); A.tok(V(-1, 0, -39), 1); d.sub('One of them is reading your price tag.', 2.8); await d.wait(2.4);
      A.stinger(0.2); d.glitch(1, 1.0); L.cut = 0; await d.wait(0.8); film.fade.value = 1; g.ui.titlecard('LEVEL 4 COMPLETE', 'PLEASE DO NOT TOUCH THE DISPLAY'); await d.wait(3.6); g.ui.titlecard(null); gl.removeFromParent();
    }, { skippable: true }); white.removeFromParent(); film.flash.value = 0; film.fade.value = 1; key.intensity = 0; L.cut = 1; g.ui.titlecard(null); A.leaveMall(); A.tension(0);
  }

  // ===================================================================== hints / objective
  stage() { const S = this.S; if (S.aKeys === 'none') return S.aToken === 'none' ? 'token' : 'claw'; if (!S.aOffice) return 'office'; if (!S.aPower) return 'power'; if (!S.aShut) return !S.aHF ? (this.camSeen.size < 3 ? 'cams' : 'lights') : this.camSeen.has(3) ? 'code' : 'cam4'; return S.aKey === 'none' ? 'key' : 'door'; }
  hint() {
    this.hintFrom({
      token: ['Security has the keys to this place. The guard went to the arcade.', 'The claw machine in the arcade wants a token. People throw all sorts of things in fountains.', 'Something round is shining on the rim of the fountain under the big tree.'],
      claw: ['You have an arcade token.', 'Pixel Palace is near the entrance, on the right as you came in. The claw machine is against the far wall.', 'Hold A, D, W and S to move the claw until the light turns green over the keys, then press E. If you hear footsteps, press Q and turn round.'],
      office: ['The keys say SECURITY.', 'The security office is past the fountain, on the right, straight across from Hollis & Finch.', 'Unlock the grey door under the SECURITY sign.'],
      power: ['You are safe in here. They can\'t open doors.', 'There is a big switch on the wall.', 'Throw the red lever under MALL POWER.'],
      cams: ['The night shift rules are on the wall.', 'The code for the furniture shop is painted on roofs. Only the cameras can see roofs.', 'Sit at the screens and press E. Cameras 1, 2 and 3 each show a number.'],
      lights: ['Camera 4 is in the dark.', 'It is inside Hollis & Finch, straight across from the office. The lights are off in there.', 'Walk to the back wall of Hollis & Finch and use the switch marked SHOP LIGHTS. Look back over your shoulder on the way.'],
      cam4: ['Camera 4 can see now.', 'Go back to the screens in the office.', 'Watch the cameras again and read the fourth number.'],
      code: ['You have all four numbers.', 'The keypad is to the right of the shutter at the far end of the mall.', `Type ${this.code.join('')} and press ENTER.`],
      key: ['The front door is in the back wall of the living room.', 'It is locked. The man in the armchair is holding something.', 'Take the key from his hand. Then run.'], door: ['You have the key.', 'Run.', 'The red front door, back wall, on the right. Press E.'],
    });
  }
  objective() {
    const S = this.S, st = this.stage(), box = (b) => (b ? '☒' : '☐'); if (st === 'key') return 'THE FRONT DOOR.<br>He is holding the key.'; if (st === 'door') return 'GO. The front door.';
    if (st === 'token' || st === 'claw') return `Get into <i>The Front Room</i>, at the far end.<br>${st === 'claw' ? 'The guard\'s keys are in the claw machine.' : this.notes2.has('claw') ? 'The claw machine needs a token.' : this.notes2.has('ray') ? 'Find the guard\'s keys. He was in the arcade.' : 'Security must have the keys.'}`;
    return ['Get into <i>The Front Room</i>.', `${box(S.aOffice)} security office`, `${box(S.aPower)} mall power`, `${box(this.camSeen.size === 4)} the code — ${this.camSeen.size} of 4 numbers${st === 'lights' ? '. Turn on the lights in Hollis &amp; Finch' : st === 'cam4' ? '. Camera 4 is working now' : ''}`].join('<br>');
  }
  inventoryList() { const S = this.S, out = [{ id: 'torch', name: 'torch [F]' }]; for (const [k, n] of [['aToken', 'token'], ['aKeys', 'guard\'s keys'], ['aKey', 'front door key']]) if (S[k] === 'inv') out.push({ id: k, name: n }); return out.map((o) => ({ ...o, icon: this.g.ui.icon('l4' + o.id, this.models[o.id]) })); }

  netFields() { return this.ai.broadcast(); }
  applyPlayers(players, me) { this.ai.apply(players, me); }

  // ===================================================================== per frame
  danger() { return this.dying ? 0 : Math.min(1, Math.max(0.12 * Math.max(0, this.menace()), 0.95 * Math.max(0, 1 - ((this.ai.near ?? 99) - 1) / 9) * (this.menace() > 0 ? 1 : 0), (this.ai.behind || 0) * 0.8)); }
  update(dt, t) {
    const g = this.g, P = this.P, L = this.L, A = g.audio, film = g.gfx.film.uniforms, ply = g.player, S = this.S, z = this.zone(); this.time += dt; if (this.updateTweens(dt) && L.wave < -50) L.markShadows(); if (!g.net.online) this.ai.sim = true;
    const live = this.running && !g.director.active && !this.inspecting && !this.dying; this.ai.update(dt, t, live); this.clawStep(dt);
    // the office door swings for people and shuts behind them
    { const near = S.aOffice && (Math.hypot(ply.pos.x - 5.0, ply.pos.z - OFFICE.doorZ) < 1.45 || (g.net.online && Object.entries(g.players).some(([u, q]) => u !== g.net.uid && q && q.lvl === 4 && Math.hypot((q.x || 0) - 5, (q.z || 0) - OFFICE.doorZ) < 1.45))), to = near ? 1 : 0, was = this.doorA; this.doorA += Math.sign(to - this.doorA) * Math.min(Math.abs(to - this.doorA), dt * 2.6); if (was === 0 && this.doorA > 0) A.creak(V(5, 1, -24), 0.5, 0.07, 170); if (was > 0.4 && this.doorA <= 0.4) A.thud(V(5, 1, -24), 0.35); if (this.doorA !== was) L.markShadows(); P.officePivot.rotation.y = 1.7 * this.doorA; P.officeCollider.off = this.doorA > 0.55; if (this.doorA > 0.02) L.open.add('off'); else L.open.delete('off'); }
    // pressure: the closer an unseen one is, the more the picture tightens
    const near = this.menace() ? Math.max(0, 1 - this.ai.near / 7) : 0, b = this.ai.behind; this.glitchBase = Math.max(0, this.glitchBase - dt * 1.1); if (!g.director.active) { film.pulse.value += (Math.max(b * 0.95, near * 0.25) - film.pulse.value) * Math.min(1, dt * 5); film.glitch.value = Math.max(this.glitchBase, b > 0.5 ? 0.09 * b : 0); } if (live && b > 0.25) { this.beat = (this.beat || 0) - dt; if (this.beat <= 0) { this.beat = 1.15 - b * 0.7; A.heartbeat(1); } } A.warp = z === 'off' ? 0 : b * 0.7;
    if (this.cue) { const on = live && b > 0.16, txt = b > 0.62 ? '▼ RIGHT BEHIND YOU ▼' : '· something is walking behind you ·'; if (on !== this._cue || txt !== this._ct) { this._cue = on; this._ct = txt; this.cue.classList.toggle('hidden', !on); this.cue.classList.toggle('behind', b > 0.62); this.cue.textContent = txt; } } if (live && b > 0.3 && !this.told.behind) { this.told.behind = true; this.say('Footsteps, behind you. Plastic on stone. <b>Turn round.</b>', 3600); }
    // the screens
    this.fx.filming = S.aPower && z === 'off'; if (this.focus && this.focus.kind === 'cams') { const f = this.focus; f.t += dt; const n = Math.floor(f.t / 0.8); if (n >= 1 && n <= 4 && !this.camSeen.has(n - 1) && (n < 4 || S.aHF)) { this.camSeen.add(n - 1); A.keyBeep(P.screenPos); this.codeNote(); this.camPanel(); } }
    // heads in the wig shop follow you, one at a time, when you aren't looking
    if (/^h/.test(z) && (this.wigT = (this.wigT || 0) - dt) < 0) { this.wigT = 0.35; const m = P.wigs[Math.floor(Math.random() * 3)], i = Math.floor(Math.random() * m.userData.list.length), w = m.userData.list[i], v = this._v || (this._v = V(0, 0, 0)); v.copy(w.p).add(V(0, 0.2, 0)).project(g.gfx.camera); if (!(v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05) && Math.abs(w.p.z - ply.pos.z) < 14) { w.a = Math.atan2(ply.pos.x - w.p.x, ply.pos.z - w.p.z); const o = this._o || (this._o = new THREE.Object3D()); o.position.copy(w.p); o.rotation.y = Math.max(-PI + 0.2, Math.min(-0.2, w.a)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true; } }
    if (this.running && live) { this.nextEvent -= dt; if (this.nextEvent <= 0) this.event(); }
    if (this.focus && this.focus.kind !== 'cams') { this.inspectLight.position.copy(g.gfx.camera.position).add(V(0.12, 0.16, 0)); this.inspectLight.intensity += ((this.focus.kind === 'claw' ? 0 : 0.4) - this.inspectLight.intensity) * Math.min(1, dt * 4); } else if (!this.inspecting) this.inspectLight.intensity = 0;
    this.wetLens = 0; this.updateCommon(dt, t); this.torchK = this.inspecting ? 0.012 : this.focus ? (this.focus.kind === 'cams' || this.focus.kind === 'claw' ? 0 : 0.08) : Math.max(0.06, Math.min(1, Math.pow(Math.min(this.nearDist ?? 9, this.wallDist()) / 2.2, 2)));
  }
  // once the power is back it isn't quite back
  event() {
    const A = this.g.audio, L = this.L, p = this.g.player.pos, y = this.g.player.yaw; this.nextEvent = 26 + Math.random() * 26; const r = Math.random(); if (this.S.aPower && r < 0.62 && this.zone() !== 'off') { L.surge = 0.7; setTimeout(() => { L.surge = 0; L.cut = 0; A.powerDown(); this.ai.free = 0.75; this.g.player.torch.on = this.g.player.torch.on; }, 500); setTimeout(() => { L.cut = 1; L.surge = 0.5; A.section(V(p.x, 4, p.z)); }, 1350); setTimeout(() => { L.surge = 0; }, 1750); } else if (r < 0.8) A.whisper(V(p.x + Math.sin(y) * 2.4, 1.5, p.z + Math.cos(y) * 2.4)); else for (let i = 0; i < 5; i++) setTimeout(() => A.thud(V(p.x + 2, 5.2, p.z - i), 0.35), i * 420);
  }
}
