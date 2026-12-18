// DOM HUD + modal puzzles (keypad, note, clock close-up, radio tuner).
import { clockFaceCanvas } from './textures.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: $('hud'), vhs: $('vhs'), prompt: $('prompt'), cross: $('crosshair'), objective: $('objective'),
      inventory: $('inventory'), subtitle: $('subtitle'), toast: $('toast'), chatlog: $('chatlog'), chatinput: $('chatinput'),
      roominfo: $('roominfo'), fade: $('fade'), modal: $('modal'), body: $('modal-body'),
    };
    this.modal = null;
    this._subT = null; this._toastT = null;
    window.addEventListener('keydown', (e) => this.onKey(e), true);
    this.el.modal.addEventListener('mousedown', (e) => { if (e.target === this.el.modal) this.closeModal(); });
    this.el.modal.addEventListener('wheel', (e) => { if (this.modal && this.modal.onWheel) { e.preventDefault(); this.modal.onWheel(e.deltaY); } }, { passive: false });
  }

  showHUD(v) { this.el.hud.classList.toggle('hidden', !v); this.el.vhs.classList.toggle('hidden', !v); }

  setObjective(label, text) {
    this.el.objective.querySelector('.label').textContent = label;
    this.el.objective.querySelector('.text').textContent = text;
  }

  setPrompt(text) {
    if (text === this._prompt) return;
    this._prompt = text;
    this.el.prompt.innerHTML = text ? `<span class="key">E</span>${esc(text)}` : '';
    this.el.prompt.classList.toggle('show', !!text);
    this.el.cross.classList.toggle('active', !!text);
  }

  setInventory(items) {
    const html = items.map((i) => `<div class="item"><b>▣</b>${esc(i.name)}</div>`).join('');
    if (html !== this._inv) { this._inv = html; this.el.inventory.innerHTML = html; }
  }

  subtitle(html, dur = 4) {
    const s = this.el.subtitle;
    s.innerHTML = html;
    s.classList.add('show');
    clearTimeout(this._subT);
    this._subT = setTimeout(() => s.classList.remove('show'), dur * 1000);
  }

  toast(text, dur = 2.6) {
    const t = this.el.toast;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('show'), dur * 1000);
  }

  chat(name, text, sys = false) {
    const d = document.createElement('div');
    d.className = 'msg' + (sys ? ' sys' : '');
    d.innerHTML = sys ? `${esc(name)} ${esc(text)}` : `<b>${esc(name)}:</b> ${esc(text)}`;
    this.el.chatlog.appendChild(d);
    while (this.el.chatlog.children.length > 7) this.el.chatlog.firstChild.remove();
    setTimeout(() => { d.style.opacity = '0'; }, 12000);
    setTimeout(() => d.remove(), 13500);
  }

  setRoomInfo(code, players) {
    const ri = this.el.roominfo;
    if (!code) { ri.classList.add('hidden'); return; }
    ri.classList.remove('hidden');
    ri.innerHTML = `ROOM ${esc(code)}<div class="players">${players.map((p) => esc(p)).join('<br>')}</div>`;
  }

  fade(to, { white = false, ms = 1200 } = {}) {
    const f = this.el.fade;
    f.classList.toggle('white', white);
    f.style.transition = `opacity ${ms}ms`;
    f.style.opacity = String(to);
    return new Promise((res) => setTimeout(res, ms));
  }

  /* ---------------- modal plumbing ---------------- */
  openModal(html, handlers = {}) {
    if (this.modal) this.closeModal(true);
    this.el.body.innerHTML = html;
    this.el.modal.classList.remove('hidden');
    this.modal = handlers;
    this.game.setModal(true);
    return this.el.body;
  }

  closeModal(silent = false) {
    if (!this.modal) return;
    const m = this.modal;
    this.modal = null;
    if (m.onClose) m.onClose();
    this.el.modal.classList.add('hidden');
    this.el.body.innerHTML = '';
    if (!silent) this.game.setModal(false);
  }

  onKey(e) {
    if (!this.modal) return;
    const m = this.modal;
    if (m.onKey && m.onKey(e)) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'Space' || (e.code === 'Enter' && !m.keepEnter)) {
      e.preventDefault(); e.stopPropagation();
      this.closeModal();
    }
  }

  note(html, sig = '') {
    this.game.audio.click();
    this.openModal(`<div class="note">${html}${sig ? `<div class="sig">— ${esc(sig)}</div>` : ''}</div><div class="close-hint">E / Esc / click outside to put it down</div>`);
  }

  message(html) {
    this.openModal(`<div class="panelmsg">${html}</div><div class="close-hint">E / Esc to close</div>`);
  }

  keypad({ title = 'KEYPAD', digits = 4, check, onSuccess }) {
    const body = this.openModal(`
      <div class="keypad">
        <div class="screen" id="kp-screen"></div>
        <div class="label">${esc(title)} · ENTER ${digits} DIGITS</div>
        <div class="keys">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}
          <button class="k-clr" data-k="C">C</button><button data-k="0">0</button><button class="k-enter" data-k="E">↵</button>
        </div>
      </div><div class="close-hint">type digits · Enter to submit · Esc to step back</div>`, {
      keepEnter: true,
      onKey: (e) => {
        if (/^Digit\d$|^Numpad\d$/.test(e.code)) { press(e.code.slice(-1)); return true; }
        if (e.code === 'Backspace') { val = val.slice(0, -1); draw(); return true; }
        if (e.code === 'Enter' || e.code === 'NumpadEnter') { submit(); return true; }
        if (e.code === 'KeyE' || e.code === 'Space') return true; // don't close while typing
        return false;
      },
    });
    let val = '', locked = false;
    const scr = body.querySelector('#kp-screen');
    const draw = (cls = '') => { scr.className = 'screen ' + cls; scr.textContent = (val + '____').slice(0, Math.max(digits, val.length)); };
    const press = (k) => {
      if (locked) return;
      if (k === 'C') { val = ''; this.game.audio.beep(-4); draw(); return; }
      if (k === 'E') { submit(); return; }
      if (val.length >= digits) return;
      val += k;
      this.game.audio.beep(+k);
      draw();
    };
    const submit = () => {
      if (locked || !val.length) return;
      locked = true;
      if (check(val)) {
        scr.className = 'screen ok'; scr.textContent = 'OPEN';
        this.game.audio.success();
        setTimeout(() => { this.closeModal(); onSuccess(); }, 650);
      } else {
        scr.className = 'screen err'; scr.textContent = 'ERR';
        this.game.audio.error();
        setTimeout(() => { val = ''; locked = false; draw(); }, 700);
      }
    };
    body.querySelectorAll('button[data-k]').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
    draw();
  }

  clock({ get, caption }) {
    this.game.audio.click();
    const body = this.openModal(`<div class="inspect"><canvas width="440" height="440"></canvas><div class="cap">${esc(caption)}</div></div><div class="close-hint">E / Esc to look away</div>`);
    const cv = body.querySelector('canvas'), g = cv.getContext('2d');
    const face = clockFaceCanvas(440);
    let alive = true;
    const prev = this.modal.onClose;
    this.modal.onClose = () => { alive = false; if (prev) prev(); };
    const frame = () => {
      if (!alive) return;
      const { h, m, s = 0 } = get();
      g.clearRect(0, 0, 440, 440);
      g.drawImage(face, 0, 0);
      const hand = (ang, len, w, col) => {
        g.save(); g.translate(220, 220); g.rotate(ang);
        g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, len * 0.15); g.lineTo(0, -len); g.stroke(); g.restore();
      };
      hand((((h % 12) + m / 60) / 12) * Math.PI * 2, 105, 9, '#15110c');
      hand(((m + s / 60) / 60) * Math.PI * 2, 165, 5, '#15110c');
      hand((s / 60) * Math.PI * 2, 175, 2, '#8a1a10');
      g.fillStyle = '#b8923e'; g.beginPath(); g.arc(220, 220, 9, 0, 7); g.fill();
      requestAnimationFrame(frame);
    };
    frame();
  }

  radio({ target, onOpen, onSignal, onTuned, onClose }) {
    const MIN = 87.5, MAX = 108;
    let f = 98.0, hold = 0, fired = false, alive = true;
    const ticks = [];
    for (let x = 88; x <= 108; x += 1) ticks.push(`<i class="${x % 4 ? 'minor' : ''}" style="left:${((x - MIN) / (MAX - MIN)) * 100}%"></i>${x % 4 === 0 ? `<span style="left:${((x - MIN) / (MAX - MIN)) * 100}%">${x}</span>` : ''}`);
    const body = this.openModal(`
      <div class="radio">
        <div class="dial"><div class="ticks">${ticks.join('')}</div><div class="needle" id="rd-needle"></div></div>
        <div class="freq" id="rd-freq"></div>
        <div class="sig"><div id="rd-sig"></div></div>
        <input type="range" id="rd-range" min="${MIN}" max="${MAX}" step="0.1" value="${f}" />
        <div class="rtext" id="rd-text">…kssshhhhhh…</div>
      </div><div class="close-hint">drag · scroll · ← → to tune (Shift for fine) · E / Esc to step away</div>`, {
      onKey: (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { set(f - (e.shiftKey ? 0.1 : 0.2)); return true; }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { set(f + (e.shiftKey ? 0.1 : 0.2)); return true; }
        return false;
      },
      onWheel: (dy) => set(f + (dy > 0 ? -0.1 : 0.1)),
      onClose: () => { alive = false; this._radioText = null; if (onClose) onClose(); },
    });
    const needle = body.querySelector('#rd-needle'), fq = body.querySelector('#rd-freq'), sigEl = body.querySelector('#rd-sig'), range = body.querySelector('#rd-range');
    this._radioText = body.querySelector('#rd-text');
    const set = (v) => {
      f = Math.round(Math.max(MIN, Math.min(MAX, v)) * 10) / 10;
      range.value = f;
      draw();
    };
    const draw = () => {
      needle.style.left = ((f - MIN) / (MAX - MIN)) * 100 + '%';
      fq.textContent = f.toFixed(1) + ' FM';
    };
    range.addEventListener('input', () => set(parseFloat(range.value)));
    if (onOpen) onOpen();
    draw();
    let last = performance.now();
    const loop = (now) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const d = Math.abs(f - target);
      const sig = Math.max(0, 1 - d / 1.5) ** 2;
      sigEl.style.width = (sig * 100).toFixed(0) + '%';
      if (onSignal) onSignal(sig);
      if (d < 0.15) {
        hold += dt;
        if (hold > 1.0 && !fired) { fired = true; onTuned(); }
      } else {
        hold = 0;
        if (d > 0.6) fired = false;
        if (this._radioText && !fired) this._radioText.textContent = d < 1.0 ? '…a voice, under the static… closer…' : '…kssshhhhhh…';
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  radioText(t) { if (this._radioText) this._radioText.textContent = t; }
}
