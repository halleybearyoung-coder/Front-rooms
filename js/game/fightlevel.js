// Shared by the levels where things can be fought: ten hearts, the revolver and the knife, being hit, dying, the pulse in your ears,
// the banner at the top of the screen, and passing hits to whichever player's machine is moving the enemies.
import * as THREE from 'three';
import { LevelBase } from './levelbase.js';
import { crowd } from './heart.js';
import { knifeModel } from './knife.js';
import { flashlightModel } from '../world/props.js';
import { revolver } from './gun.js';

export const HEARTS = 10, V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const TOOLS = { torch: { scale: 1.6, name: 'FLASHLIGHT', desc: '' } };
export class FightLevel extends LevelBase {
  constructor(game, W, { no, items, defaults, label }) {
    super(game, { scene: W.scene, items: { ...TOOLS, ...items }, defaults, label }); this.no = no; this.HP = HEARTS; Object.assign(this, { W, P: W.P, L: W.lights, fx: W.fx, M: W.M, lite: !!game.gfx.q.lite, hasTorch: true, deaths: 0, hp: HEARTS, grace: 0, told: {}, glitchBase: 0, nextEvent: 14, seq: 0, seen: {}, sting: 0 }); const m0 = game.W.M; this.models = { torch: flashlightModel(m0), pGun: revolver({ steel: new THREE.MeshStandardMaterial({ color: 0x565a60, metalness: 1, roughness: 0.25 }), wood: m0.cherry, dark: new THREE.MeshBasicMaterial({ color: 0x040404 }), brass: m0.brass }), kKnife: knifeModel({ steel: new THREE.MeshStandardMaterial({ color: 0xc4cad0, metalness: 0.7, roughness: 0.32 }), wood: m0.cherry, brass: m0.brass }, this.lite) }; this.cue = document.getElementById('faces');
  }
  // both are yours by now. Somebody who starts here is lent them
  arm() { const g = this.g; if (!g.gun.have) g.gun.lend(); if (!g.knife.have) g.knife.give(false); g.gun.hud(); }
  save() { return { ...super.save(), hp: this.hp }; } restore(d) { super.restore(d); this.hp = d.hp || HEARTS; this.world(); this.arm(); } catchUp() { this.world(); this.arm(); } resumePose() { this.respawn(); }
  threats() { return crowd(this.ai, this.fearOf()); } fearOf() { return {}; }
  world() {} onKill() {} onStun() {} onHunt() {} onLost() {} event() {} step2() {} cueText() { return null; } bossDist() { return 99; } hunting() { return 0; }
  heal(n) { const h = this.hp; this.hp = Math.min(HEARTS, this.hp + n); return this.hp - h; }
  // the knife comes out for anything that needs cutting
  swing(fn) { const K = this.g.knife, G = this.g.gun; if (this.time - (this.cutT ?? -9) < 0.42) return; this.cutT = this.time; if (G.drawn) { G.drawn = false; G.hud(); } K.slash(); K.did = true; fn(); }
  onShot() { const p = this.g.player.pos; if (this.ai.sim && this.ai.hear) this.ai.hear(p.x, p.z); } onRemoteShot(x) { if (this.ai.sim && this.ai.hear) this.ai.hear(x.x, x.z); }
  shotTargets() { return this.ai.targets(); } knifeTargets() { return this.ai.targets(true).filter((t) => !t.boss); }
  sendHit(id, dmg, dir) { this.ph = [++this.seq, id, dmg, dir.x.toFixed(2), dir.z.toFixed(2)].join(','); }
  aim(p, at, col, i, ang = 0.5) { const k = this.L.key; k.color.setHex(col); k.angle = ang; k.position.copy(p); k.target.position.copy(at); k.intensity = i; }
  hurt(from, by, n = 1) { const g = this.g; if (this.dying || g.cheat.god || !this.running || this.inspecting || g.director.active || this.grace > 0) return; const p = g.player, A = g.audio, d = V(p.pos.x - from.x, 0, p.pos.z - from.z).normalize(); this.hp -= n; this.grace = n > 1 ? 1.8 : 0.7; this.sting = 1; if (p.seat) p.stand(); p.vel.addScaledVector(d, n > 1 ? 7 : 3); p.shake = Math.max(p.shake, n > 1 ? 1.6 : 1); this.glitchBase = n > 1 ? 0.8 : 0.5; A.thud(V(p.pos.x, 1.3, p.pos.z), 0.8); this.hurtSound(by, n); A.gasp(null); if (this.hp <= 0) this.die(by); else this.hurtTip(by, n); }
  hurtSound() { this.g.audio.stab(this.g.player.pos); } hurtTip() {}
  // dieShot(d, {by, at, f, side, low}) is how it looks; deathCard(by) → [big, small]; wakeLine() what you are told afterwards
  async die(by) {
    if (this.g.cheat.god || this.dying) return; this.dying = true; this.deaths++; this.hp = 0; const g = this.g, A = g.audio, D = g.director, ply = g.player, film = g.gfx.film.uniforms, ai = this.ai; if (this.inspecting) this.closeInspect(); if (this.focus) { this.leaveFocus(); this.leaveFocusSilently(); } if (ply.seat) ply.stand(true); g.gun.aiming = false; const at = ply.pos.clone(), f = V(-Math.sin(ply.yaw), 0, -Math.cos(ply.yaw)), o = { by, at, f, low: V(at.x, 0.3, at.z), side: V(f.z, 0, -f.x) };
    await D.play(async (d) => { d.fov = 72; g.ui.vhs('on'); A.stinger(0.5); A.thud(null, 1); await this.dieShot(d, o); }, { skippable: false, letterbox: false });
    await D.play(async (d) => { film.fade.value = 1; film.glitch.value = 0; this.L.key.intensity = 0; d.roll = 0; A.tension(0); ai.list.forEach((q) => { if (q.state === 'cut') ai.off(q); }); await d.wait(0.6); g.ui.titlecard(...this.deathCard(by)); await d.wait(2.7); g.ui.titlecard(null); this.respawn(); d.fov = 72; const e = 1.62 + (ply.gy || 0); d.setShot(V(ply.pos.x, e, ply.pos.z), V(ply.pos.x - Math.sin(ply.yaw) * 3, e - 0.1, ply.pos.z - Math.cos(ply.yaw) * 3)); this.L.snap(d.pos); await d.wait(0.4); await d.fade(0, 1); }, { skippable: false, letterbox: false });
    film.fade.value = 0; this.dying = false; this.hp = HEARTS; this.arm(); if (g.gun.have) g.gun.refill(); this.say(this.wakeLine(), 4400);
  }
  // hearts, then whatever there is to do
  objective() { const h = Math.max(0, this.hp); return `<span class="hp">${'♥'.repeat(h)}<s>${'♥'.repeat(HEARTS - h)}</s></span><br>${this.goal()}`; }
  tools() { const out = [{ id: 'torch', name: 'torch [F]' }, { id: 'kKnife', name: 'knife [V]' }]; if (this.g.gun.have) out.push({ id: 'pGun', name: 'revolver [G]' }); return out; }
  inventoryList() { return [...this.tools(), ...this.extras()].map((o) => ({ ...o, icon: this.g.ui.icon(`l${this.no}${o.id}${o.v || ''}`, this.models[o.id]) })); } extras() { return []; }
  netFields() { return { ...this.ai.broadcast(), ph: this.ph || null, dd: this.dying ? 1 : null, st: this.g.player.seat ? 1 : null }; }
  applyPlayers(players, me) { this.ai.apply(players, me); if (!this.ai.sim) return; for (const [u, q] of Object.entries(players || {})) if (q && q.lvl === this.no && u !== me && q.ph && this.seen[u] !== q.ph) { const first = this.seen[u] === undefined; this.seen[u] = q.ph; const [n, id, dmg, x, z] = String(q.ph).split(','); if (first && +n > 1) continue; if (id === 'b') this.ai.stun(+dmg || 1.5); else if (Number.isNaN(+id)) this.onHit && this.onHit(id); else if (this.ai.list[+id]) this.ai.hurt(this.ai.list[+id], +dmg, V(+x, 0, +z)); } }
  update(dt, t) {
    const g = this.g, A = g.audio, film = g.gfx.film.uniforms, ply = g.player, ai = this.ai; this.time += dt; this.grace = Math.max(0, this.grace - dt); this.updateTweens(dt); if (!g.net.online) ai.sim = true; const busy = g.director.active || this.dying, live = this.running && !busy && !this.inspecting; ai.update(dt, t, live || (this.running && g.net.online && !this.dying && ai.sim)); this.step2(dt, t, live); if (this.hp !== this._hp) { this._hp = this.hp; this._hudT = -1; }
    const bd = this.bossDist(), hunt = live ? this.hunting() : 0, b = clamp(Math.max(hunt * (0.55 + 0.45 * (1 - bd / 12)), 0.45 * (1 - bd / 9), 0.5 * (1 - ai.near / 6), (1 - this.hp / HEARTS) * 0.8)); this.sting = Math.max(0, this.sting - dt * 1.4); this.glitchBase = Math.max(0, this.glitchBase - dt * 1.3); if (!g.director.active) { film.pulse.value += (Math.max(b * 0.6, this.sting, (1 - this.hp / HEARTS) * 0.9) - film.pulse.value) * Math.min(1, dt * 7); film.glitch.value = Math.max(this.glitchBase, hunt * 0.04); if (this._ten === undefined || Math.abs(this._ten - b) > 0.12) { this._ten = b; A.tension(b * 0.9); } }
    if (this.cue) { const c = live ? this.cueText() : null, on = !!c, txt = c ? c[0] : '', bh = !!(c && c[1]); if (on !== this._cue || txt !== this._ct || bh !== this._cb) { this._cue = on; this._ct = txt; this._cb = bh; this.cue.classList.toggle('hidden', !on); this.cue.classList.toggle('behind', bh); this.cue.textContent = txt; } }
    if (live && (this.nextEvent -= dt) <= 0) { this.nextEvent = 16 + Math.random() * 20; this.event(); } if (!this.inspecting) this.inspectLight.intensity = 0; this.updateCommon(dt, t); this.torchK = this.inspecting ? 0.012 : Math.max(0.06, Math.min(1, Math.pow(Math.min(this.nearDist ?? 9, this.wallDist()) / 2.4, 2)));
  }
  // leaving: put away everything that belongs to playing
  wrapUp() { const g = this.g; this.running = false; if (this.focus) { this.leaveFocus(); this.leaveFocusSilently(); } if (this.cue) this.cue.classList.add('hidden'); if (g.player.seat) g.player.stand(true); g.player.torch.on = false; g.gun.drawn = false; g.gun.hud(); this.ai.reset(); }
}
