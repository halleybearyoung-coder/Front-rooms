// The slow arithmetic behind the sound, kept off the main thread so the picture never hitches while somebody clears their throat.
import { FX, stepSound, impulse, bed, SR } from './synth.js';
import { render, RATE } from './voice.js';
export function work({ kind, a, b, c }) { if (kind === 'fx') return { ch: [FX[a]()], sr: SR }; if (kind === 'step') return { ch: [stepSound(a)], sr: SR }; if (kind === 'ir') return impulse(a, b); if (kind === 'bed') return bed(a, b); return { ch: [render(a, b, c)], sr: RATE }; }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (e) => { let o; try { o = work(e.data); } catch (err) { self.postMessage({ id: e.data.id, err: String(err) }); return; } self.postMessage({ id: e.data.id, ...o }, o.ch.map((c) => c.buffer)); };
