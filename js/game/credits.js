// The credits. They roll after Level 10, and from the line with Halley's name on the menu. Hold the mouse button or SPACE to hurry them,
// ESC to leave. Anyone you haven't met yet is only "? ? ?", so reading them early gives nothing away.
import { nameOf, known } from './met.js';
import { ENTITIES } from '../codex.js';

const WHERE = { 2: 'the parking lot', 3: 'the motel', 4: 'the mall', 5: 'the aquarium', 6: 'the pier', 7: 'the cannery', 8: 'the night train', 9: 'the theatre', 9.5: 'the front room, again' };
const NOTES = [98, 92.5, 110, 82.4, 98, 73.4]; let open = false;

export function rollCredits({ names = '', audio = null } = {}) {
  if (open) return Promise.resolve(); open = true;
  const el = document.createElement('div'), strip = document.createElement('div'), last = document.createElement('div'), tip = document.createElement('div');
  el.id = 'credits'; strip.className = 'cr-strip'; last.className = 'cr-last'; tip.className = 'cr-tip'; tip.textContent = 'hold to hurry · ESC to leave'; el.append(strip, last, tip);
  const put = (cls, text, to = strip) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; to.append(d); return d; }, role = (what, who, cls = 'cr-who') => { put('cr-what', what); for (const w of [].concat(who)) put(cls, w); };
  put('cr-title', 'THE ABANDONED'); role('a game by', 'Halley Young', 'cr-big'); role('created and directed by', 'Halley Young'); role('built and haunted by', 'Asteroid Works');
  role('starring', (names || 'You').split(', '));
  put('cr-what', 'with'); for (const e of ENTITIES) if (e.id !== 'nobody') { const r = put('cr-row', ''); put('', nameOf(e.id), r); put('', WHERE[e.level], r); }
  role('introducing', names || known('nobody') ? 'TERROR' : nameOf('nobody'), 'cr-big'); role('doors by', 'The House'); role('catering by', known('marrow') ? 'Mr Marrow' : nameOf('marrow')); role('lighting by', 'No one'); role('made with', ['three.js', 'Firebase']);
  put('cr-small', 'This is a work of fiction. Any resemblance to your own house is a coincidence.'); put('cr-small', 'No one was harmed.'); document.body.append(el);

  return new Promise((done) => {
    let y = null, t0 = performance.now(), fast = false, bell = 0.8, n = 0, over = 0, typed = 0, raf = 0; const LINE = 'Something is watching you.';
    const close = () => { cancelAnimationFrame(raf); removeEventListener('keydown', key, true); removeEventListener('keyup', up, true); removeEventListener('pointerup', up, true); el.classList.remove('on'); setTimeout(() => el.remove(), 700); open = false; done(); };
    const key = (e) => { e.stopPropagation(); e.preventDefault(); if (e.code === 'Escape') { if (!e.repeat) close(); } else if (e.code === 'Space' || e.code === 'Enter') { if (over && !e.repeat) close(); fast = true; } }, up = () => { fast = false; };
    el.onpointerdown = () => { if (over) close(); else fast = true; }; addEventListener('keydown', key, true); addEventListener('keyup', up, true); addEventListener('pointerup', up, true);
    requestAnimationFrame(() => el.classList.add('on'));
    const tick = (now) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(0.1, (now - t0) / 1000), h = innerHeight; t0 = now; if (y === null) y = h * 0.62;
      if (!over) {
        y -= dt * h * (fast ? 0.62 : 0.085); strip.style.transform = `translate(-50%, ${y.toFixed(1)}px)`;
        if (audio && audio.ctx && (bell -= dt) < 0) { bell = 4.4; audio.bell({ f: NOTES[n++ % NOTES.length], gain: 0.16, d: 6, rev: 0.9, detune: 1 + 0.004 * n }); } // a music box, running down
        if (y < -strip.offsetHeight) { over = 1e-3; tip.textContent = ''; }
        return;
      }
      // the last line is typed while you watch
      over += dt; const c = Math.max(0, Math.min(LINE.length, Math.floor((over - 1.6) * 11))); if (c !== typed) { typed = c; last.textContent = LINE.slice(0, c); if (audio && audio.ctx) audio.hit('tick', { gain: 0.35, rate: 0.7, rev: 0.7 }); }
      if (over > 8) close();
    };
    raf = requestAnimationFrame(tick);
  });
}
