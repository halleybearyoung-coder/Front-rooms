// LEVEL 7 — LOW TIDE
// The pier again, hours later, in a storm. Chain: pull the knife out of the gun case → four ropes, each tied to a post with a red
// lantern on it, hold up a lifeboat: cut all four (E three times, or just slash) → the Barker is back, and he is on strings:
// bring him down to your height with bullets or by slashing his stilts, then cut one string each time he bows → get in the boat.
// Ten hearts. They don't grow back, but there are toffee apples. The knife is yours after this, like the gun. See knife.js.
import * as THREE from 'three';
import { Level6 } from './level6.js';
import { Prizes } from './prizes.js';
import { knifeModel } from './knife.js';
import { BOAT } from '../pier/storm.js';
import { TENT } from '../pier/pier.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), HEARTS = 10, NUM = ['no', 'one', 'two', 'three', 'four'];
const ITEMS = { kKnife: { scale: 1.05, name: 'KNIFE', desc: 'For toffee, once. Somebody has been sharpening it every night since. It makes no noise at all.' } };
const DEFAULTS = { kKnife: 'none', kR0: 0, kR1: 0, kR2: 0, kR3: 0, kStr: 0, kGone: false, pGun: 'inv', pGen: false, pHut: true, pKey: 'none', pRide: false, pCar: false };

// tonight nobody is on a hook. They come up over the rail
class Drowned extends Prizes {
  constructor(level) {
    super(level); this.hung.st.forEach((s) => { s.gone = true; }); this.hung.draw(0, true); this.rail = [];
    const start = this.field(this.small, [[0, 0]]); for (let z = 3; z > -54; z -= 1.5) for (const s of [-1, 1]) for (const x of [7.6, 6.6]) { const c = Math.floor((s * x + 9) / 0.5), r = Math.floor((9.8 - z) / 0.5); if (start[r * 36 + c] >= 0) { this.rail.push([s, x, z]); break; } }
  }
  reset(all = true) { for (const d of this.list) this.off(d); this.away = {}; this.hold = 2.5; if (all) this.next = Math.max(this.next, 5); }
  pick(near = 4, far = 17) { const p = this.g.player.pos, H = this.rail.map(([s, x, z], i) => [i, Math.hypot(s * x - p.x, z - p.z)]).filter(([, m]) => m > near && m < far); return H.length ? H[Math.floor(Math.random() * H.length)][0] : -1; }
  wake(h) { const d = this.free(0), r = this.rail[h]; if (!d || !r) return null; const [s, x, z] = r; Object.assign(d, { state: 'hook', hook: -1, t: 0.55, hp: 2, struck: false, sp: 2.1 + Math.random() * 0.75, rem: null }); d.from.set(s * 9.1, -0.7, z); d.to.set(s * x, 0, z); d.pos.copy(d.from); d.yaw = -s * PI / 2; this.g.audio.splash(V(s * 9.4, -1.5, z), 0.5); return d; }
  begin(d) { d.m.reset(); d.m.root.visible = true; }
}

export class Level7 extends Level6 {
  constructor(game, W) {
    super(game, W, { no: 7, hp: HEARTS, items: ITEMS, defaults: DEFAULTS, label: 'LEVEL 7 · LOW TIDE', Ai: Drowned }); const m0 = game.W.M; this.models.kKnife = knifeModel({ steel: new THREE.MeshStandardMaterial({ color: 0xc4cad0, metalness: 0.7, roughness: 0.32 }), wood: m0.cherry, brass: m0.brass }, this.lite); this.caseGun.visible = false; this.grace = 0; this.bent = 0; this.apples = 5;
    // three strings, from his shoulders and his horn straight up into the cloud. Lightning shows them best
    this.lines = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 16, 5).translate(0, 8, 0), new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.5, depthWrite: false })); m.visible = false; m.frustumCulled = false; m.userData.noAO = true; m.userData.dynamic = true; this.scene.add(m); return m; }); this.snap = [0, 0, 0];
    const k = (this.stuck = this.models.kKnife.clone(true)); k.position.copy(this.P.gunAt).add(V(0.0, 0.23, 0.05)); k.rotation.set(-PI / 2 + 0.2, 0.12, 0, 'YXZ'); k.traverse((o) => { if (o.isMesh) { o.userData.dynamic = true; o.castShadow = true; o.frustumCulled = true; } }); this.scene.add(k);
  }
  get ropes() { let n = 0; for (let i = 0; i < 4; i++) if (this.S[`kR${i}`] < 3) n++; return n; }

  // ===================================================================== things to touch
  build() {
    const P = this.P, S = () => this.S, A = this.g.audio, armed = () => S().kKnife !== 'none';
    this.hit('kKnife', V(P.gunAt.x, 1.2, P.gunAt.z), V(0.4, 0.42, 0.6), () => (armed() ? null : 'Pull out the knife'), () => this.takeKnife()); P.ammo.forEach((p, i) => this.hit(`ammo${i}`, p.clone(), V(0.34, 0.34, 0.5), () => (this.dry ? null : 'Look for dry cartridges'), () => { this.dry = true; this.g.gun.reserve = Math.min(24, this.g.gun.reserve + 12); this.g.gun.hud(); A.gunShell(1); A.gunShell(3); this.say('Twelve dry ones. The rest are soup.', 2800); }));
    P.moor.forEach((m, i) => this.hit(`rope${i}`, m.at.clone(), V(0.5, 0.7, 0.5), () => { const n = S()[`kR${i}`]; return n >= 3 ? null : armed() ? `Cut the rope${n ? ` (${n} of 3)` : ''}` : 'Look at the rope'; }, () => { if (!armed()) { this.ropeNote(); this.say('As thick as your wrist, and tight as a wire. It runs up over the roofs, towards the sea. <b>You need a blade.</b>', 4600); return; } if (this.g.gun.drawn) { this.g.gun.drawn = false; this.g.gun.hud(); } this.g.knife.t > 0.35 && this.g.knife.slash(); this.g.knife.did = true; this.cut(i); }));
    this.hit('boat', V(-8.75, 1.15, BOAT.z), V(0.5, 1.5, 2.4), () => (this.stage() === 'boat' ? 'Get in the boat' : 'Look at the lifeboat'), () => this.useBoat()); this.hit('toffee', V(-5.5, 1.1, -21), V(0.5, 0.4, 3.6), () => 'Eat a toffee apple', () => this.apple());
    this.hit('zora', V(P.zoraPos.x - 0.2, 1.4, P.zoraPos.z), V(0.9, 1.1, 1.0), () => 'Ask Zora', () => this.zora()); this.hit('door', V(0, 1.1, 8.5), V(1.0, 2.1, 0.2), () => 'Try the front door', () => { A.rattle(V(0, 1, 8.5)); this.say('It opens on to the sea. Not that way.', 3200); }); this.hit('hooks', V(-6.05, 2.0, -4.3), V(0.5, 1.4, 5.0), () => 'Look at the hooks', () => this.say('Empty. All of them. They have <b>got down</b>.', 3600));
  }
  zora() {
    const A = this.g.audio, at = this.P.zoraPos, T = { knife: '"First stall on the left. Somebody left you a knife."', rope: `"Four red lights. Four ropes. ${this.ropes < 4 ? 'Keep going, dear."' : 'Follow them to the boat."'}`, bark: '"He is on strings, dear. He always was. Get him down on his knees."', boat: '"Get in the boat. Do not look under it."' }; for (let i = 0; i < 4; i++) A.tone({ pos: at, f: 494 * Math.pow(2, [0, 3, 6, 9][i] / 12), d: 1.1, gain: 0.09, at: i * 0.14, rev: 0.7 }); this.nod = 1; const w = T[this.stage()]; this.say(w, 5200); A.say('zora', w.replace(/"/g, '').toLowerCase(), { pos: at, gain: 1, ref: 2.4, rev: 0.4, at: 0.6 });
  }
  ropeNote() { this.note('ropes', 'Four ropes hold up a lifeboat. Each is tied to a post with a <b>red lantern</b>. Cut all four, then get in.'); }
  apple() { const A = this.g.audio; if (this.hp >= HEARTS) { this.say('Not hungry. Ten hearts is all you get.', 2600); return; } if (!this.apples) { this.say('Only sticks left.', 2000); return; } this.apples--; this.hp = Math.min(HEARTS, this.hp + 3); A.burst({ f: 2600, q: 1.2, d: 0.05, gain: 0.7 }); A.burst({ f: 1500, q: 1, d: 0.07, gain: 0.5, at: 0.09 }); this.say(`<b>Three hearts back.</b> ${this.apples ? `${this.apples} left.` : 'That was the last one.'}`, 2600); }
  async takeKnife() {
    if (this.S.kKnife !== 'none') return; const g = this.g, A = g.audio, had = g.knife.have, first = !g.net.online || this.ai.sim; A.scrape(this.P.gunAt); A.hit('metal', { pos: this.P.gunAt, gain: 0.35, rate: 1.7 }); this.set('kKnife', 'inv'); if (had) this.items.kKnife = { ...ITEMS.kKnife, desc: 'You already have one of these. It is the same one. It is still wet.' }; await this.inspect('kKnife'); g.knife.give(); g.gun.drawn = false; g.gun.hud(); if (first) await this.wakeCutscene(); this.knifeHelp();
  }
  knifeHelp() { this.ropeNote(); this.say('<b>CLICK</b> or <b>V</b> to slash · <b>G</b> swaps to the gun', 6500); this.note('knife', 'Knife: click or V to slash. It is silent; the gun is not. G swaps between them. Toffee apples give back three hearts.', true); }
  // three cuts to a rope, from the prompt or from a swing
  cut(i) {
    const k = `kR${i}`, n = this.S[k], A = this.g.audio, m = this.P.moor[i]; if (n >= 3 || this.S.kKnife === 'none' || this.time - (this.cutT || -9) < 0.3) return; this.cutT = this.time; A.hit('slice', { pos: m.at, gain: 0.8, rate: 0.8 }); A.creak(m.at, 0.6, 0.2, 260); this.fx.scatter(m.at, 14, 'straw'); this.set(k, n + 1);
  }
  useBoat() {
    const st = this.stage(), S = this.S; if (st === 'boat') { this.set('kGone', true); return; } this.ropeNote(); this.g.audio.creak(V(-9.5, 2, BOAT.z), 1.2, 0.16, 80);
    this.say(st === 'bark' ? 'It is in the water. <b>He is not going to let you go.</b>' : S.kKnife === 'none' ? 'A lifeboat, hung up on four ropes. The ropes run back along the pier. You would need a knife.' : `A lifeboat. <b>${NUM[this.ropes]} rope${this.ropes > 1 ? 's' : ''}</b> still holding it. Follow them back to the red lanterns.`, 4600);
  }

  // ===================================================================== the world reacts
  setup(seed) { const B0 = this.ai.B; B0.say = 6; B0.stunId = 0; this.ai.bark.root.rotation.set(0, 0, 0); super.setup(seed); this.hp = HEARTS; this.apples = 5; this.dry = false; this.grace = 0; this.bent = 0; this.fell = 0; }
  world() {
    const S = this.S, P = this.P, L = this.L; L.power = 0; L.wave = 0; L.hut = 1; L.cut = 1; L.surge = 0; L.aimAt = null; if (this.stuck) this.stuck.visible = S.kKnife === 'none'; if (this.caseGun) this.caseGun.visible = false; P.padlock.visible = false; P.hutDoor.rotation.y = 1.75; P.hutCol.off = true; P.keyBalloon.dead = true; P.keyBalloon.o.visible = false; P.rideKey.visible = false; P.keyFit.visible = false; if (this.ai) { this.ai.hung.st.forEach((s) => { s.gone = true; }); this.ai.hung.draw(0, true); this.ai.buildGrid(); }
    P.moor.forEach((m, i) => { const on = S[`kR${i}`] < 3; m.rope.visible = on; m.rope.scale.set(1, 1, 1); m.rope.position.set(0, 0, 0); m.fix.off = !on; m.glass.color.setRGB(...(on ? [6, 0.55, 0.2] : [0.05, 0.02, 0.02])); }); P.setBoat(this.boatY()); if (S.kStr >= 3) this.lieDown(1); L.markShadows();
  }
  drawStrings(dt) {
    const ai = this.ai, on = ai.bark.root.visible && ai.B.state !== 'off', sp = ai.bark.spine, n = this.S.kStr, c = 0.1 + this.L.bolt * 1.6; if (on) ai.bark.root.updateMatrixWorld(true); this.lines.forEach((m, i) => { const cut = i < n; if (cut) this.snap[i] = Math.min(1, this.snap[i] + dt * 1.6); else this.snap[i] = 0; m.visible = on && this.snap[i] < 1; if (!m.visible) return; if (i < 2) sp.localToWorld(m.position.set(i ? 0.3 : -0.3, 0.7, 0)); else ai.bark.hornG.localToWorld(m.position.set(0, 0.22, 0)); m.position.y += this.snap[i] * this.snap[i] * 12; m.rotation.z = this.snap[i] * (i - 1) * 0.3; m.material.color.setRGB(0.75 * c + 0.12, 0.8 * c + 0.12, 0.9 * c + 0.12); });
  }
  boatY(n = 4 - this.ropes) { return n >= 4 ? BOAT.sea : BOAT.y - 0.3 * n; }
  arm() { const G = this.g.gun; if (!G.have) G.lend(); G.reserve = Math.min(G.reserve, 6); if (this.S.kKnife !== 'none') this.g.knife.give(this.S.kKnife === 'inv'); G.hud(); }
  save() { return { ...super.save(), hp: this.hp, apples: this.apples }; }
  restore(d) { super.restore(d); this.hp = d.hp || HEARTS; this.apples = d.apples ?? 5; if (this.ropes < 4 && this.S.kStr < 3) this.ai.start(0, -46); this.arm(); } catchUp() { this.world(); this.arm(); if (this.ropes < 4 && this.S.kStr < 3 && this.ai.sim) this.ai.start(0, -46); }
  react(k, v, prev, local) {
    const P = this.P, A = this.g.audio, live = this.running, note = (t) => { if (!local && live) this.g.ui.toast(t); };
    if (k === 'kKnife') { this.stuck.visible = v === 'none'; if (v !== 'none' && !local && live) { this.g.knife.give(); this.g.gun.drawn = false; this.g.gun.hud(); this.knifeHelp(); note('Got the knives. There was one each.'); } }
    else if (k[1] === 'R' && v >= 3) this.freed(+k[2], live, local); else if (k === 'kStr' && v) { const B = this.ai.B; this.bent = B.stunId; if (live && this.ai.sim && B.state === 'stun') { B.t = Math.max(B.t, B.stun - 0.7); B.rest = 1.6; B.from = this.g.player.pos.clone(); } if (live && v < 3) { A.hit('stab', { pos: this.ai.B.pos, gain: 0.6 }); this.say(v === 1 ? 'One string cut. <b>Two left.</b> Get back!' : '<b>One left.</b>', 2600); } if (v >= 3) this.barkerDown(live); } else if (k === 'kGone' && v) this.g.onEscape(local); void P;
  }
  freed(i, live, local) {
    const P = this.P, A = this.g.audio, m = P.moor[i], y0 = P.boat.position.y, y1 = this.boatY(), left = this.ropes; m.fix.off = true; m.glass.color.setRGB(0.05, 0.02, 0.02); if (!live) { m.rope.visible = false; P.setBoat(y1); return; }
    A.gunshot && A.hit('slam', { pos: m.at, gain: 0.9, rate: 1.35, ref: 3 }); A.tone({ pos: m.at, f: 190, type: 'sawtooth', d: 0.5, gain: 0.25, slide: 0.4, rev: 0.6 }); this.g.player.shake = Math.max(this.g.player.shake, 0.6); this.tween(0.5, (k) => { m.rope.position.set(-1.5 * k, 2.6 * Math.sin(k * 2), -5 * k); m.rope.scale.set(1, 1 - 0.4 * k, 1 - 0.3 * k); }, (k) => k * k).then(() => { m.rope.visible = false; }); const drop = left ? 0.9 : 1.7; this.wait(0.4).then(() => { A.creak(P.boat.position, 1.4, 0.3, 70); this.tween(drop, (k) => P.setBoat(y0 + (y1 - y0) * k, 0.12 * Math.sin(k * 14) * (1 - k)), (k) => k * k).then(() => { if (!left) { A.splash(V(-9.5, -2, BOAT.z), 1.6); this.fx.puff(V(-9.6, 0.4, BOAT.z), { size: 1.4, life: 1.4, a: 0.35, col: 0xa0b0b8 }); } else A.thud(P.boat.position, 0.8); }); }); A.bell({ pos: V(-9, 3, BOAT.z), f: 392, gain: 0.3, d: 3 }); this.L.markShadows();
    if (!local) this.g.ui.toast('Cut a rope.'); if (left) this.wait(1.2).then(() => this.say(`<b>${NUM[left][0].toUpperCase() + NUM[left].slice(1)}</b> to go. Something heard that.`, 3000)); this.ai.next = Math.min(this.ai.next, 1.5); if (left === 3) { if (this.ai.sim) this.wait(1.6).then(() => this.barkerCutscene()); } else if (!left && this.S.kStr < 3) this.wait(2.0).then(() => this.say('The boat is in the water. <b>Now cut his strings.</b> Slash his stilts or shoot him, then cut while he is bent over.', 6500)); else if (!left) this.wait(2.2).then(() => this.say('<b>The boat is down. Get in.</b>', 4200));
  }

  // ===================================================================== them, and you
  stage() { const S = this.S; return S.kKnife === 'none' ? 'knife' : this.ropes ? 'rope' : S.kStr < 3 ? 'bark' : 'boat'; }
  wave() { const st = this.stage(), n = 4 - this.ropes; return st === 'knife' ? { max: 0, gap: 9 } : st === 'rope' ? { max: Math.min(4, 2 + Math.floor(n / 1.5)), gap: 11 - n * 1.6 } : st === 'bark' ? { max: 2, gap: 9 } : { max: 4, gap: 4 }; }
  onKill() { const n = this.ai.kills; if (n === 1) this.say('Wet straw. And <b>seaweed</b>.', 2600); }
  shotTargets() { return this.ai.targets(); }
  knifeTargets() {
    const ai = this.ai, B = ai.B, out = ai.targets().filter((T) => T.r < 0.33), P = this.P; if (B.state !== 'off' && B.state !== 'cut') { const bent = B.state === 'stun', p = V(B.pos.x, 0.5, B.pos.z); out.length = Math.min(out.length, out.length); const own = [{ a: p, b: V(B.pos.x, 2.2, B.pos.z), r: 0.5, reach: 2.2, hit: () => this.hitBarker(bent) }]; const near = (T) => Math.hypot(T.a.x - B.pos.x, T.a.z - B.pos.z) < 0.5; return [...own, ...out.filter((T) => !near(T)), ...this.ropeTargets()]; } void P; return [...out, ...this.ropeTargets()];
  }
  ropeTargets() { return this.P.moor.map((m, i) => ({ a: m.at, b: V(m.at.x, 0.8, m.at.z), r: 0.2, reach: 1.7, hit: () => this.cut(i) })).filter((_, i) => this.S[`kR${i}`] < 3); }
  hitBarker(bent) {
    const B = this.ai.B, A = this.g.audio, at = V(B.pos.x, 1.4, B.pos.z); if (bent) { if (this.bent === B.stunId || this.S.kStr >= 3) return; this.bent = B.stunId; A.tone({ pos: at, f: 880, type: 'triangle', d: 0.7, gain: 0.4, slide: 0.35, rev: 0.7 }); A.squeal(at, 1.3); this.fx.burst(V(B.pos.x, 2.2, B.pos.z), 30); this.set('kStr', this.S.kStr + 1); this.grace = 1.6; return; }
    A.hit('knock', { pos: at, gain: 1, rate: 0.7 }); this.fx.scatter(V(B.pos.x, 0.7, B.pos.z), 8, 'straw'); this.leg = (this.time - (this.legT || -9) < 7 ? this.leg || 0 : 0) + 1; this.legT = this.time; if (this.leg >= 3 && !(this.ai.sim && B.cool > 0)) { this.leg = 0; if (this.ai.sim) this.ai.stun(4.2); else this.sendHit('b', 2, V(0, 0, 1)); } else if (!this.told.leg) { this.told.leg = true; this.say('His stilts. <b>Keep cutting.</b>', 2000); }
  }
  onStun() { const B = this.ai.B; B.stunId = (B.stunId || 0) + 1; if (this.S.kStr < 3) this.say('<b>He is down. CUT A STRING.</b>', 2200); }
  onHunt(mine) { if (!mine) return; const A = this.g.audio; A.stinger(0.34); this.glitchBase = 0.5; this.g.player.shake = Math.max(this.g.player.shake, 0.5); if (!this.told.hunt) { this.told.hunt = true; this.say('<b>He has seen you.</b> A bullet or three slashes brings him down. Then cut.', 4600); } }
  hurt(from, by) { if (this.grace > 0) return; super.hurt(from, by); }
  // ten hearts: he costs you three, and throws you
  async die(by = 'prize') {
    if (by === 'barker' && !this.dying && !this.g.cheat.god) { if (this.grace > 0) return; if (this.hp > 3) { const p = this.g.player, B = this.ai.B, A = this.g.audio, d = V(p.pos.x - B.pos.x, 0, p.pos.z - B.pos.z).normalize(); this.hp -= 3; this.grace = 1.9; this.sting = 1; this.glitchBase = 0.9; p.shake = 1.6; p.vel.addScaledVector(d, 9); p.tYaw += 0.5; A.hit('slam', { gain: 1.1 }); A.stab(p.pos); A.tannoy(V(B.pos.x, 3, B.pos.z)); if (this.ai.sim) { this.ai.bset('wait'); B.rest = 2.3; B.from = p.pos.clone(); } return; } this.hp = 0; }
    return super.die(by);
  }
  backLine() { return this.stage() === 'knife' ? 'The front of the pier again. The rain never stopped.' : 'The big top. He can\'t get in here. <b>Ten hearts.</b> Again.'; }
  respawn() { const p = this.g.player; if (this.S.kKnife !== 'none') { p.pos.set(TENT.x + 2.6, 0, TENT.z - 1.4); p.setView(-PI / 2 - 0.5, 0); } else { p.pos.copy(this.P.start); p.setView(0, -0.02); } p.gy = 0; p.vel.set(0, 0, 0); if (this.ai.sim || !this.g.net.online) { this.ai.reset(false); if (this.ropes < 4 && this.S.kStr < 3) this.ai.start(0, -14); } }
  // his strings are gone: folds up, top first
  lieDown(k) { const ai = this.ai, B = ai.B; if (B.state === 'off') B.pos.set(1.5, 0, -45); B.state = 'cut'; B.say = 1e9; this.fell = Math.max(this.fell || 0, k); const e = k * k, b = k > 0.86 ? Math.sin((k - 0.86) / 0.14 * PI) * 0.035 : 0, f = Math.min(1, (k / 0.86) ** 2.4); void e; ai.bark.root.visible = true; ai.bark.pose({ pitch: -0.5 + 0.45 * k, reach: 0.5 * (1 - k), stun: 0.12 * k, glow: 1.6 * (1 - k) }); ai.bark.root.position.set(B.pos.x, 0.05 * f, B.pos.z); ai.bark.root.rotation.set((1.5 - b) * f, B.yaw, 0.04 * f, 'YXZ'); }
  barkerDown(live) { const ai = this.ai, B = ai.B, A = this.g.audio; if (B.state === 'off') B.pos.set(1.5, 0, -45); if (!live) { this.lieDown(1); return; } this.ai.reset(false); B.state = 'cut'; this.fell = 0; this.say('<b>That was the last one.</b>', 2000); const D = this.g.director, over = () => { this.L.markShadows(); this.say(this.ropes ? 'He was only ever <b>strings</b>. Cut the rest of the ropes.' : 'He was only ever <b>strings</b>. <b>Get in the boat.</b>', 5200); }, crash = () => { A.hit('slam', { pos: B.pos, gain: 1.2, ref: 4 }); A.powerDown(); this.fx.scatter(V(B.pos.x, 0.4, B.pos.z), 40, 'straw'); this.fx.puff(V(B.pos.x, 0.5, B.pos.z), { size: 1.6, life: 1.6, a: 0.3, col: 0x8a8478 }); };
    if (D.active || this.dying) { this.tween(2.1, (k) => this.lieDown(k), (k) => k * k).then(() => { crash(); over(); }); return; }
    // he looks up to see what happened to his strings
    const p = this.g.player.pos, f = V(p.x - B.pos.x, 0, p.z - B.pos.z); if (f.lengthSq() < 0.01) f.set(0, 0, 1); f.normalize(); let best = null; for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const q = f.clone().applyAxisAngle(V(0, 1, 0), a), e = V(B.pos.x + q.x * 4.4, 0, B.pos.z + q.z * 4.4); if (Math.abs(e.x) < 6 && this.ai.sight(B.pos.x, B.pos.z, e.x, e.z)) { best = q; break; } } const q = best || f, side = V(q.z, 0, -q.x), at = (d, s2, y) => V(B.pos.x + q.x * d + side.x * s2, y, B.pos.z + q.z * d + side.z * s2); B.yaw = Math.atan2(q.x, q.z); ai.bark.root.position.copy(B.pos); ai.bark.root.rotation.set(0, B.yaw, 0, 'YXZ'); ai.bark.pose({ stun: 0.5, glow: 1 });
    D.play(async (d) => {
      d.fov = 52; d.setShot(at(4.2, 0.9, 0.8), at(0, 0, 2.6)); this.L.snap(d.pos); this.aim(at(3.4, -2.2, 4.4), V(B.pos.x, 1.6, B.pos.z), 0xffd8a8, 16, 0.6); this.bolt(1); d.move({ path: [at(4.2, 0.9, 0.8), at(3.6, 0.7, 0.9)], look: [at(0, 0, 2.6), at(0, 0, 4.4)], dur: 2.2, ez: 'sine' }); await d.task(1.0, (k) => ai.bark.pose({ stun: 0.5 * (1 - k), pitch: -0.5 * k, glow: 1 + k }), 'sine'); A.say('barker', 'everybody wins…', { pos: V(B.pos.x, 2.6, B.pos.z), gain: 1.2, ref: 5 }); d.sub('<b>"EVERYBODY… WINS…"</b>', 2.4); await d.task(1.3, (k) => ai.bark.pose({ pitch: -0.5, reach: 0.4 * k, glow: 2 - k, t: this.time }), 'sine');
      A.squeal(V(B.pos.x, 2, B.pos.z), 0.9); d.fov = 58; d.setShot(at(1.4, 3.1, 1.5), at(0.4, 0, 2.2)); this.aim(at(4.2, -2.4, 4.6), at(1.6, 0, 0.6), 0xffd8a8, 20, 0.7); d.move({ path: [at(1.4, 3.1, 1.5), at(2.0, 2.8, 1.1)], look: [at(0.4, 0, 2.2), at(2.3, 0, 0.3)], dur: 1.9, ez: 'in' }); await d.task(1.9, (k) => this.lieDown(k), 'linear'); crash(); d.shake(1.3); await d.wait(1.5);
    }, { skippable: true }).then(() => { this.lieDown(1); this.L.key.intensity = 0; this.L.bolt = 0; this.L.snap(this.g.gfx.camera.position); over(); });
  }

  // ===================================================================== cutscenes
  bolt(near = 0.8) { const L = this.L; this.g.audio.thunder(0.25 + (1 - near) * 1.4, near); return this.tween(0.55, (k) => { L.bolt = (1 - k) * (Math.sin(k * 40) > -0.3 ? 1 : 0.15) * near; }, (k) => k).then(() => { L.bolt = 0; }); }
  async intro() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, film = g.gfx.film.uniforms, H = 1.62; this.startPose(); g.player.torch.on = false; film.fade.value = 1; g.ui.vhs('on');
    await D.play(async (d) => {
      d.fov = 44; d.setShot(V(-19, -2.0, -30), V(-4, 1.6, -45)); L.snap(d.pos); A.foghorn(0.7); d.fade(0, 1.8); const mv = d.move({ path: [V(-19, -2.0, -30), V(-16.5, -0.6, -38), V(-14.5, 1.4, -43)], look: [V(-4, 1.6, -45), V(-9.6, 1.9, -47)], dur: 8.2, ez: 'sine' }); await d.wait(1.6); this.bolt(0.9); await d.wait(1.0); g.ui.titlecard('LOW TIDE', 'LEVEL SEVEN'); await d.wait(3.6); g.ui.titlecard(null); this.bolt(0.6); await mv;
      d.fov = 40; d.setShot(V(-2.6, 1.0, -12.0), V(-3.4, 1.1, -14.2)); L.snap(d.pos); d.sub('Four ropes. One boat.', 3); await d.move({ path: [V(-2.6, 1.0, -12.0), V(-2.2, 1.6, -11.4)], look: [V(-3.4, 1.1, -14.2), V(-2.7, 4.2, -18)], dur: 3.8, ez: 'sine' });
      d.fov = 38; d.setShot(V(-3.9, 1.5, -2.4), V(-6.05, 1.95, -4.6)); L.snap(d.pos); d.move({ path: [V(-3.9, 1.5, -2.4), V(-4.4, 1.6, -3.4)], look: [V(-6.05, 1.95, -4.6), V(-6.05, 2.1, -4.3)], dur: 4.4, ez: 'sine' }); A.creak(V(-6, 2.6, -4), 1.2, 0.12, 200); await d.wait(1.5); d.sub('Every hook is empty.', 2.8); this.bolt(1); A.stinger(0.2); await d.wait(2.6);
      film.fade.value = 1; d.fov = 66; d.setShot(V(0, H, 7.4), V(0, 1.4, -10)); L.snap(d.pos); d.fade(0, 1.0); await d.wait(1.1);
    }); L.bolt = 0; film.fade.value = 0; g.ui.titlecard(null); this.startPose(); L.snap(V(0, H, 7.4)); this.arm(); A.click(); this.say('The same pier. The tide has gone a long way out. One light is still on, first stall on the left.', 5600);
  }
  async wakeCutscene() { // they come up over the side
    const g = this.g, D = g.director, A = g.audio, ai = this.ai; if (D.active) return; const L3 = ai.list.slice(0, 3); await D.play(async (d) => {
      d.fov = 50; d.setShot(V(-1.0, 1.5, -8.6), V(-7.6, 0.8, -9.6)); this.L.snap(d.pos); A.splash(V(-9, -1, -9), 0.8); L3.forEach((q, i) => { ai.off(q); q.state = 'cut'; q.m.reset(); q.m.root.visible = true; q.m.root.rotation.y = PI / 2; }); const put = (k) => L3.forEach((q, i) => { const e = clamp(k * 1.5 - i * 0.25); q.m.root.position.set(4.6 + 4.4 * (1 - e) , -1.3 + 1.3 * Math.min(1, e * 1.4), -20.6 - i * 1.5); q.m.root.rotation.y = -PI / 2 - 0.3; q.m.pose({ reach: 0.9 * (1 - e * 0.6), crouch: 0.6 * (1 - e), eyes: 0.5 + e, tilt: 0.3 * (i - 1), walk: e * 1.3, run: 0.3, t: this.time }); });
      d.setShot(V(-0.6, 1.35, -22.4), V(7.2, 0.7, -22)); this.L.snap(d.pos); this.aim(V(2.5, 3.8, -19.5), V(6.4, 0.4, -22), 0x9fb8d8, 14, 0.6); put(0); await d.wait(0.5); this.bolt(1); d.move({ path: [V(-0.6, 1.35, -22.4), V(0.4, 1.3, -22.3)], look: [V(7.2, 0.7, -22), V(5.4, 0.7, -22)], dur: 3.4, ez: 'sine' }); await d.task(2.9, (k) => put(k), 'linear'); A.say('prize', 'play with me.', { pos: V(5, 1, -22), gain: 1, ref: 3, choir: 2 }); d.sub('<i>"Play with me."</i>', 2.0); await d.wait(1.5);
    }, { skippable: true }); this.L.key.intensity = 0; this.L.bolt = 0; ai.reset(false); ai.next = 3; this.L.snap(g.gfx.camera.position);
  }
  async barkerCutscene() {
    const g = this.g, D = g.director, A = g.audio, ai = this.ai, B = ai.B, BK = ai.bark; if (this.S.kStr >= 3) return; if (D.active || this.dying || !this.running) { ai.start(0, -46); return; } ai.reset(false); B.state = 'cut'; B.pos.set(0, 0, -52); BK.root.visible = true; BK.root.position.copy(B.pos); BK.root.rotation.set(0, 0, 0); BK.pose({ glow: 0 });
    await D.play(async (d) => { d.fov = 46; d.setShot(V(1.2, 1.0, -44.4), V(0, 2.4, -52)); this.L.snap(d.pos); await d.wait(0.7); this.bolt(1); await d.wait(0.9); const at = V(0, 3, -50); A.squeal(at, 1.2); d.move({ path: [V(1.2, 1.0, -44.4), V(0.7, 1.2, -46.2)], look: [V(0, 2.4, -52), V(0, 2.7, -50)], dur: 3.8, ez: 'sine' }); await d.task(1.6, (k) => { B.pos.z = -52 + 1.8 * k; BK.root.position.copy(B.pos); BK.pose({ walk: k * 1.6, go: 1, glow: 1.6 * k, pitch: 0.1, t: this.time }); }, 'linear'); A.stilt(B.pos, 1); A.tannoy(at, 'come back!', 1.3); d.sub('<b>"COME BACK."</b>', 2.0); this.bolt(0.8); await d.task(1.4, (k) => BK.pose({ glow: 1.6, point: k, pitch: 0.15, t: this.time }), 'sine'); }, { skippable: true });
    this.L.bolt = 0; this.L.snap(g.gfx.camera.position); if (this.S.kStr < 3) ai.start(0, -50); ai.next = 5; this.note('bark', 'The Barker is on <b>three strings</b>. A bullet, or three slashes at his stilts, brings him down. Cut one string each time. He can\'t get into the <b>big top</b> or the <b>hut</b>.'); this.say('He is back. Look at him in the lightning: <b>he is on strings.</b>', 5200);
  }
  async ending() {
    const g = this.g, D = g.director, A = g.audio, L = this.L, P = this.P, ai = this.ai, film = g.gfx.film.uniforms, B = P.boat, sea = BOAT.sea; this.running = false; if (this.focus) { this.leaveFocus(); this.leaveFocusSilently(); } if (this.cue) this.cue.classList.add('hidden'); g.player.torch.on = false; g.gun.drawn = false; g.gun.hud(); ai.reset(false); P.setBoat(sea); const N = ai.list.length, eyes = new THREE.Group(), em = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.5, 0.15), fog: false, transparent: true, opacity: 0, depthTest: false }); for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), em); q.position.set((i % 7) * 0.7 - 2.1 + Math.sin(i * 9) * 0.25 + s * 0.055, 0, Math.floor(i / 7) * 0.9 - 1.6 + Math.cos(i * 5) * 0.3); eyes.add(q); } eyes.position.set(-13, sea - 0.25, BOAT.z); eyes.visible = false; this.scene.add(eyes);
    await D.play(async (d) => {
      const bob = (t) => { B.position.y = sea + 0.06 * Math.sin(t * 1.3); B.rotation.z = 0.05 * Math.sin(t * 1.1); B.rotation.x = 0.03 * Math.sin(t * 0.9); }, out = (a, b, s, f, ez = 'linear') => d.task(s, (k) => { B.position.x = BOAT.x - (a + (b - a) * k); bob(this.time); f(k); }, ez);
      // over the side
      d.fov = 62; d.setShot(V(-8.3, 1.6, BOAT.z + 0.4), V(-10, -3, BOAT.z)); L.snap(d.pos); A.creak(V(-9, 1, BOAT.z), 1.4, 0.2, 90); await d.move({ path: [V(-8.3, 1.6, BOAT.z + 0.4), V(-9.6, 0.9, BOAT.z + 0.3), V(BOAT.x, sea + 0.95, BOAT.z + 0.9)], look: [V(-10, -3, BOAT.z), V(-9, -2, BOAT.z)], dur: 2.8, ez: 'inOut' }); A.splash(null, 0.8); d.shake(0.7);
      // rowing backwards, so you have to watch it go
      const seat = (k) => { d.pos.set(B.position.x - 0.35, B.position.y + 0.95, BOAT.z + 0.15); d.look.lerp(V(-8.5, 0.9 + 0.4 * k, BOAT.z), 0.08); d.roll = B.rotation.z * 0.6; }; let row = 0; const oar = (k) => { const n = Math.floor(k * 4); if (n !== row) { row = n; A.splash(null, 0.35); A.creak(null, 0.5, 0.08, 150); } };
      ai.list.forEach((q, i) => { q.state = 'cut'; q.m.reset(); q.m.root.visible = true; q.m.root.position.set(-8.93, 0.96, BOAT.z - 2.6 + i * 1.3); q.m.root.rotation.y = -PI / 2; q.m.pose({ eyes: 1.4, reach: 0.4, tilt: 0.3 * (i % 2 ? 1 : -1), nod: 0.2 }); }); d.sub('They climb up on the rail to watch you go.', 3.4); this.aim(V(-13, 4.5, BOAT.z + 5), V(-8.9, 1.6, BOAT.z), 0xffd2a0, 22, 0.6); await out(0, 7, 5.0, (k) => { seat(k); oar(k); }, 'in'); this.bolt(1); A.say('prize', 'come back!', { pos: V(-8, 1, BOAT.z), gain: 1.2, ref: 5, choir: 4 }); await out(7, 12, 4.2, (k) => { seat(1); oar(k); }); d.sub('One of them waves.', 2.6); await out(12, 15, 3.2, (k) => { seat(1 + k); const q = ai.list[N - 1]; q.m.pose({ eyes: 1.4, reach: 1, flail: 0.5, t: this.time }); });
      // low tide
      L.key.intensity = 0; eyes.visible = true; eyes.position.x = B.position.x + 2.5; eyes.rotation.y = PI / 2; d.fov = 56; d.setShot(V(B.position.x + 0.3, sea + 1.0, BOAT.z + 0.4), V(B.position.x + 3, sea, BOAT.z)); A.tension(0.6); d.sub('The water is very clear tonight.', 3); await d.move({ path: [d.pos.clone(), V(B.position.x + 0.85, sea + 0.95, BOAT.z)], look: [V(B.position.x + 3, sea, BOAT.z), V(B.position.x + 2.4, sea - 0.6, BOAT.z - 0.1)], dur: 2.8, ez: 'sine' }); d.task(2.4, (k) => { em.opacity = k; eyes.position.y = sea - 0.25 + 0.12 * k; }, 'in'); await d.wait(1.7); A.stinger(0.34); d.glitch(0.8, 0.7); await d.wait(1.2);
      eyes.position.x = B.position.x; eyes.rotation.y = 0; const bx = B.position.x, ey = V(bx - 4, 3.4, BOAT.z + 12); this.aim(V(bx + 5, 6, BOAT.z + 6), B.position.clone(), 0xa8c0e0, 170, 0.35); d.roll = 0; d.fov = 40; d.setShot(ey, B.position.clone()); this.bolt(0.9); d.sub('You keep the knife.', 2.6); await d.move({ path: [ey, V(bx - 5, 7.5, BOAT.z + 14)], look: [B.position.clone(), B.position.clone().add(V(1, 0, 0))], dur: 3.6, ez: 'sine' }); A.duckAll(0.0001, 0.4); await d.task(0.9, (k) => { film.fade.value = k; }); await d.wait(0.5);
    }, { skippable: true }); eyes.removeFromParent(); film.fade.value = 1; L.bolt = 0; L.key.intensity = 0; A.duckAll(1, 0.3); ai.list.forEach((q) => { q.m.root.visible = false; q.state = 'off'; }); g.ui.titlecard(null); A.leavePier(); A.tension(0);
  }

  // ===================================================================== hints / objective
  hint() { this.hintFrom({ knife: ['One light is still on.', 'First stall on the left, through the arch. The gun case.', 'Look at the knife in the case and press E.'], rope: ['Four ropes hold the lifeboat up. Look for red lanterns.', 'Every rope is tied to an iron post with a red lantern. Stand next to one and slash, or press E three times.', 'The posts: past the first stalls on the left, by the generator hut, opposite the big top, and near the big wheel.'], bark: ['The Barker is on three strings.', 'Shoot him, or slash his stilts three times, and he goes down. While he is bent over, slash him once.', 'Do that three times. Rest in the big top: he can\'t get in.'], boat: ['The boat is in the water.', 'It is at the left-hand rail, near the big wheel.', 'Look over the rail there and press E.'] }); }
  objective() {
    const st = this.stage(), h = Math.max(0, this.hp), hp = `<span class="hp">${'♥'.repeat(h)}<s>${'♥'.repeat(HEARTS - h)}</s></span><br>`, B = this.ai.B.state !== 'off' && this.S.kStr < 3 ? `<br>The Barker: <b>${3 - this.S.kStr}</b> string${this.S.kStr === 2 ? '' : 's'} left.` : ''; return hp + { knife: 'Find something sharp.<br>One light is still on: the shooting gallery.', rope: `Cut the ropes: <b>${this.ropes}</b> left.<br>Look for the red lanterns.${B}`, bark: `<b>CUT HIS STRINGS.</b>${B}`, boat: '<b>GET IN THE BOAT.</b><br>Left-hand rail, near the big wheel.' }[st];
  }
  inventoryList() { const out = [{ id: 'torch', name: 'torch [F]' }]; if (this.S.kKnife !== 'none') out.push({ id: 'kKnife', name: 'knife [V]' }); if (this.g.gun.have) out.push({ id: 'pGun', name: 'revolver [G]' }); return out.map((o) => ({ ...o, icon: this.g.ui.icon('l7' + o.id, this.models[o.id]) })); }
  netFields() { return { ...super.netFields(), rd: null }; }
  event() { const A = this.g.audio, p = this.g.player.pos; this.nextEvent = 11 + Math.random() * 16; if (Math.random() < 0.72) this.bolt(0.35 + Math.random() * 0.65); else if (Math.random() < 0.5) A.foghorn(0.7); else A.creak(V(p.x + 4, 3, p.z - 4), 1.6, 0.14, 70); }
  update(dt, t) { this.grace = Math.max(0, (this.grace || 0) - dt); super.update(dt, t); this.drawStrings(dt); }
}
