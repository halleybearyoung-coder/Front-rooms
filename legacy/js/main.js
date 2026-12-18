// Boot: fonts → game (menu attract scene) → Firebase in the background → menu wiring.
import { Game, COLORS, fmt } from './game.js';
import { Net } from './net.js';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);

async function boot() {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('40px "VT323"'), document.fonts.load('40px "Special Elite"')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (e) { /* fonts are optional */ }

  const net = new Net();
  const game = new Game(net);
  game.attract();
  game.start();
  $('boot').remove();

  const now = new Date();
  $('vhs-date').textContent = `${now.toLocaleString('en-US', { month: 'short' }).toUpperCase()} ${String(now.getDate()).padStart(2, '0')} 1996`;

  /* ---------- settings ---------- */
  const settings = JSON.parse(localStorage.getItem('fr_settings') || '{}');
  const applySettings = () => {
    game.player.sens = settings.sens ?? 1;
    audio.setVolume(settings.vol ?? 0.8);
    game.engine.vhs.uniforms.amount.value = settings.vhs ?? 1;
    if ((settings.hq ?? true) !== (game.engine.quality === 'high')) game.engine.setQuality(settings.hq ?? true);
    $('set-sens').value = game.player.sens; $('set-vol').value = audio.volume; $('set-vhs').value = settings.vhs ?? 1; $('set-hq').checked = settings.hq ?? true;
  };
  const saveSetting = (k, v) => { settings[k] = v; localStorage.setItem('fr_settings', JSON.stringify(settings)); applySettings(); };
  $('set-sens').addEventListener('input', (e) => saveSetting('sens', parseFloat(e.target.value)));
  $('set-vol').addEventListener('input', (e) => saveSetting('vol', parseFloat(e.target.value)));
  $('set-vhs').addEventListener('input', (e) => saveSetting('vhs', parseFloat(e.target.value)));
  $('set-hq').addEventListener('change', (e) => saveSetting('hq', e.target.checked));
  applySettings();

  /* ---------- menu ---------- */
  let selected = 1;
  const nameInput = $('name');
  nameInput.value = localStorage.getItem('fr_name') || '';
  const getName = () => {
    const n = (nameInput.value.trim() || 'Stranger').replace(/[^\w \-'.]/g, '').slice(0, 16) || 'Stranger';
    localStorage.setItem('fr_name', n);
    return n;
  };
  document.querySelectorAll('.level').forEach((btn) => btn.addEventListener('click', () => {
    selected = +btn.dataset.level;
    document.querySelectorAll('.level').forEach((b) => b.classList.toggle('selected', b === btn));
    audio.init(); audio.click();
  }));
  const refreshDone = () => {
    const done = JSON.parse(localStorage.getItem('fr_done') || '[]');
    document.querySelectorAll('.level').forEach((b) => b.classList.toggle('completed', done.includes(+b.dataset.level)));
  };
  refreshDone();

  // first gesture anywhere wakes audio
  const wake = () => { audio.init(); audio.ambient('menu'); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);

  const busy = (on) => ['btn-solo', 'btn-host', 'btn-join'].forEach((id) => { $(id).disabled = on || (id !== 'btn-solo' && !net.ready); });

  $('btn-solo').addEventListener('click', async () => {
    audio.init();
    game.name = getName();
    game.color = COLORS[0];
    busy(true);
    await game.startSolo(selected);
    busy(false);
  });

  $('btn-host').addEventListener('click', async () => {
    audio.init();
    if (!net.ready) return;
    busy(true);
    try {
      game.name = getName();
      game.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const seed = (Math.random() * 2 ** 31) >>> 0;
      const { meta } = await net.createRoom({ name: game.name, level: selected, seed, color: game.color });
      await game.startOnline(meta);
      game.ui.chat('Room code', `${net.code} — share it so others can join.`, true);
      game.ui.toast(`ROOM CODE: ${net.code}`, 6);
    } catch (e) {
      console.error(e);
      setStatus('Could not host: ' + e.message, 'bad');
    }
    busy(false);
  });

  const join = async () => {
    audio.init();
    if (!net.ready) return;
    const code = $('join-code').value.trim().toUpperCase();
    if (code.length < 4) { setStatus('Enter the 4-letter room code.', 'bad'); return; }
    busy(true);
    try {
      game.name = getName();
      game.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const { meta } = await net.joinRoom(code, { name: game.name, color: game.color });
      await game.startOnline(meta);
    } catch (e) {
      console.error(e);
      setStatus(e.message || 'Could not join.', 'bad');
    }
    busy(false);
  };
  $('btn-join').addEventListener('click', join);
  $('join-code').addEventListener('keydown', (e) => { if (e.code === 'Enter') join(); });

  const urlRoom = new URLSearchParams(location.search).get('room');
  if (urlRoom) $('join-code').value = urlRoom.toUpperCase();

  window.addEventListener('fr:menu', () => { refreshDone(); loadScores(); });

  /* ---------- firebase ---------- */
  function setStatus(text, cls = '') {
    const s = $('net-status');
    s.textContent = text;
    s.className = 'net-status ' + cls;
  }
  async function loadScores() {
    if (!net.ready) return;
    try {
      const rows = await net.topScores(10);
      const ol = $('leaderboard');
      ol.innerHTML = rows.length
        ? rows.map((r) => `<li><span class="t">${fmt(r.time)}</span>${escapeHtml(r.names)} <span class="muted">${r.mode === 'coop' ? '· co-op' : ''}</span></li>`).join('')
        : '<li class="muted">Nobody has escaped yet.</li>';
    } catch (e) {
      $('leaderboard').innerHTML = '<li class="muted">Leaderboard unavailable.</li>';
    }
  }
  busy(false);
  try {
    await net.init();
    setStatus('● connected to Firebase — co-op ready', 'ok');
    busy(false);
    loadScores();
  } catch (e) {
    console.warn('Firebase unavailable', e);
    setStatus('offline — solo only (' + (e.code || e.message || 'no connection') + ')', 'bad');
    $('leaderboard').innerHTML = '<li class="muted">offline</li>';
    busy(false);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

boot().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = 'THE TAPE IS DAMAGED: ' + e.message;
});
