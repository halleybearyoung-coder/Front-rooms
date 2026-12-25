// DOM overlay: HUD, prompts, inventory (with 3D-rendered icons), subtitles, toasts, hints, panels.
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.el = {
      hud: $('hud'), prompt: $('prompt'), cross: $('crosshair'), obj: document.querySelector('#objective .text'),
      inv: $('inventory'), toasts: $('toasts'), sub: $('subtitle'), title: $('titlecard'), lb: $('letterbox'), eyes: $('eyelids'),
      fade: $('fade'), focus: $('focus'), inspect: $('inspect'), hint: $('hint'), vhs: $('vhs'), players: $('players'), chat: $('chatlog'),
      vhsTime: $('vhs-time'), vhsMode: $('vhs-mode'),
    };
    this.icons = {};
    this.iconRenderer = null;
  }
  hud(on) { this.el.hud.classList.toggle('hidden', !on); }
  // your breath: how much is left (null: nobody is asking), whether you are holding it, and whether it matters
  breath(k, held = false, bad = false) { const e = this.el.breath || (this.el.breath = $('breath')); if (!e) return; const s = k === null ? '' : `${Math.round(k * 50)}${held}${bad}`; if (s === this._br) return; this._br = s; e.classList.toggle('on', k !== null); e.classList.toggle('held', k !== null && held); e.classList.toggle('bad', k !== null && bad); if (k === null) return; e.lastElementChild.firstElementChild.style.width = `${Math.round(k * 100)}%`; }
  prompt(text, key = 'E') {
    if (text === this._p) return;
    this._p = text;
    this.el.prompt.innerHTML = text ? `<b>${key}</b>${text}` : '';
    this.el.prompt.classList.toggle('on', !!text);
    this.el.cross.classList.toggle('hot', !!text);
  }
  objective(text) {
    if (text === this._o) return;
    this._o = text;
    const o = this.el.obj;
    o.style.opacity = 0;
    setTimeout(() => { o.innerHTML = text; o.style.opacity = 1; }, 350);
  }
  toast(text, ms = 3800) {
    if (this.mute) return;
    const d = document.createElement('div');
    d.className = 'toast'; d.textContent = text;
    this.el.toasts.appendChild(d);
    setTimeout(() => { d.style.transition = 'opacity .5s'; d.style.opacity = 0; setTimeout(() => d.remove(), 600); }, ms);
  }
  subtitle(text, who = null) {
    const s = this.el.sub;
    if (text === null) { s.classList.remove('on'); return; }
    s.innerHTML = (who ? `<span class="who">${who}:</span> ` : '') + text;
    s.classList.add('on');
  }
  say(text, ms = 3200) {
    clearTimeout(this._sayT);
    this.subtitle(text);
    this._sayT = setTimeout(() => this.subtitle(null), ms);
  }
  // what somebody in the room just said, and which way to look for them
  heard(name, color, text, side, secs) {
    const h = this.el.heard || (this.el.heard = $('heard')); if (!h || this.mute) return; h.innerHTML = `${side === 'l' ? '<i>◀</i>' : side === 'b' ? '<i>▼</i>' : ''}<b style="color:${color}">${name}</b>${text}${side === 'r' ? '<i>▶</i>' : ''}`; h.classList.add('on'); clearTimeout(this._heardT); this._heardT = setTimeout(() => h.classList.remove('on'), secs * 1000 + 900);
  }
  titlecard(big, small = '', hard = false) {
    const t = this.el.title;
    if (big === null) { t.classList.remove('on'); return; } t.classList.toggle('hard', hard);
    t.querySelector('.big').textContent = big; t.querySelector('.small').textContent = small;
    t.classList.add('on');
  }
  letterbox(on) { this.el.lb.classList.toggle('on', on); }
  eyes(state) { const e = this.el.eyes; e.classList.toggle('closed', state === 'closed'); e.classList.toggle('half', state === 'half'); }
  fade(op, ms = 1200) { const f = this.el.fade; f.style.transition = `opacity ${ms}ms`; f.style.opacity = op; }
  vhs(mode) { const v = this.el.vhs; v.classList.toggle('dim', mode === 'dim'); v.classList.toggle('off', mode === 'off'); }
  vhsText(mode, time) { if (mode) this.el.vhsMode.textContent = mode; if (time) this.el.vhsTime.textContent = time; }
  hint(text, lvl) {
    const h = this.el.hint;
    if (!text) { h.classList.add('hidden'); return; }
    h.innerHTML = `<span class="lvl">HINT ${lvl}/3 · press H again for more</span>${text}`;
    h.classList.remove('hidden');
    clearTimeout(this._hintT);
    this._hintT = setTimeout(() => h.classList.add('hidden'), 9000);
  }
  // the notebook: clues that write themselves down. N folds it open and shut.
  notes(list, fresh = false) {
    const n = this.el.notes || (this.el.notes = $('notes')); if (!n) return; this._notes = list;
    n.classList.toggle('hidden', !list.length); n.innerHTML = `<div class="head"><b>N</b> NOTES (${list.length})</div><div class="list">${list.map((x) => `<div>${x}</div>`).join('')}</div>`;
    if (fresh) { n.classList.add('open'); clearTimeout(this._notesT); this._notesT = setTimeout(() => { if (!this.notesPinned) n.classList.remove('open'); }, 6500); }
  }
  toggleNotes() { const n = this.el.notes || $('notes'); if (!n || !this._notes || !this._notes.length) { this.toast('Nothing written down yet.', 2200); return; } this.notesPinned = !n.classList.contains('open'); n.classList.toggle('open', this.notesPinned); clearTimeout(this._notesT); }
  focusPanel(title, html, help) {
    const f = this.el.focus;
    if (title === null) { f.classList.add('hidden'); return; }
    f.querySelector('.title').textContent = title;
    f.querySelector('.body').innerHTML = html;
    f.querySelector('.help').innerHTML = help;
    f.classList.remove('hidden');
  }
  inspectPanel(name, desc) {
    const i = this.el.inspect;
    if (name === null) { i.classList.add('hidden'); return; }
    i.querySelector('.name').textContent = name; i.querySelector('.desc').textContent = desc;
    i.classList.remove('hidden');
  }

  // ---------------------------------------------------------------- inventory with real 3D icons
  icon(id, object) {
    if (this.icons[id]) return this.icons[id];
    clearTimeout(this._iconT); this._iconT = setTimeout(() => this.freeIcons(), 20000);
    if (!this.iconRenderer) {
      this.iconRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      this.iconRenderer.setSize(136, 136);
      this.iconRenderer.outputColorSpace = THREE.SRGBColorSpace;
      this.iconRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.iconScene = new THREE.Scene();
      const k = new THREE.DirectionalLight(0xfff0dd, 3); k.position.set(1, 2, 2); this.iconScene.add(k);
      const r = new THREE.DirectionalLight(0x88aaff, 1.5); r.position.set(-2, 0.5, -1); this.iconScene.add(r);
      this.iconScene.add(new THREE.AmbientLight(0xffffff, 0.6));
      this.iconCam = new THREE.PerspectiveCamera(30, 1, 0.001, 10);
    }
    const o = object.clone(true);
    o.position.set(0, 0, 0); o.rotation.set(0.5, 0.6, 0.25); o.scale.setScalar(1);
    o.traverse((m) => { if (m.isMesh) m.visible = true; });
    this.iconScene.add(o);
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).length();
    o.position.sub(c);
    this.iconCam.position.set(0, 0, s * 2.0); this.iconCam.lookAt(0, 0, 0);
    this.iconRenderer.render(this.iconScene, this.iconCam);
    const url = this.iconRenderer.domElement.toDataURL();
    this.iconScene.remove(o);
    this.icons[id] = url;
    return url;
  }
  freeIcons() { const r = this.iconRenderer; if (!r) return; this.iconRenderer = null; r.dispose(); r.forceContextLoss(); }
  inventory(items) {
    const key = items.map((i) => i.id + i.name).join(',');
    if (key === this._inv) return;
    this._inv = key;
    this.el.inv.innerHTML = '';
    for (const it of items) {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML = `<img src="${it.icon}" alt=""><div class="nm">${it.name}</div>`;
      this.el.inv.appendChild(d);
    }
  }
  playersList(list) {
    const p = this.el.players;
    if (!list || list.length < 2) { p.classList.add('hidden'); return; }
    p.classList.remove('hidden');
    p.innerHTML = list.map((x) => `<div class="p">${escapeHtml(x.name)}${x.me ? ' (you)' : ''}<span class="dot" style="background:${x.color}"></span></div>`).join('');
  }
  chatLine(name, text, sys) {
    const d = document.createElement('div');
    d.className = 'm';
    d.innerHTML = sys ? `<i>${escapeHtml(text)}</i>` : `<b>${escapeHtml(name)}:</b> ${escapeHtml(text)}`;
    this.el.chat.appendChild(d);
    while (this.el.chat.children.length > 7) this.el.chat.firstChild.remove();
    setTimeout(() => { d.style.transition = 'opacity 1s'; d.style.opacity = 0; setTimeout(() => d.remove(), 1000); }, 14000);
  }
}
export function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
