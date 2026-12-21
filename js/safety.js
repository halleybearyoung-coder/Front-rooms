// Everything that keeps the game alive: saves, giving graphics memory back, recovering from a lost GPU, and easing off
// the resolution before a slow machine chokes.
import * as THREE from 'three';

// ------------------------------------------------------------------ saves (solo play only)
export const saves = {
  key: 'fr_save',
  read() { try { const d = JSON.parse(localStorage.getItem(this.key) || 'null'); return d && d.v === 1 && d.level && d.S ? d : null; } catch { return null; } },
  write(d) { try { localStorage.setItem(this.key, JSON.stringify({ v: 1, ...d })); } catch { /* storage full or blocked: play on without saves */ } },
  clear() { try { localStorage.removeItem(this.key); } catch { /* nothing to clear */ } },
};

// ------------------------------------------------------------------ graphics memory
// Hand a whole scene's buffers and textures back to the GPU. Anything still needed later (materials shared between levels)
// is simply uploaded again the next time it is drawn.
export function freeScene(scene) {
  const seen = new Set(), tex = (t) => { if (t && t.isTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); t.dispose(); } };
  scene.traverse((o) => {
    if (o.isInstancedMesh || o.isSkinnedMesh) { if (o.dispose) o.dispose(); if (o.skeleton) o.skeleton.dispose(); }
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    for (const m of [o.material].flat()) {
      if (!m || seen.has(m)) continue; seen.add(m);
      for (const v of Object.values(m)) tex(v);
      if (m.uniforms) for (const u of Object.values(m.uniforms)) tex(u && u.value);
      m.dispose();
    }
    if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
    if (o.isReflector && o.getRenderTarget) o.getRenderTarget().dispose();
  });
}

// ------------------------------------------------------------------ easing off
// Watches real frame times while someone is playing. Too slow: fewer pixels, then a lower preset. Plenty of headroom: back up.
export class Governor {
  constructor(gfx, tell) { this.gfx = gfx; this.tell = tell; this.avg = 0; this.slow = 0; this.fast = 0; this.rest = 3; this.told = false; }
  frame(real) {
    if (real > 0.4 || document.hidden || !document.hasFocus()) { this.rest = Math.max(this.rest, 1); return; } // a tab switch or a loading hitch, not a slow machine
    if ((this.rest -= real) > 0) { this.avg = real; return; }
    this.avg += (real - this.avg) * 0.06; const g = this.gfx, a = this.avg;
    this.slow = a > 0.031 ? this.slow + real * (a > 0.06 ? 3 : 1) : Math.max(0, this.slow - real); this.fast = a < 0.0145 ? this.fast + real : 0;
    if (this.slow > 3.5) {
      this.slow = 0; this.rest = 2;
      if (g.dyn > 0.62) g.setScale(Math.max(0.6, g.dyn - 0.13));
      else if (g.auto && g.lower()) this.tell(`Graphics eased down to ${g.q.label} to keep things smooth.`);
      else if (!this.told && !g.q.lite) { this.told = true; this.tell('Running slowly? Press ESC and set GRAPHICS to XLOW (Chromebook mode).'); }
    } else if (this.fast > 14 && g.dyn < 1) { this.fast = 0; this.rest = 2; g.setScale(Math.min(1, g.dyn + 0.13)); }
  }
}

// What this machine can probably manage, before anyone has touched the settings.
export function guessQuality(gl) {
  if (/\bCrOS\b/.test(navigator.userAgent)) return 'xlow';
  let name = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = String((e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || ''); } catch { /* hidden by the browser */ }
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'xlow';
  const ram = navigator.deviceMemory || 8; if (ram <= 4) return 'low';
  if (/mali|adreno|powervr|videocore/i.test(name)) return 'low';
  if (/intel/i.test(name) && !/arc/i.test(name)) return /iris|xe/i.test(name) ? 'medium' : 'low';
  return 'high';
}

// ------------------------------------------------------------------ losing the GPU
// Drivers reset, laptops switch graphics cards, tabs run out of memory. The picture can't be saved, but the run can.
export function guardContext(canvas, onLost) {
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost(); });
}
export const crashes = {
  // how often this has happened lately (so a machine that can't cope ends up in Chromebook mode instead of a loop)
  count() { try { const a = JSON.parse(sessionStorage.getItem('fr_crash') || '[]').filter((t) => Date.now() - t < 6e5); a.push(Date.now()); sessionStorage.setItem('fr_crash', JSON.stringify(a)); return a.length; } catch { return 1; } },
};
void THREE;
