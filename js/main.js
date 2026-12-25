// THE ABANDONED — boot, menu, level switching, game loop, co-op glue and the Level 1 ending.
import * as THREE from 'three';
import './gfx/dimlights.js';
import './gfx/zones.js';
import { Gfx } from './gfx/renderer.js';
import { buildWorld } from './world/world.js';
import { Player } from './game/player.js';
import { Director } from './game/director.js';
import { rollCredits } from './game/credits.js';
import { UI, escapeHtml } from './game/ui.js';
import { Sound as Audio } from './game/sound.js';
import { blocked } from './game/watchers.js';
import { forgetFar } from './gfx/cull.js';
import { Home } from './game/home.js';
import { Streaks } from './gfx/streaks.js';
import { areaAt } from './world/house.js';
import { inTent, inHut } from './pier/pier.js';
import { Level1 } from './game/level1.js';
import { Level2 } from './game/level2.js';
import { Level3 } from './game/level3.js';
import { Level4 } from './game/level4.js';
import { Level5 } from './game/level5.js';
import { Level6 } from './game/level6.js';
import { buildLotWorld } from './lot/world.js';
import { buildMotelWorld } from './motel/world.js';
import { buildMallWorld } from './mall/world.js';
import { buildAquaWorld } from './aqua/world.js';
import { buildPierWorld } from './pier/world.js';
import { buildCanneryWorld } from './cannery/world.js';
import { zoneOf as canneryZone } from './cannery/cannery.js';
import { buildTrainWorld } from './train/world.js';
import { zoneOf as trainZone } from './train/train.js';
import { buildTheatreWorld } from './theatre/world.js';
import { zoneOf as theatreZone } from './theatre/theatre.js';
import { buildTerrorWorld } from './terror/world.js';
import { zoneOf as terrorZone } from './terror/house.js';
import { Avatars, COLORS } from './game/avatars.js';
import { wear, hurt } from './gfx/you.js';
import { Hand } from './gfx/hand.js';
import { Gun } from './game/gun.js';
import { Knife } from './game/knife.js';
import { Heart } from './game/heart.js';
import { Banter } from './game/banter.js';
import { Dread } from './game/dread.js';
import { Level7 } from './game/level7.js';
import { Level8 } from './game/level8.js';
import { Level9 } from './game/level9.js';
import { Level10 } from './game/level10.js';
import { DevPanel } from './dev.js';
import { Codex, NEXT } from './codex.js';
import { met, spot, caught, inside } from './game/met.js';
import { Gloom } from './game/gloom.js';
import { Moved } from './game/moved.js';
import { Extra } from './game/extra.js';
import { There } from './game/there.js';
import { WRITHE } from './gfx/flesh.js';
import { TEASERS } from './teasers.js';
import { Net } from './net.js';
import { saves, freeScene, Governor, guardContext, crashes } from './safety.js';
import { progress } from './progress.js';
import { Mic } from './game/mic.js';

const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug'); if (DEBUG) await import('./fit.js');

const gfx = new Gfx($('view'));
const ui = new UI();
const audio = new Audio(), heart = new Heart(audio), banter = new Banter(audio);
const net = new Net();
const game = {
  gfx, ui, audio, net, mode: 'boot', name: '', color: COLORS[0], hints: 0, startTime: 0, playT: 0, players: {}, host: null, levelNo: 1,
  isHost() { return !net.online || game.host === net.uid; },
  reprobe(only) { if (!gfx.q.lite) stages[game.levelNo].probe(only); },
  onEscape(local) { ending(local); },
  autosave() { game.dirty = true; },
  // dev panel switches. In co-op "pause entities" is shared, because only one player's machine moves them
  cheat: { frozen: false, god: false, fly: false, speed: 1, bright: 1 }, dev: false,
  get frozen() { return net.online ? !!(game.shared && game.shared.devFrozen) : game.cheat.frozen; },
  stage() { return stages[game.levelNo]; },
};
const dread = (game.dread = new Dread(game)), gloom = (game.gloom = new Gloom(game)), moved = (game.moved = new Moved(game)), extra = (game.extra = new Extra(game)), there = (game.there = new There(game));
const mic = (game.mic = new Mic()), LISTENS = () => [3, HOME, 10].includes(game.levelNo); let micTry = 0; // the microphone: off unless switched on, and only open in the levels that listen
if (DEBUG) saves.key = 'fr_save_debug'; // test runs must never touch somebody's real save
window.game = game;
// W, level and avatars always belong to the level being played; the other one waits in `stages`
let W, player, director, level, avatars, hand, gun, knife, dev; const streaks = new Streaks();
let probe = () => {};
const stages = {};
// everything that differs from level to level, apart from the level itself
const LEVELS = {
  1: { name: 'the front room', word: 'one', foot: 'headphones on, lights off · nothing is chasing you yet', end: 'YOU GOT OUT', tease: '…didn\'t you?', joined: 'woke up on the couch', exposure: 1 },
  2: { name: 'the parking lot', word: 'two', foot: 'headphones recommended · do not stare at them', end: 'YOU DROVE OUT', tease: 'the back seat is not empty.', joined: 'is in the parking lot', exposure: 1.3, steps: 10, last: 'watchers', cls: Level2, build: (prog) => buildLotWorld(gfx, game.W.M, prog) },
  3: { name: 'the motel', word: 'three', foot: 'headphones essential · do not make a sound', end: 'YOU CHECKED OUT', tease: 'your room will be kept for you.', joined: 'has checked in', exposure: 1.15, steps: 14, last: 'housekeeping', cls: Level3, build: (prog) => buildMotelWorld(gfx, game.W.M, stages[2] && stages[2].W.M, prog) },
  4: { name: 'the mall', word: 'four', foot: 'headphones recommended · do not look away', end: 'CLOSING TIME', tease: 'please do not touch the display.', joined: 'is in the mall', exposure: 1.1, steps: 10, last: 'mannequins', cls: Level4, build: (prog) => buildMallWorld(gfx, game.W.M, prog) },
  5: { name: 'the aquarium', word: 'five', foot: 'headphones essential · he can see your light', end: 'YOU FOUND THE DOOR', tease: 'he was only looking for the porch light.', joined: 'was delivered to the aquarium', exposure: 1.1, steps: 12, last: 'the exhibit', cls: Level5, build: (prog) => buildAquaWorld(gfx, game.W.M, prog) },
  6: { name: 'the pier', word: 'six', foot: 'headphones recommended · this time you can shoot back', end: 'END OF THE PIER', tease: 'four more doors. keep the gun.', joined: 'washed up on the pier', exposure: 1.15, steps: 10, last: 'prizes', cls: Level6, build: (prog) => buildPierWorld(gfx, game.W.M, prog) },
  7: { name: 'the cannery', word: 'seven', foot: 'headphones recommended · ten hearts, one knife, and do not count the coats', end: 'OFF THE HOOK', tease: 'three more doors. keep them both.', joined: 'clocked in at the cannery', exposure: 1.2, steps: 10, last: 'the day shift', cls: Level7, build: (prog) => buildCanneryWorld(gfx, game.W.M, prog) },
  8: { name: 'the night train', word: 'eight', foot: 'headphones recommended · when it goes dark, sit down', end: 'END OF THE LINE', tease: 'two more doors. he still has your ticket.', joined: 'is on the night train', exposure: 1.15, steps: 9, last: 'the passengers', cls: Level8, build: (prog) => buildTrainWorld(gfx, game.W.M, prog) },
  9: { name: 'the theatre', word: 'nine', foot: 'headphones recommended · dance while it plays, hide when it stops', end: 'CURTAIN CALL', tease: 'time to go home.', joined: 'has taken a seat at the theatre', exposure: 1.15, steps: 10, last: 'the company', cls: Level9, build: (prog) => buildTheatreWorld(gfx, game.W.M, prog) },
  10: { name: 'terror · a rEv1sIT', word: 'ten', foot: 'headphones essential · something is watching you', end: 'THE VALLEY OF FEAR', tease: 'something pushed you. it had hands.', joined: 'is on the couch. it is not the same couch', exposure: 1.1, steps: 5, last: 'nobody', cls: Level10, build: (prog) => buildTerrorWorld(gfx, game.W.M, prog) },
};
// after Level 9 you wake up on the couch again. It uses the house from Level 1, so it is not a tenth level; it is the first one, later
const LAST = 10, HOME = 9.5, been = localStorage.getItem('fr_home') === '1', ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, ...(been ? [HOME] : []), 10], tag = (no) => (no === HOME ? 'LEVEL 1 · AGAIN' : `LEVEL ${no}`), lower = (no) => (no === HOME ? 'level 1, again,' : `level ${no}`);
LEVELS[HOME] = { name: 'the front room', word: 'one', foot: 'headphones essential · turn off the lights', end: 'YOU GOT OUT AGAIN', tease: 'one door left. keep the gun. keep the knife.', joined: 'is back on the couch', exposure: 1, steps: 2, last: 'the lamp', cls: Home, build: async () => { const w = stages[1].W; w.scene = stages[1].scene; w.probe = stages[1].probe; w.lights.torchPower = 34; return w; } };
let pick = +(params.get('level') || localStorage.getItem('fr_level') || 1) || 1; if (!(been && pick === HOME)) pick = Math.max(1, Math.min(LAST, Math.floor(pick)));
progress.start({ all: DEBUG, save: saves.read(), home: been }); if (!progress.open(pick)) pick = Math.floor(progress.reached); // the levels open in order

// ------------------------------------------------------------------ boot
(async function boot() {
  window.__started = true;
  const steps = ['wallpaper', 'carpet', 'floorboards', 'ceiling', 'wood', 'brick', 'fabric', 'exterior', 'house', 'furniture', 'lights', 'shaders'];
  let n = 0;
  const prog = (label) => { n++; $('load-fill').style.width = `${Math.min(100, (n / steps.length) * 100)}%`; $('load-text').textContent = `${label.toUpperCase()}…`; };
  await Promise.race([document.fonts.load('40px "Special Elite"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  await Promise.race([document.fonts.load('40px VT323'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  W = await buildWorld(gfx, prog);
  game.W = W;
  player = new Player(gfx.camera, W.ctx.colliders);
  director = new Director({ gfx, player, ui, audio });
  game.player = player; game.director = director;
  dev = new DevPanel({ game, gfx, ui, net, player, director, lock, start: startGame, relaunch(no) { sessionStorage.setItem('fr_devjump', no); location.reload(); } });
  level = new Level1(game);
  game.level = level;
  avatars = new Avatars(gfx.scene, W.lights.remoteTorches, 1);
  hand = new Hand(); hand.attach(gfx.scene); game.gun = gun = new Gun(game, hand); gun.attach(gfx.scene, 1); game.knife = knife = new Knife(game, gun); knife.attach(gfx.scene, 1); hideHand(W);
  gfx.preRender = () => W.fx.renderReflection(gfx.renderer, gfx.camera, gfx.pixelRatio);
  player.onStep = (surface, run) => { audio.step(surface, V(player.pos.x, 0.05, player.pos.z), run); if (level.onStep) level.onStep(surface, run); };
  player.onBreath = (k, inward) => { if (audio.pant) audio.pant(k, inward); };
  const house = W, first = level;
  stages[1] = {
    W, level, avatars, scene: gfx.scene, torch: 34, exposure: 1, colliders: W.ctx.colliders,
    probe: () => gfx.captureProbes(house.M, { living: V(-2, 1.4, 0.3), foyer: V(5, 1.4, 1.5), dining: V(6.5, 1.4, -2.6) }, [house.fx.dust, house.fx.beam, ...house.fx.shafts.map((x) => x.mesh), ...(first.glows || [])]),
  };
  // Chromebook mode has no reflections, so it has no use for the probes either
  probe = () => { if (!gfx.q.lite) stages[game.levelNo].probe(); };
  gfx.onQuality = (q) => { setQuality(q); W.lights.markShadows(); probe(); };
  setQuality(gfx.q); gfx.grade(1);
  guardContext(gfx.renderer.domElement, contextLost);
  prog('shaders');
  W.lights.update(0.016, 0);
  probe(); probe();
  // warm up every shader once so the first scare doesn't hitch
  gfx.renderer.compile(gfx.scene, gfx.camera);
  game.mode = 'menu'; window.__booted = true;
  setupMenu();
  $('loading').classList.add('done');
  setTimeout(() => { if (game.mode !== 'load') $('loading').style.display = 'none'; }, 900);
  ui.fade(0, 2500);
  ui.vhs('dim');
  loop();
  if (DEBUG) (await import('./debug.js')).installDebug({ director, player, gfx, ui, game, stages, start: startGame, get: () => ({ level, W }) });
})().catch((e) => { console.error(e); $('load-text').textContent = 'ERROR: ' + e.message; });

// ------------------------------------------------------------------ switching levels
// Each level is its own scene, built the first time somebody goes there.
async function enterLevel(no) {
  if (no === game.levelNo && stages[no]) { applyStage(no); return; }
  const from = game.levelNo; avatars.clear();
  if (!stages[no]) {
    game.mode = 'load';
    const D = LEVELS[no], el = $('loading'); let n = 0;
    el.style.display = ''; el.classList.remove('done'); $('load-fill').style.width = '4%'; $('load-text').textContent = 'THE DOOR OPENS…';
    await new Promise((r) => setTimeout(r, 60));
    const prog = (label) => { n++; $('load-fill').style.width = `${Math.min(100, (n / D.steps) * 100)}%`; $('load-text').textContent = `${label.toUpperCase()}…`; };
    release(from); // before building, so two levels never sit in graphics memory at once
    const w = await D.build(prog);
    prog(D.last); await new Promise((r) => setTimeout(r, 0));
    stages[no] = { W: w, level: new D.cls(game, w), avatars: new Avatars(w.scene, w.lights.remoteTorches, no), scene: w.scene, torch: w.lights.torchPower, exposure: D.exposure, colliders: w.ctx.colliders, probe: w.probe };
  } else release(from);
  applyStage(no);
  if (from > 1 && from !== no) delete stages[from]; // nobody walks backwards: let its canvases and geometry go too
}
// Give a finished level's graphics memory back. Level 1 stays built (later levels borrow its materials) but leaves the GPU.
function release(no) {
  const st = stages[no]; if (!st) return;
  st.W.setQuality({ ...gfx.q, reflect: 0 }); hand.root.removeFromParent(); hand.glow.removeFromParent(); gun.detach(); knife.detach();
  if (st.level.leave) st.level.leave(); if (no === 1 || no === HOME) gfx.dropProbes(st.W.M); if (st.W.dispose) st.W.dispose();
  forgetFar(); freeScene(st.scene); gfx.renderer.renderLists.dispose();
}
const hideHand = (w) => { for (const o of [hand.root, hand.glow, ...gun.hidden(), knife.root, knife.smear]) if (!w.fx.hideInReflection.includes(o)) w.fx.hideInReflection.push(o); };
function setQuality(q) {
  W.setQuality(q); audio.lite = !!q.lite;
  for (const l of W.lights.remoteTorches) l.visible = net.online && !q.lite; // other players' torches cost as much as real ones, so only light them in co-op
}
function applyStage(no) {
  const st = stages[no]; game.levelNo = no;
  ({ W, level, avatars } = st); game.level = level;
  gfx.setScene(st.scene, no); gfx.bloom.strength = 0.55; game.exposure = st.exposure; gloom.begin(no);
  player.colliders = st.colliders; player.vel.set(0, 0, 0); if (W.lights.torch) W.lights.torch.userData.atEye = true;
  if (!gfx.cull.map.has(st.scene)) { const c = W.ctx; gfx.cull.attach(st.scene, c.hides || (c.walls && c.walls.length ? c.walls : c.occluders && c.occluders.length ? c.occluders.filter((k) => k.h > 1.9) : c.colliders.filter((k) => k.h))); }
  if (level.surface) player.surface = () => level.surface(); else if (no === 2) player.surface = () => 'wet'; else delete player.surface;
  player.groundAt = level.groundAt || null; if (avatars) avatars.groundAt = player.groundAt; player.gy = 0; $('noise').classList.add('off'); $('faces').classList.add('hidden'); $('stare').classList.remove('on', 'hot');
  gfx.grade(no); wear(no);
  hand.attach(st.scene); gun.attach(st.scene, no); knife.attach(st.scene, no); hideHand(W);
  setQuality(gfx.q);
  document.querySelector('#objective .label').textContent = level.label;
  $('keys').textContent = keysText();
}
async function warmUp() { // compile and draw once behind the loading screen
  $('load-text').textContent = 'SHADERS…'; await new Promise((r) => setTimeout(r, 30));
  gfx.camera.position.set(0, 1.6, game.levelNo >= 3 ? 6.4 : 3.3); gfx.camera.lookAt(0, 1.4, game.levelNo >= 3 ? -9 : 9);
  W.lights.update(0.016, 0, gfx.camera); W.lights.markShadows();
  // compile everything at once (drivers do this in parallel) instead of one shader at a time on first sight
  if (gfx.q.lite) gfx.lite.sync(gfx.scene); else { if (!gfx.pmrem) gfx.pmrem = new THREE.PMREMGenerator(gfx.renderer); if (!gfx.blackEnv) gfx.blackEnv = gfx.pmrem.fromScene(new THREE.Scene()); if (!gfx.scene.environment) gfx.scene.environment = gfx.blackEnv.texture; }
  { const rt = gfx.renderer.getRenderTarget(); gfx.renderer.setRenderTarget(gfx.composer.renderTarget2); await gfx.renderer.compileAsync(gfx.scene, gfx.camera).catch(() => {}); gfx.renderer.setRenderTarget(rt); }
  $('load-text').textContent = 'LIGHTS…'; await new Promise((r) => setTimeout(r, 20)); probe(); if (game.levelNo === 2) probe(); gfx.camera.updateMatrixWorld();
  there.warm(true); W.lights.markShadows(); gfx.render(0.016, 0); there.warm(false); W.lights.markShadows(); // (and him, so that he doesn't make the picture jump the first time)
  $('load-fill').style.width = '100%'; $('loading').classList.add('done');
  setTimeout(() => { $('loading').style.display = 'none'; }, 900);
}

// ------------------------------------------------------------------ menu
function choose(no) {
  if (!progress.open(no)) return; pick = no; localStorage.setItem('fr_level', no);
  for (const n of ALL) $(`lvl${n}`).classList.toggle('sel', n === no);
  $('tagline').innerHTML = `level ${LEVELS[no].word} · <i>${LEVELS[no].name}</i>`;
  $('foot').textContent = LEVELS[no].foot;
  for (const n of ALL) $(`lvl${n}`).querySelector('.d').textContent = progress.open(n) ? inside(n) : `finish ${lower(been || n !== LAST ? progress.before(n) : 9)} first`;
  loadBoard();
}
// ------------------------------------------------------------------ the index, and the teasers you can watch from it
const heard = {}; // how many shots each other player has fired
let codex = null;
function openIndex(tab, id) {
  if (!codex) codex = game.codex = new Codex({ game, gfx, audio, levels: LEVELS, watch: playTeaser, isOpen: (no) => progress.open(no), play: (no) => { if (!progress.open(no)) return; codex.hide(true); choose(no); $('btn-solo').click(); }, close: () => { $('menu').classList.remove('hidden'); choose(pick); } });
  return codex.start(tab, id);
}
// what kind of room the player's ears are in, and whether there is a wall between them and a sound
const HALLS = { out: 'street', pass: 'corridor', lobby: 'lobby', pool: 'pool', hall: 'corridor', pump: 'small' };
function spaceAt(no, e) {
  if (no === 1 || no === HOME) return { living: 'room', foyer: 'foyer', dining: 'room' }[areaAt(e.x, e.z)]; if (no === 2) return 'street'; if (no === 9) return { foyer: 'lobby', house: 'theatre', stage: 'wings' }[theatreZone(e)] || 'small'; if (no === 10) return { start: 'room', hall: 'hall', low: 'small', flip: 'room', back: 'corridor', pass: 'corridor', giant: 'mall', lift: 'small' }[terrorZone(e)]; if (no === 8) return W.fx.kT > 0.6 ? 'tunnel' : { platform: 'pier', gap: 'street' }[trainZone(e)] || 'carriage'; if (no === 7) return { quay: 'pier', hall: 'hall', canteen: 'small', cold: 'small' }[canneryZone(e)]; if (no === 6) return inTent(e) ? 'tent' : inHut(e) ? 'small' : 'pier';
  const z = W.lights.zone; if (no === 3) return HALLS[z] || 'room'; if (no === 4) return { off: 'small', show: 'lobby', arc: 'foyer', hf: 'foyer' }[z] || 'mall'; return { tun: 'tunnel', dive: 'pool', pump: 'small', off: 'small', staff: 'corridor', lobby: 'lobby' }[z] || 'hall';
}
function earBlock() {
  const c = W.ctx, all = (c.walls && c.walls.length ? c.walls : c.occluders && c.occluders.length ? c.occluders : c.colliders).filter((k) => k.h > 1.9);
  return (a, b) => blocked(a, b, all.filter((k) => !k.off && !(k.ref && k.ref.off)));
}
function ambienceFor(no) {
  if (no > 1 && no !== HOME) audio.leaveHouse(); if (no !== 2) audio.leaveLot(); if (no !== 3) audio.leaveMotel(); if (no !== 4) audio.leaveMall(); if (no !== 5) audio.leaveAqua(); if (no !== 6) audio.leavePier(); if (no !== 7) audio.leaveCannery(); if (no !== 8) audio.leaveTrain(); if (no !== 9) audio.leaveTheatre(); if (no !== 10) audio.leaveTerror();
  if (audio.ctx) { audio.score(no); audio.block = no ? earBlock() : null; audio.where = no ? (e) => spaceAt(no, e) : null; if (no) audio.space(spaceAt(no, player.pos)); }
  if (no === 2) audio.lotAmbience(W.P.windowPos); else if (no === 3) audio.motelAmbience(W.P); else if (no === 4) audio.mallAmbience(W.P); else if (no === 5) audio.aquaAmbience(W.P); else if (no === 6) audio.pierAmbience(W.P); else if (no === 7) audio.canneryAmbience(W.P); else if (no === 8) audio.trainAmbience(W.P); else if (no === 9) audio.theatreAmbience(W.P); else if (no === 10) audio.terrorAmbience(W.P); else if (no === 1 || no === HOME) { audio.ambience(); audio.fire(V(-6.6, 0.4, 0)); audio.staticLoop(W.P.tv.pos); }
}
// the next game, from the index and after the credits. It brings its own world with it, so no level has to be loaded or put back
async function valley() {
  const film = gfx.film.uniforms, was = [film.fade.value, game.mode], esc = (e) => { if (e.code === 'Escape' && director.active) director.skip(); }; addEventListener('keydown', esc);
  try { film.fade.value = 1; const { playValley } = await import('./valley/teaser.js'); game.mode = 'teaser'; player.enabled = false; player.torch.on = false; ui.hud(false); ui.fade(0, 200); ui.vhsText('TEASER ▶ SPACE TO SKIP'); await playValley(game, director); } catch (e) { console.error(e); }
  removeEventListener('keydown', esc); director.handback = 0; director.lamp = 0; director.dof(null); film.glitch.value = 0; film.neg.value = 0; ui.titlecard(null); ui.hud(false); ui.vhsText('PLAY ▶'); player.enabled = false; [film.fade.value, game.mode] = was;
}
async function playTeaser(no) {
  if (no === NEXT.no) { if (net.online || game.mode !== 'index') return; audio.init(); codex.hide(true); await valley(); ui.vhs('dim'); game.mode = 'menu'; await openIndex('levels', no); return; }
  if (net.online || game.mode !== 'index') return; audio.init(); codex.hide(true); const film = gfx.film.uniforms, esc = (e) => { if (e.code === 'Escape' && director.active) director.skip(); }; addEventListener('keydown', esc);
  try {
    await enterLevel(no); ambienceFor(no); level.running = false; if (no > 1) { level.notes2.clear(); level.setup(333); if (level.startPose) level.startPose(); film.fade.value = 1; await warmUp(); } game.mode = 'teaser'; player.torch.on = false; ui.fade(0, 200); ui.vhsText('TEASER ▶ SPACE TO SKIP');
    dread.begin(no, level, { ...W, scene: gfx.scene }); await director.play((d) => TEASERS[no](d, level), { skippable: true });
  } catch (e) { console.error(e); }
  removeEventListener('keydown', esc); dread.end(); director.handback = 0; director.lamp = 0; director.dof(null); film.fade.value = 1; film.glitch.value = 0; ui.titlecard(null); ui.hud(false); ui.vhsText('PLAY ▶'); if (W.lights.key) W.lights.key.intensity = 0; ambienceFor(0); for (const n of Object.keys(audio.loops)) audio.stopLoop(n, 0.6);
  if (no > 1) { await enterLevel(1); W.lights.update(0.016, 0); probe(); probe(); } player.enabled = false; film.fade.value = 0; ui.vhs('dim'); game.mode = 'menu'; await openIndex('levels', no);
}
// Chromebook mode shrinks the textures as well, and those are painted at boot, so switching reloads the page
function toggleLite() {
  const on = !gfx.q.lite;
  if (on) localStorage.setItem('fr_quality_prev', gfx.qualityName);
  localStorage.setItem('fr_quality', on ? 'xlow' : localStorage.getItem('fr_quality_prev') || 'high');
  location.reload();
}
function setupMenu() {
  $('menu').classList.remove('hidden');
  const nm = $('name');
  nm.value = localStorage.getItem('fr_name') || '';
  nm.oninput = () => localStorage.setItem('fr_name', nm.value.trim().slice(0, 14));
  $(`lvl${HOME}`).classList.toggle('hidden', !been); for (const n of ALL) { const b = $(`lvl${n}`); b.onclick = () => choose(n); if (!progress.open(n)) { b.disabled = true; b.classList.add('locked'); b.querySelector('.t').textContent = 'Locked'; } }
  choose(pick);
  const sv = saves.read(), cont = $('btn-continue');
  if (sv && LEVELS[sv.level]) {
    cont.classList.remove('hidden'); cont.innerHTML = `▶ CONTINUE <small>level ${LEVELS[sv.level].word} · ${LEVELS[sv.level].name} · ${fmt(sv.time || 0)}</small>`;
    cont.onclick = () => resumeSave(sv);
    if (sessionStorage.getItem('fr_resume')) { sessionStorage.removeItem('fr_resume'); $('menu').classList.add('hidden'); showCrash('TAPE REPAIRED', `Level ${LEVELS[sv.level].word}, right where you were.`, () => { $('crash').classList.add('hidden'); resumeSave(sv); }); }
  }
  { const go = +sessionStorage.getItem('fr_go'), to = go || +sessionStorage.getItem('fr_devjump'); if (LEVELS[to]) { sessionStorage.removeItem('fr_devjump'); sessionStorage.removeItem('fr_go'); $('menu').classList.add('hidden'); game.name = localStorage.getItem('fr_name') || 'Guest'; showCrash(go ? 'WAKE UP' : 'DEV PANEL', `Level ${LEVELS[to].word}, from the beginning.`, () => { $('crash').classList.add('hidden'); startGame(Math.floor(Math.random() * 1e9), !!go, to); }, go ? '▶ OPEN YOUR EYES' : `▶ START ${tag(to)}`); } }
  $('btn-lite').classList.toggle('on', !!gfx.q.lite);
  $('btn-lite').querySelector('b').textContent = gfx.q.lite ? 'ON' : 'OFF';
  $('btn-lite').onclick = toggleLite; $('btn-index').onclick = () => openIndex('entities');
  for (const [q, v, s] of [['quality', 'volume', 'sens'], ['quality2', 'volume2', 'sens2']]) {
    $(q).value = gfx.qualityName; $(v).value = audio.vol; $(s).value = player.sens;
    $(q).onchange = (e) => {
      const to = e.target.value;
      if (q === 'quality' && (to === 'xlow') !== gfx.texLite) { if (to === 'xlow') toggleLite(); else { localStorage.setItem('fr_quality', to); location.reload(); } return; }
      gfx.setQuality(to); $('quality').value = $('quality2').value = to;
    };
    $(v).oninput = (e) => { audio.setVolume(+e.target.value); $('volume').value = $('volume2').value = e.target.value; };
    { const b = v === 'volume' ? 'bright' : 'bright2'; $(b).value = gloom.user; $(b).oninput = (e) => { gloom.setUser(+e.target.value); $('bright').value = $('bright2').value = e.target.value; }; }
    $(s).oninput = (e) => { player.sens = +e.target.value; localStorage.setItem('fr_sens', e.target.value); $('sens').value = $('sens2').value = e.target.value; };
  }
  mic.onState = micText; micText(); mic.recall();
  for (const m of ['mic', 'mic2']) $(m).onchange = async (e) => { const on = e.target.value === '1'; if (on) audio.init(); if (await mic.choose(on, audio.ctx)) micTry = 9; micText(); };
  for (const c of ['caps', 'caps2']) { $(c).value = localStorage.getItem('fr_caps') ?? '1'; $(c).onchange = (e) => { localStorage.setItem('fr_caps', e.target.value); $('caps').value = $('caps2').value = e.target.value; }; }
  // what is said near you, written down: who, what, and which way to look
  const NAMES = { barker: ['THE BARKER', '#f0a040'], housekeeper: ['THE HOUSEKEEPER', '#d8a81c'], diver: ['THE DIVER', '#7fb8b0'], monger: ['MR MARROW', '#e08a6a'], inspector: ['THE INSPECTOR', '#c9a85c'], actor: ['THE LEADING MAN', '#e6c070'], prize: ['A PRIZE', '#e88ab0'], crew: ['AN OILSKIN', '#d8c850'], folk: ['A PASSENGER', '#a8b4c8'], dancer: ['A DANCER', '#e0d8e8'], dummy: ['A MANNEQUIN', '#d8c8b8'], watcher: ['SOMETHING', '#b04030'], house: ['SOMETHING', '#b04030'] };
  audio.onSay = (who, text, at, gain, secs) => {
    const n = NAMES[who]; if (!n || director.active || !['play', 'load'].includes(game.mode) || (localStorage.getItem('fr_caps') ?? '1') === '0') return; let side = ''; if (at) { const dx = at.x - player.pos.x, dz = at.z - player.pos.z, d = Math.hypot(dx, dz); if (d > 24) return; const a = Math.atan2(-dx, -dz) - player.yaw, w = Math.atan2(Math.sin(a), Math.cos(a)); if (d > 0.6) side = Math.abs(w) > 2.3 ? 'b' : w > 0.65 ? 'l' : w < -0.65 ? 'r' : ''; }
    ui.heard(n[0], n[1], escapeHtml(text.replace(/[*~]/g, '').replace(/(^|[.!?] +)([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bi\b/g, 'I')), side, secs);
  };
  const getName = () => { const v = nm.value.trim().slice(0, 14) || `Guest${Math.floor(Math.random() * 900 + 100)}`; localStorage.setItem('fr_name', v); return v; };
  $('btn-solo').onclick = () => { game.name = getName(); startGame(Math.floor(Math.random() * 1e9), true, pick); };
  $('btn-host').onclick = async () => {
    if (!net.ready) return;
    game.name = getName();
    try {
      $('btn-host').disabled = true;
      const seed = Math.floor(Math.random() * 1e9);
      const { code } = await net.createRoom({ name: game.name, level: Math.min(LAST, Math.floor(pick)), seed, color: COLORS[0] });
      game.color = COLORS[0];
      await net.updateMeta({ started: false });
      openLobby(code, true);
    } catch (e) { alert(e.message); } finally { $('btn-host').disabled = false; }
  };
  $('btn-join').onclick = () => joinCode($('code').value);
  $('code').onkeydown = (e) => { if (e.key === 'Enter') joinCode($('code').value); };
  $('btn-start').onclick = () => net.updateMeta({ started: true, startedAt: Date.now() });
  $('btn-leave').onclick = async () => { await net.leave(); location.href = location.pathname; };
  $('btn-resume').onclick = () => { $('pause').classList.add('hidden'); lock(); };
  $('btn-dev').onclick = () => dev.show();
  $('btn-credits').onclick = () => { $('btn-credits').blur(); audio.init(); rollCredits({ audio }); };
  $('btn-quit').onclick = async () => { saveNow(); if (net.online) await net.leave(); location.href = location.pathname; };
  // the downloaded app (app/) has no browser around it, so it brings its own way out
  if (window.theApp) { $('get-app')?.remove(); const A = window.theApp, all = (q) => document.querySelectorAll(q), say = (on) => all('.app-full').forEach((b) => { b.textContent = on ? 'WINDOW' : 'FULL SCREEN'; }); all('.app-bar').forEach((b) => b.classList.remove('hidden')); all('.app-full').forEach((b) => { b.onclick = () => { b.blur(); A.full(); }; }); all('.app-exit').forEach((b) => { b.onclick = async () => { saveNow(); if (net.online) await net.leave(); A.quit(); }; }); A.isFull().then(say); A.onFull(say); }
  $('btn-again').onclick = async () => { if (net.online) await net.leave(); location.href = location.pathname; };
  $('btn-next').onclick = () => {
    if (game.levelNo === 9 && !net.online) { startGame(Math.floor(Math.random() * 1e9), true, HOME); return; } // home is somewhere you go on your own; together, you go straight on
    const to = Math.min(LAST, Math.floor(game.levelNo) + 1); if (net.online) { net.updateMeta({ level: to, startedAt: Date.now() }); return; }
    startGame(Math.floor(Math.random() * 1e9), true, to);
  };
  $('gate').onclick = () => { $('gate').classList.add('hidden'); lock(); };
  net.init().then(() => {
    $('net-status').textContent = 'online'; $('net-status').classList.add('ok');
    loadBoard();
    const auto = params.get('room');
    if (auto) { $('code').value = auto.toUpperCase(); }
  }).catch((e) => { console.warn(e); $('net-status').textContent = 'offline — solo only'; $('board').innerHTML = '<li><span>you are offline</span></li>'; });
}

async function loadBoard() {
  const no = pick;
  $('board-level').textContent = tag(no); if (no === HOME) { $('board').innerHTML = '<li><span>nobody is keeping time</span></li>'; return; }
  if (!net.ready) return;
  try {
    // one board in the database; runs of the later levels are tagged l2-… and l3-…
    const top = (await net.topScores(120)).filter((x) => +((/^l(\d+)-/.exec(x.mode || '') || [0, 1])[1]) === no).slice(0, 8);
    if (no !== pick) return;
    $('board').innerHTML = top.length ? top.map((s) => `<li><span>${escapeHtml(s.names)}</span><span>${fmt(s.time)}</span></li>`).join('') : '<li><span>nobody has got out yet</span></li>';
  } catch (e) { $('board').innerHTML = '<li><span>—</span></li>'; }
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

async function joinCode(code) {
  code = (code || '').trim().toUpperCase();
  if (!net.ready || code.length < 4) return;
  game.name = $('name').value.trim().slice(0, 14) || `Guest${Math.floor(Math.random() * 900 + 100)}`;
  localStorage.setItem('fr_name', game.name);
  try {
    const before = await net.f.get(net.ref(`rooms/${code}/players`)).then((s) => s.val() || {}).catch(() => ({}));
    game.color = COLORS[Object.keys(before).length % COLORS.length];
    const { meta } = await net.joinRoom(code, { name: game.name, color: game.color });
    openLobby(code, meta.host === net.uid, meta);
  } catch (e) { alert(e.message); }
}

function openLobby(code, isHost, meta) {
  game.mode = 'lobby';
  $('menu').classList.add('hidden');
  $('lobby').classList.remove('hidden');
  $('lobby-code').textContent = code;
  $('lobby-link').textContent = window.theApp ? 'your friends type this code under CO-OP' : `${location.origin}${location.pathname}?room=${code}`;
  $('btn-start').classList.toggle('hidden', !isHost);
  $('lobby-note').textContent = isHost ? 'Start when everyone is in. Late joiners can still drop in.' : 'Waiting for the host to start…';
  let started = false;
  net.listen({
    meta: (m) => {
      game.host = m.host; game.seed = m.seed;
      const no = Math.max(1, Math.min(LAST, m.level || 1));
      $('lobby-level').textContent = `LEVEL ${no} · ${LEVELS[no].name.toUpperCase()}`;
      if (m.started && !started) { started = true; $('lobby').classList.add('hidden'); startGame(m.seed, true, no); }
      else if (started && no > game.levelNo && game.mode !== 'load') startGame(m.seed, true, no); // the host moved everyone on
    },
    state: (s) => { game.shared = s; if (s.dev) game.dev = true; if (game.mode === 'play') level.applyRemote(s); },
    players: (p) => {
      game.players = p;
      $('lobby-players').innerHTML = Object.entries(p).map(([uid, x]) => `<li style="color:${x.color}">${escapeHtml(x.name)}${uid === net.uid ? ' (you)' : ''}${uid === game.host ? ' ★' : ''}</li>`).join('');
      const here = Object.fromEntries(Object.entries(p).filter(([, x]) => (x.lvl || 1) === game.levelNo));
      avatars.sync(here, net.uid); for (const [uid, x] of Object.entries(here)) if (uid !== net.uid && x.gs !== undefined) { const was = heard[uid]; heard[uid] = x.gs; if (was !== undefined && x.gs > was && game.mode === 'play') { gun.remote(x, x.yaw); if (level.onRemoteShot) level.onRemoteShot(x); } }
      if (level.watchers) level.watchers.applyPlayers(p, net.uid);
      if (level.applyPlayers) level.applyPlayers(p, net.uid);
      ui.playersList(Object.entries(p).map(([uid, x]) => ({ name: x.name, color: x.color, me: uid === net.uid })));
    },
    chat: (m) => ui.chatLine(m.name, m.text, m.sys),
  });
  void meta;
}

// ------------------------------------------------------------------ start
function resumeSave(sv) { game.name = localStorage.getItem('fr_name') || 'Guest'; startGame(sv.seed, false, sv.level, sv); }
function saveNow() {
  game.dirty = false; if (net.online || game.mode !== 'play' || !level.running || game.ending || !level.save) return;
  saves.write({ level: game.levelNo, seed: game.seed, time: game.playT, hints: game.hints, dev: game.dev, ...level.save() });
}
function showCrash(title, sub, go, label = '▶ KEEP PLAYING') { $('crash-title').textContent = title; $('crash-sub').textContent = sub; $('btn-recover').textContent = label; $('btn-recover').onclick = go; $('btn-crashmenu').onclick = () => { location.href = location.pathname; }; $('crash').classList.remove('hidden'); if (document.exitPointerLock) document.exitPointerLock(); }
// The graphics driver reset. Nothing on screen can be rescued, but the run is saved: reload a notch lower and carry on.
function contextLost() {
  if (game.lost) return; try { saveNow(); } catch (e) { console.error(e); } game.lost = true; const n = crashes.count(), step = { ultra: 'high', high: 'medium', medium: 'low', low: 'xlow', xlow: 'xlow' };
  localStorage.setItem('fr_quality', n >= 3 ? 'xlow' : step[gfx.qualityName]); const code = net.online ? net.code : null, playing = game.mode === 'play' && !code;
  showCrash('THE TAPE JAMMED', code ? `The graphics driver reset. Rejoin room ${code} to carry on.` : `The graphics driver reset. ${playing ? 'Your progress is saved. ' : ''}Graphics will come back one step lower.`, () => { if (playing) sessionStorage.setItem('fr_resume', '1'); const q = new URLSearchParams(location.search); if (code) q.set('room', code); else q.delete('room'); location.href = `${location.pathname}?${q}`; });
}
function hearPlayer(dt, free) {
  const k = mic.update(dt, audio.loudness()); $('mic-dot').classList.toggle('hidden', game.mode !== 'play'); $('mic-dot').style.setProperty('--k', mic.peak.toFixed(2)); document.body.style.setProperty('--mic', mic.peak.toFixed(2));
  if (micTry > 0 && (micTry -= dt) <= 0) { if (game.mode !== 'play' || !LISTENS()) mic.close(); micText(); }
  mic.wait -= dt; if (free && k > 0.05 && mic.wait <= 0 && level.voice) { mic.wait = 0.28; level.voice(k); }
}
// what the microphone switch says about itself
function micText() {
  const s = mic.state, t = s === 'ask' ? 'Your browser is asking. Answer it there.' : s === 'no' ? 'Your browser said no. You can change that in its settings for this page.' : s === 'none' ? 'There is no microphone here.' : s === 'on' && micTry > 0 ? 'Say something.' : mic.want ? 'On. Headphones help, or it may hear the game instead of you.' : 'Some of them can hear your real voice, if you let them. It is only measured on this computer, never recorded or sent.';
  for (const m of ['mic', 'mic2']) { $(m).value = mic.want ? '1' : '0'; const n = $(m + '-note'); n.firstElementChild.textContent = t; n.classList.toggle('try', s === 'on' && micTry > 0); }
}
async function startGame(seed, intro, no = 1, resume = null) {
  try { await begin(seed, intro, no, resume); }
  catch (e) { console.error(e); game.mode = 'error'; showCrash('THAT DIDN\'T LOAD', `Level ${LEVELS[no].word} could not be started (${e.message}). Reloading usually fixes it.`, () => location.reload(), '↻ RELOAD'); }
}
async function begin(seed, intro, no, resume) {
  audio.init(); game.seed = seed;
  for (const id of ['menu', 'end', 'pause', 'gate']) $(id).classList.add('hidden');
  lock(); // must happen inside the click
  const fresh = no !== game.levelNo;
  if (fresh) await enterLevel(no); else applyStage(no);
  game.ending = false; game.hints = 0; game.playT = 0; ui.notesPinned = false;
  { const c = game.cheat; game.dev = !!(resume && resume.dev) || c.frozen || c.god || c.fly || c.speed > 1 || !!(net.online && game.shared && game.shared.dev); }
  ambienceFor(no);
  level.notes2.clear(); ui.notes([]); level.setup(seed);
  if (no === 1) {
    level.P.closet.slots[3].visible = false;
    level.setClockHands(3, 33);
    level.music.wheels.forEach((w) => { w.userData.target = w.rotation.x = Math.PI / 10; });
  }
  if (net.online) net.sendPlayer({ lvl: no });
  moved.drop(); extra.begin(no, level); dread.begin(no, level, { ...W, scene: gfx.scene }); there.begin(no, level);
  if (fresh) await warmUp(); else { W.lights.update(0.016, 0, gfx.camera); W.lights.markShadows(); probe(); } // (the reflections made for the menu are of the house before the level was set out)
  micTry = 0; if (mic.want && LISTENS()) mic.start(audio.ctx); else mic.close();
  game.mode = 'play';
  if (game.shared) { level.applyRemote(game.shared); if (level.catchUp) level.catchUp(); }
  ui.fade(0, 400); gfx.film.uniforms.fade.value = 0;
  if (resume) {
    ui.mute = true; audio.duckAll(0, 0.01); if (level.startPose) level.startPose(); level.restore(resume); if (level.resumePose) level.resumePose(); ui.mute = false; setTimeout(() => audio.duckAll(1, 0.6), 1600);
    game.hints = resume.hints || 0; player.enabled = true; ui.hud(true); ui.vhs('dim'); ui.toast('Welcome back.');
  } else if (intro && !params.has('skipintro')) await level.intro();
  else { if (level.startPose) level.startPose(); else { player.pos.set(-2.2, 0, 0.5); player.setView(0, -0.1); } player.enabled = true; ui.hud(true); ui.vhs('dim'); }
  level.running = true;
  game.startTime = performance.now(); game.playT = resume ? resume.time || 0 : 0;
  if (net.online) net.sendChat(game.name, `${game.name} ${LEVELS[no].joined}.`, true);
}

function lock() {
  const c = gfx.renderer.domElement;
  if (!c.requestPointerLock) { lockFailed(); return; }
  try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(lockFailed); } catch { lockFailed(); }
}
// Pointer lock can be refused (embedded browser panes, iframes, Chrome's cooldown right after ESC).
// Then the mouse is free: hold the left button and drag to look, a quick click interacts, arrows turn.
const keysText = () => `${game.freeLook ? 'DRAG mouse' : 'MOUSE'} or \u2190 \u2192 look \u00b7 WASD move \u00b7 SHIFT run \u00b7 C crouch \u00b7 ${game.freeLook && !(gun && gun.drawn) ? 'CLICK or ' : ''}E interact \u00b7 F torch \u00b7 ${game.levelNo === 2 && !(gun && gun.drawn) ? 'R key fob \u00b7 ' : ''}${gun && gun.have ? (gun.drawn ? 'CLICK shoot \u00b7 RIGHT CLICK aim \u00b7 R reload \u00b7 G put away \u00b7 ' : 'G gun \u00b7 ') : ''}${knife && knife.have && game.levelNo >= 6 ? (knife.wanted ? 'CLICK or V slash \u00b7 ' : 'V knife \u00b7 ') : ''}H hint \u00b7 N notes \u00b7 T chat \u00b7 ESC pause`;
let again = 0, tries = 0;
function lockFailed() {
  if (window.theApp) { // in the app it is never blocked, only early (ESC and straight back) or the window is behind another one: try again, then ask for a click
    if (again || document.pointerLockElement) return;
    again = setTimeout(() => {
      again = 0; if (document.pointerLockElement || !['play', 'load'].includes(game.mode) || game.chatOpen || dev.open || !$('pause').classList.contains('hidden')) { tries = 0; return; }
      if (game.mode === 'load' || (document.hasFocus() && ++tries < 9)) lock(); else { tries = 0; $('gate').classList.remove('hidden'); }
    }, 220); return;
  }
  $('gate').classList.add('hidden');
  if (game.freeLook) return;
  game.freeLook = true; game.tellFreeLook = true;
  document.body.classList.add('freelook');
  $('keys').textContent = keysText();
  document.querySelector('#inspect .help').textContent = 'drag the mouse to turn it \u00b7 E to keep';
}
document.addEventListener('pointerlockerror', lockFailed);

// ------------------------------------------------------------------ input
document.addEventListener('pointerlockchange', () => {
  const locked = !!document.pointerLockElement;
  if (locked) { tries = 0; $('gate').classList.add('hidden'); $('pause').classList.add('hidden'); if (game.freeLook) { game.freeLook = false; document.body.classList.remove('freelook'); $('keys').textContent = keysText(); } return; }
  if (game.mode !== 'play' || game.chatOpen || dev.open) return;
  if (level.focus) { level.leaveFocus(); $('gate').classList.remove('hidden'); return; }
  if (director.active) { $('gate').classList.remove('hidden'); return; }
  $('pause').classList.remove('hidden');
});
const drag = { on: false, moved: 0 };
const UI_TARGET = 'button,input,select,textarea,a,#pause,#gate,#menu,#lobby,#end,#dev';
addEventListener('mousemove', (e) => {
  if (game.mode !== 'play') return;
  const locked = !!document.pointerLockElement;
  if (!locked) {
    if (!drag.on) return;
    if (!(e.buttons & 1)) { endDrag(); return; }   // button released outside the window
    drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
  }
  if (level.inspecting) level.inspectRotate(e.movementX, e.movementY);
  else player.look(e.movementX, e.movementY);
});
addEventListener('mousedown', (e) => {
  if (game.mode === 'play' && e.button === 2 && gun.drawn) { gun.aiming = true; return; }
  if (game.mode !== 'play' || e.button !== 0) return;
  if (document.pointerLockElement) { press(); return; }
  if (e.target.closest && e.target.closest(UI_TARGET)) return;
  drag.on = true; drag.moved = 0;
  document.body.classList.add('dragging');
  lock();   // try for real mouse look; if it's refused, the drag keeps working
});
// a click shoots if the gun is out (E still picks things up); otherwise it uses whatever you are looking at
const press = () => { if (gun.drawn && gun.ready) gun.fire(); else if (knife.ready && !level.hover) knife.slash(); else { if (level.hover) player.tap = 1; level.interact(); } };
addEventListener('contextmenu', (e) => { if (game.mode === 'play') e.preventDefault(); });
function endDrag() { drag.on = false; document.body.classList.remove('dragging'); }
addEventListener('mouseup', (e) => {
  if (e.button === 2) gun.aiming = false;
  if (e.button !== 0 || !drag.on) return;
  const click = drag.moved < 6;
  endDrag();
  if (click && game.mode === 'play' && !document.pointerLockElement) press();
});
addEventListener('keydown', (e) => {
  if (game.mode !== 'play') return;
  if (game.chatOpen) {
    if (e.key === 'Enter') { const v = $('chatinput').value.trim(); if (v) net.sendChat(game.name, v); closeChat(); }
    else if (e.key === 'Escape') closeChat();
    return;
  }
  if (e.code === 'Space' && !dev.open) e.preventDefault(); // (it holds your breath; it doesn't press whichever button you clicked last)
  if (e.code === 'Backquote') { e.preventDefault(); dev.toggle(); return; }
  if (dev.open) { if (e.code === 'Escape') dev.close(); return; }
  if (level.focus && level.focusKey(e.code, e.key)) { e.preventDefault(); return; }
  if (e.code === 'Escape' && !document.pointerLockElement && !level.inspecting && $('gate').classList.contains('hidden')) {
    $('pause').classList.remove('hidden'); endDrag(); return;
  }
  if (director.active) return;
  if (e.code === 'KeyE') { if (level.hover) player.tap = 1; level.interact(); }
  else if (e.code === 'KeyF' && level.hasTorch) { player.torch.on = !player.torch.on; audio.click(); }
  else if (e.code === 'KeyH' && !level.inspecting) { level.hint(); game.hints++; }
  else if (e.code === 'KeyN') ui.toggleNotes();
  else if (e.code === 'KeyT' && net.online) { e.preventDefault(); openChat(); }
  else if (e.code === 'KeyV' && knife.have) knife.slash();
  else if (e.code === 'KeyG' && gun.have) { gun.toggle(); $('keys').textContent = keysText(); }
  else if (e.code === 'KeyR' && gun.drawn) gun.reload();
  else if (level.key && !level.inspecting && !level.focus) level.key(e.code);
});
function openChat() { game.chatOpen = true; player.enabled = false; const c = $('chatinput'); c.classList.remove('hidden'); c.value = ''; setTimeout(() => c.focus(), 0); }
function closeChat() { game.chatOpen = false; player.enabled = !director.active && !level.focus && !level.inspecting; const c = $('chatinput'); c.blur(); c.classList.add('hidden'); }

// ------------------------------------------------------------------ the ending
async function ending(local) {
  if (game.mode === 'end' || game.ending) return;
  game.ending = true; if (!net.online) saves.clear();
  const no = game.levelNo, elapsed = net.online ? (performance.now() - game.startTime) / 1000 : game.playT;
  level.running = false;
  if (level.focus) level.leaveFocusSilently();
  // a cutscene (or a death) may still be playing for this player: let it finish first
  while (director.active) { if (director.skippable) director.skip(); await new Promise((r) => setTimeout(r, 60)); }
  if (level.ending) await level.ending(); else await houseEnding();
  game.mode = 'end';
  document.exitPointerLock && document.exitPointerLock();
  const names = net.online ? Object.values(game.players).map((p) => p.name).join(', ') : game.name;
  if (no === LAST) { ui.hud(false); await rollCredits({ names, audio }); await valley(); }
  $('end-title').textContent = LEVELS[no].end;
  $('end-sub').textContent = no === HOME ? 'level 1 complete, again' : `level ${no} complete`; if (no === 9 && !DEBUG) try { localStorage.setItem('fr_home', '1'); } catch { /* a private window */ }
  { const next = progress.done(no, net.online); if (next && !DEBUG) try { localStorage.setItem('fr_level', next); } catch { /* a private window */ } } // the next one is open, and picked when you come back to the menu
  $('end-tease').textContent = LEVELS[no].tease;
  $('end-stats').innerHTML = `TIME ${fmt(elapsed)}<br>HINTS ${game.hints}${no > 1 ? `<br>DEATHS ${level.deaths}` : ''}<br><span style="font-size:18px;color:#8a8068">${escapeHtml(names)}</span>${game.dev ? '<br><span style="font-size:18px;color:#ff8a66">DEV RUN · not on the leaderboard</span>' : ''}`;
  $('btn-next').textContent = no === 9 && !net.online ? 'WAKE UP' : `CONTINUE → LEVEL ${Math.floor(no) + 1}`; $('end-wait').textContent = `Waiting for the host to go on to level ${no + 1}…`;
  $('btn-next').classList.toggle('hidden', no >= LAST || !game.isHost());
  $('end-wait').classList.toggle('hidden', no >= LAST || game.isHost());
  $('end').classList.remove('hidden');
  ui.hud(false);
  if (local && no !== HOME && net.ready && elapsed > 15 && !DEBUG && !game.dev) net.submitScore({ names, time: elapsed, mode: `${no > 1 ? `l${no}-` : ''}${net.online ? 'coop' : 'solo'}` }).catch(() => {});
}

async function houseEnding() {
  const P = W.P, L = W.lights;
  const white = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 8), fog: false }));
  white.position.set(5.0, 1.5, 4.6); white.rotation.y = Math.PI; gfx.scene.add(white);
  await director.play(async (d) => {
    d.fov = 58;
    d.setShot(V(5.0, 1.55, 1.9), V(5.0, 1.2, 4));
    d.dof(2.0, 0.003, 0.008);
    await d.wait(0.6);
    // the chain falls, the handle turns
    audio.rattle(V(5.3, 1.3, 3.95));
    await d.task(0.6, (k) => { P.door.chain.rotation.z = -0.9 * k; P.door.chain.position.y = -0.08 * k; }, 'in');
    audio.unlock(V(5.4, 1, 3.95));
    await d.wait(0.5);
    audio.creak(V(5, 1, 3.95), 3.8, 0.16, 85);
    audio.tension(0);
    await d.task(4.2, (k) => {
      P.door.pivot.rotation.y = 1.45 * k;
      gfx.film.uniforms.flash.value = 0.05 * k;
      gfx.bloom.strength = 0.55 + k * 1.2;
      L.markShadows();
    }, 'sine');
    d.sub('Light. Real light.', 2.5);
    d.task(4.6, (k) => { gfx.film.uniforms.flash.value = 0.05 + 0.95 * k * k * k; }, 'linear');
    await d.move({ path: [V(5.0, 1.55, 1.9), V(5.0, 1.6, 3.3), V(5.0, 1.62, 4.35)], look: [V(5, 1.4, 4.5), V(5, 1.5, 8)], dur: 4.5, ez: 'in' });
    await d.wait(0.8);
    // cut — through the door is the front room again
    white.removeFromParent();
    P.door.pivot.rotation.y = 0;
    L.setPower(1); L.lampOn = true; L.setMaster(true); L.snap();
    probe();
    level.tvOverride = (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe8c8'; c.font = '46px VT323'; c.fillText('WELCOME HOME', 48, 132); };
    level.drawTV();
    d.fov = 62;
    d.setShot(V(2.1, 1.62, 1.8), V(-2.4, 1.2, -1.2));
    gfx.bloom.strength = 0.55;
    await d.task(2.2, (k) => { gfx.film.uniforms.flash.value = 1 - k; }, 'out');
    d.sub('…the front room.', 2.6);
    await d.move({ path: [V(2.1, 1.62, 1.8), V(0.6, 1.62, 1.0)], look: [V(-2.4, 1.2, -1.2), V(-2.1, 0.7, -3.4)], dur: 5, ez: 'sine' });
    audio.stinger(0.15);
    d.glitch(1, 1.2);
    ui.titlecard('LEVEL 1 COMPLETE', 'YOU ARE STILL IN THE ABANDONED');
    await d.wait(3.2);
    await d.fade(1, 1.5);
    ui.titlecard(null);
  }, { skippable: true });
}

// ------------------------------------------------------------------ loop
const clock = new THREE.Clock();
let t = 0, sendT = 0, shadowT = 0;
const governor = new Governor(gfx, (m) => ui.toast(m, 7000));
let bad = 0, saveT = 0; const seenErr = new Set();
function loop() {
  requestAnimationFrame(loop);
  const real = clock.getDelta();
  if (window.__hold || game.lost) return; // debug: only __advance moves time
  if (!DEBUG && game.mode === 'play' && player.enabled && !gfx.q.lite) governor.frame(real);
  // One bad frame must not freeze the game: report it once, still draw, and let go of whatever was stuck if it keeps happening.
  try { frame(Math.min(real, 0.05)); bad = 0; }
  catch (e) {
    if (!seenErr.has(e.message)) { seenErr.add(e.message); console.error(e); }
    if (++bad === 90) { bad = 0; try { director.tasks = []; if (director._abort) director._abort(); level.tweens = []; if (level.focus) level.leaveFocusSilently(); player.enabled = !director.active; } catch (e2) { console.error(e2); } }
    try { gfx.render(0.016, t); } catch { /* the next frame gets another go */ }
  }
  if ((saveT += real) > (game.dirty ? 1 : 12)) { saveT = 0; saveNow(); }
}
addEventListener('pagehide', () => saveNow());
// debug: advance the game by N seconds at a fixed step (the preview pane throttles rAF)
window.__advance = async (secs, step = 1 / 30) => { for (let i = 0; i < secs / step; i++) { frame(step); await tick(); } return 'ok'; };
const chan = new MessageChannel(), waiting = []; chan.port1.onmessage = () => waiting.shift()();
const tick = () => new Promise((r) => { waiting.push(r); chan.port2.postMessage(0); }); // unlike setTimeout, not slowed down in a background tab
function frame(dt) {
  if (game.mode === 'load' || game.mode === 'error') return; // the next level is still being built
  // alone, a paused game really is paused: nothing walks up to you while you're in the menu
  if (!net.online && game.mode === 'play' && (dev.open || !$('pause').classList.contains('hidden') || (!$('gate').classList.contains('hidden') && !director.active))) dt = 0;
  t += dt; game.playT += dt; WRITHE.value += dt;
  const T = player.torch;
  if (game.mode === 'index') codex.update(dt);
  else if (game.mode === 'menu' || game.mode === 'lobby') {
    // slow cinematic drift through the living room behind the menu
    const a = t * 0.045;
    gfx.camera.position.set(-1.2 + Math.sin(a) * 1.6, 1.45 + Math.sin(a * 1.7) * 0.12, 2.3 + Math.cos(a * 0.8) * 0.9);
    gfx.camera.up.set(0, 1, 0);
    gfx.camera.lookAt(-5.2 + Math.sin(a * 0.6) * 0.8, 1.1, -0.6);
    W.P.tv.smat.uniforms.time.value = t;
    W.P.fan.rotor.rotation.y += dt * 0.25;
    for (const cu of W.P.curtains) cu.rotation.z = Math.sin(t * 0.45 + cu.userData.phase) * 0.006;
  } else {
    if (game.tellFreeLook && player.enabled && game.mode === 'play') {
      game.tellFreeLook = false;
      ui.toast('Mouse lock is blocked here \u2014 hold the left button and drag to look, or turn with \u2190 \u2192', 7000);
    }
    player.update(dt, t);
    director.update(dt);
    level.update(dt, t); if (director.active && director.late) director.late();
    if (avatars.update(dt) && (shadowT += dt) > 0.15) { shadowT = 0; W.lights.markShadows(); }
    if (net.online && game.mode === 'play' && (sendT += dt) > 0.1) {
      sendT = 0;
      net.sendPlayer({ x: +player.pos.x.toFixed(2), z: +player.pos.z.toFixed(2), yaw: +player.yaw.toFixed(2), pitch: +player.pitch.toFixed(2), flash: T.on && level.hasTorch, lvl: game.levelNo, gs: gun.shots, ...(level.watchers ? level.watchers.broadcast() : {}), ...(level.netFields ? level.netFields() : {}) });
    }
    // VHS clock
    const secs = 3 * 3600 + 33 * 60 + (game.levelNo > 1 ? Math.floor(t) % 60 : Math.floor(t)); // after the house it is always 3:33
    if (secs !== game._vt) { game._vt = secs; ui.vhsText(null, `${String(Math.floor(secs / 3600) % 12 || 12).padStart(2, '0')}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')} AM`); }
    if (game.levelNo === 1) audio.setLoopGain('static', 0.02 + W.P.tv.smat.uniforms.staticAmt.value * 0.1);
  }
  // torch light follows the hand
  const torchOn = T.on && level && level.hasTorch && !director.active;
  gloom.update(dt, { mode: game.mode, level, cut: director.active, fear: heart.fear, torch: torchOn, calm: audio.danger < 0.35 && heart.fear < 0.25 });
  const tl = W.lights.torch;
  game.beam = (game.beam || 0) + ((torchOn ? stages[game.levelNo].torch * (level.torchK ?? 1) : 0) - (game.beam || 0)) * Math.min(1, dt * 14); tl.intensity = game.beam * gfx.air.nearK * gloom.torch; // eased off up close, or a wall at arm's length is a white disc
  tl.position.copy(T.pos); tl.target.position.copy(T.pos).add(T.dir);
  if (director.lamp) { tl.intensity = director.lamp / gloom.now; tl.position.copy(director.pos); tl.position.y -= 0.22; tl.position.x += 0.16; tl.target.position.copy(director.look); } // a light on the camera, for the teasers
  if (director.active && director.glow && level && level.inspectLight) { const q = director.glow, l = level.inspectLight; l.position.copy(q.p); l.color.setHex(q.c); l.intensity = q.i / gloom.now; game._lit = true; } else if (game._lit) { game._lit = false; if (level && level.inspectLight) { level.inspectLight.color.setHex(0xfff2e0); level.inspectLight.intensity = 0; } } // and one on whatever has got you
  { const gk = `${gun.have}${gun.drawn}${knife.wanted}`; if (gk !== game._gk) { game._gk = gk; $('keys').textContent = keysText(); } }
  if (level.HP && level.hp !== undefined) hurt(1 - Math.max(0, level.hp) / level.HP); gun.update(dt, gfx.camera, player); knife.update(dt, gfx.camera, player); hand.update(dt, gfx.camera, player, torchOn, game.mode === 'play' && level.hasTorch && T.on && player.enabled && !director.active && !level.focus && !level.inspecting && !director.handback);
  gfx.film.uniforms.wet.value += ((level.wetLens || 0) - gfx.film.uniforms.wet.value) * Math.min(1, dt * 1.5);
  W.lights.update(dt, t, gfx.camera);
  W.fx.update(dt, t, gfx.camera, { on: torchOn, pos: T.pos, dir: T.dir }); if (W.fx.sparks) { if (!W.fx._sk) { W.fx._sk = true; if (W.fx.sparkPts) W.fx.sparkPts.material.size *= 0.5; } streaks.draw(stages[game.levelNo].scene, W.fx.sparks, gfx.camera); } gfx.air.update(dt, t, game.alt || W.lights, gfx.camera, { on: torchOn, pos: T.pos, dir: T.dir }); if (gfx.air.on && W.fx.beam) W.fx.beam.visible = false;
  if (audio.ok && level.danger && level.running && (game._dt = (game._dt || 0) - dt) <= 0) { game._dt = 0.3; const d = level.danger(); if (Math.abs(d - audio.danger) > 0.03) audio.tension(d); } // the music knows
  banter.update(dt, game.levelNo, level, player, game.mode === 'play' && level.running && !director.active && !level.dying && !game.frozen);
  { // your heart: what is near, and how near
    const on = game.mode === 'play' && level.running, cut = director.active; if (!on && heart.fear) heart.reset(); heart.update(dt, { threats: on && level.threats ? () => level.threats() : null, pos: player.pos, low: on && level.hp !== undefined ? Math.max(0, 0.4 - level.hp / (level.HP || 10)) / 0.4 : 0, quiet: cut || !on, dead: !!level.dying, yaw: player.yaw, level });
    if (on && !cut && !level.dying) spot(dt, game.levelNo, level, player.pos, gfx.camera, audio.block); if (level.dying && !game._died) caught(game.levelNo, level, player.pos); game._died = !!level.dying;
    gfx.film.uniforms.beat.value = heart.throb; player.scare = cut ? 0 : heart.fear; if (audio.ok && audio.numb) { audio.numb(cut || !on ? 0 : Math.max(0, heart.fear - 0.55) / 0.45); audio.calm = on && !cut && heart.fear < 0.3 && audio.danger < 0.45; if ((game._pr = (game._pr || 0) - dt) <= 0) { game._pr = 0.12; const q = on && !cut && !level.dying && heart.fear > 0.05 && heart.at && heart.near < 9 ? heart.at : null; audio.presence(q, q ? (1 - heart.near / 9) ** 1.3 : 0); } } const b = Math.round(heart.throb * 20); if (b !== game._hb) { game._hb = b; $('objective').style.setProperty('--beat', (b / 20).toFixed(2)); }
  }
  const free = game.mode === 'play' && level.running && !director.active && !level.dying && !level.inspecting && !game.frozen, calm = audio.danger < 0.35 && heart.fear < 0.25; if (mic.open) hearPlayer(dt, free); moved.update(dt); dread.update(dt, free, calm); extra.update(dt, free, calm); there.update(dt, free, calm);
  if (audio.ok) audio.listener(gfx.camera, new THREE.Vector3(0, 0, -1).applyQuaternion(gfx.camera.quaternion));
  for (const l of [W.lights.key, W.lights.torch]) if (l && l.castShadow) l.shadow.autoUpdate = l.intensity > 0; // a lamp that is off needs no shadow map
  gfx.render(dt, t);
}
