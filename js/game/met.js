// Who you have met. The menu and the index don't tell you what is in a level until you have seen it for yourself; it only counts
// once it has been in front of your eyes for a moment, or has got you.
import * as THREE from 'three';
import { ENTITIES } from '../codex.js';

const KEY = 'fr_met', off = new Set(['off', 'gone', 'away', 'hung', 'case']), nap = new URLSearchParams(location.search).has('debug');
export const met = new Set((nap ? '' : localStorage.getItem(KEY) || '').split(',').filter(Boolean));
// the dev panel can open the whole index. That is kept apart from who you have really met, so it can be shut again
const ALL = 'fr_met_all'; let every = !nap && localStorage.getItem(ALL) === '1';
export const allShown = () => every;
export function showAll(on) { every = on; if (!nap) try { if (on) localStorage.setItem(ALL, '1'); else localStorage.removeItem(ALL); } catch { /* a private window */ } }
export const hidden = '? ? ?', known = (id) => every || met.has(id), nameOf = (id) => (known(id) ? ENTITIES.find((e) => e.id === id).name : hidden);
export function meet(id) { if (met.has(id)) return; met.add(id); if (!nap) try { localStorage.setItem(KEY, [...met].join(',')); } catch { /* a private window: it is forgotten afterwards */ } if (met.on) met.on(id); }
// what the menu says is in a level
export const inside = (no) => { const L = ENTITIES.filter((e) => e.level === no && known(e.id)); return L.length ? L.map((e) => e.name.replace(/^The /, 'the ')).join(', ') : hidden; };

const crowd = (a, one, boss) => (L) => [...L.ai.list.filter((q) => !off.has(q.state) && q.m.root.visible).map((q) => [one, q.pos || q.m.root.position]), ...(L.ai.B && !off.has(L.ai.B.state) && L.ai.bark && L.ai.bark.root.visible ? [[boss, L.ai.B.pos]] : [])];
const WHO = {
  2: (L) => L.watchers.list.filter((w) => w.state !== 'gone' && w.model.root.visible).map((w) => ['watcher', w.pos]),
  3: (L) => (off.has(L.ai.state) || !L.ai.model.root.visible ? [] : [['keeper', L.ai.pos]]),
  4: (L) => L.ai.list.filter((d) => d.m.root.visible).map((d) => ['dummy', d.pos]),
  5: (L) => [...(L.ai.awake && !off.has(L.ai.state) ? [['diver', L.ai.pos]] : []), ...(L.fx && L.fx.eye && L.fx.eye.root.visible ? [['eye', L.fx.eye.root.position, 60]] : [])],
  6: crowd(0, 'prize', 'barker'), 7: crowd(0, 'oilskin', 'marrow'), 8: crowd(0, 'passenger', 'inspector'), 9: crowd(0, 'dancer', 'actor'), 10: (L) => (L.ai.out ? [['nobody', L.ai.pos]] : []), 9.5: (L) => (off.has(L.ai.state) || L.ai.state === 'dim' ? [] : [['host', L.ai.pos]]),
};
let wait = 0; const seen = {}, v = new THREE.Vector3();
// asked while you are playing: is any of them on the screen, with nothing in between
export function spot(dt, no, L, p, cam, block) {
  const sees = (x, y, z) => { v.set(x, y, z).project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && !(block && far0 < 30 && block(cam.position, { x, y, z })); }; let far0 = 0;
  if ((wait -= dt) > 0) return; wait = 0.2; const f = WHO[no]; if (!f) return; const now = {};
  for (const [id, q, far = 15] of f(L)) if (far0 = far, !met.has(id) && !now[id] && Math.hypot(q.x - p.x, q.z - p.z) < far && sees(q.x, far > 20 ? q.y : 1.5, q.z)) now[id] = 1;
  for (const id in now) if ((seen[id] = (seen[id] || 0) + 0.2) > 0.75) meet(id);
}
// it got you: whatever is on top of you, you have met
export function caught(no, L, p) { const f = WHO[no]; if (!f) return; const near = f(L).map(([id, q]) => [Math.hypot(q.x - p.x, q.z - p.z), id]).sort((a, b) => a[0] - b[0])[0]; if (near && near[0] < 6) meet(near[1]); }
