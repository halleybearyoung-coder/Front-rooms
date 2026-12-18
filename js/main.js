// THE FRONT ROOMS — boot, menu, game loop, co-op glue and the ending.
import * as THREE from 'three';
import { Gfx } from './gfx/renderer.js';
import { buildWorld } from './world/world.js';
import { Player } from './game/player.js';
import { Director } from './game/director.js';
import { UI, escapeHtml } from './game/ui.js';
import { Audio } from './game/audio.js';
import { Level1 } from './game/level1.js';
import { Avatars, COLORS } from './game/avatars.js';
import { Net } from './net.js';

const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');

const gfx = new Gfx($('view'));
const ui = new UI();
const audio = new Audio();
const net = new Net();
const game = {
  gfx, ui, audio, net, mode: 'boot', name: '', color: COLORS[0], hints: 0, startTime: 0, players: {}, host: null,
  isHost() { return !net.online || game.host === net.uid; },
  reprobe() { probe(); },
  onEscape(local) { ending(local); },
};
window.game = game;
let W, player, director, level, avatars;
let probe = () => {};

// ------------------------------------------------------------------ boot
(async function boot() {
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
  level = new Level1(game);
  game.level = level;
  avatars = new Avatars(gfx.scene, W.lights.remoteTorches);
  player.onStep = (surface, run) => audio.step(surface, V(player.pos.x, 0.05, player.pos.z), run);
  probe = () => gfx.captureProbes(W.M, { living: V(-2, 1.4, 0.3), foyer: V(5, 1.4, 1.5), dining: V(6.5, 1.4, -2.6) }, [W.fx.dust, W.fx.beam, ...W.fx.shafts.map((s) => s.mesh), ...(level.glows || [])]);
  gfx.onQuality = (q) => W.fx.shafts.forEach((s) => { s.mesh.visible = q.shafts; });
  gfx.onQuality(gfx.q);
  prog('shaders');
  W.lights.update(0.016, 0);
  probe(); probe();
  // warm up every shader once so the first scare doesn't hitch
  gfx.renderer.compile(gfx.scene, gfx.camera);
  game.mode = 'menu';
  setupMenu();
  $('loading').classList.add('done');
  setTimeout(() => { $('loading').style.display = 'none'; }, 900);
  ui.fade(0, 2500);
  ui.vhs('dim');
  loop();
  if (DEBUG) window.dbg = { level, W, player, director, gfx, audio };
})().catch((e) => { console.error(e); $('load-text').textContent = 'ERROR: ' + e.message; });

// ------------------------------------------------------------------ menu
function setupMenu() {
  $('menu').classList.remove('hidden');
  const nm = $('name');
  nm.value = localStorage.getItem('fr_name') || '';
  for (const [q, v, s] of [['quality', 'volume', 'sens'], ['quality2', 'volume2', 'sens2']]) {
    $(q).value = gfx.qualityName; $(v).value = audio.vol; $(s).value = player.sens;
    $(q).onchange = (e) => { gfx.setQuality(e.target.value); $('quality').value = $('quality2').value = e.target.value; };
    $(v).oninput = (e) => { audio.setVolume(+e.target.value); $('volume').value = $('volume2').value = e.target.value; };
    $(s).oninput = (e) => { player.sens = +e.target.value; localStorage.setItem('fr_sens', e.target.value); $('sens').value = $('sens2').value = e.target.value; };
  }
  const getName = () => { const v = nm.value.trim().slice(0, 14) || `Guest${Math.floor(Math.random() * 900 + 100)}`; localStorage.setItem('fr_name', v); return v; };
  $('btn-solo').onclick = () => { game.name = getName(); startGame(Math.floor(Math.random() * 1e9), true); };
  $('btn-host').onclick = async () => {
    if (!net.ready) return;
    game.name = getName();
    try {
      $('btn-host').disabled = true;
      const seed = Math.floor(Math.random() * 1e9);
      const { code } = await net.createRoom({ name: game.name, level: 1, seed, color: COLORS[0] });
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
  $('btn-quit').onclick = async () => { if (net.online) await net.leave(); location.href = location.pathname; };
  $('btn-again').onclick = async () => { if (net.online) await net.leave(); location.href = location.pathname; };
  $('gate').onclick = () => { $('gate').classList.add('hidden'); lock(); };
  net.init().then(() => {
    $('net-status').textContent = 'online'; $('net-status').classList.add('ok');
    loadBoard();
    const auto = params.get('room');
    if (auto) { $('code').value = auto.toUpperCase(); }
  }).catch((e) => { console.warn(e); $('net-status').textContent = 'offline — solo only'; });
}

async function loadBoard() {
  try {
    const top = await net.topScores(8);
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
  $('lobby-link').textContent = `${location.origin}${location.pathname}?room=${code}`;
  $('btn-start').classList.toggle('hidden', !isHost);
  $('lobby-note').textContent = isHost ? 'Start when everyone is in. Late joiners can still drop in.' : 'Waiting for the host to start…';
  let started = false;
  net.listen({
    meta: (m) => {
      game.host = m.host; game.seed = m.seed;
      if (m.started && !started) { started = true; $('lobby').classList.add('hidden'); startGame(m.seed, true); }
    },
    state: (s) => { if (game.mode === 'play' || game.mode === 'end') level.applyRemote(s); else game.pendingState = s; },
    players: (p) => {
      game.players = p;
      $('lobby-players').innerHTML = Object.entries(p).map(([uid, x]) => `<li style="color:${x.color}">${escapeHtml(x.name)}${uid === net.uid ? ' (you)' : ''}${uid === game.host ? ' ★' : ''}</li>`).join('');
      avatars.sync(p, net.uid);
      ui.playersList(Object.entries(p).map(([uid, x]) => ({ name: x.name, color: x.color, me: uid === net.uid })));
    },
    chat: (m) => ui.chatLine(m.name, m.text, m.sys),
  });
  void meta;
}

// ------------------------------------------------------------------ start
async function startGame(seed, intro) {
  audio.init();
  audio.ambience();
  audio.fire(V(-6.6, 0.4, 0));
  audio.staticLoop(W.P.tv.pos);
  $('menu').classList.add('hidden');
  game.mode = 'play';
  level.setup(seed);
  level.P.closet.slots[3].visible = false;
  level.setClockHands(3, 33);
  level.music.wheels.forEach((w) => { w.userData.target = w.rotation.x = Math.PI / 10; });
  if (game.pendingState) { level.applyRemote(game.pendingState); game.pendingState = null; }
  lock();
  ui.fade(0, 400);
  if (intro && !params.has('skipintro')) await level.intro();
  else { player.pos.set(-2.2, 0, 0.5); player.setView(0, -0.1); player.enabled = true; ui.hud(true); ui.vhs('dim'); }
  level.running = true;
  game.startTime = performance.now();
  if (net.online) net.sendChat(game.name, `${game.name} woke up on the couch.`, true);
}

function lock() {
  const c = gfx.renderer.domElement;
  if (!c.requestPointerLock) { lockFailed(); return; }
  try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(lockFailed); } catch { lockFailed(); }
}
// Pointer lock can be refused (embedded browser panes, iframes, Chrome's cooldown right after ESC).
// Then the mouse is free: hold the left button and drag to look, a quick click interacts, arrows turn.
const FREE_KEYS = 'DRAG mouse or \u2190 \u2192 to look \u00b7 WASD move \u00b7 SHIFT run \u00b7 C crouch \u00b7 CLICK or E interact \u00b7 F torch \u00b7 H hint \u00b7 T chat \u00b7 ESC pause';
function lockFailed() {
  $('gate').classList.add('hidden');
  if (game.freeLook) return;
  game.freeLook = true; game.tellFreeLook = true;
  document.body.classList.add('freelook');
  $('keys').textContent = FREE_KEYS;
  document.querySelector('#inspect .help').textContent = 'drag the mouse to turn it \u00b7 E to keep';
}
document.addEventListener('pointerlockerror', lockFailed);

// ------------------------------------------------------------------ input
document.addEventListener('pointerlockchange', () => {
  const locked = !!document.pointerLockElement;
  if (locked) { $('gate').classList.add('hidden'); $('pause').classList.add('hidden'); return; }
  if (game.mode !== 'play' || game.chatOpen) return;
  if (level.focus) { level.leaveFocus(); $('gate').classList.remove('hidden'); return; }
  if (director.active) { $('gate').classList.remove('hidden'); return; }
  $('pause').classList.remove('hidden');
});
const drag = { on: false, moved: 0 };
const UI_TARGET = 'button,input,select,textarea,a,#pause,#gate,#menu,#lobby,#end';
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
  if (game.mode !== 'play' || e.button !== 0) return;
  if (document.pointerLockElement) { level.interact(); return; }
  if (e.target.closest && e.target.closest(UI_TARGET)) return;
  drag.on = true; drag.moved = 0;
  document.body.classList.add('dragging');
  lock();   // try for real mouse look; if it's refused, the drag keeps working
});
function endDrag() { drag.on = false; document.body.classList.remove('dragging'); }
addEventListener('mouseup', (e) => {
  if (e.button !== 0 || !drag.on) return;
  const click = drag.moved < 6;
  endDrag();
  if (click && game.mode === 'play' && !document.pointerLockElement) level.interact();
});
addEventListener('keydown', (e) => {
  if (game.mode !== 'play') return;
  if (game.chatOpen) {
    if (e.key === 'Enter') { const v = $('chatinput').value.trim(); if (v) net.sendChat(game.name, v); closeChat(); }
    else if (e.key === 'Escape') closeChat();
    return;
  }
  if (level.focus && level.focusKey(e.code, e.key)) { e.preventDefault(); return; }
  if (e.code === 'Escape' && !document.pointerLockElement && !level.inspecting && $('gate').classList.contains('hidden')) {
    $('pause').classList.remove('hidden'); endDrag(); return;
  }
  if (director.active) return;
  if (e.code === 'KeyE') level.interact();
  else if (e.code === 'KeyF' && level.hasTorch) { player.torch.on = !player.torch.on; audio.click(); }
  else if (e.code === 'KeyH' && !level.inspecting) { level.hint(); game.hints++; }
  else if (e.code === 'KeyT' && net.online) { e.preventDefault(); openChat(); }
});
function openChat() { game.chatOpen = true; player.enabled = false; const c = $('chatinput'); c.classList.remove('hidden'); c.value = ''; setTimeout(() => c.focus(), 0); }
function closeChat() { game.chatOpen = false; player.enabled = !director.active && !level.focus && !level.inspecting; const c = $('chatinput'); c.blur(); c.classList.add('hidden'); }

// ------------------------------------------------------------------ the ending
async function ending(local) {
  if (game.mode === 'end' || game.ending) return;
  game.ending = true;
  const elapsed = (performance.now() - game.startTime) / 1000;
  const P = W.P, L = W.lights;
  level.running = false;
  if (level.focus) level.leaveFocusSilently();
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
    ui.titlecard('LEVEL 1 COMPLETE', 'THE FRONT ROOMS CONTINUE');
    await d.wait(3.2);
    await d.fade(1, 1.5);
    ui.titlecard(null);
  }, { skippable: true });
  game.mode = 'end';
  document.exitPointerLock && document.exitPointerLock();
  const names = net.online ? Object.values(game.players).map((p) => p.name).join(', ') : game.name;
  $('end-stats').innerHTML = `TIME ${fmt(elapsed)}<br>HINTS ${game.hints}<br><span style="font-size:18px;color:#8a8068">${escapeHtml(names)}</span>`;
  $('end').classList.remove('hidden');
  ui.hud(false);
  if (local && net.ready && elapsed > 15) net.submitScore({ names, time: elapsed, mode: net.online ? 'coop' : 'solo' }).catch(() => {});
}

// ------------------------------------------------------------------ loop
const clock = new THREE.Clock();
let t = 0, sendT = 0, shadowT = 0;
function loop() {
  requestAnimationFrame(loop);
  frame(Math.min(clock.getDelta(), 0.05));
}
// debug: advance the game by N seconds at a fixed step (the preview pane throttles rAF)
window.__advance = async (secs, step = 1 / 30) => { for (let i = 0; i < secs / step; i++) { frame(step); await new Promise((r) => setTimeout(r, 0)); } return 'ok'; };
function frame(dt) {
  t += dt;
  const T = player.torch;
  if (game.mode === 'menu' || game.mode === 'lobby') {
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
    level.update(dt, t);
    if (avatars.update(dt) && (shadowT += dt) > 0.15) { shadowT = 0; W.lights.markShadows(); }
    if (net.online && game.mode === 'play' && (sendT += dt) > 0.1) {
      sendT = 0;
      net.sendPlayer({ x: +player.pos.x.toFixed(2), z: +player.pos.z.toFixed(2), yaw: +player.yaw.toFixed(2), pitch: +player.pitch.toFixed(2), flash: T.on && level.hasTorch });
    }
    // VHS clock
    const secs = 3 * 3600 + 33 * 60 + Math.floor(t);
    if (secs !== game._vt) { game._vt = secs; ui.vhsText(null, `${String(Math.floor(secs / 3600) % 12 || 12).padStart(2, '0')}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')} AM`); }
    audio.setLoopGain('static', 0.02 + W.P.tv.smat.uniforms.staticAmt.value * 0.1);
  }
  // torch light follows the hand
  const torchOn = T.on && level && level.hasTorch && !director.active;
  const tl = W.lights.torch;
  tl.intensity += ((torchOn ? 16 : 0) - tl.intensity) * Math.min(1, dt * 20);
  tl.position.copy(T.pos); tl.target.position.copy(T.pos).add(T.dir);
  W.lights.update(dt, t);
  W.fx.update(dt, t, gfx.camera, { on: torchOn, pos: T.pos, dir: T.dir });
  if (audio.ok) audio.listener(gfx.camera, new THREE.Vector3(0, 0, -1).applyQuaternion(gfx.camera.quaternion));
  gfx.render(dt, t);
}
