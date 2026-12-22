// LEVEL 2 — THE PARKING LOT
// Puzzle chain (seeded per run / per co-op room):
//  key fob on the ground → press R: one of the parked cars answers → ticket (time in) + tyre iron from the trunk
//  → break the padlock on the breaker cabinet → switch on circuits that add up to exactly the main's rating → power
//  → attendant's booth: jump starter → the dead car · pay station: work out the fee from the ticket and the rate board → exit pass
//  → gate reader. The gate is loud, the lamps die, and everything in the lot has heard you → drive.
// All of it while the Watchers stand there. See watchers.js for how they behave.
import * as THREE from 'three';
import { mulberry } from '../world/house.js';
import { flashlightModel } from '../world/props.js';
import { rbox, mesh, boxMesh, canvasMat } from '../gfx/builder.js';
import { Arcs } from '../gfx/arcs.js';
import { realOf } from '../gfx/lite.js';
import { POOL, GATE, CIRCUITS } from '../lot/lot.js';
import { weather } from '../lot/textures.js';
import { LevelBase } from './levelbase.js';
import { Watchers, STARE } from './watchers.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const pad = (n) => String(n).padStart(2, '0');
const ITEMS = {
  torch: { scale: 1.6, name: 'FLASHLIGHT', desc: '' },
  fob: { scale: 2.6, name: 'KEY FOB', desc: 'Your initials are scratched into the back. Press R and somewhere out there, your car will answer.' },
  ticket: { scale: 1.75, name: 'PARKING TICKET', desc: '' },
  iron: { scale: 0.6, name: 'TYRE IRON', desc: 'Cold, heavy, and rusted at one end. Good against padlocks. Useless against the other thing.' },
  jump: { scale: 0.85, name: 'JUMP STARTER', desc: 'Property of LOTWATCH. The charge light is green. Clamp it on under the hood of a car that won\'t start.' },
  pass: { scale: 2.6, name: 'EXIT PASS', desc: 'Still warm from the machine. One vehicle, one exit. On the back it says THEY HEAR THE GATE.' },
};
const DEFAULT_STATE = {
  fob: 'none', chirp: 0, carOpen: false, ticket: 'none', iron: 'none', padlock: false, lotPower: false,
  boothOpen: false, jump: 'none', carReady: false, pass: 'none', gateOpen: false, gone: false,
};
// where the Watchers stand: [x, z]. More of them once the lights are on, and closer once the gate is open.
const HOMES = {
  0: [[-1.5, -18.3], [-6.4, 1.0], [-17.6, -17], [17.8, -2.6], [-5.6, 15.4], [10.6, 16.6]],
  1: [[-1.5, -18.3], [-6.4, 1.0], [-17.6, -17], [17.8, -2.6], [-5.6, 15.4], [10.6, 16.6], [18.4, 9], [-18.4, 3.6], [4.4, -15.8]],
  2: [[3.4, 18.8], [-4.4, 2.6], [-6.2, -14.6], [18.6, 3.4], [-5.2, 17.6], [16.8, 18.0], [18.8, 11.5], [-9.8, 3.4], [2.6, -14.4], [8.6, 2.2], [17.2, -14.6]],
};
const GLANCES = [
  'The seats are covered in ticket stubs. All of them say 3:33.', 'A child\'s car seat. Buckled, with nobody in it. The buckle is warm.', 'The radio is on, very quietly. It is reading out number plates.',
  'The windows are fogged. From the inside.', 'The odometer has gone past the end and started again.', 'Someone has written DON\'T LOOK UP in the dust on the dash.',
  'A coat on the passenger seat. It is exactly your size.', 'Groceries on the back seat. Best before 12/96. Still cold.', 'The mirror has been taken out. All the mirrors have been taken out.',
  'The driver\'s seat is pushed all the way back. Whoever sat here was very tall.', 'There is a set of keys in the ignition. They break off when you look at them.', 'Every map in the glovebox is a map of this parking lot.', 'Two seconds is a long time, says a sticker on the bumper.',
];

export class Level2 extends LevelBase {
  constructor(game, W) {
    super(game, { scene: W.scene, items: { ...ITEMS }, defaults: DEFAULT_STATE, label: 'LEVEL 2 · THE PARKING LOT' });
    this.W = W; this.P = W.P; this.L = W.lights; this.fx = W.fx; this.M = W.M; this.HM = game.W.M;
    this.hasTorch = true;
    this.deaths = 0; this.wrong = 0; this.chirpT = 0; this.nextBolt = 14; this.nextEvent = 35; this.seenCount = 0;
    this.glitchBase = 0; this.beatT = 0;
    this.models = { torch: flashlightModel(this.HM), fob: this.fobModel(), ticket: this.paperModel(300, 440, 0.09), iron: this.ironModel(), jump: this.jumpModel(), pass: this.paperModel(300, 200, 0.1) };
    this.watchers = new Watchers(this); this.arcs = new Arcs(this.scene); this.nextArc = 3; this.arcT = 0;
    this.ring = document.getElementById('stare');
    this.build();
  }

  // ===================================================================== item models
  fobModel() {
    const g = new THREE.Group(), M = this.HM;
    g.add(mesh(rbox(0.036, 0.062, 0.014, 0.007, 4), M.plasticBlack)); g.add(mesh(rbox(0.018, 0.012, 0.004, 0.002, 2), M.plasticRed, 0, 0.014, 0.008)); g.add(mesh(rbox(0.018, 0.012, 0.004, 0.002, 2), new THREE.MeshStandardMaterial({ color: 0x5c5f63, roughness: 0.5 }), 0, -0.005, 0.008));
    g.add(mesh(new THREE.TorusGeometry(0.015, 0.0016, 8, 26), M.steel, 0, 0.042, 0)); g.add(mesh(rbox(0.018, 0.02, 0.002, 0.001, 1), M.brass, 0.012, 0.062, 0, 0, 0, -0.5)); g.add(mesh(new THREE.BoxGeometry(0.006, 0.036, 0.0018), M.brass, 0.026, 0.086, 0, 0, 0, -0.5));
    return g;
  }
  paperModel(w, h, size) {
    const m = canvasMat(w, h, (c) => { c.fillStyle = '#d9d2bb'; c.fillRect(0, 0, w, h); }, { rough: 0.9 }), g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(size, (size * h) / w, 0.0012), m)); g.userData.mat = m; return g;
  }
  ironModel() {
    const g = new THREE.Group(), r = 0.011, m = this.M.rust, s = this.HM.iron;
    g.add(mesh(new THREE.CylinderGeometry(r, r, 0.4, 12), s, 0, 0, 0)); g.add(mesh(new THREE.TorusGeometry(0.045, r, 10, 14, PI / 2), s, 0.045, 0.2, 0, 0, 0, PI / 2)); g.add(mesh(new THREE.CylinderGeometry(r, r, 0.06, 12), s, 0.075, 0.245, 0, 0, 0, PI / 2));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 6), m, 0.12, 0.245, 0, 0, 0, PI / 2)); g.add(mesh(rbox(0.026, 0.07, 0.007, 0.003, 1), m, 0, -0.225, 0, 0.12, 0, 0)); return g;
  }
  jumpModel() {
    const g = new THREE.Group(), M = this.HM, blk = M.plasticBlack;
    g.add(mesh(rbox(0.3, 0.2, 0.15, 0.022, 4), M.plasticRed)); g.add(mesh(rbox(0.31, 0.05, 0.155, 0.015, 2), blk, 0, -0.08, 0)); g.add(mesh(new THREE.TorusGeometry(0.06, 0.012, 10, 22, PI), blk, 0, 0.1, 0));
    const lab = canvasMat(256, 128, (c, w, h) => { c.fillStyle = '#c7a21c'; c.fillRect(0, 0, w, h); c.fillStyle = '#17130c'; c.font = 'bold 44px Impact, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.fillText('JUMP', w / 2, 56); c.fillText('STARTER', w / 2, 104); weather(c, w, h, 0.5, 4); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085), lab); p.position.set(-0.03, 0.02, 0.0765); g.add(p);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 3, 0.5) })); led.position.set(0.105, 0.05, 0.077); g.add(led);
    for (const [s, mat] of [[-1, blk], [1, M.plasticRed]]) { const c = new THREE.CatmullRomCurve3([V(s * 0.15, 0.02, 0), V(s * 0.2, 0.05, 0.05), V(s * 0.17, -0.06, 0.1), V(s * 0.09, -0.07, 0.11)]); g.add(mesh(new THREE.TubeGeometry(c, 20, 0.007, 8), mat)); g.add(mesh(rbox(0.07, 0.022, 0.018, 0.006, 2), mat, s * 0.06, -0.07, 0.115)); }
    return g;
  }

  // ===================================================================== things to touch
  build() {
    const P = this.P, S = () => this.S, A = this.g.audio;
    // items lying in the world
    this.wFob = this.models.fob.clone(); this.wFob.position.set(0.95, 0.013, 5.9); this.wFob.rotation.set(-PI / 2, 0, 0.7); this.scene.add(this.wFob);
    this.wJump = this.models.jump.clone(); this.wJump.position.copy(P.booth.jumpPos); this.wJump.rotation.y = PI + 0.35; this.scene.add(this.wJump);
    this.glint = this.fx.halo(V(0.95, 0.07, 5.9), new THREE.Color(0.9, 0.95, 1), 0.55);
    this.hit('fob', V(0.95, 0.08, 5.9), V(0.5, 0.3, 0.5), () => (S().fob === 'none' ? 'Pick up the key fob' : null), () => this.takeFob());
    this.hit('frontdoor', V(0, 1.1, 1.2), V(1.2, 2.3, 0.2), () => 'Try the front door', () => { A.rattle(P.arrive.pos); this.say('Locked. You walk around behind it. There is no behind it. Just a door, standing in the rain.'); });
    this.hit('note', V(-0.62, 1.5, 7.84), V(0.55, 0.72, 0.1), () => 'Read the note', () => this.read(V(-0.62, 1.5, 7.24), V(-0.62, 1.48, 7.85), 'NIGHT SHIFT RULES'));
    this.hit('rates', V(1.25, 1.55, 7.85), V(1.1, 1.35, 0.1), () => 'Read the rate board', () => { this.read(V(1.25, 1.55, 6.8), V(1.25, 1.53, 7.85), 'PARKING RATES'); this.rateNote(); });
    this.hit('pay', V(0, 1.1, 7.9), V(0.72, 1.7, 0.6), () => (S().pass !== 'none' ? 'Pay station' : 'Use the pay station'), () => this.usePay());
    this.hit('cabinet', V(-15, 1.5, -21.88), V(1.1, 1.2, 0.3), () => this.cabinetLabel(), () => this.useCabinet());
    this.hit('booth', V(7.42, 1.15, 17.42), V(0.95, 2.1, 0.14), () => (S().boothOpen ? null : 'Open the booth'), () => this.useBooth());
    this.hit('jump', V(7.45, 1.15, 19.25), V(0.5, 0.45, 0.5), () => (S().boothOpen && S().jump === 'none' ? 'Take the jump starter' : null), () => this.takeJump());
    this.hit('reader', V(9.0, 1.15, 20.12), V(0.4, 0.6, 0.35), () => (S().gateOpen ? null : S().pass === 'inv' ? 'Insert the exit pass' : 'Gate reader'), () => this.useReader());
    this.hit('gate', V(12, 1.4, 22), V(6, 2.8, 0.25), () => (S().gateOpen ? 'Walk out' : 'Push the gate'), () => { if (S().gateOpen) this.say('Out there it is just dark, and the dark is standing very still. Not on foot.'); else { A.rattle(V(12, 1.4, 22)); this.say('It rolls on a motor. It won\'t move without an exit pass.'); } });
    this.hit('window', V(0, 1.9, -21.95), V(13, 2.6, 0.2), () => 'Look in the window', () => this.say(Math.random() < 0.5 ? 'It\'s your front room. There is a price tag on the couch.' : 'The television shows this lot, from above. You are the white dot. You count the red ones.', 4200));
    this.hit('chained', V(9.9, 1.3, -21.95), V(2.6, 2.5, 0.2), () => 'Try the shop doors', () => { A.rattle(V(9.9, 1.2, -21.9)); this.say('Chained from the inside.'); });
    this.hit('dumpster', V(18.6, 0.9, -18.4), V(2.7, 1.3, 1.8), () => 'Look in the dumpster', () => this.say('Hundreds of torches. Every one of them still switched on, with flat batteries.'));
    this.hit('phone', V(18.4, 1.4, -21.7), V(0.6, 1.2, 0.5), () => (this.ringing ? 'Answer the payphone' : 'Pick up the payphone'), () => this.usePhone());
    for (const f of P.fences) { const L2 = f.c - f.a, x = f.ax === 'x'; this.hit('fence', V(x ? (f.a + f.c) / 2 : f.at, 1.6, x ? f.at : (f.a + f.c) / 2), V(x ? L2 : 0.16, 3.2, x ? 0.16 : L2), () => 'Climb the fence', () => this.electrocute(f)); }
    P.cars.forEach((car, i) => {
      const w = car.w * 2 + 0.16, mid = car.half * 2 - 2.3;
      this.hit(`car${i}`, V(0, 0.8, 0), V(w, 1.6, mid), () => this.cabinLabel(i), () => this.useCabin(i), car.group);
      if (!car.mine) return;
      this.hit(`hood${i}`, V(0, 0.65, car.half - 0.5), V(w, 1.2, 1.3), () => this.hoodLabel(i), () => this.useHood(i), car.group);
      this.hit(`trunk${i}`, V(0, 0.75, -car.half + 0.5), V(w, 1.4, 1.3), () => this.trunkLabel(i), () => this.useTrunk(i), car.group);
    });
    this.hit('stray', V(8.6, 0.8, -15.2), V(2.4, 1.6, 3.6), () => 'Look in the car', () => this.say('Both doors are open a crack. Whoever was driving left in a hurry, and got as far as the shopping cart.'), this.scene, 1.05);
  }

  // ===================================================================== seeded puzzle data
  setup(seed) {
    this.seed = seed;
    const r = mulberry((seed ^ 0x2b1d55) >>> 0), pick = (n) => Math.floor(r() * n), P = this.P;
    const mine = P.cars.map((c, i) => i).filter((i) => P.cars[i].mine); this.mineIdx = mine[pick(mine.length)]; this.car = P.cars[this.mineIdx];
    // breakers: distinct loads with exactly one combination that adds up to the rating
    for (;;) {
      const pool = Array.from({ length: 34 }, (_, i) => i + 7); this.amps = Array.from({ length: CIRCUITS }, () => pool.splice(pick(pool.length), 1)[0]);
      const sums = new Map(); for (let m = 1; m < 1 << CIRCUITS; m++) { let s = 0; for (let i = 0; i < CIRCUITS; i++) if (m & (1 << i)) s += this.amps[i]; sums.set(s, (sums.get(s) || []).concat(m)); }
      const bits = (m) => m.toString(2).split('1').length - 1, ok = [...sums].filter(([, l]) => l.length === 1 && bits(l[0]) === 4);
      if (ok.length) { const [s, l] = ok[pick(ok.length)]; this.target = s; this.solution = l[0]; break; }
    }
    this.maxAmps = this.amps.reduce((a, b) => a + b, 0);
    // the ticket and the fee
    this.inMin = 18 * 60 + 4 + pick(340); this.rate = { first: 3 + pick(4), add: 2 + pick(4), night: 4 + pick(6) };
    this.hours = Math.ceil((27 * 60 + 33 - this.inMin) / 60); this.fee = this.rate.first + (this.hours - 1) * this.rate.add + this.rate.night;
    this.inText = `${Math.floor(this.inMin / 60) - 12}:${pad(this.inMin % 60)} PM`;
    this.items.ticket = { ...ITEMS.ticket, desc: `TIME IN: ${this.inText}. You don't remember parking. You don't remember driving.` };
    this.drawPapers(); this.drawRates(); this.drawPanel(0); this.drawPay(); this.drawReader();
    this.wander = [0, 1, 2].map(() => HOMES[0].map(() => 0)); this.jitter = Array.from({ length: 12 }, () => [r() - 0.5, r() - 0.5]);
    this.phase = 0; this.placeWatchers();
    this.world();
  }
  // put the lot in the state S says it is in, with no animation (used at start and for late joiners)
  world() {
    const S = this.S, P = this.P, L = this.L;
    this.wFob.visible = this.glint.visible = S.fob === 'none'; this.wJump.visible = S.jump === 'none';
    P.panel.lock.visible = !S.padlock; P.panel.main.visible = S.padlock; P.panel.door.rotation.y = S.padlock ? -2.1 : 0; P.panel.main.rotation.x = S.lotPower ? -0.7 : 1.0;
    P.booth.pivot.rotation.y = S.boothOpen ? -1.6 : 0; P.gate.root.position.x = GATE.x0 - (S.gateOpen ? P.gate.w : 0);
    L.lamps.forEach((l, i) => { l.target = S.gateOpen ? (i === 0 ? 1 : 0) : S.lotPower || l.first ? 1 : 0; l.level = l.target; l.trip = 0; });
    this.neon(S.gateOpen ? 'dead' : S.lotPower ? 'full' : 'dead'); L.boothLevel = S.lotPower && !S.gateOpen ? 1 : 0; this.lit = S.lotPower;
    P.booth.tube.color.setRGB(...(L.boothLevel ? [2.2, 3, 3.6] : [0.02, 0.03, 0.04])); P.booth.led.material.color.setRGB(...(S.lotPower ? [0.2, 3, 0.4] : [0.13, 0.01, 0.01]));
    P.pSign.emissiveIntensity = S.lotPower ? 1.5 : 0.1; if (S.padlock) P.panel.sw.forEach((s, i) => { s.rotation.x = S.lotPower && this.solution & (1 << i) ? -0.5 : 0.5; });
    this.drawPay(); this.drawReader(); L.markShadows();
  }
  neon(k) { const P = this.P; P.neonMat.map = P.neonTex[k]; this.L.neonLevel = { dead: 0, half: 0.55, full: 1 }[k]; P.neonMat.color.setScalar({ dead: 0.5, half: 1.25, full: 1.55 }[k]); }
  // move a spot until it is in the dark and not inside anything
  clear(x, z, dark = true) {
    for (let k = 0; k < 14; k++) {
      let moved = false;
      if (dark) for (const l of this.L.lamps) { if (!l.target) continue; const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz), R = POOL + 0.9; if (d < R) { const q = R / Math.max(d, 0.01); x = l.x + dx * q; z = l.z + dz * q; moved = true; } }
      for (const b of this.W.ctx.colliders) {
        if (b.off) continue; const m = 0.5; if (x < b.x0 - m || x > b.x1 + m || z < b.z0 - m || z > b.z1 + m) continue;
        const e = [x - b.x0 + m, b.x1 + m - x, z - b.z0 + m, b.z1 + m - z], q = e.indexOf(Math.min(...e)); if (q === 0) x = b.x0 - m - 0.02; else if (q === 1) x = b.x1 + m + 0.02; else if (q === 2) z = b.z0 - m - 0.02; else z = b.z1 + m + 0.02; moved = true;
      }
      if (!moved) break;
    }
    return [Math.max(-20.2, Math.min(20.2, x)), Math.max(-21, Math.min(21.2, z))];
  }
  placeWatchers() {
    const homes = HOMES[this.phase].map(([x, z], i) => this.clear(x + this.jitter[i][0] * 1.4, z + this.jitter[i][1] * 1.2));
    if (this.phase === 2) { const c = this.car, d = c.dir; homes[1] = this.clear(c.x + d.x * (c.half + 2.6), c.z + d.z * (c.half + 2.6)); } // one of them has found your car
    this.watchers.place(homes);
  }

  // ===================================================================== printed things
  drawPapers() {
    const T = this.models.ticket.userData.mat, c = T.userData.ctx, w = 300, h = 440;
    c.fillStyle = '#ddd5bc'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a2018'; c.fillRect(0, 0, w, 62); c.fillStyle = '#e8e0c8'; c.textAlign = 'center'; c.font = 'bold 34px Impact, "Arial Narrow", sans-serif'; c.fillText('LOTWATCH PARKING', w / 2, 44);
    c.fillStyle = '#26221c'; c.font = '26px "Special Elite", "Courier New", serif'; c.fillText('TIME IN', w / 2, 118); c.font = 'bold 62px "VT323", "Courier New", monospace'; c.fillText(this.inText, w / 2, 178);
    c.font = '23px "Special Elite", serif'; c.fillText('DEC 16 1996', w / 2, 218); c.fillRect(24, 240, w - 48, 2); c.fillText('you must know what', w / 2, 282); c.fillText('you owe to leave', w / 2, 310);
    for (let i = 0; i < 46; i++) c.fillRect(34 + i * 5, 340, ((i * 7 + this.seed) % 3) + 1, 54); c.font = '18px monospace'; c.fillText(`No ${String(this.seed % 1000000).padStart(6, '0')}`, w / 2, 420); weather(c, w, h, 0.35, 5); T.userData.tex.needsUpdate = true;
    const Q = this.models.pass.userData.mat, q = Q.userData.ctx; q.fillStyle = '#d8dcd0'; q.fillRect(0, 0, 300, 200); q.fillStyle = '#1e5a34'; q.fillRect(0, 0, 300, 58); q.fillStyle = '#e8f0e4'; q.textAlign = 'center'; q.font = 'bold 42px Impact, sans-serif'; q.fillText('EXIT PASS', 150, 45);
    q.fillStyle = '#20241f'; q.font = '23px "Special Elite", serif'; q.fillText('1 VEHICLE · 1 EXIT', 150, 100); q.fillText('they hear the gate', 150, 134); for (let i = 0; i < 48; i++) q.fillRect(28 + i * 5, 152, ((i * 5 + this.seed) % 3) + 1, 34); Q.userData.tex.needsUpdate = true;
  }
  drawRates() {
    const m = this.P.rateBoard, c = m.userData.ctx, w = 512, h = 640, R = this.rate, row = (a, b, y) => { c.textAlign = 'left'; c.fillText(a, 34, y); c.textAlign = 'right'; c.fillText(b, w - 34, y); };
    c.fillStyle = '#d8d2bc'; c.fillRect(0, 0, w, h); c.fillStyle = '#12305e'; c.fillRect(0, 0, w, 104); c.fillStyle = '#eee8d4'; c.textAlign = 'center'; c.font = 'bold 62px Impact, "Arial Narrow", sans-serif'; c.fillText('PARKING RATES', w / 2, 75);
    c.fillStyle = '#23201a'; c.font = '34px "Special Elite", "Courier New", serif'; row('FIRST HOUR', `$${R.first}`, 172); row('EACH EXTRA HOUR', `$${R.add}`, 244); c.font = '24px "Special Elite", serif'; c.textAlign = 'left'; c.fillText('(or any part of an hour)', 34, 276);
    c.font = '34px "Special Elite", "Courier New", serif'; row('PARKED PAST', '', 344); row('MIDNIGHT, ADD', `$${R.night}`, 384); c.font = '24px "Special Elite", serif'; c.textAlign = 'left'; c.fillText('(once)', 34, 414);
    c.fillStyle = '#8a1a12'; c.fillRect(34, 444, w - 68, 3); c.font = '27px "Special Elite", serif'; c.textAlign = 'center'; c.fillText('It is always 3:33 AM.', w / 2, 492); c.fillText('Work out what you owe.', w / 2, 530); c.fillText('It knows if you guess.', w / 2, 568); weather(c, w, h, 0.45, 17); m.userData.tex.needsUpdate = true;
  }
  drawPanel(load) {
    const m = this.P.panel.label, c = m.userData.ctx, w = 1024; if (this._load === load && this._pt === this.target) return; this._load = load; this._pt = this.target;
    c.fillStyle = '#17191c'; c.fillRect(0, 0, w, w); c.strokeStyle = '#3a3e42'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, w - 28);
    // gauge
    const cx = 512, cy = 268, R = 196, ang = (f) => -PI / 2 + (-1.2 + 2.4 * f); c.fillStyle = '#d9d3bd'; c.beginPath(); c.arc(cx, cy, R + 26, PI, 0); c.lineTo(cx + R + 26, cy + 34); c.lineTo(cx - R - 26, cy + 34); c.fill();
    c.strokeStyle = '#1c1a16'; for (let i = 0; i <= 20; i++) { const a = ang(i / 20), l = i % 5 ? 14 : 28; c.lineWidth = i % 5 ? 3 : 6; c.beginPath(); c.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.lineTo(cx + Math.cos(a) * (R - l), cy + Math.sin(a) * (R - l)); c.stroke(); }
    const ta = ang(this.target / this.maxAmps); c.strokeStyle = '#c21a10'; c.lineWidth = 11; c.beginPath(); c.moveTo(cx + Math.cos(ta) * (R + 18), cy + Math.sin(ta) * (R + 18)); c.lineTo(cx + Math.cos(ta) * (R - 40), cy + Math.sin(ta) * (R - 40)); c.stroke();
    c.fillStyle = '#1c1a16'; c.textAlign = 'center'; c.font = 'bold 30px sans-serif'; c.fillText('AMPS', cx, cy + 22);
    c.font = 'bold 40px "Courier New", monospace'; c.fillStyle = '#ffb347'; c.fillText(`LOAD ${load} A`, 152, 110); c.fillStyle = '#e04a34'; c.fillText(`${this.target} A`, 868, 110); c.font = '26px sans-serif'; c.fillText('MAIN HOLDS AT', 868, 66);
    this.amps.forEach((a, i) => { const x = 102 + i * 136.5; c.fillStyle = '#d9d3bd'; c.fillRect(x - 50, 640, 100, 62); c.fillStyle = '#1a1814'; c.font = 'bold 46px "Special Elite", serif'; c.fillText(`${a}A`, x, 688); });
    c.fillStyle = '#c9c2a8'; c.font = '34px "Special Elite", serif'; c.fillText(`the load must be ${this.target} exactly`, 512, 776); c.font = '25px "Special Elite", serif'; c.fillStyle = '#8f8a78'; c.fillText('too much and the lights go out', 512, 820); m.userData.tex.needsUpdate = true;
    this.needleT = 1.2 - 2.4 * (load / this.maxAmps);
  }
  drawPay(msg) {
    const m = this.P.pay.screen, c = m.userData.ctx, on = this.S.lotPower && !this.S.gateOpen; c.fillStyle = on ? '#04140a' : '#030403'; c.fillRect(0, 0, 256, 128);
    if (on) { c.fillStyle = '#5dff8a'; c.textAlign = 'center'; c.font = '30px VT323, monospace'; const f = this.focus && this.focus.kind === 'pay' ? this.focus : null;
      const L = msg || (this.S.pass !== 'none' ? ['THANK YOU', 'IT HAS BEEN TAKEN'] : ['3:33 AM', 'WHAT DO YOU OWE?', f ? `$ ${f.entry || '_'}` : '$ _']); L.forEach((s, i) => { c.font = `${i === 2 ? 44 : 30}px VT323, monospace`; c.fillText(s, 128, 34 + i * 36 + (i === 2 ? 8 : 0)); }); }
    m.userData.tex.needsUpdate = true;
  }
  drawReader() {
    const m = this.P.gate.reader, c = m.userData.ctx, S = this.S; c.fillStyle = '#060806'; c.fillRect(0, 0, 128, 64);
    if (S.lotPower) { c.fillStyle = S.gateOpen ? '#5dff8a' : '#ff5a3c'; c.textAlign = 'center'; c.font = '26px VT323, monospace'; c.fillText(S.gateOpen ? 'GO' : 'INSERT', 64, 28); c.fillText(S.gateOpen ? 'NOW' : 'EXIT PASS', 64, 52); } m.userData.tex.needsUpdate = true;
  }
  drawTV(t) { // the showroom television: this lot from above, with you in it
    const c = this.P.storeTvCtx, w = 320, h = 240, X = (x) => 160 + x * 6.6, Y = (z) => 122 + z * 4.6; c.fillStyle = '#0a120c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4c6a52'; c.lineWidth = 2; c.strokeRect(X(-21), Y(-22), 42 * 6.6, 44 * 4.6);
    c.fillStyle = '#33503a'; for (const k of this.P.cars) c.fillRect(X(k.x) - 6, Y(k.z) - 10, 12, 20); c.fillStyle = '#d6b060'; for (const l of this.L.lamps) if (l.level > 0.5) { c.globalAlpha = 0.25; c.beginPath(); c.arc(X(l.x), Y(l.z), 26, 0, 7); c.fill(); c.globalAlpha = 1; }
    c.fillStyle = '#ff4030'; for (const q of this.watchers.list) c.fillRect(X(q.pos.x) - 3, Y(q.pos.z) - 3, 6, 6); const p = this.g.player.pos; if (Math.floor(t * 2) % 2) { c.fillStyle = '#ffffff'; c.fillRect(X(p.x) - 4, Y(p.z) - 4, 8, 8); }
    c.fillStyle = '#cfe8d2'; c.font = '22px VT323, monospace'; c.textAlign = 'left'; c.fillText('CAM 1  LOT', 14, 24); this.P.storeTvTex.needsUpdate = true;
  }

  // ===================================================================== using things
  // hours are counted for you: 9:40 PM to 3:33 AM is a rotten sum to do with something standing behind you
  rateNote() { const R = this.rate; this.ratesRead = true; this.note('rates', `Parking: <b>$${R.first}</b> first hour, <b>$${R.add}</b> each extra hour, <b>$${R.night}</b> if you stay past midnight.`); }
  save() { return { ...super.save(), rates: !!this.ratesRead }; }
  restore(d) { super.restore(d); this.ratesRead = !!d.rates; }
  read(pos, look, title) { this.enterFocus('read', pos, look); this.g.ui.focusPanel(title, '', 'E or Q — step back'); }
  async takeFob() {
    this.set('fob', 'inv'); this.g.audio.pickup(); await this.inspect('fob'); this.say('Press R to use the fob. Listen for the answer.', 4600);
  }
  key(code) { if (code === 'KeyR') { this.pressFob(); return true; } return false; }
  pressFob() {
    if (this.S.fob !== 'inv' || this.fobCool > 0) return; this.fobCool = 3.2; this.g.audio.click(); this.set('chirp', (this.S.chirp || 0) + 1);
  }
  isMine(i) { return i === this.mineIdx; }
  cabinLabel(i) {
    const S = this.S; if (!this.isMine(i) || S.fob === 'none') return 'Look in the car'; if (!S.carOpen) return 'Unlock the car';
    return S.gateOpen && S.carReady ? 'GET IN AND DRIVE' : S.carReady ? 'Get in' : 'Try the ignition';
  }
  async useCabin(i) {
    const S = this.S, A = this.g.audio, car = this.P.cars[i], at = V(car.x, 0.9, car.z);
    if (!this.isMine(i) || S.fob === 'none') {
      if (S.fob === 'inv' && !S.carOpen && car.mine) { A.rattle(at); this.say('The fob does nothing here. Not this one. Press R and listen.'); return; }
      A.burst({ pos: at, f: 2400, q: 3, d: 0.04, gain: 0.2 }); this.say(GLANCES[i % GLANCES.length], 4200); return;
    }
    if (!S.carOpen) { this.set('carOpen', true); A.unlock(at); A.creak(at, 0.7, 0.08, 150); this.set('ticket', 'inv'); await this.inspect('ticket'); this.say('A parking ticket on the dash. Now, will it start?', 3800); return; }
    if (S.gateOpen && S.carReady) { this.set('gone', true); return; }
    if (S.carReady) { this.say('It will start now. But the gate is shut, and a running engine is a very loud thing to be sitting in.'); return; }
    A.crank(at, false); this.triedCar = true; this.say('Click. Click. Nothing. The battery is dead. Everything here is on a dead battery.');
  }
  trunkLabel(i) { const S = this.S; return !this.isMine(i) || !S.carOpen ? (S.carOpen || S.fob === 'none' ? 'Look in the car' : 'Try the trunk') : S.iron === 'none' ? 'Open the trunk' : null; }
  async useTrunk(i) {
    const S = this.S, A = this.g.audio, car = this.P.cars[i], at = V(car.x - car.dir.x * car.half, 0.8, car.z - car.dir.z * car.half);
    if (!this.isMine(i) || !S.carOpen) { if (S.fob === 'none' || !this.isMine(i)) this.useCabin(i); else { A.rattle(at); this.say('Locked. Unlock the car first.'); } return; }
    if (S.iron !== 'none') return;
    this.set('iron', 'inv'); A.unlock(at); A.creak(at, 0.9, 0.12, 120); A.thud(at, 0.4); this.tween(0.9, (k) => { car.root.rotation.x = Math.sin(k * PI * 3) * 0.012 * (1 - k); }); await this.inspect('iron');
  }
  hoodLabel(i) { const S = this.S; return !this.isMine(i) || !S.carOpen ? 'Look in the car' : S.carReady ? null : S.jump === 'inv' ? 'Connect the jump starter' : 'Look under the hood'; }
  async useHood(i) {
    const S = this.S, A = this.g.audio, car = this.P.cars[i], at = V(car.x + car.dir.x * car.half, 0.9, car.z + car.dir.z * car.half);
    if (!this.isMine(i) || !S.carOpen) { this.useCabin(i); return; } if (S.carReady) return;
    if (S.jump !== 'inv') { A.creak(at, 0.8, 0.09, 110); this.say('The battery is dead. You need something to jump it with.'); return; }
    this.set('jump', 'used'); this.set('carReady', true); A.sparks(at); this.fx.burst(at, 60); A.click(at); this.L.car.position.copy(at); this.carFlash = 0.5;
    await this.wait(0.7); A.crank(at, true); this.tween(1.5, (k) => { car.root.rotation.z += Math.sin(k * 60) * 0.0008; car.lens.emissiveIntensity = 5 * k; }); await this.wait(1.6); A.burst({ pos: at, type: 'brown', f: 240, ft: 'lowpass', a: 0.1, d: 1.4, gain: 0.9 });
    this.tween(2.5, (k) => { car.lens.emissiveIntensity = 5 * (1 - k); }); this.say(S.pass === 'inv' ? 'It coughs, and it runs. Shut it off. Now the gate.' : 'It coughs, and it runs. Shut it off. Now you need a way through the gate.', 4600);
  }
  cabinetLabel() { const S = this.S; return S.lotPower ? null : !S.padlock ? (S.iron === 'inv' ? 'Break the padlock' : 'Breaker cabinet') : 'Reset the breakers'; }
  async useCabinet() {
    const S = this.S, A = this.g.audio, P = this.P.panel, at = P.pos;
    if (S.lotPower) return;
    if (!S.padlock) {
      if (S.iron !== 'inv') { A.rattle(at); this.triedPanel = true; this.say('LOT LIGHTING. Padlocked. You need something to break it with.'); return; }
      for (let i = 0; i < 2; i++) { A.metalHit(at); this.g.player.shake = 0.7; this.fx.burst(at.clone().add(V(0.42, -0.05, 0.2)), 22); await this.wait(0.42); }
      this.set('iron', 'used'); this.set('padlock', true); return;
    }
    this.enterFocus('breakers', V(-15, 1.52, -20.98), V(-14.93, 1.5, -21.95)); this.focus.on = this.breakerMem || 0; this.focus.sel = 0; this.renderFocus();
  }
  usePay() {
    const S = this.S, A = this.g.audio;
    if (!S.lotPower) { this.say('Dead. The whole lot is dead except for two lamps and that shop window.'); return; }
    if (S.pass !== 'none') { this.say('THANK YOU. IT HAS BEEN TAKEN. You check your pockets. You can\'t tell what is missing.'); return; }
    if (S.ticket === 'none') { A.keyError(this.P.pay.pos); this.say('It wants to know what you owe. You\'d need your ticket for that.'); return; }
    this.enterFocus('pay', V(0.66, 1.5, 6.42), V(0.3, 1.4, 7.9)); this.focus.entry = ''; this.renderFocus();
  }
  useBooth() {
    const S = this.S, A = this.g.audio, at = this.P.booth.doorPos;
    if (!S.lotPower) { A.rattle(at); this.say('An electric lock, with no electricity. There\'s a jump starter on the counter inside.'); return; }
    this.set('boothOpen', true); A.unlock(at); A.creak(at, 1.2, 0.1, 130);
  }
  async takeJump() { this.set('jump', 'inv'); await this.inspect('jump'); }
  async useReader() {
    const S = this.S, A = this.g.audio, at = this.P.gate.readerPos;
    if (!S.lotPower) { this.say('Dead. No power.'); return; }
    if (S.pass !== 'inv') { A.keyError(at); this.say('INSERT EXIT PASS. The pay station prints those.'); return; }
    if (!S.carReady) { this.say('The sign says the gate is LOUD. If the car won\'t start, that\'s the last thing you\'ll ever hear. Fix the car first.', 5200); return; }
    this.set('pass', 'used'); this.set('gateOpen', true); this.gateCutscene();
  }
  usePhone() {
    const A = this.g.audio, at = this.P.payphone;
    if (this.ringing) { this.ringing(); this.ringing = null; A.click(at); A.say('self', 'two seconds. that\'s all you get. then you run for the light.', { pos: at, gain: 1, ref: 1.6, rev: 0.15 }); this.say('Your own voice, a long way away: <i>"…two seconds. That\'s all you get. Then you run for the light."</i>', 6500); return; }
    A.click(at); this.say('No dial tone. Rain, and someone breathing in time with you.');
  }

  // ===================================================================== close-up puzzles
  renderFocus() {
    const f = this.focus, ui = this.g.ui; if (!f) return;
    if (f.kind === 'breakers') {
      let load = 0; this.amps.forEach((a, i) => { if (f.on & (1 << i)) load += a; }); f.load = load; this.drawPanel(load);
      ui.focusPanel('LOT LIGHTING', `<div class="ctl breakers">${this.amps.map((a, i) => `<span class="${i === f.sel ? 'sel' : ''}">${f.on & (1 << i) ? '▲' : '▽'}<br>${a}</span>`).join('')}</div><div class="ctl"><span>LOAD</span><span class="val">${load}</span></div><div class="ctl"><span>MUST BE</span><span class="val">${this.target}</span></div>`,
        'A / D — choose a breaker · W / S — flip it<br>E — throw the main · Q — step back');
    } else if (f.kind === 'pay') {
      this.drawPay(f.msg);
      ui.focusPanel('PAY STATION', `<div class="ctl"><span>YOUR TICKET</span><span>in at ${this.inText}</span></div>${this.ratesRead ? `<div class="note" style="text-align:left;line-height:1.5">${this.hours} hours, counting the part hour<br>first hour: $${this.rate.first}<br>${this.hours - 1} more at $${this.rate.add} each<br>past midnight: $${this.rate.night}</div>` : '<div class="note">The rates are on the board next to the shop door.</div>'}<div class="ctl"><span>YOU OWE</span><span class="val">$${f.entry || '_'}</span></div>`, '0–9 — type · BACKSPACE — delete<br>ENTER — pay · Q — step back');
    }
  }
  leaveFocus() { if (this.focus && this.focus.kind === 'breakers') this.breakerMem = this.focus.on; const pay = this.focus && this.focus.kind === 'pay'; super.leaveFocus(); if (pay) this.drawPay(); }
  focusKey(code) {
    const f = this.focus, A = this.g.audio; if (!f) return false;
    if (code === 'KeyQ' || code === 'Escape') { this.leaveFocus(); return true; }
    if (f.kind === 'read') { if (code === 'KeyE' || code === 'Enter' || code === 'Space') { this.leaveFocus(); return true; } return false; }
    if (f.kind === 'breakers') {
      if (code === 'KeyA' || code === 'ArrowLeft') f.sel = (f.sel + CIRCUITS - 1) % CIRCUITS;
      else if (code === 'KeyD' || code === 'ArrowRight') f.sel = (f.sel + 1) % CIRCUITS;
      else if (code === 'KeyW' || code === 'ArrowUp') { f.on |= 1 << f.sel; A.switchClick(this.P.panel.pos); }
      else if (code === 'KeyS' || code === 'ArrowDown') { f.on &= ~(1 << f.sel); A.switchClick(this.P.panel.pos); }
      else if (/^Digit[1-7]$/.test(code)) { f.sel = +code.slice(-1) - 1; f.on ^= 1 << f.sel; A.switchClick(this.P.panel.pos); }
      else if (code === 'KeyE' || code === 'Enter') { this.throwMain(); return true; } else return false;
      this.renderFocus(); return true;
    }
    if (f.kind === 'pay') {
      const at = this.P.pay.pos; f.msg = null;
      if (/^Digit\d$|^Numpad\d$/.test(code)) { const d = code.slice(-1); if (f.entry.length < 3) f.entry += d; A.keyBeep(at); this.pushButton(d); }
      else if (code === 'Backspace') { f.entry = f.entry.slice(0, -1); A.keyBeep(at); this.pushButton('✕'); }
      else if (code === 'Enter' || code === 'NumpadEnter' || code === 'KeyE') { this.pushButton('↵'); this.tryPay(); return true; } else return false;
      this.renderFocus(); return true;
    }
    return false;
  }
  pushButton(k) { const b = this.P.pay.buttons.find((x) => x.userData.key === k); if (!b) return; b.position.z = 0.249; setTimeout(() => { b.position.z = 0.255; }, 120); }
  async throwMain() {
    const f = this.focus, P = this.P.panel, A = this.g.audio; if (f.busy) return; f.busy = true;
    await this.tween(0.22, (k) => { P.main.rotation.x = 1.0 - 1.7 * k; }); A.thud(P.pos, 0.6);
    if (f.load !== this.target) this.note('main', `The main breaker holds at exactly <b>${this.target}</b>.`);
    if (f.load === this.target) { this.breakerMem = f.on; this.leaveFocusSilently(); this.set('lotPower', true); this.powerCutscene(); return; }
    await this.wait(0.35);
    if (f.load > this.target) { // over: everything that was still working goes dark for a while
      A.bang(P.pos); this.fx.burst(P.pos.clone().add(V(0, 0.1, 0.1)), 90); this.g.player.shake = 1.2; this.g.gfx.film.uniforms.flash.value = 0.5; this.tween(0.5, (k) => { this.g.gfx.film.uniforms.flash.value = 0.5 * (1 - k); });
      this.L.lamps.forEach((l) => { if (l.level > 0.3) A.lampThunk(V(l.x, 5, l.z), false); l.trip = 9; }); this.say(`${f.load} amps. Too much. The lamps go out.`, 3600); this.say2 = setTimeout(() => { if (!this.S.lotPower) this.say('Nothing is keeping them away from you now. Wait for the lamps to come back.', 4200); }, 3700);
    } else { A.click(P.pos); this.say(`${f.load} amps. Too little. The main won't hold.`, 3000); }
    this.tween(0.3, (k) => { P.main.rotation.x = -0.7 + 1.7 * k; }); f.busy = false;
  }
  async tryPay() {
    const f = this.focus, A = this.g.audio, at = this.P.pay.pos; if (!f.entry || f.busy) return;
    if (+f.entry === this.fee) {
      f.busy = true; f.msg = ['CORRECT', 'THANK YOU']; this.renderFocus(); A.keyOk(at); const card = this.P.pay.pass; card.visible = true; A.drawer(at, true); await this.tween(1.1, (k) => { card.position.z = 0.2 + 0.1 * k; }); await this.wait(0.4); card.visible = false;
      this.leaveFocusSilently(); this.set('pass', 'inv'); this.drawPay(); await this.inspect('pass'); return;
    }
    this.wrong++; A.keyError(at); f.msg = ['THAT IS NOT', 'WHAT YOU OWE']; f.entry = ''; this.renderFocus();
    this.L.lamps[0].trip = 5; A.lampThunk(V(1.35, 6, 10), false); this.say('Wrong. The lamp above you goes out.', 3200);
  }

  // ===================================================================== the world reacts (locally and in co-op)
  react(k, v, prev, local) {
    const P = this.P, A = this.g.audio, ui = this.g.ui, live = this.running;
    const note = (t) => { if (!local && live) ui.toast(t); };
    if (k === 'fob') { this.wFob.visible = this.glint.visible = v === 'none'; if (v === 'inv') note('Someone found the key fob. Press R.'); }
    else if (k === 'chirp') { if (live) this.chirp(); }
    else if (k === 'carOpen' && v) note('Someone found the car.');
    else if (k === 'ticket' && v === 'inv') note(`Got the parking ticket: in at ${this.inText}.`);
    else if (k === 'iron' && v === 'inv') note('Got the tyre iron.');
    else if (k === 'padlock' && v) { P.panel.lock.visible = false; P.panel.main.visible = true; A.creak(P.panel.pos, 1.0, 0.1, 140); this.tween(0.9, (q) => { P.panel.door.rotation.y = -2.1 * q; }); note('The breaker cabinet is open.'); }
    else if (k === 'lotPower' && v) { if (local) return; if (!live) { this.phase = Math.max(this.phase, 1); return; } this.powerOn(); note('The lot has power.'); }
    else if (k === 'boothOpen' && v) { this.tween(1.1, (q) => { P.booth.pivot.rotation.y = -1.6 * q; }).then(() => this.L.markShadows()); }
    else if (k === 'jump') { this.wJump.visible = v === 'none'; if (v === 'inv') note('Got the jump starter.'); }
    else if (k === 'carReady' && v) note('The car will start.');
    else if (k === 'pass' && v === 'inv') { this.drawPay(); note('Got the exit pass.'); }
    else if (k === 'gateOpen' && v) { if (!local && live) // (the gateway stays solid: you leave in the car or not at all)
      { this.gateWorld(); note('THE GATE IS OPEN. GET TO THE CAR.'); } }
    else if (k === 'gone' && v) this.g.onEscape(local);
  }
  // called for late joiners after the shared state has been applied
  catchUp() { this.phase = this.S.gateOpen ? 2 : this.S.lotPower ? 1 : 0; this.placeWatchers(); this.world(); }
  chirp() {
    const c = this.car; this.chirpT = 1.5; this.g.audio.chirp(V(c.x, 0.9, c.z)); this.L.car.position.set(c.x, 1.15, c.z); this.L.car.color.setHex(0xff9a28);
    if (!this.carHalos) this.carHalos = [0, 1].map(() => this.fx.halo(V(0, 0, 0), new THREE.Color(1, 0.55, 0.12), 2.6)); this.carHalos.forEach((h, i) => h.position.set(c.x + c.dir.x * (i ? 1 : -1) * c.half, 0.75, c.z + c.dir.z * (i ? 1 : -1) * c.half));
  }
  powerOn(quick = true) {
    const P = this.P, L = this.L; this.lit = true; L.lamps.forEach((l, i) => { l.trip = 0; if (quick) L.lampOn(i, true); });
    this.neon('full'); L.boothLevel = 1; P.booth.tube.color.setRGB(2.2, 3, 3.6); P.booth.led.material.color.setRGB(0.2, 3, 0.4); P.pSign.emissiveIntensity = 1.5; this.drawPay(); this.drawReader(); this.phase = 1; if (quick) { this.g.audio.powerOn(); L.lamps.forEach((l) => (l.target = 1)); this.placeWatchers(); this.g.reprobe(); }
  }
  gateWorld() { // no cutscene: what the other players see
    const P = this.P, A = this.g.audio; A.gateMotor(P.gate.beaconPos, 6); this.beacon = true; this.drawReader();
    this.tween(6, (k) => { P.gate.root.position.x = GATE.x0 - P.gate.w * k; this.L.markShadows(); }, (k) => k); this.killLamps(); this.phase = 2; this.L.lamps.forEach((l, i) => { if (i) l.target = 0; }); this.placeWatchers();
  }
  killLamps() { const L = this.L, A = this.g.audio; for (const i of [5, 4, 3, 2, 1]) if (L.lamps[i].target) { L.lampOn(i, false); A.lampThunk(V(L.lamps[i].x, 6, L.lamps[i].z), false); } this.neon('half'); L.boothLevel = 0; this.P.booth.tube.color.setRGB(0.02, 0.03, 0.04); this.drawPay(); this.g.reprobe(); }

  // ===================================================================== the Watchers
  onSeen() {
    this.seenCount++; const s = this.seenCount;
    if (s === 1) this.say('Someone is standing there. They aren\'t moving.', 3400); else if (s === 2) this.say('Another one. Don\'t look at them for long.', 3200);
  }
  onWoken(w, why) {
    const A = this.g.audio, at = V(w.pos.x, 2.1, w.pos.z); this.g.player.shake = 1.1; this.glitchBase = 0.8; A.scream(at, 0.55); A.stinger(0.3); A.tension(1); this.woke = (this.woke || 0) + 1;
    this.say(why === 'touch' ? 'Too close. RUN.' : this.woke < 3 ? 'It saw you looking. RUN — get under a lamp!' : 'RUN.', 2600); if (this.focus && this.focus.kind === 'read') this.leaveFocus();
  }
  danger() { const h = this.watchers.hunting; return h ? (h.state === 'held' ? 0.6 : 1) : Math.min(0.5, this.watchers.stare || 0); }
  onHeld(w) { this.g.audio.whisper(V(w.pos.x, 2, w.pos.z)); if (!this.toldHeld) { this.toldHeld = true; this.say('It stops at the edge of the light. Stay here. Don\'t move.', 3400); } }
  onGaveUp(w) { const at = V(w.pos.x, 1.5, w.pos.z); this.g.audio.poof(at); this.g.audio.whisper(at); this.g.audio.tension(0.15); if (!this.toldGone) { this.toldGone = true; this.say('Gone. Back to where it was standing, probably.', 3000); } }
  async die(w) {
    if (this.g.cheat.god) return;
    if (this.dying) return; this.dying = true; this.deaths++;
    const g = this.g, A = g.audio, D = g.director, ply = g.player, W = this.watchers, film = g.gfx.film.uniforms; if (this.focus) this.leaveFocusSilently(); this.breakerMem = 0;
    await D.play(async (d) => {
      const eye = V(ply.pos.x, 1.6, ply.pos.z), yaw = Math.atan2(w.pos.x - eye.x, w.pos.z - eye.z), dir = V(Math.sin(yaw), 0, Math.cos(yaw)); d.fov = 70; g.ui.vhs('on');
      w.state = 'cut'; w.wake = 1; w.dis = 0; w.rot = yaw + PI; const put = (k) => { w.pos.set(eye.x + dir.x * k, 0, eye.z + dir.z * k); }; put(2.1); g.ui.subtitle(null);
      const head = V(0, 0, 0), key = this.L.key, face = () => w.model.head.getWorldPosition(head).add(V(0, -0.02, 0)); W.draw(w, this.time); w.model.root.updateMatrixWorld(true); d.setShot(eye, face());
      key.color.setHex(0xe8f0ff); key.position.copy(eye).add(V(0.1, -0.45, 0)); A.scream(null, 0.8); A.stinger(0.5); d.shake(3);
      d.task(1.0, (k) => { film.glitch.value = 0.25 + 0.75 * k * k; }, 'linear');
      await d.task(0.95, (k) => { // it is already here; the rest is just how long you get to look at it
        put(2.1 - 0.84 * Math.min(1, k * 1.6)); face(); key.target.position.copy(head); key.intensity = Math.sin(k * 60) > -0.4 ? 4.5 : 0.4; key.shadow.needsUpdate = true;
        d.look.copy(head); d.pos.copy(eye).add(V(Math.sin(k * 71) * 0.02, 0.22 * k + Math.cos(k * 63) * 0.02, 0)); d.fov = 66 - 24 * k;
      }, 'out');
      film.fade.value = 1; film.glitch.value = 0; key.intensity = 0; key.color.setHex(0xffe9c4); A.thud(null, 1); A.tension(0); A.stareLevel(0); if (g.gfx.renderLite) g.gfx._ov = null;
      await d.wait(0.5); g.ui.titlecard('IT SAW YOU', this.deaths > 1 ? `${this.deaths} TIMES NOW` : 'TWO SECONDS. NO MORE.'); A.heartbeat(3); await d.wait(2.7); g.ui.titlecard(null);
      this.respawn(); d.fov = 72; d.setShot(V(ply.pos.x, 1.62, ply.pos.z), V(ply.pos.x, 1.5, ply.pos.z + 3)); await d.wait(0.5); await d.fade(0, 1.0);
    }, { skippable: false, letterbox: false });
    film.fade.value = 0; this.dying = false; this.say(this.deaths === 1 ? 'You are back under the lamp. Everything you did is still done. So are they.' : 'Back under the lamp.', 4200);
  }
  // The fence is live, and it is not a warning shot.
  async electrocute(f) {
    if (this.g.cheat.god) { this.g.audio.arcSnap(this.g.player.pos); this.say('That would have killed you.', 2200); return; }
    if (this.dying) return; this.dying = true; this.deaths++; this.fried = (this.fried || 0) + 1;
    const g = this.g, A = g.audio, D = g.director, ply = g.player, L = this.L, film = g.gfx.film.uniforms, x = f.ax === 'x', arcs = this.arcs;
    const n = x ? V(0, 0, f.n) : V(f.n, 0, 0), along = x ? V(1, 0, 0) : V(0, 0, 1), base = V(x ? ply.pos.x : f.at, 0, x ? f.at : ply.pos.z), at = (y, s = 0) => base.clone().addScaledVector(along, s).setY(y); this.arcFlash = 0;
    await D.play(async (d) => {
      const near = base.clone().addScaledVector(n, 0.62).setY(1.62), up = near.clone().setY(2.18).addScaledVector(n, -0.12); d.fov = 72; g.ui.vhs('on'); ply.torch.on = false;
      A.rattle(at(1.4)); await d.move({ path: [d.pos.clone(), near], look: [d.look.clone(), at(2.4)], dur: 0.45, ez: 'out' });
      // one hand over the other
      A.rattle(at(1.8)); await d.move({ path: [near, near.clone().setY(1.9), up], look: [at(2.4), at(2.55)], dur: 0.85, roll: 0.05 });
      // contact
      film.flashTint.value.set(0.7, 0.85, 1.0); A.zap(at(1.9), 1.7, 0.9); A.scream(null, 0.35); A.bang(at(2)); L.lamps.forEach((l) => (l.flick = 1.1)); d.shake(4); const eye = d.pos.clone();
      d.task(1.55, (k) => { film.glitch.value = 0.55 + Math.random() * 0.45; film.flash.value = Math.random() < 0.22 ? 0.2 + Math.random() * 0.4 : 0; }, 'linear');
      await d.task(1.55, (k) => {
        const q = Math.floor(k * 46); if (q !== this._zq) { this._zq = q; for (let i = 0; i < 5; i++) arcs.strike(at(1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.6).addScaledVector(n, 0.05), i ? at(1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.8).addScaledVector(n, 0.05) : eye.clone().addScaledVector(n, -0.22).add(V((Math.random() - 0.5) * 0.4, -0.25 + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)), 0.11, 0.013 + Math.random() * 0.012, 0.2); if (q % 6 === 0) this.fx.burst(at(2.2 + Math.random() * 0.7, (Math.random() - 0.5) * 2), 9); }
        L.key.color.setHex(0x8fb4ff); L.key.position.copy(eye).addScaledVector(n, 0.5).setY(2.6); L.key.target.position.copy(at(1.3)); L.key.intensity = 30 + Math.random() * 130;
        d.pos.copy(eye).add(V((Math.random() - 0.5) * 0.07, (Math.random() - 0.5) * 0.07, (Math.random() - 0.5) * 0.07)); d.roll = 0.05 + (Math.random() - 0.5) * 0.16; d.fov = 72 - 14 * k + (Math.random() - 0.5) * 5;
      }, 'linear');
      // thrown off it, on to your back
      L.key.intensity = 0; L.key.color.setHex(0xffe9c4); film.flash.value = 0.9; film.glitch.value = 0.3; A.thud(null, 0.9); const p0 = d.pos.clone(), l0 = d.look.clone(), fall = base.clone().addScaledVector(n, 2.1).setY(0.22), sky = base.clone().addScaledVector(n, 0.9).setY(4.5);
      d.task(0.5, (k) => { film.flash.value = 0.9 * (1 - k); }, 'out'); await d.task(0.62, (k) => { d.pos.lerpVectors(p0, fall, k); d.pos.y = p0.y + (fall.y - p0.y) * k * k + Math.sin(k * PI) * 0.12; d.look.lerpVectors(l0, sky, k); d.roll = 0.05 + 0.32 * k; }, 'linear'); A.thud(null, 0.7); d.shake(1.4); film.glitch.value = 0.1;
      for (let i = 0; i < 4; i++) { arcs.strike(at(1 + Math.random() * 2, -1), at(1 + Math.random() * 2, 1), 0.16, 0.014); A.arcSnap(at(2)); await d.wait(0.3); }
      A.heartbeat(1); await d.fade(1, 0.9); g.ui.titlecard('ELECTROCUTED', this.fried > 1 ? 'THE FENCE IS STILL ON' : 'THE FENCE IS ON ITS OWN CIRCUIT'); await d.wait(2.6); g.ui.titlecard(null);
      this.respawn(); d.fov = 72; d.setShot(V(ply.pos.x, 1.62, ply.pos.z), V(ply.pos.x, 1.5, ply.pos.z + 3)); await d.wait(0.4); await d.fade(0, 1.0);
    }, { skippable: false, letterbox: false });
    film.fade.value = 0; film.flash.value = 0; film.flashTint.value.set(1, 0.98, 0.95); ply.torch.on = true; this.dying = false; this.say(this.fried === 1 ? 'You can still taste metal. The fence is not a way out.' : 'Still not a way out.', 4000);
  }
  respawn() {
    const p = this.g.player; p.pos.set(0.95, 0, 6.55); p.vel.set(0, 0, 0); p.setView(PI, -0.05); this.L.lamps.forEach((l) => (l.trip = 0)); this.L.lamps[0].level = 1; this.watchers.reset(); this.watchers.list.forEach((w) => (w.cool = 4));
  }

  // ===================================================================== lightning
  strike(near = 0.6, delay = 0.9) { this.L.bolt = 1; this.g.audio.thunder(delay, near); }

  // ===================================================================== cutscenes
  startPose() { const p = this.g.player; p.pos.set(0, 0, 3.3); p.vel.set(0, 0, 0); p.setView(PI, -0.04); p.torch.on = true; p.torch.yaw = PI; }
  async intro() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, AR = this.P.arrive, film = g.gfx.film.uniforms, ply = g.player; this.startPose(); ply.torch.on = false; film.fade.value = 1; g.ui.vhs('on');
    await D.play(async (d) => {
      // 1. the lot from above
      d.fov = 58; d.setShot(V(17.5, 11.5, 19), V(-3, 0, -6)); A.creak(null, 3, 0.05, 60); d.fade(0, 2.4);
      setTimeout(() => { if (d.active) this.strike(0.5, 1.4); }, 3400);
      const sweep = d.move({ path: [V(17.5, 11.5, 19), V(9, 8.6, 17), V(1.5, 5.2, 15.5)], look: [V(-3, 0, -6), V(-3, 0.8, -12), V(-1.0, 2.0, -20)], dur: 10, ez: 'sine' });
      await d.wait(2.2); g.ui.titlecard('THE PARKING LOT', 'LEVEL TWO'); await d.wait(4.4); g.ui.titlecard(null); await sweep;
      // 2. a front door, standing on its own
      d.fov = 48; d.setShot(V(2.3, 0.34, 5.0), V(0, 1.05, 1.2)); d.dof(4.4, 0.0025, 0.007);
      L.key.position.set(0, 1.35, 0.55); L.key.target.position.set(0, 0.6, 6); L.key.angle = 0.72; L.key.shadow.needsUpdate = true;
      const slide = d.move({ path: [V(2.3, 0.34, 5.0), V(1.5, 0.42, 4.7)], look: [V(0, 1.05, 1.2)], dur: 5.4, ez: 'sine' });
      await d.wait(1.0); A.unlock(AR.pos); await d.wait(0.5); AR.light.visible = true; A.creak(AR.pos, 2.8, 0.16, 85);
      d.task(2.8, (k) => { AR.pivot.rotation.y = -1.75 * k; L.key.intensity = 24 * k; L.key.shadow.needsUpdate = true; }, 'sine'); await slide; d.dof(null);
      // 3. through it
      d.fov = 66; d.setShot(V(0, 1.6, 1.5), V(0, 1.35, 9)); d.sub('It was supposed to be outside.', 3.2);
      for (let i = 0; i < 4; i++) setTimeout(() => { if (d.active && !d.skipping) A.step('wet', V(0, 0, 1.6 + i * 0.5)); }, i * 620);
      await d.move({ path: [V(0, 1.6, 1.5), V(0.06, 1.66, 2.2), V(0, 1.62, 3.3)], look: [V(0, 1.35, 9), V(0.6, 1.5, 9)], dur: 3.0, ez: 'sine' });
      // the door shuts behind
      await d.move({ path: [V(0, 1.62, 3.3)], look: [V(0.6, 1.5, 9), V(5.5, 1.5, 4.0), V(0.1, 1.2, 1.2)], dur: 1.3 });
      await d.task(0.26, (k) => { AR.pivot.rotation.y = -1.75 * (1 - k); L.key.intensity = 24 * (1 - k); }, 'in'); A.slam(AR.pos); d.shake(0.9); AR.light.visible = false; L.key.intensity = 0; await d.wait(1.1);
      // 4. company
      await d.move({ path: [V(0, 1.62, 3.3)], look: [V(0.1, 1.2, 1.2), V(-6.2, 1.6, 1.2)], dur: 1.7 }); await d.wait(0.5);
      this.strike(0.9, 0.5); A.stinger(0.16); d.glitch(0.5, 0.5); await d.wait(0.9); d.sub('Someone is out there.', 2.4); d.task(3.2, (k) => { d.fov = 66 - 26 * k; }, 'sine'); await d.wait(1.7);
      L.bolt = 0.9; await d.wait(1.2); d.sub('They\'re not moving.', 2.4); await d.wait(1.6); A.whisper(V(-1, 1.6, 4.5));
      d.fov = 72; await d.move({ path: [V(0, 1.62, 3.3)], look: [V(-6.2, 1.6, 1.2), V(0, 1.45, 8)], dur: 1.1 });
    });
    AR.pivot.rotation.y = 0; AR.light.visible = false; L.key.intensity = 0; film.fade.value = 0; g.ui.titlecard(null); this.startPose(); ply.torch.on = true; A.click(); this.watchers.reset();
    this.say('Two lamps are still lit. Something is lying on the ground.', 4200);
  }

  async powerCutscene() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, P = this.P, fx = this.fx, W = this.watchers;
    await D.play(async (d) => {
      const at = P.panel.pos; d.fov = 54; d.setShot(V(-14.2, 1.62, -20.7), V(-15, 1.42, -21.95)); d.dof(1.35, 0.006, 0.011); P.panel.main.rotation.x = 1.0; await d.wait(0.35);
      await d.task(0.3, (k) => { P.panel.main.rotation.x = 1.0 - 1.7 * k; }, 'in'); A.thud(at, 0.9); fx.burst(at.clone().add(V(0, -0.2, 0.15)), 70); A.sparks(at); d.shake(0.9); d.flash(0.4, 0.4); A.powerOn(); await d.wait(0.9); d.dof(null);
      // the lamps come back, one at a time
      this.powerOn(false); L.boothLevel = 0; this.neon('dead'); d.fov = 60; d.setShot(V(18.6, 8.6, -19.2), V(-3, 0.5, 5)); d.move({ path: [V(18.6, 8.6, -19.2), V(15.6, 7.2, -18.6)], look: [V(-3, 0.5, 5), V(-1, 0.5, 5)], dur: 6.2, ez: 'sine' }); await d.wait(0.7);
      const w = W.list[5], l5 = L.lamps[5]; w.state = 'cut'; w.pos.set(l5.x, 0, l5.z + 0.2); w.dis = 0; w.wake = 0; w.rot = PI;
      for (const i of [2, 3, 4]) { const l = L.lamps[i]; L.lampOn(i, true); A.lampThunk(V(l.x, 6, l.z)); d.shake(0.25); await d.wait(0.95); }
      this.neon('half'); A.burst({ pos: P.neonPos, f: 3000, d: 0.3, gain: 0.4 }); await d.wait(0.5); this.neon('full'); L.boothLevel = 1; await d.wait(1.1);
      // one of them was standing under the last lamp
      d.fov = 50; d.setShot(V(10.6, 1.25, 4.4), V(10.8, 1.7, 10)); d.dof(5.6, 0.002, 0.006); await d.move({ path: [V(10.6, 1.25, 4.4), V(10.65, 1.3, 5.0)], look: [V(10.8, 1.7, 10)], dur: 1.7, ez: 'sine' });
      L.lampOn(5, true); L.lamps[5].flick = 0.3; A.lampThunk(V(l5.x, 6, l5.z)); await d.wait(0.35); A.scream(V(l5.x, 2, l5.z), 0.35); d.glitch(0.7, 1.0);
      d.task(0.35, (k) => { w.wake = k; }); await d.task(1.3, (k) => { w.dis = Math.max(0, (k - 0.15) / 0.85); }, 'linear'); await d.wait(0.5); d.sub('They can\'t stand in the light.', 2.6); await d.wait(2.4);
    });
    L.lamps.forEach((l) => { l.target = 1; }); this.phase = 1; this.placeWatchers(); this.world(); g.reprobe(); this.say('The booth and the pay station have power now. So does the gate.', 4600);
  }

  async gateCutscene() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, P = this.P, G = P.gate, ply = g.player; this.beacon = true;
    await D.play(async (d) => {
      d.fov = 46; d.setShot(V(8.75, 1.5, 19.3), V(9.0, 1.2, 20.12)); d.dof(0.85, 0.008, 0.012); A.keyOk(G.readerPos); this.drawReader(); await d.wait(1.1); d.dof(null);
      d.fov = 60; d.setShot(V(14.6, 0.7, 17.4), V(11.5, 1.6, 22)); A.gateMotor(G.beaconPos, 6); d.shake(0.8);
      d.task(6, (k) => { G.root.position.x = GATE.x0 - G.w * k; L.markShadows(); }, 'linear'); d.move({ path: [V(14.6, 0.7, 17.4), V(13.6, 1.0, 16.6)], look: [V(11.5, 1.6, 22), V(11.5, 1.6, 23)], dur: 3.4, ez: 'sine' }); await d.wait(3.0);
      // the lights go, one by one, towards you
      this.phase = 2; L.lamps.forEach((l, i) => { if (i) l.target = l.target ? 1 : 0; });
      d.fov = 62; d.setShot(V(12.2, 3.4, 20.6), V(-2, 0.6, -6)); d.sub('Everything in the lot has heard that.', 3.2);
      for (const i of [1, 3, 4, 2, 5]) { const l = L.lamps[i]; L.lampOn(i, false); A.lampThunk(V(l.x, 6, l.z), false); d.shake(0.4); await d.wait(0.62); }
      this.neon('half'); L.boothLevel = 0; P.booth.tube.color.setRGB(0.02, 0.03, 0.04); this.placeWatchers(); this.watchers.update(0, this.time, false); await d.wait(0.8);
      this.strike(1, 0.35); A.stinger(0.4); d.glitch(0.9, 0.9); await d.wait(0.8); L.bolt = 1; await d.wait(1.0); d.sub('They\'re closer.', 1.8); await d.wait(1.2);
    });
    G.root.position.x = GATE.x0 - G.w; this.phase = 2; L.lamps.forEach((l, i) => { l.target = i ? 0 : 1; }); this.placeWatchers(); this.watchers.list.forEach((w) => (w.cool = 3)); this.neon('half'); this.drawPay(); L.markShadows(); g.reprobe(); A.tension(0.7);
    void ply; this.say('GET TO THE CAR. Keep your eyes down.', 5000);
  }

  // the view from the driver's seat: hood, dash, wheel, wipers, mirror
  cockpit() {
    const g = new THREE.Group(), M = this.HM, paint = this.car.root.children.map((c) => c.material).map(realOf).find((m) => Object.values(this.M.cars).includes(m)) || this.M.cars.silver;
    const blk = M.plasticBlack; g.add(mesh(rbox(1.52, 0.08, 1.25, 0.035, 4), paint, 0, 0.83, 1.62, 0.07, 0, 0)); g.add(mesh(rbox(0.5, 0.05, 1.15, 0.02, 3), paint, 0, 0.875, 1.6, 0.07, 0, 0));
    g.add(mesh(rbox(1.7, 0.26, 0.5, 0.06, 4), blk, 0, 0.82, 0.78)); g.add(mesh(rbox(0.46, 0.13, 0.26, 0.05, 4), blk, 0.36, 0.95, 0.66));
    const dial = canvasMat(256, 96, (c, w, h) => { c.fillStyle = '#050403'; c.fillRect(0, 0, w, h); for (const x of [68, 188]) { c.strokeStyle = '#ff9a3c'; c.lineWidth = 3; c.beginPath(); c.arc(x, 60, 38, PI * 0.9, PI * 2.1); c.stroke(); for (let i = 0; i <= 8; i++) { const a = PI * 0.9 + (i / 8) * PI * 1.2; c.beginPath(); c.moveTo(x + Math.cos(a) * 38, 60 + Math.sin(a) * 38); c.lineTo(x + Math.cos(a) * 30, 60 + Math.sin(a) * 30); c.stroke(); } c.strokeStyle = '#ff4020'; c.beginPath(); c.moveTo(x, 60); c.lineTo(x - 18, 38); c.stroke(); } }, { emissive: true, intensity: 1.6 });
    const dp = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.12), dial); dp.position.set(0.36, 0.955, 0.527); dp.rotation.set(0.1, PI, 0); g.add(dp);
    this.wheel = new THREE.Group(); this.wheel.add(mesh(new THREE.TorusGeometry(0.185, 0.014, 12, 44), blk)); this.wheel.add(mesh(rbox(0.35, 0.035, 0.014, 0.006, 2), blk)); this.wheel.add(mesh(rbox(0.12, 0.09, 0.03, 0.02, 3), blk)); const wh = new THREE.Group(); wh.position.set(0.36, 0.86, 0.42); wh.rotation.x = 0.42; wh.add(this.wheel); g.add(wh);
    for (const s of [-1, 1]) { const p = mesh(rbox(0.055, 0.72, 0.07, 0.02, 2), blk, s * 0.7, 1.2, 0.62); p.rotation.set(-0.86, 0, s * 0.16); g.add(p); } g.add(mesh(rbox(1.4, 0.08, 0.3, 0.03, 2), blk, 0, 1.47, 0.24));
    const mirror = canvasMat(256, 80, (c, w, h) => { c.fillStyle = '#07080a'; c.fillRect(0, 0, w, h); }, { emissive: true, intensity: 1.5, rough: 0.2 }); this.mirror = mirror; g.add(mesh(rbox(0.27, 0.085, 0.03, 0.02, 3), blk, 0.02, 1.34, 0.5)); const mp = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.068), mirror); mp.position.set(0.02, 1.34, 0.483); mp.rotation.y = PI; g.add(mp);
    this.wipers = [-0.3, 0.42].map((x) => { const p = new THREE.Group(); p.position.set(x, 0.97, 1.0); p.rotation.x = -0.72; p.add(boxMesh(blk, -0.006, 0.006, 0, 0.5, -0.004, 0.004)); g.add(p); return p; });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.noAO = true; } }); return g;
  }
  drawMirror(k) { // k: how close they are behind you
    const m = this.mirror, c = m.userData.ctx; c.fillStyle = '#07080a'; c.fillRect(0, 0, 256, 80); if (k > 0) { const s = 4 + k * 10; for (const [x, y, q] of [[128, 38, 1], [58, 34, 0.55], [204, 36, 0.6]]) for (const e of [-1, 1]) { const g = c.createRadialGradient(x + e * s * q, y, 0, x + e * s * q, y, 7 * q + k * 3); g.addColorStop(0, `rgba(235,240,230,${0.95 * k})`); g.addColorStop(1, 'rgba(120,130,120,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 80); } } m.userData.tex.needsUpdate = true;
  }
  route() {
    const c = this.car, x = c.x, z = c.z, p = [];
    if (c.row === 'a') p.push([x, z], [x, z - 1.6], [x + 0.25, -12.9], [Math.min(x + 2.4, 17), -14.7], [16.6, -14.6], [18.3, -12.6]);
    else if (c.row === 'b') p.push([x, z], [x, z + 1.6], [x + 0.2, 0.4], [x + 2.6, 3.0], [Math.max(x + 6, 6), 3.2], [15.6, 3.2], [18.2, 5.6]);
    else if (x < 0) p.push([x, z], [x, z - 1.4], [x + 0.3, 4.6], [x + 2.6, 3.1], [-4, 3.2], [8, 3.2], [15.6, 3.2], [18.2, 5.6]);
    else p.push([x, z], [x, z - 1.4], [x + 0.2, 4.4], [x + 1.6, 3.1], [18.0, 4.4], [18.4, 7.4]);
    p.push([18.4, 12.6], [17.4, 17.0], [14.6, 18.9], [12.5, 20.6], [12.0, 23.4], [12.0, 30], [12.0, 46]);
    const q = []; p.forEach(([a, b]) => { const v = V(a, 0, b); if (!q.length || q[q.length - 1].distanceTo(v) > 0.4) q.push(v); }); return new THREE.CatmullRomCurve3(q, false, 'centripetal');
  }
  async ending() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, W = this.watchers, film = g.gfx.film.uniforms, car = this.car; this.running = false; if (this.focus) this.leaveFocusSilently(); this.watchers.stare = 0; this.stareUI(0);
    const cp = this.cockpit(), curve = this.route(), key = L.key, len = curve.getLength(); let seat = null;
    await D.play(async (d) => {
      const at = V(car.x, 0.9, car.z); A.unlock(at); A.slam(at); film.fade.value = 1; await d.wait(0.5); this.scene.add(cp); car.group.visible = false; g.player.torch.on = false;
      const place = (u, sway = 0) => { // put the car at u (0..1) along the route
        const p = curve.getPointAt(u), n = curve.getTangentAt(u), n2 = curve.getTangentAt(Math.min(1, u + 3 / len)), yaw = Math.atan2(n.x, n.z), turn = Math.min(1, u * 14) * Math.atan2(Math.sin(Math.atan2(n2.x, n2.z) - yaw), Math.cos(Math.atan2(n2.x, n2.z) - yaw));
        cp.position.copy(p); cp.rotation.set(0, yaw, -turn * 0.05); cp.updateMatrixWorld(true); const eye = cp.localToWorld(V(0.36, 1.19 + sway, -0.02)), la = cp.localToWorld(V(0.2 + Math.sin(turn) * 7, 1.02, 10)); d.pos.copy(eye); d.look.copy(la); d.roll = -turn * 0.06;
        key.position.copy(cp.localToWorld(V(0, 0.72, 2.35))); key.target.position.copy(cp.localToWorld(V(Math.sin(turn) * 3, 0.25, 15))); key.shadow.needsUpdate = true; this.wheel.rotation.z = -turn * 2.4; seat = p;
      };
      key.angle = 0.6; key.color.setHex(0xffe6bf); key.intensity = 0; d.fov = 68; place(0); await d.fade(0, 0.5); d.sub('Come on.', 1.4); A.crank(null, false); await d.wait(1.2); A.crank(null, true); await d.wait(1.1); A.engine(true); d.shake(0.6);
      // headlights: they are right there
      const f = W.list[1]; f.state = 'cut'; f.wake = 0; f.dis = 0; const fp = cp.localToWorld(V(0.15, 0, 5.8)); f.pos.set(fp.x, 0, fp.z); f.rot = Math.atan2(seat.x - f.pos.x, seat.z - f.pos.z);
      const post = [[0.24, 1.9], [0.36, -2.0], [0.47, 2.1], [0.57, -2.2], [0.66, 2.2], [0.74, -2.4]]; [0, 2, 3, 4, 6, 7].forEach((i, k) => { const w = W.list[i]; if (!w) return; const p = curve.getPointAt(post[k][0]), n = curve.getTangentAt(post[k][0]); w.state = 'cut'; w.dis = 0; w.wake = 0; const [x, z] = this.clear(p.x + n.z * post[k][1], p.z - n.x * post[k][1], false); w.pos.set(x, 0, z); });
      const last = W.list[5]; last.state = 'cut'; last.dis = 0; last.wake = 0; last.pos.set(12.0, 0, 27.5); last.rot = PI; W.list.forEach((w, i) => { if (![0, 1, 2, 3, 4, 5, 6, 7].includes(i)) { w.state = 'cut'; w.dis = 1; } });
      await d.wait(0.5); A.click(); key.intensity = 230; A.stinger(0.45); d.glitch(0.6, 0.6); await d.wait(0.9); d.sub('Go go go.', 1.6); f.wake = 1; A.scream(f.pos.clone().setY(2), 0.5); A.throttle(1);
      let hit = false, gone = false; const T = 13.5; await d.task(T, (k) => {
        const u = k < 0.12 ? (k / 0.12) ** 2 * 0.06 : 0.06 + ((k - 0.12) / 0.88) * 0.9; place(Math.min(0.985, u), Math.sin(k * 170) * 0.004); A.throttle(0.35 + 0.5 * Math.min(1, k * 4));
        if (!hit && u > 0.03) { hit = true; d.shake(1.6); d.glitch(1, 0.5); } if (hit) f.dis = Math.min(1, f.dis + 0.04);
        for (const w of W.list) if (w !== f && w !== last && w.state === 'cut') { w.rot = Math.atan2(seat.x - w.pos.x, seat.z - w.pos.z); if (w.dis < 1 && w.pos.distanceTo(seat) < 7) w.wake = Math.min(1, w.wake + 0.05); }
        const dl = last.pos.distanceTo(seat); if (dl < 14) last.wake = Math.min(1, last.wake + 0.03); if (dl < 3.4 && !gone) { gone = true; d.shake(2.6); film.glitch.value = 1; A.bang(null); A.scream(null, 0.6); d.flash(0.25, 0.5); d.glitch(1, 1.4); } if (gone) last.dis = Math.min(1, last.dis + 0.12);
        this.wipers.forEach((p) => { p.rotation.z = -1.05 + 1.15 * (0.5 - 0.5 * Math.cos(k * T * 5.2)); }); this.drawMirror(Math.max(0, (u - 0.72) / 0.28));
      }, 'linear');
      this.drawMirror(1); d.sub('Don\'t look in the mirror.', 2.6); d.task(1.4, (k) => { d.fov = 68 - 26 * k; }, 'sine'); const m = cp.localToWorld(V(0.02, 1.34, 0.483)), l0 = d.look.clone(); await d.task(1.4, (k) => d.look.copy(l0).lerp(m, k), 'inOut'); await d.wait(0.9); A.stinger(0.3); d.glitch(1, 0.8); film.fade.value = 1; A.engine(false);
      await d.wait(0.6); g.ui.titlecard('LEVEL 2 COMPLETE', 'YOU ARE STILL IN THE ABANDONED'); await d.wait(3.4); g.ui.titlecard(null);
    }, { skippable: true });
    A.engine(false); A.tension(0); key.intensity = 0; film.fade.value = 1; cp.removeFromParent(); g.ui.titlecard(null);
  }

  // ===================================================================== hints / objective
  stage() {
    const S = this.S; if (S.fob === 'none') return 'fob'; if (!S.carOpen) return 'findcar'; if (S.iron === 'none') return 'trunk'; if (!S.padlock) return 'padlock'; if (!S.lotPower) return 'breakers';
    if (S.jump === 'none') return 'booth'; if (!S.carReady) return 'jump'; if (S.pass === 'none') return 'pay'; return S.gateOpen ? 'drive' : 'gate';
  }
  hint() {
    const c = this.car, side = `${c.x < 0 ? 'west' : 'east'} side, ${{ a: 'the row nearest the shop', b: 'the middle aisle, shop side', c: 'the middle aisle, gate side' }[c.row]}`, R = this.rate;
    this.hintFrom({
      fob: ['Something small is lying on the ground near the door you came through.', 'Look at the ground between the door and the pay island. It glints.', 'Walk from the front door towards the lit pay station and look down. The key fob is on the ground just before the kerb.'],
      findcar: ['You have a key fob. One of these cars is yours.', 'Press R. Your car flashes its lights and chirps. Walk towards the sound, and press it again.', `Your car is on the ${side}. Aim at its doors and press E.`],
      trunk: ['The battery is dead. What else would be in a car?', 'Check the back of it.', 'Aim at the trunk of your car and press E. There is a tyre iron.'],
      padlock: ['The lot needs power. Lights have breakers somewhere.', 'Look along the shop wall. There is a grey cabinet with a yellow warning sign.', 'The breaker cabinet is on the shop wall, far left as you face the shop. Break its padlock with the tyre iron.'],
      breakers: ['Each breaker has a load written under it. The main only holds at one exact number.', `Switch on breakers that add up to exactly ${this.target}. Going over puts the lamps out.`, `Four breakers. Two of them are ${this.amps.filter((a, i) => this.solution & (1 << i)).slice(0, 2).join(' and ')}.`],
      booth: ['The gate attendant had to deal with flat batteries too.', 'The booth next to the gate has an electric lock, and the lot has power now.', 'Open the booth beside the gate and take the jump starter off the counter.'],
      jump: ['You have a jump starter and a dead car.', 'Take it back to your car. Press R if you have lost it.', 'Aim at the hood of your car and press E.'],
      pay: ['The gate needs an exit pass. The pay station prints one if you know what you owe.', 'Your ticket says when you arrived. It is 3:33 AM. The rate board does the rest. Part of an hour counts as an hour.', `In at ${this.inText} is ${this.hours} hours: $${R.first} for the first, ${this.hours - 1} more at $${R.add}, plus $${R.night} for midnight.`],
      gate: ['You have a car that starts and an exit pass.', 'The reader is on a yellow post at the gate. Plan your way back to the car first.', 'Use the exit pass on the reader by the gate, then run to your car.'],
      drive: ['Get to the car.', 'Only the pay island lamp is still lit. Use it if one of them wakes up.', 'Aim at the doors of your car and press E.'],
    });
  }
  objective() {
    const S = this.S, st = this.stage(), box = (b) => (b ? '☒' : '☐');
    if (st === 'fob') return 'Get out of the parking lot.<br>Don\'t stare at them.'; if (st === 'findcar') return 'Find your car. <b>R</b> — press the key fob'; if (st === 'drive') return 'GET TO THE CAR.';
    const l = ['Drive out of here.']; l.push(`${box(S.lotPower)} the lot has power${!S.lotPower && S.padlock ? ' — breakers must add up to ' + this.target : ''}`); l.push(`${box(S.carReady)} the car starts`); l.push(`${box(S.pass !== 'none')} exit pass — from the pay station`); return l.join('<br>');
  }
  inventoryList() {
    const out = [{ id: 'torch', name: 'torch [F]' }], S = this.S; if (S.fob === 'inv') out.push({ id: 'fob', name: 'key fob [R]' });
    for (const [k, n] of [['ticket', `in ${this.inText}`], ['iron', 'tyre iron'], ['jump', 'jump starter'], ['pass', 'exit pass']]) if (S[k] === 'inv') out.push({ id: k, name: n });
    return out.map((o) => ({ ...o, icon: this.g.ui.icon('l2' + o.id, this.models[o.id]) }));
  }

  // ===================================================================== per frame
  stareUI(k) { if (!this.ring) return; const v = Math.round(k * 100); if (v === this._ring) return; this._ring = v; this.ring.style.setProperty('--k', v); this.ring.classList.toggle('on', v > 3); this.ring.classList.toggle('hot', v > 97); }
  ambient() {
    const A = this.g.audio, p = this.g.player.pos, y = this.g.player.yaw, behind = V(p.x + Math.sin(y) * 2.5, 1.5, p.z + Math.cos(y) * 2.5), r = Math.random();
    if (r < 0.3) A.whisper(behind); else if (r < 0.55) { for (let i = 0; i < 4; i++) setTimeout(() => A.step('wet', V(behind.x, 0, behind.z)), i * 420); }
    else if (r < 0.72 && !this.ringing) { this.ringing = A.phoneRing(this.P.payphone); setTimeout(() => { if (this.ringing) { this.ringing(); this.ringing = null; } }, 21000); }
    else if (r < 0.86) A.creak(V(12, 1.5, 22), 1.6, 0.12, 120); else { A.tone({ pos: V(23, 4, 0), f: 660, type: 'square', d: 0.4, gain: 0.05, rev: 0.8 }); A.tone({ pos: V(23, 4, 0), f: 520, type: 'square', d: 0.6, gain: 0.05, at: 0.45, rev: 0.8 }); }
  }
  update(dt, t) {
    const g = this.g, L = this.L, P = this.P, A = g.audio, film = g.gfx.film.uniforms; this.time += dt; this.updateTweens(dt); this.fobCool = Math.max(0, (this.fobCool || 0) - dt);
    const live = this.running && !g.director.active && !this.inspecting && !this.dying; this.watchers.update(dt, t, live);
    // being looked back at
    const k = live ? this.watchers.stare : 0, hunt = live && this.watchers.hunting; this.stareUI(hunt ? 1 : k); if (A.ok) A.stareLevel(hunt ? 0.35 : k);
    this.glitchBase = Math.max(0, this.glitchBase - dt * 1.2); if (!g.director.active) { film.pulse.value += ((hunt ? 1 : k) - film.pulse.value) * Math.min(1, dt * 8); film.glitch.value = Math.max(this.glitchBase, hunt ? 0.16 : k * k * 0.25); }
    if (live && (k > 0.3 || hunt)) { this.beatT -= dt; if (this.beatT <= 0) { this.beatT = hunt ? 0.5 : 0.85; A.heartbeat(1); } }
    // fob: the car answers
    if (this.chirpT > 0) { this.chirpT -= dt; const e = 1.5 - this.chirpT, on = this.chirpT > 0 && e % 0.36 < 0.2 ? 1 : 0; this.car.amber.emissiveIntensity = on * 9; this.car.tail.emissiveIntensity = on * 2; L.car.intensity = on * 42; if (this.carHalos) this.carHalos.forEach((h) => (h.material.opacity = on * 0.8)); }
    else if (this.beacon) { const a = Math.sin(t * 7), on = Math.max(0, a); L.car.position.copy(P.gate.beaconPos); L.car.color.setHex(0xff8a18); L.car.intensity = on * 26; P.gate.beacon.material.color.setRGB(0.2 + on * 7, 0.1 + on * 3, 0.02); }
    else if (this.carFlash > 0) { this.carFlash -= dt; L.car.color.setHex(0xbfd8ff); L.car.intensity = Math.random() * 40 * (this.carFlash > 0 ? 1 : 0); }
    else L.car.intensity = 0;
    if (this.glint.visible) this.glint.material.opacity = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 2.4)), 8); // the fob catches the light
    this.wetLens = this.dying ? 0.1 : Math.min(1, (g.director.active ? 0.3 : 0.2) + Math.max(0, g.player.pitch) * 0.9); // look up and the rain gets on the glass
    // needle
    if (this.needleT !== undefined) P.panel.needle.rotation.z += (this.needleT - P.panel.needle.rotation.z) * Math.min(1, dt * 9);
    if (this.focus && this.focus.kind === 'breakers') P.panel.sw.forEach((s, i) => { const to = this.focus.on & (1 << i) ? -0.5 : 0.5; s.rotation.x += (to - s.rotation.x) * Math.min(1, dt * 20); s.position.y = 0.02 + (i === this.focus.sel ? 0.004 * Math.sin(t * 9) : 0); });
    // the fence hums louder the closer you are, and spits now and then
    this.arcs.update(dt, g.gfx.camera); const pp = g.gfx.camera.position; let fd = 9, ff = null; for (const f of P.fences) { const x = f.ax === 'x', q = x ? pp.x : pp.z; if (q < f.a - 1 || q > f.c + 1) continue; const e = Math.abs((x ? pp.z : pp.x) - f.at); if (e < fd) { fd = e; ff = f; } }
    if (A.ok) A.fenceHum(Math.max(0, 1 - fd / 4.5)); if (live && fd < 2 && !this.toldFence) { this.toldFence = true; this.say('The fence is humming. The power is out everywhere, except in the fence.', 4200); }
    this.nextArc -= dt; if (this.nextArc <= 0) { this.nextArc = 1.2 + Math.random() * 5; const f = ff && Math.random() < 0.7 ? ff : P.fences[Math.floor(Math.random() * P.fences.length)], x = f.ax === 'x', c0 = x ? pp.x : pp.z, s = Math.max(f.a + 0.5, Math.min(f.c - 0.5, c0 + (Math.random() - 0.5) * 16)), y = 0.9 + Math.random() * 1.8, pt = (q, h) => V(x ? q : f.at + f.n * 0.07, h, x ? f.at + f.n * 0.07 : q), a = pt(s, y);
      for (let i = 0; i < 3; i++) this.arcs.strike(a, pt(s + (Math.random() - 0.5) * 1.1, y + (Math.random() - 0.5) * 0.9), 0.14 + Math.random() * 0.2, 0.011, 0.28); this.fx.burst(a, 14); if (A.ok) A.arcSnap(a); if (!(this.chirpT > 0) && !this.beacon) { this.L.car.position.copy(a).add(V(x ? 0 : f.n * 0.4, 0, x ? f.n * 0.4 : 0)); this.carFlash = 0.2; } }
    // showroom TV, rain chatter
    P.storeTv.uniforms.time.value = t; P.storeTv.uniforms.staticAmt.value = 0.12 + (Math.sin(t * 0.9) > 0.97 ? 0.7 : 0); if (Math.floor(t * 4) !== this._tv) { this._tv = Math.floor(t * 4); if (g.player.pos.z < -6 || g.director.active) this.drawTV(t); }
    if (this.running && !g.director.active) {
      this.nextBolt -= dt; if (this.nextBolt <= 0) { this.nextBolt = 22 + Math.random() * 34; this.strike(0.35 + Math.random() * 0.5, 0.5 + Math.random() * 2); }
      this.nextEvent -= dt; if (this.nextEvent <= 0) { this.nextEvent = 30 + Math.random() * 40; this.ambient(); }
    }
    this.updateCommon(dt, t);
    // the torch is strong enough for the whole lot, so it eases off when something is right in front of it
    this.torchK = this.inspecting ? 0.004 : this.focus ? (this.focus.kind === 'breakers' ? 0.1 : 0.055) : Math.max(0.05, Math.min(1, Math.pow(Math.min(this.nearDist ?? 9, this.wallDist()) / 2.4, 2)));
  }
}
export { STARE };
