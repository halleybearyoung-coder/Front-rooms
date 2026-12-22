// The dev panel: teleport, items, frozen entities, no dying, flying, skipping steps and jumping between levels.
// Opened with ` (or DEV in the pause menu) and locked with a password. Only a slow, salted hash of the password is kept here.
// It is a lock on the door, not a vault: this all runs in the player's own browser, so somebody who edits the page can get past it.
// That is why any run that has had the panel open is marked, and never reaches the leaderboard.
import { ROOMS } from './motel/motel.js';
import { OFFICE } from './mall/mall.js';
import { zoneAt as aquaZone } from './aqua/aqua.js';
import { inTent, inHut } from './pier/pier.js';
import { escapeHtml } from './game/ui.js';

const LOCK = { salt: '352d81dfeaef9babc347075d7b3d1c52', hash: 'dc78b5db38332fc24b98ba89f9380b9bbc8d1ff49c57c75392bdee8c0e436ec7', rounds: 310000 };
const PI = Math.PI, $ = (id) => document.getElementById(id), bytes = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
async function rightPassword(text) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(text), 'PBKDF2', false, ['deriveBits']);
  const got = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(LOCK.salt), iterations: LOCK.rounds }, k, 256));
  return got.every((v, i) => v === bytes(LOCK.hash)[i]);
}

// ------------------------------------------------------------------ what each level has
// at(level) → [name, x, z, yaw]. Yaw 0 looks along −z, PI along +z, −PI/2 along +x, PI/2 along −x.
const E = PI / 2;
const PLACES = {
  1: (L) => { const P = L.P, d = P.sideboard.drawers[1], m = P.dining.music.root.position; return [['Couch', -2.2, 0.5, 0], ['TV', -2, -1.7, 0], ['Grandfather clock', 1.6, -0.45, -E], ['Fireplace', -5.2, 0, E], ['Sideboard', d.x - 1.1, (d.za + d.zc) / 2, -E], ['Music box', m.x, m.z + 1.6, 0], ['Fuse box closet', 6.0, -0.3, -E], ['Phone', 5.4, 0.45, 0], ['Front door', 5, 2.7, PI], ['Stairs', 7.4, 3.75, 0]]; },
  2: (L) => { const c = L.car, b = L.P.booth.doorPos; return [['Arrival door', 0, 3.3, PI], ['Pay station', 0.4, 6.3, PI], ['Breaker cabinet', -15, -20.5, 0], ['My car', c.x + c.dir.z * 1.7, c.z - c.dir.x * 1.7, Math.atan2(c.dir.z, -c.dir.x)], ['Booth', b.x, b.z - 1.2, PI], ['Gate reader', 9, 18.9, PI], ['Shop window', L.P.windowPos.x, -19.6, 0], ['Electric fence', -19.4, 0, E]]; },
  3: (L) => { const R = ROOMS[L.room]; return [['Lobby', 0, 6.4, 0], ['Behind the desk', -4.2, 1.35, 0], ['My room', R.X(1.35), R.z1 - 1.75, R.s > 0 ? E : -E], ['Corridor, far end', 0, -20.6, 0], ['Pump room', -3.7, -23, 0], ['Pool, shallow end', 3.2, -22, -E], ['Pool, deep end', 13, -22.4, 0, 'drained'], ['Service passage', 7.5, -9, 0]]; },
  4: (L) => { const t = L.P.token.position; return [['Entrance', 0, 6.2, 0], ['Fountain (token)', t.x * 1.32, -15.5 + (t.z + 15.5) * 1.32, Math.atan2(t.x, t.z + 15.5), -0.55], ['Claw machine', 11.6, -1.6, -E], ['Security office', 8.4, OFFICE.doorZ - 0.3, -E], ['Mall power', 7.4, -22.4, PI], ['Hollis & Finch lights', -12.8, -23.9, E], ['Santa', 0, -23.6, 0], ['Shutter keypad', 4.4, -39, 0, -0.22], ['The Front Room', 0.5, -41.4, 0], ['The front door', 2, -47.7, 0]]; },
  5: () => [['Ticket hall', 0, 6.3, 0], ['Staff door', 5.9, 3.6, -E], ['Touch pool (key)', 5.24, -21.6, 0, -0.75], ['Diver\'s case', -3.7, -24.4, E], ['Pump room', 6.0, -4.9, PI, -0.35], ['Keeper\'s office', 6.6, -10.4, E], ['Feeding console', 0, -26.4, 0, -0.3], ['Tunnel (handle)', -12.3, -5.9, -0.7, -0.3], ['Dive room', 11.4, -25.2, -0.9], ['Winch', 10.9, -27.7, 0, -0.3]],
  6: () => [['Front door', 0, 7.0, 0], ['Shooting gallery', -4.2, -3.8, E, -0.25], ['Zora', -6.3, -11.2, E], ['Generator hut', 4.0, -29.2, -E], ['Generator', 6.5, -29.1, -E, -0.3], ['Big top (key)', -1.4, -38.4, 1.2, 0.5], ['Everybody Wins', 4.2, -40.6, -E], ['Control booth', 5.4, -49.2, 0, -0.35], ['Big wheel', 0, -53.6, 0]],
  7: () => [['Front door', 0, 7.0, 0], ['Shooting gallery (knife)', -4.2, -3.8, E, -0.25], ['Rope 1', -2.6, -14.2, E, -0.5], ['Rope 2', 2.5, -25.3, -E, -0.5], ['Rope 3', 2.4, -33.4, -E, -0.5], ['Rope 4', 2.3, -45.5, 0, -0.5], ['Toffee apples', -4.4, -21, E, -0.25], ['Zora', -6.3, -11.2, E], ['Big top (safe)', -1.4, -38.4, 1.2, 0.2], ['Lifeboat', -7.7, -47, E, -0.2]],
};
// [state key, name]. Level 1's torch isn't shared state, so it has its own case below.
const ITEMS = {
  1: [['torch', 'Flashlight'], ['remote', 'TV remote'], ['batteries', 'Batteries'], ['fuse', 'Fuse'], ['key', 'Brass key']],
  2: [['fob', 'Key fob'], ['ticket', 'Parking ticket'], ['iron', 'Tyre iron'], ['jump', 'Jump starter'], ['pass', 'Exit pass']],
  3: [['mKey', 'Room key'], ['mWheel', 'Valve wheel'], ['mStaff', 'Staff keys']],
  4: [['aToken', 'Arcade token'], ['aKeys', 'Guard\'s keys'], ['aKey', 'Front door key']],
  5: [['uKey', 'Staff key'], ['uCrank', 'Winch handle']],
  6: [['pGun', 'Revolver'], ['pKey', 'Ride key']],
  7: [['kKnife', 'Knife']],
};
// what finishing each step changes; the keys are the names each level's own stage() uses
const STEPS = {
  1: { torch: ['Find the flashlight', { torch: 1 }], remote: ['Find the remote', { remote: 'inv' }], batteries: ['Find batteries', { batteries: 'inv' }], tv: ['Turn on the TV', { tvOn: true }], clock: ['Set the clock', { clockSolved: true }], takefuse: ['Take the fuse', { fuse: 'inv' }], fusebox: ['Restore the power', { fuse: 'used', power: true }], phone: ['Answer the phone', { phone: 'answered' }], music: ['Open the music box', { music: true }], takekey: ['Take the brass key', { key: 'inv' }], deadbolt: ['Unlock the deadbolt', { key: 'used', deadbolt: true }], code: ['Enter the door code', { keypad: true }], door: ['Leave the house', { doorOpen: true }] },
  2: { fob: ['Find the key fob', { fob: 'inv' }], findcar: ['Find your car', { carOpen: true, ticket: 'inv' }], trunk: ['Search the trunk', { iron: 'inv' }], padlock: ['Break the padlock', { iron: 'used', padlock: true }], breakers: ['Restore the power', { lotPower: true }], booth: ['Get the jump starter', { boothOpen: true, jump: 'inv' }], jump: ['Start the car', { jump: 'used', carReady: true }], pay: ['Pay for parking', { pass: 'inv' }], gate: ['Open the gate', { pass: 'used', gateOpen: true }], drive: ['Drive out', { gone: true }] },
  3: { key: ['Get your room key', { mKey: 'inv' }], room: ['Unlock your room', { mOpen: true }], case: ['Open the suitcase', { mCase: true }], wheel: ['Take the valve wheel', { mWheel: 'inv' }], staff: ['Take the staff keys', { mStaff: 'inv' }], pump: ['Unlock the pump room', { mStaff: 'used', mPump: true }], fit: ['Fit the valve wheel', { mWheel: 'used', mFit: true }], valves: ['Set the gauges', (L) => ({ mV0: L.targets[0], mV1: L.targets[1], mV2: L.targets[2] })], lever: ['Drain the pool', { mDrain: true }], door: ['Check out', { mGone: true }] },
  4: { token: ['Find the token', { aToken: 'inv' }], claw: ['Win the guard\'s keys', { aToken: 'used', aKeys: 'inv' }], office: ['Unlock security', { aKeys: 'used', aOffice: true }], power: ['Turn on the mall', { aPower: true }], cams: ['Watch cameras 1 to 3', { cams: [0, 1, 2] }], lights: ['Light Hollis & Finch', { aHF: true }], cam4: ['Watch camera 4', { cams: [3] }], code: ['Open the shutter', { aShut: true }], key: ['Take the door key', { aKey: 'inv' }], door: ['Go through the door', { aGone: true }] },
  5: { key: ['Take the staff key', { uKey: 'inv' }], staff: ['Unlock the staff door', { uKey: 'used', uStaff: true }], pump: ['Start the pumps', { uPump: true }], board: ['Read the feeding order', { order: true }], feed: ['Ring for feeding time', { uFeed: true }], handle: ['Take the winch handle', { uCrank: 'inv' }], winch: ['Crank the bell down', { uCrank: 'used', uFit: true, uBell: true }], bell: ['Get in the bell', { uGone: true }] },
  6: { gun: ['Take the revolver', { pGun: 'inv' }], lock: ['Shoot the padlock off', { pHut: true }], gen: ['Start the generator', { pGen: true }], key: ['Get the ride key', { pKey: 'inv' }], booth: ['Start the big wheel', { pKey: 'used', pRide: true }], ride: ['Bring the red car down', { pCar: true }], car: ['Get in the red car', { pGone: true }] },
  7: { knife: ['Take the knife', { kKnife: 'inv' }], rope: ['Cut every rope', { kR0: 3, kR1: 3, kR2: 3, kR3: 3 }], bark: ['Cut all three strings', { kStr: 3 }], boat: ['Get in the boat', { kGone: true }] },
};
const ANSWERS = {
  1: (L) => [['Remote', `${['left', 'middle', 'right'][L.cushionIdx]} cushion`], ['Batteries', `drawer ${L.drawerIdx + 1}`], ['Clock', L.clockText()], ['Music box', L.phoneDigits.join(' ')], ['Door code', L.code]],
  2: (L) => [['Breakers', L.amps.map((a, i) => (L.solution & (1 << i) ? `<b>${a}</b>` : a)).join(' ')], ['They add up to', L.target], ['Parking fee', `$${L.fee}`]],
  3: (L) => [['Your room', ROOMS[L.room].n], ['Suitcase', L.combo.join(' ')], ['Gauges', L.targets.join(' ')]],
  4: (L) => [['Shutter code', L.code.join('')]],
  5: (L) => [['Feeding order', L.order.map((k) => ['Jellyfish', 'Ray', 'Eel', 'Crab', 'Octopus', 'Shark'][k]).join(', ')]],
  6: () => [['Padlock', 'shoot it'], ['Ride key', 'shoot the red balloon with the key']],
  7: () => [['Ropes', 'red lanterns: slash each one three times'], ['The Barker', 'one bullet or three slashes, then cut a string; three times'], ['Safe places', 'the big top and the generator hut']],
};

export class DevPanel {
  // api: game, gfx, ui, net, player, director, audio, lock(), start(seed, intro, no), relaunch(no), levels
  constructor(api) {
    Object.assign(this, api); this.open = false; this.unlocked = sessionStorage.getItem('fr_dev') === '1'; this.el = $('dev'); this.cheat = this.game.cheat;
    for (const n of ['keydown', 'keyup', 'keypress']) this.el.addEventListener(n, (e) => { e.stopPropagation(); if (n === 'keydown' && (e.key === 'Escape' || e.code === 'Backquote')) { e.preventDefault(); this.close(); } }); // typing here must not walk, interact or open chat
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.act(b.dataset.do, b.dataset.arg); });
    this.el.addEventListener('input', (e) => { const k = e.target.dataset.slide; if (k) { this.cheat[k] = +e.target.value; e.target.nextElementSibling.textContent = `${this.cheat[k]}×`; this.apply(); } });
    this.el.addEventListener('submit', (e) => { e.preventDefault(); this.login(); });
  }
  get L() { return this.game.level; }
  get no() { return this.game.levelNo; }

  // ------------------------------------------------------------------ open, close, unlock
  toggle() { if (this.open) this.close(); else this.show(); }
  show() {
    if (this.open || this.game.mode !== 'play') return; this.open = true; $('pause').classList.add('hidden'); $('gate').classList.add('hidden'); this.player.enabled = false; this.player.keys = {}; this.el.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock(); if (this.unlocked) this.body(); else this.loginForm();
  }
  close() {
    if (!this.open) return; this.open = false; clearInterval(this.timer); if (document.activeElement) document.activeElement.blur(); this.el.classList.add('hidden'); this.el.innerHTML = ''; this.player.keys = {};
    this.player.enabled = !this.director.active && !this.L.focus && !this.L.inspecting && !(this.director.handback > 0); this.lock();
  }
  loginForm(msg = '') { this.el.innerHTML = `<form><div class="dev-head">DEV PANEL <button type="button" data-do="close">✕</button></div><input id="dev-pass" type="password" placeholder="password" autocomplete="off" spellcheck="false" /><button class="btn primary">UNLOCK</button><div class="dev-msg">${msg}</div></form>`; setTimeout(() => { const i = $('dev-pass'); if (i) i.focus(); }, 0); }
  async login() {
    const text = $('dev-pass').value; if (!text || this.busy) return; if (!(window.crypto && crypto.subtle)) { this.loginForm('Needs https or localhost.'); return; } this.busy = true; let ok = false; try { ok = await rightPassword(text); } catch (e) { console.error(e); } this.busy = false; if (!this.open) return;
    if (!ok) { this.game.audio.ok && this.game.audio.keyError(null); this.loginForm('Wrong password.'); return; } this.unlocked = true; sessionStorage.setItem('fr_dev', '1'); this.body();
  }
  // from here on this run belongs to the dev panel, for everyone in the room
  mark() { if (this.game.dev) return; this.game.dev = true; if (this.net.online) this.net.setState({ dev: true }); }

  // ------------------------------------------------------------------ the panel
  body() {
    this.mark(); const c = this.cheat, on = (k, name) => `<button class="dev-sw ${(k === 'frozen' ? this.game.frozen : c[k]) ? 'on' : ''}" data-do="flip" data-arg="${k}">${name}</button>`, slide = (k, name, max) => `<div class="dev-row"><label>${name}</label><input type="range" min="1" max="${max}" step="0.5" value="${c[k]}" data-slide="${k}" /><span>${c[k]}×</span></div>`, L = this.L, online = this.net.online;
    const own = this.no !== 6 ? `<button data-do="gun" ${this.game.gun.have ? 'disabled' : ''}>Revolver${this.game.gun.have ? ' ✓' : ''}</button>` : '', ammo = this.game.gun.have ? '<button data-do="ammo">Fill up on cartridges</button>' : '', items = own + ammo + ITEMS[this.no].map(([k, n]) => { const s = this.has(k); return `<button data-do="give" data-arg="${k}" ${s === 'none' ? '' : 'disabled'}>${n}${s === 'inv' ? ' ✓' : s === 'used' ? ' (used)' : ''}</button>`; }).join(''), step = STEPS[this.no][L.stage()];
    const mates = online ? Object.entries(this.game.players).filter(([u, p]) => u !== this.net.uid && p && p.lvl === this.no).map(([u, p]) => `<button data-do="mate" data-arg="${u}">→ ${escapeHtml(p.name)}</button>`).join('') : '';
    this.el.innerHTML = `<div class="dev-head">DEV PANEL <button data-do="close" title="close">✕</button></div>
      <div class="dev-live" id="dev-live"></div>
      <h4>CHEATS</h4><div class="dev-grid">${on('frozen', 'Pause entities')}${on('god', 'Can\'t die')}${on('fly', 'Fly through walls')}<button data-do="home">Send them home</button></div>${slide('speed', 'SPEED', 5)}${slide('bright', 'BRIGHTNESS', 8)}
      <h4>TELEPORT</h4><div class="dev-grid">${this.places().map(([n], i) => `<button data-do="tp" data-arg="${i}">${n}</button>`).join('')}${mates}</div>
      <h4>GIVE ITEMS</h4><div class="dev-grid">${items}<button data-do="giveall">Everything</button></div>
      <h4>STORY</h4><div class="dev-grid"><button data-do="skip" class="wide">Skip: ${step ? step[0] : '—'}</button><button data-do="finish" class="wide">Finish the level</button>${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button data-do="level" data-arg="${n}">${n === this.no ? 'Restart' : 'Go to'} level ${n}</button>`).join('')}</div>
      <h4>ANSWERS</h4><div class="dev-ans">${ANSWERS[this.no](L).map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join('')}</div>
      <div class="dev-msg" id="dev-msg"></div><div class="dev-foot">${online ? 'Co-op: items, steps and pausing entities apply to everyone.' : 'The game is paused while this is open.'} Dev runs stay off the leaderboard. <b>\`</b> closes.${c.fly || c.speed > 1 ? '' : ''}</div>`;
    clearInterval(this.timer); this.timer = setInterval(() => this.live(), 250); this.live();
  }
  say(t) { const m = $('dev-msg'); if (m) m.textContent = t; }
  live() { const e = $('dev-live'); if (!e) return; const p = this.player.pos; e.innerHTML = `<div><span>LEVEL ${this.no}</span><span>x ${p.x.toFixed(1)} · z ${p.z.toFixed(1)}</span></div>${this.entities().map(([n, s, d]) => `<div><span>${n}</span><span>${s} · ${d.toFixed(0)} m</span></div>`).join('') || `<div><span>${this.no === 1 ? 'nothing lives here' : 'nothing is awake yet'}</span></div>`}`; }
  entities() {
    const L = this.L, p = this.player.pos, far = (q) => Math.hypot(q.x - p.x, q.z - p.z), fz = this.game.frozen ? 'paused' : null;
    if (L.watchers) { const near = L.watchers.list.map((w) => [`Watcher ${w.i + 1}`, fz || (w.state === 'still' ? 'standing' : w.state), far(w.pos)]).sort((a, b) => a[2] - b[2]); return near.slice(0, 4); }
    if (this.no === 3) return L.ai.state === 'off' ? [] : [['Housekeeper', fz || { push: 'on her round', leave: 'knocking', clean: 'knocking', back: 'on her round', listen: 'listening', look: 'looking', hunt: 'HUNTING', search: 'searching', answer: 'at the desk', prowl: 'prowling' }[L.ai.state] || L.ai.state, far(L.ai.pos)]];
    if (this.no === 4) return L.ai.list.filter((d) => d.from <= L.menace()).map((d) => [{ bare: 'Mannequin', black: 'Black mannequin', sweater: 'Sweater', dress: 'Red dress', coat: 'Brown coat', gown: 'Evening gown', suit: 'Suit', santa: 'Santa' }[d.kind], fz || (d.seen ? 'held still' : 'walking'), far(d.pos)]).sort((a, b) => a[2] - b[2]).slice(0, 5);
    if (this.no === 5) return L.ai.awake ? [['The Diver', fz || { patrol: 'walking', look: 'looking round', notice: 'noticing', drift: 'coming to see', hunt: 'HUNTING', search: 'searching', lure: 'at a viewing light', cut: 'busy' }[L.ai.state] || L.ai.state, far(L.ai.pos)], ['He is in the', { lobby: 'ticket hall', jelly: 'jellyfish hall', hall: 'Great Hall', tun: 'tunnel', staff: 'staff corridor', pump: 'pump room', off: 'office', dive: 'dive room' }[aquaZone(L.ai.pos.x, L.ai.pos.z)] || 'dark', far(L.ai.pos)]] : [];
    if (this.no >= 6) { const B = L.ai.B, w = { hook: 'getting down', leap: 'getting down', run: 'RUNNING', wind: 'on you', lunge: 'on you', back: 'backing off', stag: 'hurt' }, me = inTent(p) || inHut(p); return [...(B.state === 'off' ? [] : [['The Barker', fz || (me ? 'can\'t reach you' : { patrol: 'walking the pier', go: 'heard something', wait: 'looking round', hunt: 'HUNTING', stun: 'stunned', cut: 'in pieces' }[B.state] || 'busy'), far(B.pos)]]), ...L.ai.alive.map((d) => ['A Prize', fz || w[d.state] || d.state, far(d.pos)]).sort((a, b) => a[2] - b[2])]; } return [];
  }
  places() { return PLACES[this.no](this.L); }

  // ------------------------------------------------------------------ doing things
  act(what, arg) {
    const L = this.L, busy = this.director.active || L.dying; if (what === 'close') { this.close(); return; } if (what === 'flip') { this.flip(arg); return; }
    if (busy) { this.say('A cutscene is playing. Close this, let it finish, and try again.'); return; } if (L.inspecting) { L.inspecting.t = 1; L.closeInspect(); this.player.enabled = false; }
    if (what === 'tp') { const p = this.places()[+arg]; if (p[4] === 'drained' && !L.S.mDrain) { this.say('That is under water. Skip ahead until the pool is drained.'); return; } this.teleport(p[1], p[2], p[3], typeof p[4] === 'number' ? p[4] : -0.05); this.close(); }
    else if (what === 'mate') { const q = this.game.players[arg]; if (q) { this.teleport(q.x || 0, q.z || 0, q.yaw || 0); this.close(); } }
    else if (what === 'give') { this.give(arg); this.body(); this.say('Added.'); } else if (what === 'giveall') { for (const [k] of ITEMS[this.no]) this.give(k); this.body(); this.say('You have everything.'); }
    else if (what === 'gun') { this.game.gun.lend(); this.body(); this.say('The revolver is yours for this session. G draws it.'); } else if (what === 'ammo') { const G = this.game.gun; G.refill(); G.ammo = 6; G.model.userData.shells.forEach((s) => { s.visible = true; }); G.hud(); this.say('Six in the gun, and your pockets are full.'); }
    else if (what === 'home') { this.home(); this.live(); this.say(this.entities().length || this.no === 2 ? 'Back where they started.' : 'Nothing is awake yet.'); }
    else if (what === 'skip') { const last = this.step(); if (last) this.close(); else { this.body(); this.say('Skipped.'); } }
    else if (what === 'finish') { this.close(); for (let i = 0; i < 24 && !this.step(); i++); }
    else if (what === 'level') this.goto(+arg);
  }
  flip(k) {
    if (k === 'frozen') { const v = !this.game.frozen; this.cheat.frozen = v; if (this.net.online) { this.game.shared = { ...this.game.shared, devFrozen: v }; this.net.setState({ devFrozen: v }); } } else this.cheat[k] = !this.cheat[k]; this.apply(); this.body();
    this.say({ frozen: this.game.frozen ? 'Nothing will move until you turn this off.' : 'They can move again.', god: this.cheat.god ? 'Nothing can kill you.' : 'You can die again.', fly: this.cheat.fly ? 'SPACE goes up, C goes down.' : 'Walls are solid again.' }[k]);
  }
  apply() { const c = this.cheat, p = this.player; p.noclip = c.fly; p.speedK = c.speed; this.gfx.renderer.toneMappingExposure = (this.game.exposure || 1) * c.bright; }
  teleport(x, z, yaw, pitch = -0.05) {
    const L = this.L, p = this.player; if (L.focus) { L.leaveFocus(); L.leaveFocusSilently(); } this.director.handback = 0; p.pos.set(x, 0, z); p.vel.set(0, 0, 0); if (!p.noclip) p.collide(p.pos); p.gy = p.groundAt ? p.groundAt(p.pos.x, p.pos.z) : 0; p.setView(yaw, pitch); p.torch.yaw = yaw; p.torch.pitch = pitch;
    const W = this.game.stage().W; if (this.no > 2 && W.lights.snap) { const eye = this.gfx.camera.position.clone().set(p.pos.x, p.gy + 1.6, p.pos.z); W.lights.snap(eye); }
  }
  has(k) { return this.no === 1 && k === 'torch' ? (this.L.hasTorch ? 'inv' : 'none') : this.L.S[k]; }
  give(k) { if (this.has(k) !== 'none') return; if (this.no === 1 && k === 'torch') { const L = this.L; L.hasTorch = true; L.P.coffee.torch.visible = false; this.player.torch.on = true; } else this.put(k, 'inv'); this.L.g.ui.inventory(this.L.inventoryList()); }
  // change shared state the way another player would, so the world reacts (doors open, lights come on) without the cutscene
  put(k, v) { const L = this.L, prev = L.S[k]; if (prev === v) return; L.S[k] = v; L.react(k, v, prev, false); if (this.net.online) this.net.setState({ [k]: v }); this.game.autosave(); }
  // finish the current step; true if that ended the level
  step() {
    const L = this.L, st = STEPS[this.no][L.stage()]; if (!st) return true; const ch = typeof st[1] === 'function' ? st[1](L) : st[1]; let end = false; if (L.focus) { L.leaveFocus(); L.leaveFocusSilently(); }
    for (const [k, v] of Object.entries(ch)) { if (k === 'torch') this.give('torch'); else if (k === 'order') L.orderNote(); else if (k === 'cams') { v.forEach((i) => L.camSeen.add(i)); L.codeNote(); } else { this.put(k, v); end = end || k === 'doorOpen' || /[gG]one$/.test(k); } } if (this.no === 1 && ch.phone) L.note('phone', `Music box: <b>${L.phoneDigits.join(' ')}</b>`);
    L.g.ui.objective(L.objective()); L.g.ui.inventory(L.inventoryList()); return end;
  }
  home() { const L = this.L; if (L.watchers) L.watchers.reset(); else if (this.no === 3 && L.ai.state !== 'off') L.ai.start(L.S.mDrain ? [3.2, 0, -29.6] : null); else if (this.no >= 4) { L.ai.reset(); if (this.no === 6 && L.S.pGen) L.ai.start(0, -49); } }
  goto(no) {
    if (this.net.online) { if (this.game.isHost() && no > this.no) { this.close(); this.net.updateMeta({ level: no, startedAt: Date.now() }); } else this.say('In co-op, the host can move everyone on to a later level, but not back.'); return; }
    if (no > this.no) { this.close(); if (this.L.stopRing) this.L.stopRing(); this.L.running = false; this.start(Math.floor(Math.random() * 1e9), false, no); } else this.relaunch(no); // going back needs a level nobody has touched
  }
}
