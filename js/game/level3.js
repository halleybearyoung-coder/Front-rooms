// LEVEL 3 — THE MOTEL
// Puzzle chain (seeded per run / per co-op room):
//  guest book: which room is yours → take that key → your room: a suitcase with three dials
//  → the wake-up board behind the desk gives the order → valve wheel (and now she is awake)
//  → get the Housekeeper away from her cart (she leaves it at every stop, or ring the front desk) → staff keys
//  → pump room: fit the wheel, set three linked gauges to the depths painted on the pool's edge → pull the lever
//  → the pool drains. The front door is at the bottom. Your room key fits it.
// She is blind. Everything you do makes a sound, and every sound has a size. See keeper.js.
import * as THREE from 'three';
import { mulberry } from '../world/house.js';
import { flashlightModel } from '../world/props.js';
import { rbox, mesh, canvasMat } from '../gfx/builder.js';
import { ROOMS, POOL, zoneAt, groundAt, roomKey, staffKeys, valveWheel } from '../motel/motel.js';
import { WatcherModel } from '../lot/watcher.js';
import { weather } from '../lot/textures.js';
import { LevelBase } from './levelbase.js';
import { KeeperAI } from './keeper.js';
import * as jump from './jump.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, pad = (n) => String(n).padStart(2, '0');
const ITEMS = {
  torch: { scale: 1.6, name: 'FLASHLIGHT', desc: '' }, mKey: { scale: 2.4, name: 'ROOM KEY', desc: '' },
  mWheel: { scale: 1.0, name: 'VALVE WHEEL', desc: 'Brass, heavy, wrapped in a towel that is still wet. Someone packed this for you.' },
  mStaff: { scale: 2.6, name: 'STAFF KEYS', desc: 'Seven keys. Six of them are worn smooth. The seventh says PUMP ROOM.' },
};
const DEFAULTS = { mKey: 'none', mOpen: false, mCase: false, mWheel: 'none', mRing: 0, mStaff: 'none', mPump: false, mFit: false, mV0: 0, mV1: 0, mV2: 0, mDrain: false, mGone: false };
// how far each thing carries, in metres
const LOUD = { carpet: { walk: 2.5, run: 7.5, crouch: 0 }, tile: { walk: 5.0, run: 12.5, crouch: 1.0 }, door: 3.5, dial: 1.2, open: 7, valve: 4.2, turn: 1.6, bell: 32, jingle: 4.2, soft: 1.3, peep: 0 };
const LOUDEST = 12.5;
const GUESTS = ['M. Aldous', 'The Whitlock family', 'D. Pryce', 'E. Marrow', 'Mr & Mrs Lull', 'C. Tamsin', 'R. Osgood', 'V. Hale'];
const PEEP = ['The bed is made. The lamp is on. Nobody has ever slept in here.', 'Every drawer is open. Every drawer is full of towels.', 'The television is showing this corridor. It is showing your back.', 'The bed is unmade. Something is under the covers, breathing very slowly.'];

export class Level3 extends LevelBase {
  constructor(game, W) {
    super(game, { scene: W.scene, items: { ...ITEMS }, defaults: DEFAULTS, label: 'LEVEL 3 · THE MOTEL' });
    this.W = W; this.P = W.P; this.L = W.lights; this.fx = W.fx; this.M = W.M; this.hasTorch = true; this.deaths = 0; this.groundAt = groundAt; this.noise = 0; this.nextEvent = 45; this.notes = { heard: 0, stops: 0 }; this.glitchBase = 0;
    this.models = { torch: flashlightModel(game.W.M), mKey: roomKey(this.M, ''), mWheel: valveWheel(this.M), mStaff: staffKeys(this.M) };
    this.ai = new KeeperAI(this); this.meter = document.getElementById('noise'); this.guest = new WatcherModel(!!game.gfx.q.lite); this.scene.add(this.guest.root); this.guest.root.visible = false; this.build();
  }
  zone() { const p = this.g.player.pos; return zoneAt(p.x, p.z); }
  surface() { const z = this.zone(); return z === 'hall' ? (this.g.player.pos.x < -1.6 ? 'tile' : 'carpet') : /^r1/.test(z) ? 'carpet' : 'tile'; }

  // ===================================================================== sound: the only thing that matters here
  sound(x, z, loud, show = true) { if (show) this.noise = Math.max(this.noise, loud); if (loud <= 0) return; this.ai.hear(x, z, loud); if (this.g.net.online && !this.ai.sim) { this.seq = (this.seq || 0) + 1; this.nz = [x.toFixed(1), z.toFixed(1), loud.toFixed(1), this.seq].join('|'); } }
  here(loud) { const p = this.g.player.pos; this.sound(p.x, p.z, loud); }
  // the player's own voice, out of their own mouth (only if they switched the microphone on)
  voice(k) { if (this.ai.state === 'off' || this.ai.state === 'cut') return; this.here(3 + 13 * k); if (!this.notes.voice && this.near(16)) { this.notes.voice = 1; this.say('That was your voice. Not in here. Out there. She heard it.', 5200); } }
  onStep(surface, run) { const s = LOUD[surface] || LOUD.tile, c = this.g.player.crouch > 0.5; this.here(c ? s.crouch : run ? s.run : s.walk); }
  onListen() { const A = this.g.audio, at = V(this.ai.pos.x, 2, this.ai.pos.z); A.gasp(at); A.tension(0.6); if (!this.notes.heard++) this.say('She stopped. She\'s listening. Don\'t move.', 3600); }
  threats() { const a = this.ai; return a.state === 'off' || a.state === 'cut' ? [] : [{ x: a.pos.x, z: a.pos.z, k: ['listen', 'look', 'search'].includes(a.state) ? 1 : 0.85, r: 13, hot: a.hunting }]; }
  danger() { const s = this.ai.state, n = this.ai.near ?? 99; return s === 'hunt' ? 1 : s === 'off' || s === 'cut' ? 0.1 : Math.max(s === 'listen' || s === 'look' || s === 'search' ? 0.55 : 0, 0.4 * Math.max(0, 1 - n / 12)); }
  onHunt(who) { const A = this.g.audio, at = V(this.ai.pos.x, 2, this.ai.pos.z); if (!this.running) return; A.scream(at, 0.42); A.stinger(0.3); A.tension(1); this.glitchBase = 0.7; this.g.player.shake = 0.8; if (who === 'player' && !this.dying) this.say(this.hunted ? 'She heard you.' : 'She heard you! Move away from the noise. Then be QUIET.', 3000); this.hunted = true; }
  onLost(home) { if (home) { this.g.audio.tension(0.15); return; } this.g.audio.breath(this.ai.pos, 0.8); }
  onStop(s) { const A = this.g.audio, at = V(this.ai.pos.x, 1.6, this.ai.pos.z); if (!s.door) return; setTimeout(() => { if (this.ai.state !== 'clean') return; A.knock(at); if (this.near(9)) { if (Math.random() < 0.3) A.say('housekeeper', '*housekeeping.', { pos: at, gain: 1.1, ref: 2.6, rev: 0.7 }); else A.howl('housekeeper', Math.random() < 0.5 ? 'hum' : 'croak', at, { gain: 1, ref: 3 }); } }, 1100); if (!this.notes.stops++ && this.near(14)) setTimeout(() => this.say('She leaves the cart when she knocks. The keys are on the handle.', 3800), 4200); }
  onAnswer() { if (this.stopRing) { this.stopRing(); this.stopRing = null; } this.ringT = 0; this.g.audio.click(this.P.deskPhonePos); this.g.audio.say('housekeeper', 'front *desk?', { pos: this.P.deskPhonePos, gain: 1, ref: 3, rev: 0.6, at: 0.4 }); }
  near(d) { return (this.ai.near ?? 99) < d; }

  // ===================================================================== things to touch
  build() {
    const P = this.P, S = () => this.S, A = this.g.audio;
    this.hit('book', P.bookPos.clone(), V(0.7, 0.16, 0.5), () => 'Read the guest book', () => { this.read(V(-4.16, 1.6, 2.98), V(-4.17, 1.1, 2.655), 'GUEST BOOK'); this.note('room', `Your room is <b>${ROOMS[this.room].n}</b>. The keys are behind the desk.`); });
    this.hit('bell', V(-3.3, 1.15, 2.72), V(0.2, 0.18, 0.2), () => 'Ring the bell', () => { A.ding(P.bell.position); this.tween(0.25, (k) => { P.bell.btn.position.y = 0.06 - 0.008 * Math.sin(k * PI); }); this.sound(-3.3, 3.2, LOUD.bell); this.say(this.S.mCase ? 'It rings through the whole building.' : 'It rings through the whole building. Nobody comes. Something, somewhere, stops moving.', 4200); });
    this.hit('wake', P.wakePos.clone(), V(0.7, 0.85, 0.14), () => 'Read the board', () => { this.read(V(-2.5, 1.84, 1.02), V(-2.5, 1.84, 0.1), 'WAKE-UP CALLS'); this.note('wake', `Wake-up calls, earliest first: ${this.wakes.filter((q) => !q.off).sort((a, b) => a.m - b.m).map((q) => `${Math.floor(q.n / 10)}<b>${q.n % 10}</b>`).join(', ')}`); });
    P.keys.forEach((k, i) => this.hit(`key${i}`, k.position.clone().add(V(0, 0.02, 0.02)), V(0.3, 0.3, 0.16), () => (S().mKey === 'none' ? `Take key ${ROOMS[i].n}` : null), () => this.takeKey(i)));
    this.hit('deskphone', P.deskPhonePos.clone(), V(0.3, 0.2, 0.3), () => (this.ringT > 0 ? 'Pick up' : 'Pick up the phone'), () => { if (this.ringT > 0) { this.onAnswer(); this.say('Your own breathing, a second late.'); } else this.say('No outside line. The only button that lights up is 0, and that is this phone.'); });
    this.hit('front', V(0, 1.2, 8), V(1.9, 2.3, 0.16), () => 'Try the front doors', () => { A.rattle(V(0, 1.1, 8)); this.here(LOUD.door); this.say('Locked behind you. The sign on the glass says CHECK OUT FIRST.', 4000); });
    this.hit('vend', P.vending.clone(), V(1.0, 1.8, 0.14), () => 'Look at the vending machine', () => this.say('Every can is the same flavour. The flavour is ROOM.'));
    this.hit('windowL', V(-3.4, 1.6, 7.95), V(3, 1.7, 0.1), () => 'Look outside', () => this.say('Your car is out there with the doors open. You remember shutting them.')); this.hit('windowR', V(3.4, 1.6, 7.95), V(3, 1.7, 0.1), () => 'Look outside', () => this.say('Rain. The sign. The road goes past in both directions and does not seem to arrive anywhere.'));
    this.hit('ice', P.ice.clone(), V(0.14, 1.5, 1.0), () => 'Look in the ice machine', () => { this.here(LOUD.door); this.say('Full of ice, and in the ice, room keys. Hundreds of them.'); });
    ROOMS.forEach((r, i) => { const d = P.roomDoors[i]; this.hit(`room${i}`, V(0, 1.1, 0), V(0.92, 2.15, 0.16), () => this.roomLabel(i), () => this.useRoom(i), d.root); const at = r.phonePos; this.hit(`phone${i}`, at.clone(), V(0.34, 0.24, 0.34), () => (i === this.room ? this.phoneLabel() : null), () => this.dial()); });
    this.hit('case', V(0, 0.15, 0), V(0.72, 0.36, 0.52), () => (!S().mCase ? 'Open the suitcase' : S().mWheel === 'none' ? 'Take the valve wheel' : null), () => this.useCase(), P.suitcase.root);
    this.hit('linen', V(0, 1.1, -25.12), V(0.94, 2.1, 0.12), () => (S().mCase ? 'Look in the linen closet' : 'Try the linen closet'), () => { if (!S().mCase) { A.rattle(V(0, 1, -25.1)); this.here(LOUD.door); } this.say(S().mCase ? 'Empty. Warm. It smells of bleach and pennies.' : 'Locked. Something on the other side is folding sheets.'); });
    this.hit('pump', V(-1.44, 1.1, -22.5), V(0.14, 2.1, 0.92), () => (S().mPump ? null : S().mStaff === 'inv' ? 'Unlock the pump room' : 'Try the staff door'), () => this.usePumpDoor());
    this.hit('cart', V(-0.29, 0.92, 0.5), V(0.42, 0.5, 0.42), () => this.cartLabel(), () => this.takeStaff(), P.cart.root);
    this.hit('rules', P.rules.clone(), V(0.12, 1.1, 0.9), () => 'Read the pool rules', () => this.read(V(2.75, 1.7, -19.9), V(1.6, 1.68, -19.9), 'POOL RULES'));
    P.depth.forEach((q, i) => { const x = [7.3, 10.2, 13.1][i]; for (const z of [POOL.z1 + 0.62, POOL.z0 - 0.62]) this.hit(`depth${i}`, V(x, 0.05, z), V(0.9, 0.12, 0.42), () => `Read the ${q.label.toLowerCase()} depth`, () => { this.say(`${q.label}: <b>${this.targets[i]} FT</b>`, 3600); this.depthSeen.add(i); this.depthNote(); }); });
    this.hit('water', V(9.5, -0.1, -24.5), V(9.8, 0.1, 7.8), () => (S().mDrain ? null : 'Get in the water'), () => this.say('No. Not with that door at the bottom of it, and not with that much splashing.', 4200));
    this.hit('wallphone', P.wallPhonePos.clone(), V(0.16, 0.36, 0.3), () => this.phoneLabel(), () => this.dial());
    P.valves.forEach((v, i) => this.hit(`valve${i}`, V(v.x, 1.4, -24.75), V(0.5, 1.0, 0.3), () => (S().mDrain ? null : i === 1 && !S().mFit ? (S().mWheel === 'inv' ? 'Fit the valve wheel' : 'Look at the bare spindle') : 'Turn the valves'), () => this.useValves(i)));
    this.hit('lever', V(-2.15, 1.35, -24.95), V(0.34, 0.8, 0.3), () => (S().mDrain ? null : 'Pull the drain lever'), () => this.pullLever());
    this.hit('drainnote', P.drainNote.clone(), V(0.6, 0.72, 0.1), () => 'Read the notice', () => this.read(V(-6.0, 1.68, -24.25), V(-6.2, 1.72, -25.1), 'TO DRAIN'));
    this.hit('sunk', V(12.95, POOL.deep + 0.12, -24.5), V(2.3, 0.3, 1.2), () => (S().mDrain ? 'Unlock the front door' : null), () => this.finish());
  }

  // ===================================================================== seeded puzzle data
  setup(seed) {
    this.seed = seed; const r = mulberry((seed ^ 0x33cafe) >>> 0), pick = (n) => Math.floor(r() * n), P = this.P, shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = pick(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    this.room = [0, 2, 4, 3, 5][pick(5)]; const R = ROOMS[this.room], others = shuffle([0, 1, 2, 3, 4, 5].filter((i) => i !== this.room)); const names = shuffle(GUESTS.slice());
    // wake-up calls: three rooms, three times; the order of the times is the combination. One more is crossed out.
    const wk = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4), mins = []; while (mins.length < 4) { const m = 4 * 60 + 5 * pick(40); if (mins.every((q) => Math.abs(q - m) > 9)) mins.push(m); } this.wakes = wk.map((i, k) => ({ n: ROOMS[i].n, m: mins[k], off: k === 3 })); this.combo = this.wakes.filter((w) => !w.off).sort((a, b) => a.m - b.m).map((w) => w.n % 10);
    this.dials = [pick(10), pick(10), pick(10)]; if (this.dials.join() === this.combo.join()) this.dials[0] = (this.dials[0] + 3) % 10;
    // valves: each turns its own gauge, a foot at a time, to the depth painted on that part of the pool
    this.answer = this.targets = [3 + pick(2), 5 + pick(3), 8 + pick(3)]; this.depthSeen = new Set();
    // what is behind the other peepholes
    this.behind = {}; others.forEach((i, k) => { this.behind[i] = k === 0 ? 'guest' : PEEP[(k - 1) % PEEP.length]; }); this.guestRoom = others[0]; this.peeps = 0;
    this.items.mKey = { ...ITEMS.mKey, desc: `Room ${R.n}. The brass is worn to the shape of your thumb.` }; { const m = roomKey(this.M, R.n); this.models.mKey = m; delete this.g.ui.icons.l3mKey; }
    this.names = names; this.drawBook(); this.drawWake(); this.drawDepths(); P.valves.forEach((v) => this.drawGauge(v)); this.drawNotice(R);
    P.suitcase.root.position.copy(R.bed).setY(0.615); P.suitcase.root.rotation.y = (R.s > 0 ? -1 : 1) * 0.5; R.lamp.level = 1; P.suitcase.dials.forEach((d, i) => { d.userData.to = d.rotation.x = this.dialRot(this.dials[i]); }); this.ai.hide(); this.world();
  }
  read3(a, b, c) { return [a, b, c]; }
  dialRot(d) { return ((d + 2) / 10) * PI * 2 - PI / 2; }
  world() {
    const S = this.S, P = this.P; P.keys.forEach((k, i) => { k.visible = !(i === this.room && S.mKey !== 'none'); }); this.openDoor(P.roomDoors[this.room], S.mOpen, `r${ROOMS[this.room].n}`, true, 1.75); this.openDoor(P.pumpDoor, S.mPump, 'pump', true, 1.7); P.suitcase.lid.rotation.x = S.mCase ? -1.9 : 0; P.suitcase.wheel.visible = S.mCase && S.mWheel === 'none'; P.valves[1].wheel.visible = S.mFit; P.cart.keys.visible = S.mStaff === 'none'; P.lever.rotation.x = S.mDrain ? 1.2 : -0.25; this.level(S.mDrain ? 1 : 0); P.poolBlock.off = S.mDrain; this.ai.buildGrid(); this.drawValves(); this.L.markShadows();
  }
  openDoor(d, on, zone, now = false, a = 1.75) { d.collider.off = on; if (on) this.L.open.add(zone); else this.L.open.delete(zone); if (now) d.pivot.rotation.y = on ? a : 0; else if (on) this.tween(1.25, (k) => { d.pivot.rotation.y = a * k; }).then(() => { this.L.markShadows(); this.ai.buildGrid(); }); }
  depthNote() { this.note('depths', `Pool depths: ${['shallow', 'middle', 'deep'].map((n, i) => `${n} <b>${this.depthSeen.has(i) ? this.targets[i] : '?'}</b>`).join(', ')}`); }
  save() { return { ...super.save(), depths: [...this.depthSeen] }; }
  restore(d) { super.restore(d); this.depthSeen = new Set(d.depths || []); }
  // k: 0 full … 1 empty
  level(k) { const y = POOL.level + (POOL.deep - 0.2 - POOL.level) * k, P = this.P; this.M.pool.pLevel.value = k >= 1 ? -9 : y; P.water.position.y = y; P.water.visible = k < 1; this.L.poolLevel = 1 - 0.62 * k; this.drained = k; }

  // ===================================================================== printed things
  drawBook(stamp = false) {
    const m = this.P.bookMat, c = m.userData.ctx, R = ROOMS[this.room], me = this.g.name || 'You'; c.fillStyle = '#ddd3b6'; c.fillRect(0, 0, 1024, 700); c.fillStyle = 'rgba(60,40,20,.22)'; c.fillRect(505, 0, 14, 700); c.fillStyle = '#2a2118'; c.font = '46px "IM Fell English", Georgia, serif'; c.textAlign = 'center'; c.fillText('Guests', 256, 66); c.fillText('Guests', 768, 66); c.strokeStyle = 'rgba(70,90,120,.4)'; for (let i = 0; i < 11; i++) for (const x of [36, 548]) { c.beginPath(); c.moveTo(x, 118 + i * 54); c.lineTo(x + 440, 118 + i * 54); c.stroke(); }
    const line = (col, i, n, t, r, out, hot) => { const x = 40 + col * 512, y = 108 + i * 54; c.textAlign = 'left'; c.fillStyle = hot ? '#7a120c' : '#33291d'; c.font = `${hot ? 40 : 33}px "Special Elite", serif`; c.fillText(n, x, y); c.textAlign = 'right'; c.font = '29px "Special Elite", serif'; c.fillText(`${r}  ${t}`, x + 436, y); if (out) { c.strokeStyle = '#33291d'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 4, y - 11); c.lineTo(x + 436, y - 13); c.stroke(); } };
    const rn = mulberry(this.seed + 5); this.names.slice(0, 7).forEach((n, i) => line(i < 5 ? 0 : 1, i < 5 ? i : i - 5, n, `${1 + Math.floor(rn() * 11)}:${pad(Math.floor(rn() * 60))}`, 101 + Math.floor(rn() * 6), true)); line(1, 3, String(me).slice(0, 14), '3:33', R.n, stamp, true); c.fillStyle = '#7a120c'; c.textAlign = 'left'; c.font = '30px "Special Elite", serif'; c.fillText(stamp ? 'checked out' : 'has not checked out', 552, 108 + 4 * 54);
    if (stamp) { c.save(); c.translate(770, 470); c.rotate(-0.2); c.strokeStyle = '#a01710'; c.lineWidth = 11; c.strokeRect(-205, -62, 410, 124); c.fillStyle = '#a01710'; c.font = 'bold 66px Impact, sans-serif'; c.textAlign = 'center'; c.fillText('CHECKED OUT', 0, 24); c.restore(); } weather(c, 1024, 700, 0.35, 11); m.userData.tex.needsUpdate = true;
  }
  drawWake() {
    const m = this.P.wakeMat, c = m.userData.ctx, w = 512, h = 640; c.fillStyle = '#18251d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(220,230,220,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 30, 1.5); } c.fillStyle = '#e6e8dc'; c.textAlign = 'center'; c.font = '54px "Special Elite", serif'; c.fillText('WAKE-UP CALLS', w / 2, 78); c.fillRect(50, 100, w - 100, 3); c.font = '30px "Special Elite", serif'; c.fillText('room', 140, 150); c.fillText('time', 360, 150);
    [...this.wakes].sort((a, b) => a.n - b.n).forEach((q, i) => { const y = 226 + i * 82; c.font = '58px "Special Elite", serif'; c.fillText(q.n, 140, y); c.fillText(`${Math.floor(q.m / 60)}:${pad(q.m % 60)}`, 360, y); if (q.off) { c.lineWidth = 6; c.strokeStyle = '#e6e8dc'; c.beginPath(); c.moveTo(60, y - 24); c.lineTo(450, y - 14); c.stroke(); } }); c.font = '28px "Special Elite", serif'; c.fillStyle = '#b8c4b4'; c.fillText('earliest first. she hates to be late.', w / 2, 590); m.userData.tex.needsUpdate = true;
  }
  drawDepths() { this.P.depth.forEach((q, i) => { const c = q.mat.userData.ctx; c.fillStyle = '#e4e9de'; c.fillRect(0, 0, 512, 224); c.strokeStyle = '#8f9a92'; c.lineWidth = 3; for (let x = 0; x <= 512; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 224); c.stroke(); } for (let y = 0; y <= 224; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); } c.fillStyle = '#123c46'; c.textAlign = 'center'; c.font = 'bold 128px "Arial Narrow", Impact, sans-serif'; c.fillText(`${this.targets[i]} FT`, 256, 128); c.font = 'bold 50px "Arial Narrow", sans-serif'; c.fillText(q.label, 256, 194); weather(c, 512, 224, 0.5, 3 + i); q.mat.userData.tex.needsUpdate = true; }); }
  drawGauge(v) { const c = v.face.userData.ctx; c.clearRect(0, 0, 256, 256); c.fillStyle = '#e6e0cc'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = '#1b1812'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i <= 16; i++) { const a = PI * 0.75 + (i / 16) * PI * 1.5, l = i % 2 ? 9 : 18; c.lineWidth = i % 2 ? 3 : 5; c.beginPath(); c.moveTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); c.lineTo(128 + Math.cos(a) * (118 - l), 128 + Math.sin(a) * (118 - l)); c.stroke(); if (i % 2 === 0) { c.font = 'bold 27px Arial, sans-serif'; c.fillText(i, 128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80); } } c.font = 'bold 22px Arial, sans-serif'; c.fillText('FT', 128, 190); v.face.userData.tex.needsUpdate = true; }
  drawValves() { const g = this.read3(this.S.mV0, this.S.mV1, this.S.mV2); this.P.valves.forEach((v, i) => { v.to = 0.75 * PI - (g[i] / 16) * 1.5 * PI; v.spin = -this.S[`mV${i}`] * 0.8; }); return g; }
  drawNotice(R) {
    const N = this.P.notice, c = N.mat.userData.ctx, w = 420, h = 560; c.fillStyle = '#e2dac0'; c.fillRect(0, 0, w, h); c.fillStyle = '#23201a'; c.textAlign = 'center'; c.font = 'bold 37px "Special Elite", serif'; c.fillText('NOTICE TO GUESTS', w / 2, 58); c.fillRect(34, 76, w - 68, 3); c.textAlign = 'left'; c.font = '25px "Special Elite", serif'; ['1. Housekeeping cannot', '   see you.', '2. Housekeeping can', '   hear you.', '3. Crouch. Keep to the', '   carpet.', '4. If she stops, you stop.', '5. Dial 0 to ring the', '   front desk. Someone', '   always answers it.'].forEach((t, i) => c.fillText(t, 30, 122 + i * 38)); c.fillStyle = '#7a1a14'; c.fillText('Check out is at 3:33.', 30, 526); weather(c, w, h, 0.4, 6); N.mat.userData.tex.needsUpdate = true;
    N.mesh.removeFromParent(); N.mesh.position.set(0.45, 1.5, -0.034); N.mesh.rotation.y = PI; this.P.roomDoors[this.room].pivot.add(N.mesh); void R;
  }

  // ===================================================================== using things
  read(pos, look, title) { this.enterFocus('read', pos, look); this.g.ui.focusPanel(title, '', 'E or Q — step back'); }
  async takeKey(i) {
    if (this.S.mKey !== 'none') return; const A = this.g.audio; if (i !== this.room) { A.jingle(this.P.keys[i].position, 0.4); this.say(`${ROOMS[i].n}. That isn't your room. The guest book would know which one is.`, 3800); return; } A.jingle(this.P.keys[i].position, 0.5); this.set('mKey', 'inv'); await this.inspect('mKey');
  }
  roomLabel(i) { const S = this.S; if (i === this.room) return S.mOpen ? null : S.mKey === 'inv' ? `Unlock ${ROOMS[i].n}` : `Try ${ROOMS[i].n}`; return 'Look through the peephole'; }
  useRoom(i) {
    const S = this.S, A = this.g.audio, d = this.P.roomDoors[i], at = d.root.position.clone().setY(1.1); if (i !== this.room) { this.peep(i); return; } if (S.mOpen) return; if (S.mKey !== 'inv') { A.rattle(at); this.here(LOUD.door); this.say(`Locked. The keys are behind the front desk.`); return; } A.unlock(at); A.creak(at, 1.1, 0.12, 120); this.here(LOUD.door); this.set('mOpen', true);
  }
  // whoever is in there has noticed the door has an eye in it, and it isn't the only thing in the room that has one
  peer(dt) { const G = this.guest, was = this.guestLook, k = (this.guestLook += dt) - (this.guestNear ? 1.05 : 0); if (this.guestNear) { if (k >= 0 && was < 1.05) { const A = this.g.audio; A.scream(this.guest.root.position.clone().setY(1.6), 0.5); A.stinger(0.4); this.glitchBase = 1; this.g.player.shake = 1.5; } G.pose(0, 0, 3 + k, { crack: k < 0 ? 0.14 : Math.min(1, 0.25 + k * 6), maw: 1.5 * Math.max(0, Math.min(1, (k - 0.2) * 2.6)), look: [0, 0] }); G.eyesGlow(k < 0 ? 0.3 : 1); } else { const s = Math.min(1, k / 2.4); G.pose(0, 0, 3 + k, { stare: s, crack: 0.3 * s * s, look: [0.1, 0.2] }); G.eyesGlow(s); } }
  peep(i) {
    const r = ROOMS[i], film = this.g.gfx.film.uniforms, A = this.g.audio, X = (u) => r.X(u); const again = i === this.guestRoom && this.sawGuest, G = this.guest; this.L.open.add(`r${r.n}`);
    if (i === this.guestRoom) { G.root.visible = true; const at = again ? V(X(0.78), -0.72, r.doorZ) : V(X(3.6), 0, r.z0 + 3.1); G.root.position.copy(at); G.root.rotation.y = Math.atan2(X(0) - at.x, r.doorZ - at.z); this.guestLook = 0; this.guestNear = again; this.peer(0); }
    this.enterFocus('peep', V(X(0.16), 1.52, r.doorZ), again ? V(X(0.8), 1.6, r.doorZ) : V(X(2.6), 1.0, r.doorZ - 1.9)); this.focus.i = i; this.g.ui.focusPanel(`ROOM ${r.n}`, '', 'E or Q — step back'); film.distort.value = 0.85; film.vignette.value = 2.2; A.click();
    if (i === this.guestRoom) { if (again) { this.sawGuest = 'gone'; setTimeout(() => { if (this.focus && this.focus.kind === 'peep') this.leaveFocus(); }, 1750); } else { this.sawGuest = true; } } else this.say(this.behind[i], 4200);
  }
  leaveFocus() { const f = this.focus; if (!f) return; if (f.kind === 'peep') { const u = this.g.gfx.film.uniforms; u.distort.value = 0.055; u.vignette.value = 0.8; if (f.i !== this.room) this.L.open.delete(`r${ROOMS[f.i].n}`); this.guest.root.visible = false; if (this.sawGuest === 'gone') { this.behind[this.guestRoom] = 'Empty now. The light is still swinging.'; this.guestRoom = -1; } } super.leaveFocus(); }
  async useCase() {
    const S = this.S, A = this.g.audio, P = this.P, at = P.suitcase.root.position; if (S.mCase) { if (S.mWheel === 'none') { this.set('mWheel', 'inv'); A.metalHit(at); await this.inspect('mWheel'); this.say('A wheel for a valve. The note says: THE WATER IS HOLDING IT SHUT.', 5200); } return; }
    const R = ROOMS[this.room]; this.enterFocus('case', at.clone().add(V(Math.sin(P.suitcase.root.rotation.y) * 0.5, 0.36, Math.cos(P.suitcase.root.rotation.y) * 0.5)), at.clone().add(V(Math.sin(P.suitcase.root.rotation.y) * 0.2, 0.1, Math.cos(P.suitcase.root.rotation.y) * 0.2))); this.focus.sel = 0; this.renderFocus(); void R;
  }
  phoneLabel() { return this.S.mCase && !this.S.mDrain ? 'Dial 0: ring the front desk' : 'Pick up the phone'; }
  dial() {
    const S = this.S, A = this.g.audio, at = this.g.player.pos; A.click(at); if (!S.mCase || S.mDrain) { this.say(S.mDrain ? 'It is already ringing at the other end. It has been for hours.' : 'A dial tone, and under it, somebody humming.'); return; } if (this.ringT > 0) { this.say('It\'s ringing. Go.'); return; }
    this.set('mRing', (S.mRing || 0) + 1); this.say('Somewhere at the front of the building, a phone starts to ring.', 3400); this.here(LOUD.soft);
  }
  usePumpDoor() { const S = this.S, A = this.g.audio, at = V(-1.5, 1.1, -22.5); if (S.mPump) return; if (S.mStaff !== 'inv') { A.rattle(at); this.here(LOUD.door); this.triedPump = true; this.say('STAFF ONLY. The housekeeper would have the keys.'); return; } A.unlock(at); A.creak(at, 1.4, 0.16, 90); this.here(LOUD.open); this.set('mStaff', 'used'); this.set('mPump', true); }
  cartLabel() { const S = this.S; if (S.mStaff !== 'none' || this.ai.state === 'off') return null; return this.ai.away ? 'Take the staff keys' : 'The keys are right there. So is she.'; }
  async takeStaff() {
    if (!this.ai.away || this.S.mStaff !== 'none') { this.say('Not while her hands are on it.', 2200); return; } const c = this.g.player.crouch > 0.5; this.g.audio.jingle(this.ai.cartPos, c ? 0.4 : 1); this.here(c ? LOUD.soft : LOUD.jingle); this.set('mStaff', 'inv'); this.say(c ? 'You lift them off the hook without a sound.' : 'They jingle. Everything in this building jingles.', 3000);
  }
  useValves(i) {
    const S = this.S, A = this.g.audio; if (S.mDrain) return; if (i === 1 && !S.mFit) { if (S.mWheel !== 'inv') { this.say('A bare spindle. The wheel for the middle valve is missing.'); return; } A.metalHit(V(-4.2, 1.2, -24.7)); this.here(LOUD.valve); this.set('mWheel', 'used'); this.set('mFit', true); return; } if (!S.mFit) { this.say('They won\'t hold a setting without the middle one, and the middle one has no wheel.', 4000); return; }
    this.enterFocus('valves', V(-3.75, 1.52, -22.75), V(-3.75, 1.42, -24.9)); this.focus.sel = i; this.renderFocus();
  }
  pullLever() {
    const S = this.S, A = this.g.audio, at = V(-2.15, 1.3, -24.9), g = this.read3(S.mV0, S.mV1, S.mV2); if (S.mDrain) return; if (!S.mFit || g.some((v, i) => v !== this.targets[i])) { A.metalHit(at); this.here(LOUD.valve); this.tween(0.5, (k) => { this.P.lever.rotation.x = -0.25 + 0.4 * Math.sin(k * PI); }); this.say('It jams. The three gauges have to match the depths they look after.', 4200); return; } this.set('mDrain', true); this.drainCutscene();
  }
  finish() { if (this.S.mDrain) this.set('mGone', true); }

  // ===================================================================== close-up puzzles
  renderFocus() {
    const f = this.focus, ui = this.g.ui; if (!f) return;
    if (f.kind === 'case') ui.focusPanel('THE SUITCASE', `<div class="ctl">${this.dials.map((d, i) => `<span class="val ${i === f.sel ? 'sel' : ''}">${d}</span>`).join('')}</div><div class="note">A luggage tag with your name on it: <i>"in the order they wake"</i></div>${this.noted('wake')}`, 'A / D — choose a dial · W / S — turn it<br>E — try the catches · Q — step back');
    else if (f.kind === 'valves') { const g = this.drawValves(); ui.focusPanel('DRAIN VALVES', `<div class="ctl breakers">${['SHALLOW', 'MIDDLE', 'DEEP'].map((n, i) => `<span class="${i === f.sel ? 'sel' : ''}">${n}<br><b style="font-size:26px;color:${this.depthSeen.has(i) && g[i] === this.targets[i] ? '#8fe08f' : '#fff'}">${g[i]}</b> ft${this.depthSeen.has(i) ? `<br><small>needs ${this.targets[i]}</small>` : ''}</span>`).join('')}</div>${this.depthSeen.size < 3 ? '<div class="note">The right depths are painted on the edge of the pool.</div>' : ''}`, 'A / D — choose a valve · W / S — turn it<br>Q — step back, then pull the lever'); }
  }
  focusKey(code) {
    const f = this.focus, A = this.g.audio; if (!f) return false; if (code === 'KeyQ' || code === 'Escape') { this.leaveFocus(); return true; } if (f.kind === 'read' || f.kind === 'peep') { if (code === 'KeyE' || code === 'Enter' || code === 'Space') { this.leaveFocus(); return true; } return false; }
    const L = code === 'KeyA' || code === 'ArrowLeft', R = code === 'KeyD' || code === 'ArrowRight', U = code === 'KeyW' || code === 'ArrowUp', D = code === 'KeyS' || code === 'ArrowDown'; if (L) f.sel = (f.sel + 2) % 3; else if (R) f.sel = (f.sel + 1) % 3;
    else if (f.kind === 'case' && (U || D)) { this.dials[f.sel] = (this.dials[f.sel] + (U ? 1 : 9)) % 10; A.wheel(this.P.suitcase.root.position); this.P.suitcase.dials[f.sel].userData.to = this.dialRot(this.dials[f.sel]); }
    else if (f.kind === 'case' && (code === 'KeyE' || code === 'Enter')) { this.tryCase(); return true; }
    else if (f.kind === 'valves' && (U || D)) { const k = `mV${f.sel}`, v = this.S[k] + (U ? 1 : -1); if (v < 0 || v > 12) { A.click(V(-4.2, 1.2, -24.8)); return true; } this.set(k, v); A.valve(V(this.P.valves[f.sel].x, 1.2, -24.8)); this.here(LOUD.turn); const g = this.read3(this.S.mV0, this.S.mV1, this.S.mV2); if (g.every((q, i) => q === this.targets[i])) { A.unlock(V(-2.15, 1.3, -24.9)); this.say('Something in the wall lets go. The lever is free.', 3400); } } else return false;
    this.renderFocus(); return true;
  }
  async tryCase() {
    const A = this.g.audio, P = this.P, at = P.suitcase.root.position; if (this.dials.some((d, i) => d !== this.combo[i])) { A.rattle(at); this.here(LOUD.dial); this.say('The catches don\'t move. "In the order they wake." There is a board behind the front desk.', 4400); return; }
    this.leaveFocusSilently(); this.set('mCase', true); this.keeperCutscene();
  }

  // ===================================================================== the world reacts
  react(k, v, prev, local) {
    const P = this.P, A = this.g.audio, live = this.running, note = (t) => { if (!local && live) this.g.ui.toast(t); };
    if (k === 'mKey') { P.keys[this.room].visible = v === 'none'; if (v === 'inv') note(`Got the key to ${ROOMS[this.room].n}.`); }
    else if (k === 'mOpen' && v) { this.openDoor(P.roomDoors[this.room], true, `r${ROOMS[this.room].n}`, !live, 1.75); note('Your room is open.'); }
    else if (k === 'mCase' && v) { P.suitcase.wheel.visible = true; if (live) this.tween(1.2, (q) => { P.suitcase.lid.rotation.x = -1.9 * q; }); else P.suitcase.lid.rotation.x = -1.9; if (!local && live) { this.wakeKeeper(); note('The suitcase is open. Something else has woken up.'); } }
    else if (k === 'mWheel') { P.suitcase.wheel.visible = this.S.mCase && v === 'none'; if (v === 'inv') note('Got the valve wheel.'); }
    else if (k === 'mRing' && live) { this.ringT = 16; if (this.stopRing) this.stopRing(); this.stopRing = A.phoneRing(P.deskPhonePos); this.ai.call(-3.9, 3.5); }
    else if (k === 'mStaff') { P.cart.keys.visible = v === 'none'; if (v === 'inv') { A.pickup(); note('Got the staff keys.'); } }
    else if (k === 'mPump' && v) { this.openDoor(P.pumpDoor, true, 'pump', !live, 1.7); note('The pump room is open.'); }
    else if (k === 'mFit' && v) { P.valves[1].wheel.visible = true; }
    else if (/^mV\d$/.test(k)) { this.drawValves(); if (this.focus && this.focus.kind === 'valves') this.renderFocus(); }
    else if (k === 'mDrain' && v) { P.lever.rotation.x = 1.2; if (!local && live) { this.drainWorld(); note('THE POOL IS DRAINING.'); } }
    else if (k === 'mGone' && v) this.g.onEscape(local);
  }
  resumePose() { this.respawn(); const T = this.g.player.torch; T.on = true; }
  catchUp() { this.world(); if (this.S.mCase) this.openLinen(true); if (this.S.mCase) this.ai.start(this.S.mDrain ? [3.2, 0, -29.6] : null); }
  wakeKeeper() { this.ai.start(); this.L.cartLevel = 1; this.openLinen(true); }
  openLinen(now) { const d = this.P.linen; d.collider.off = true; if (now) d.pivot.rotation.y = 1.9; this.ai.buildGrid(); }
  drainWorld() { const P = this.P, A = this.g.audio; A.drain(V(13, -1, -24.5), 9); P.poolBlock.off = true; this.tween(9, (k) => { this.level(k); this.M.water.uniforms.stir.value = Math.min(1, k * 4) * (1 - k * 0.3); }, (k) => k).then(() => { this.M.water.uniforms.stir.value = 0; this.ai.free = true; this.ai.buildGrid(); if (this.ai.sim) this.ai.prowl(); this.g.reprobe(['pool']); }); }

  // ===================================================================== being caught
  async die() {
    if (this.g.cheat.god) return;
    if (this.dying) return; this.dying = true; this.deaths++; const g = this.g, A = g.audio, D = g.director, ply = g.player, ai = this.ai, film = g.gfx.film.uniforms, M = ai.model; if (this.focus) { this.leaveFocus(); this.leaveFocusSilently(); }
    const back = { state: ai.state }; await D.play(async (d) => {
      await jump.keeper(this, d); const key = this.L.key;
      film.fade.value = 1; film.glitch.value = 0; key.intensity = 0; g.gfx._ov = null; A.thud(null, 0.8); A.tension(0); await d.wait(0.35); A.shush(null, 1.7, 0.5); await d.wait(0.6); g.ui.titlecard('SHHH.', this.deaths > 1 ? `SHE HEARD YOU · ${this.deaths} TIMES NOW` : 'SHE HEARD YOU'); await d.wait(2.9); g.ui.titlecard(null);
      ai.cutHunt = 0; ai.cutShh = 0; this.respawn(); d.fov = 72; d.setShot(V(ply.pos.x, 1.62, ply.pos.z), V(ply.pos.x - Math.sin(ply.yaw) * 3, 1.45, ply.pos.z - Math.cos(ply.yaw) * 3)); this.L.snap(d.pos); await d.wait(0.4); await d.fade(0, 1);
    }, { skippable: false, letterbox: false }); void back;
    film.fade.value = 0; this.dying = false; this.say(this.deaths === 1 ? 'You are back in your room. Everything you did is still done. Crouch, and keep to the carpet.' : 'Your room again. The bed has been made.', 4600);
  }
  respawn() { const R = ROOMS[this.room], p = this.g.player, ai = this.ai; if (this.S.mOpen) { p.pos.set(R.X(1.35), 0, R.z1 - 1.75); p.setView(R.s > 0 ? PI / 2 : -PI / 2, -0.04); } else { p.pos.set(1.5, 0, 5); p.setView(0, -0.05); } p.gy = 0; p.vel.set(0, 0, 0); if (ai.sim || !this.g.net.online) { if (this.S.mDrain) { ai.start([15.8, 0, -29.8]); } else { ai.stop = R.s > 0 ? 8 : 9; ai.pos.set(7.5, 0, -8); ai.rot = PI; ai.cartPos.set(7.5, 0, -8.94); ai.cartRot = PI; ai.speed = 0; ai.set('push'); ai.toStop(); } } this.noise = 0; }

  // ===================================================================== cutscenes
  startPose() { const p = this.g.player; p.pos.set(0, 0, 6.4); p.gy = 0; p.vel.set(0, 0, 0); p.setView(0, -0.04); p.torch.on = true; p.torch.yaw = 0; }
  async intro() {
    const g = this.g, D = g.director, A = g.audio, P = this.P, L = this.L, film = g.gfx.film.uniforms, ply = g.player, car = P.car; this.startPose(); ply.torch.on = false; film.fade.value = 1; g.ui.vhs('on'); this.wetLens = 0.5; car.lens.emissiveIntensity = 5; car.tail.emissiveIntensity = 2.4;
    await D.play(async (d) => {
      // 1. the sign, then the building under it
      d.fov = 40; d.setShot(V(7.4, 1.1, 24.5), V(10.4, 5.9, 15.5)); L.snap(d.pos); A.engine(true); A.throttle(0); d.fade(0, 1.8); await d.move({ path: [V(7.4, 1.1, 24.5), V(6.2, 1.3, 23.6)], look: [V(10.4, 5.9, 15.5)], dur: 3.6, ez: 'sine' });
      d.fov = 54; d.setShot(V(-9.5, 1.5, 22.5), V(4.2, 2.6, 10)); const pan = d.move({ path: [V(-9.5, 1.5, 22.5), V(-6.2, 1.6, 20.4), V(-3.4, 1.6, 18.4)], look: [V(4.2, 2.6, 10), V(2.2, 1.7, 9)], dur: 8, ez: 'sine' }); await d.wait(1.5); g.ui.titlecard('THE MOTEL', 'LEVEL THREE'); setTimeout(() => { if (d.active) { this.fx.bolt = 1; A.thunder(1.1, 0.5); } }, 2300); await d.wait(4.2); g.ui.titlecard(null); await pan;
      // 2. the car gives up
      d.fov = 46; d.setShot(V(6.2, 0.55, 10.7), V(3.7, 0.75, 13.2)); d.dof(3.2, 0.003, 0.008); d.sub('It ran out of gas right here. It ran out of gas at 3:33.', 3.6); await d.wait(1.4); A.engine(false); A.crank(null, false); await d.task(1.2, (k) => { const q = Math.random() < k ? 0.2 : 1; car.lens.emissiveIntensity = 5 * (1 - k) * q; car.tail.emissiveIntensity = 2.4 * (1 - k) * q; }); await d.wait(1.1); d.dof(null);
      // 3. in through the doors
      d.fov = 64; d.setShot(V(0.6, 1.62, 12.6), V(-0.2, 1.5, 4)); for (let i = 0; i < 6; i++) setTimeout(() => { if (d.active && !d.skipping) A.step(i < 5 ? 'wet' : 'tile', V(0, 0, 12 - i)); }, i * 560); await d.move({ path: [V(0.6, 1.62, 12.6), V(0.1, 1.66, 10.4), V(0, 1.62, 9.0)], look: [V(-0.2, 1.5, 4), V(0, 1.45, 0)], dur: 3.3, ez: 'sine' }); A.creak(V(0, 1.2, 8), 1.6, 0.12, 105); d.task(1.5, (k) => { P.front[0].rotation.y = 1.45 * k; P.front[1].rotation.y = -1.45 * k; }, 'sine'); await d.wait(0.5); this.wetLens = 0;
      await d.move({ path: [V(0, 1.62, 9.0), V(0, 1.64, 7.6), V(0, 1.62, 6.4)], look: [V(0, 1.45, 0), V(-1.6, 1.3, 1.5)], dur: 2.8, ez: 'sine' }); await d.task(0.4, (k) => { P.front[0].rotation.y = 1.45 * (1 - k); P.front[1].rotation.y = -1.45 * (1 - k); }, 'in'); A.slam(V(0, 1.2, 8)); A.unlock(V(0, 1.2, 8)); d.shake(0.7);
      // 4. nobody at the desk
      await d.move({ path: [V(0, 1.62, 6.4), V(-1.7, 1.6, 4.9)], look: [V(-1.6, 1.3, 1.5), V(-3.6, 1.1, 2.6)], dur: 2.6, ez: 'sine' }); d.sub('Hello?', 1.6); await d.wait(1.9); await d.move({ path: [V(-1.7, 1.6, 4.9), V(-0.4, 1.6, 4.2)], look: [V(-3.6, 1.1, 2.6), V(0, 1.3, -14)], dur: 2.2, ez: 'sine' }); d.task(3.4, (k) => { d.fov = 64 - 26 * k; }, 'sine'); await d.wait(1.1); A.cart(V(0, 0, -30), 0.5); d.sub('Something is squeaking, a long way down there.', 2.8); await d.wait(2.4); A.cart(V(0, 0, -30), 0); d.fov = 70;
      await d.move({ path: [V(-0.4, 1.6, 4.2), V(0, 1.62, 6.4)], look: [V(0, 1.3, -14), V(-1.4, 1.35, 1.6)], dur: 1.6 });
    }); car.lens.emissiveIntensity = 0; car.tail.emissiveIntensity = 0; P.front[0].rotation.y = P.front[1].rotation.y = 0; this.wetLens = 0; A.engine(false); A.stopLoop('engine', 0.2); film.fade.value = 0; g.ui.titlecard(null); this.startPose(); ply.torch.on = true; A.click(); L.snap(V(0, 1.6, 6.4)); this.say('There\'s a guest book on the desk.', 4000);
  }
  async keeperCutscene() {
    const g = this.g, D = g.director, A = g.audio, P = this.P, L = this.L, ai = this.ai, at = P.suitcase.root.position; this.here(0); L.beamK = 0.14; await D.play(async (d) => {
      const E = V(), lamp = { p: V(), i: 0, c: 0xffe6c4 }; A.unlock(at); A.creak(at, 1.1, 0.1, 160); await d.wait(1.5); A.phoneRing && A.click(at); await d.wait(0.5);
      // somewhere else in the building
      d.fov = 31; d.setShot(V(-0.5, 1.15, -13.6), V(0, 1.25, -25)); L.snap(d.pos); d.dof(10.6, 0.0007, 0.004); A.tension(0.4); await d.wait(1.0); A.unlock(V(0, 1, -25)); await d.wait(0.7); A.creak(V(0, 1.4, -25), 2.8, 0.2, 70); ai.model.root.visible = true; ai.state = 'cut'; ai.cutPush = true; ai.pos.set(0, 0, -26.7); ai.rot = 0; ai.speed = 0; ai.cartPos.set(0, 0, -25.76); ai.cartRot = 0; P.linen.collider.off = true;
      d.task(2.6, (k) => { P.linen.pivot.rotation.y = 1.9 * k; }, 'sine'); await d.wait(0.9); d.task(1.4, (k) => { L.cartLevel = 0.45 * k * (Math.random() < 0.25 ? 0.4 : 1); L.markShadows(); }); await d.wait(1.6);
      const roll = d.task(7.2, (k) => { const z = -26.7 + 4.4 * k; ai.walk += Math.abs(z - ai.pos.z); ai.speed = 0.62; ai.pos.z = z; ai.cartPos.z = z + 0.94; lamp.p.set(0.18, 1.62, z + 0.42); lamp.i = 0.16 * Math.min(1, k * 5); d.glow = lamp; }, 'linear'); await d.move({ path: [V(-0.5, 1.15, -13.6), V(-0.35, 1.2, -15.2)], look: [V(0, 1.25, -25), V(0, 1.5, -24)], dur: 4.4, ez: 'sine' });
      d.setShot(V(0.95, 0.5, -20.9), V(0, 1.75, -23.4)); d.fov = 50; d.dof(2.6, 0.004, 0.009); A.say('housekeeper', 'housekeeping.', { pos: V(0, 1.75, -23.2), gain: 1.1, ref: 4, rev: 0.7 }); d.sub('<span style="color:#d8a81c">"Housekeeping."</span>', 2.6); await roll; ai.speed = 0; ai.cutPush = false; await d.wait(0.5); A.gasp(V(0, 2, -22.4));
      // it stops. It leans out past the cart, a long way, to hear whether anybody is there
      const c = (ai.cutHead = { at: [0, 2.03, 0.08, 0, 0, 0], gape: 0 }), r1 = Math.atan2(0.95 - ai.pos.x, -20.9 - ai.pos.z), far = Math.hypot(0.95 - ai.pos.x, -20.9 - ai.pos.z) - 0.42, ez = (k) => k * k * (3 - 2 * k), seen = (k) => { ai.model.root.updateMatrixWorld(true); ai.model.ear.getWorldPosition(E); d.look.lerp(E, k); lamp.p.copy(E).lerp(d.pos, 0.4); lamp.p.y += 0.06; lamp.i = Math.min(0.16, 0.8 * lamp.p.distanceToSquared(E)); d.glow = lamp; };
      await d.task(0.8, (k) => { ai.rot = r1 * ez(k); seen(0.12); }, 'linear'); A.hit('creak', { gain: 0.6, rate: 0.5 });
      await d.task(2.6, (k) => { const e = ez(k); c.at = [0.16 * Math.sin(k * Math.PI), 2.03 - 1.3 * e * e, 0.08 + (far - 0.08) * e, -0.4 * Math.sin(k * Math.PI), 0.3 * e, 0.75 * e]; seen(0.25); d.fov = 50 - 6 * e; }, 'linear'); await d.task(0.9, (k) => { c.at[5] = 0.75 + 0.1 * Math.sin(k * 5); seen(0.3); }, 'linear'); d.glitch(0.5, 0.6); A.stinger(0.2); await d.task(0.5, () => seen(0.3), 'linear');
    }); L.beamK = 1; ai.cutHead = null; D.glow = null; P.linen.pivot.rotation.y = 1.9; ai.cutPush = false; L.cartLevel = 1; this.openLinen(true); ai.start([0, 0, -22.6]); ai.cartPos.set(0, 0, -21.66); A.tension(0.15); L.snap(g.gfx.camera.position); this.say('Read the notice on the back of your door.', 5600);
  }
  async drainCutscene() {
    const g = this.g, D = g.director, A = g.audio, P = this.P, L = this.L, ai = this.ai, W = this.M.water.uniforms; await D.play(async (d) => {
      d.fov = 50; d.setShot(V(-2.9, 1.5, -23.9), V(-2.15, 1.4, -25)); L.snap(d.pos); P.lever.rotation.x = -0.25; await d.wait(0.4); await d.task(0.6, (k) => { P.lever.rotation.x = -0.25 + 1.45 * k; }, 'in'); A.thud(V(-2.1, 1.3, -25), 0.9); A.metalHit(V(-2.1, 1.3, -25)); d.shake(0.9); await d.wait(0.7);
      d.fov = 56; d.setShot(V(6.4, 1.9, -19.6), V(12.4, -1.2, -24.6)); L.snap(d.pos); A.drain(V(13, -1, -24.5), 10); d.shake(1); d.task(9.6, (k) => { this.level(k * 0.999); W.stir.value = Math.min(1, k * 5) * (1 - k * 0.35); }, 'linear'); d.sub('It\'s going.', 2.2); await d.move({ path: [V(6.4, 1.9, -19.6), V(8.6, 2.5, -19.4), V(10.6, 2.2, -19.8)], look: [V(12.4, -1.2, -24.6), V(12.9, -2, -24.5)], dur: 5.4, ez: 'sine' });
      d.setShot(V(9.2, 0.5, -26.9), V(13, -2.3, -24.5)); d.move({ path: [V(9.2, 0.5, -26.9), V(10.2, -0.5, -26.2)], look: [V(13, -2.3, -24.5)], dur: 4.6, ez: 'sine' }); await d.wait(4.4); this.level(1); L.markShadows(); d.sub('A front door.', 2.4); await d.wait(1.6);
      // and she has heard all of it
      ai.state = 'cut'; ai.cutHunt = 0; ai.pos.set(2.6, 0, -22.5); ai.rot = PI / 2; ai.cartPos.set(0, 0, -23.8); ai.cartRot = 0.7; d.fov = 40; d.setShot(V(8.4, 1.3, -21.6), V(2.6, 1.8, -22.5)); d.dof(5.9, 0.003, 0.008); L.surge = 0.5; A.gasp(V(2.6, 2, -22.5)); await d.wait(1.2); ai.cutHunt = 1; A.scream(V(2.6, 2.1, -22.5), 0.6); A.stinger(0.4); d.glitch(0.8, 0.9); await d.wait(1.3); L.surge = 0;
    }); L.surge = 0; this.level(1); W.stir.value = 0; P.poolBlock.off = true; ai.cutHunt = 0; ai.free = true; ai.buildGrid(); ai.pos.set(2.9, 0, -28.9); ai.speed = 0; ai.set('search'); L.cartLevel = 1; L.markShadows(); g.reprobe(['pool']); A.tension(0.6); this.say('The pool is empty. She has left her cart, and she is in there with it. Walk down the steps. Quietly.', 6000);
  }
  async ending() {
    const g = this.g, D = g.director, A = g.audio, P = this.P, L = this.L, ai = this.ai, film = g.gfx.film.uniforms, H = P.sunk, key = L.key, Y = POOL.deep; this.running = false; if (this.focus) { this.leaveFocus(); this.leaveFocusSilently(); } if (this.stopRing) this.stopRing(); this.level(1); this.noiseUI(0);
    await D.play(async (d) => {
      d.fov = 58; d.setShot(V(12.7, Y + 1.5, -23.1), V(12.9, Y, -24.4)); L.snap(d.pos); A.jingle(H.pos, 0.5); A.unlock(H.pos); await d.wait(1.1); A.creak(H.pos, 3.2, 0.2, 70); key.color.setHex(0xffe6b8); key.angle = 1.1; key.position.set(12.95, Y - 0.6, -24.4); key.target.position.set(12.95, Y + 4, -24.3); H.light.material.color.setRGB(0.9, 0.78, 0.55); H.shaft.visible = true;
      d.task(3.4, (k) => { H.hinge.rotation.x = -1.95 * k; key.intensity = 13 * k; H.light.material.color.setRGB(0.9 + 0.9 * k, 0.78 + 0.75 * k, 0.55 + 0.5 * k); H.shaft.material.uniforms.k.value = k; }, 'sine'); await d.move({ path: [V(12.7, Y + 1.5, -23.1), V(11.5, Y + 1.7, -22.7)], look: [V(12.9, Y, -24.4)], dur: 3.4, ez: 'sine' }); d.sub('It opens downwards. There is a room under it.', 3); await d.wait(1.8);
      // she is on the steps
      ai.model.root.visible = true; ai.state = 'cut'; ai.cutHunt = 0; ai.pos.set(6.8, 0, -24.0); ai.rot = PI / 2; A.gasp(V(7, 0.6, -24)); L.poolLevel = 0.07; L.power = 0.22; key.angle = 0.7; key.position.set(12.4, Y + 0.3, -24.2); key.target.position.set(6.8, 0.2, -24); key.intensity = 7; d.fov = 44; d.setShot(V(12.2, Y + 1.5, -23.6), V(6.8, 0.4, -24)); await d.wait(1.0); ai.cutHunt = 1; A.scream(V(7, 0.8, -24), 0.7); A.stinger(0.4); d.task(1.7, (k) => { const x = 6.8 + 3.6 * k; ai.walk += Math.abs(x - ai.pos.x); ai.speed = 3; ai.pos.x = x; }, 'in'); await d.wait(1.35);
      // so you jump
      key.intensity = 0; d.fov = 72; d.setShot(V(12.7, Y + 1.6, -23.3), V(12.95, Y - 0.4, -24.4)); d.sub('Go.', 0.8); await d.move({ path: [V(12.7, Y + 1.6, -23.3), V(12.85, Y + 1.8, -23.9), V(12.95, Y + 0.12, -24.45)], look: [V(12.95, Y - 0.4, -24.4), V(12.95, Y - 6, -24.5)], dur: 0.95, ez: 'in', roll: 0.7 }); film.flash.value = 1; A.slam(H.pos); A.tension(0); key.intensity = 0; g.gfx.bloom.strength = 0.55; await d.wait(1.2);
      // the desk, one last time
      L.power = 1; ai.model.root.visible = false; this.drawBook(true); d.fov = 46; d.setShot(V(-3.6, 1.95, 3.35), V(-4.0, 1.12, 2.65)); L.snap(d.pos); A.ding(P.bell.position); d.task(1.6, (k) => { film.flash.value = 1 - k; }, 'out'); await d.move({ path: [V(-3.6, 1.95, 3.35), V(-3.92, 1.62, 2.98)], look: [V(-4.0, 1.12, 2.65), V(-3.98, 1.12, 2.62)], dur: 4.4, ez: 'sine' }); A.stinger(0.2); d.glitch(1, 0.9); film.fade.value = 1; await d.wait(0.5); g.ui.titlecard('LEVEL 3 COMPLETE', 'THANK YOU FOR STAYING'); await d.wait(3.4); g.ui.titlecard(null);
    }, { skippable: true }); film.flash.value = 0; film.fade.value = 1; key.intensity = 0; g.gfx.bloom.strength = 0.55; H.shaft.visible = false; H.hinge.rotation.x = 0; L.power = 1; ai.hide(); g.ui.titlecard(null); A.leaveMotel(); A.tension(0);
  }

  // ===================================================================== hints / objective
  stage() { const S = this.S; if (S.mKey === 'none') return 'key'; if (!S.mOpen) return 'room'; if (!S.mCase) return 'case'; if (S.mWheel === 'none') return 'wheel'; if (S.mStaff === 'none' && !S.mPump) return 'staff'; if (!S.mPump) return 'pump'; if (!S.mFit) return 'fit'; if (!S.mDrain) return this.read3(S.mV0, S.mV1, S.mV2).every((v, i) => v === this.targets[i]) ? 'lever' : 'valves'; return 'door'; }
  hint() {
    const R = ROOMS[this.room]; this.hintFrom({
      key: ['Hotels write everything down.', 'The guest book is open on the front desk. One guest has not checked out.', `You are in ${R.n}. Take that key from the rack behind the desk.`],
      room: ['You have a key with a number on it.', 'The rooms are down the corridor. Odd numbers on the left, even on the right.', `Unlock ${R.n}.`],
      case: ['Three dials, and a tag that says "in the order they wake".', 'Somebody at the front desk keeps a list of wake-up calls. Earliest first. Ignore the one that is crossed out.', `Use the last digit of each room number, in time order: ${this.combo.join(' ')}.`],
      wheel: ['The suitcase is open.', 'There is something wrapped in the towel.', 'Take the brass valve wheel out of the suitcase.'],
      staff: ['The pump room is staff only. She has the keys on her cart.', 'She lets go of the cart whenever she stops to knock. Follow her crouched, on the carpet. Or ring the front desk from a phone and she will go to answer it.', 'Dial 0 on the phone by your bed, wait for her to walk to the lobby, then crouch up to the cart and take the keys from its handle.'],
      pump: ['You have the staff keys.', 'The staff door is near the far end of the corridor, on the left.', 'Unlock the PUMP ROOM door opposite the pool.'],
      fit: ['One of the three valves is missing its wheel.', 'You have a valve wheel.', 'Fit the brass wheel to the middle valve on the back wall of the pump room.'],
      valves: ['Each gauge has to show the depth of its part of the pool.', 'The depths are painted on tiles along both long edges of the pool. Look at them and they go in your notes.', `Set the gauges to ${this.targets.join(', ')}.`],
      lever: ['All three gauges are right.', 'Something in the wall let go.', 'Pull the red lever on the right.'],
      door: ['There is a front door at the bottom of the pool.', 'Go down the steps at the shallow end. She is in there: crouch, tile is loud.', 'Walk down to the deep end, aim at the door in the floor and press E.'],
    });
  }
  objective() {
    const S = this.S, st = this.stage(), box = (b) => (b ? '☒' : '☐'); if (st === 'key') return 'Check in. Find out which room is yours.'; if (st === 'room') return `Find room ${ROOMS[this.room].n}.`; if (st === 'case' || st === 'wheel') return 'Open the suitcase on your bed.'; if (st === 'door') return 'CHECK OUT.<br>The door at the bottom of the pool.<br><b>C</b> — crouch. She can hear you.';
    return ['Drain the pool. <b>C</b> — crouch, she can hear you.', `${box(S.mStaff !== 'none' || S.mPump)} staff keys — on her cart`, `${box(S.mPump)} the pump room`, `${box(st === 'lever')} three gauges — match the pool's depths`].join('<br>');
  }
  inventoryList() { const S = this.S, out = [{ id: 'torch', name: 'torch [F]' }]; for (const [k, n] of [['mKey', `key ${ROOMS[this.room].n}`], ['mWheel', 'valve wheel'], ['mStaff', 'staff keys']]) if (S[k] === 'inv') out.push({ id: k, name: n }); return out.map((o) => ({ ...o, icon: this.g.ui.icon('l3' + o.id, this.models[o.id]) })); }

  // ===================================================================== co-op: whoever has the lowest id on this floor runs the Housekeeper
  netFields() { return { ...this.ai.broadcast(), nz: this.nz || null }; }
  applyPlayers(players, me) {
    const here = Object.entries(players || {}).filter(([, q]) => q && q.lvl === 3).map(([u]) => u).sort(); this.ai.sim = !here.length || here[0] === me; if (this.ai.sim) { this.heardSeq = this.heardSeq || {}; for (const [u, q] of Object.entries(players)) if (u !== me && q && q.nz && this.heardSeq[u] !== q.nz) { this.heardSeq[u] = q.nz; const [x, z, l] = q.nz.split('|').map(Number); this.ai.hear(x, z, l, 'other'); } } else { const q = players[here[0]]; if (q && q.hk) this.ai.apply(q.hk); }
  }

  // ===================================================================== per frame
  noiseUI(k) { if (!this.meter) return; const v = Math.round(k * 10); if (v !== this._nv) { this._nv = v; this.meter.style.setProperty('--n', v); } const h = this.ai.state, c = h === 'hunt' ? 'hunt' : h === 'listen' || h === 'look' || h === 'search' ? 'warn' : ''; if (c !== this._nc) { this._nc = c; this.meter.className = c; } }
  update(dt, t) {
    const g = this.g, P = this.P, L = this.L, A = g.audio, film = g.gfx.film.uniforms, ply = g.player; this.time += dt; if (this.updateTweens(dt)) L.markShadows(); if (!g.net.online) this.ai.sim = true; const live = this.running && !g.director.active && !this.inspecting && !this.dying; this.ai.update(dt, t, live || (this.running && !g.director.active && !this.dying && g.net.online));
    this.noise = Math.max(0, this.noise - dt * (this.noise > 6 ? 9 : 5)); this.noiseUI(this.ai.state === 'off' || !this.running ? 0 : Math.min(1, this.noise / LOUDEST)); this.meter && this.meter.classList.toggle('off', this.ai.state === 'off' || g.director.active);
    // her nearness is a pressure in the picture
    const near = this.ai.state === 'off' ? 0 : Math.max(0, 1 - (this.ai.near ?? 99) / 6), hunt = live && this.ai.hunting; this.glitchBase = Math.max(0, this.glitchBase - dt * 1.1); if (!g.director.active) { film.pulse.value += ((hunt ? 0.9 : near * 0.55) - film.pulse.value) * Math.min(1, dt * 5); film.glitch.value = Math.max(this.glitchBase, hunt ? 0.13 : near > 0.6 ? 0.05 : 0); }
    if (this.ringT > 0) { this.ringT -= dt; P.deskPhone.handset.rotation.z = Math.sin(t * 90) * 0.03 * (Math.sin(t * 1.5) > 0 ? 1 : 0); P.deskPhone.lamp.material.color.setRGB(Math.sin(t * 12) > 0 ? 4 : 0.1, 0.02, 0.02); if (this.ringT <= 0 && this.stopRing) { this.stopRing(); this.stopRing = null; } }
    const room = ROOMS[this.room]; if (room) room.phone.lamp.material.color.setRGB(this.S.mCase && Math.sin(t * 5) > 0 ? 4 : 0.12, 0.02, 0.02); for (const r of ROOMS) if (L.vis && L.vis.has(`r${r.n}`)) r.tv.uniforms.time.value = t;
    for (const d of P.suitcase.dials) if (d.userData.to !== undefined) { const e = Math.atan2(Math.sin(d.userData.to - d.rotation.x), Math.cos(d.userData.to - d.rotation.x)); d.rotation.x += e * Math.min(1, dt * 14); } for (const v of P.valves) { if (v.to !== undefined) v.needle.rotation.z += (v.to - v.needle.rotation.z) * Math.min(1, dt * 4) + (Math.random() - 0.5) * 0.004; if (v.spin !== undefined) v.wheel.rotation.z += (v.spin - v.wheel.rotation.z) * Math.min(1, dt * 7); }
    this.L.cartLevel = this.ai.state === 'off' ? 0 : this.L.cartLevel; if (this.running && live) { this.nextEvent -= dt; if (this.nextEvent <= 0) { this.nextEvent = 40 + Math.random() * 50; const r = Math.random(), q = ROOMS[Math.floor(Math.random() * 6)]; if (r < 0.35) A.knock(V(q.s * 1.6, 1.2, q.doorZ), 2); else if (r < 0.6) { L.surge = 0.7; setTimeout(() => { L.surge = 0; }, 900); } else if (r < 0.8) A.whisper(V(ply.pos.x + Math.sin(ply.yaw) * 2.4, 1.5, ply.pos.z + Math.cos(ply.yaw) * 2.4)); else A.thud(V(ply.pos.x, 3.4, ply.pos.z - 3), 0.4); } }
    if (this.focus && this.focus.kind !== 'peep') { this.inspectLight.position.copy(g.gfx.camera.position).add(V(0.12, 0.16, 0)); this.inspectLight.intensity += (0.55 - this.inspectLight.intensity) * Math.min(1, dt * 4); } else if (!this.inspecting) this.inspectLight.intensity = 0;
    if (this.focus && this.focus.kind === 'peep') { if (this.guest.root.visible) this.peer(dt); film.glitch.value = Math.max(film.glitch.value, 0.04); } if (P.sunk.shaft.visible) P.sunk.shaft.material.uniforms.t.value = t; this.updateCommon(dt, t); this.torchK = this.inspecting ? 0.012 : this.focus ? (this.focus.kind === 'peep' ? 0.0 : 0.09) : Math.max(0.06, Math.min(1, Math.pow((this.near2 = this.nearHit()) / 2.2, 2)));
  }
  nearHit() { return Math.min(this.nearDist ?? 9, this.wallDist()); }
}
