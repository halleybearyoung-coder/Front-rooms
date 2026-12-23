// Chromebook mode (XLOW). Physically based materials are swapped for cheap Lambert ones (no normal maps, no
// reflections, no grime noise) and the frame is drawn straight to the screen with no post-processing at all.
// Everything is reversible at runtime: each lite material remembers the real one it stands in for.
import * as THREE from 'three';

const isPbr = (m) => m && m.isMeshStandardMaterial; // also true for MeshPhysicalMaterial

// kept outside the materials: a reference inside userData would break material.clone()
const LITE = new WeakMap(), REAL = new WeakMap();
export const realOf = (m) => REAL.get(m) || m;
function liteOf(src) {
  if (LITE.has(src)) return LITE.get(src);
  const metal = src.metalness > 0.5;
  const m = new THREE.MeshLambertMaterial({
    map: src.map, alphaMap: src.alphaMap, alphaTest: src.alphaTest, side: src.side, vertexColors: src.vertexColors,
    transparent: src.transparent, opacity: src.opacity, depthWrite: src.depthWrite, emissiveMap: src.emissiveMap, fog: src.fog,
    polygonOffset: src.polygonOffset, polygonOffsetFactor: src.polygonOffsetFactor, polygonOffsetUnits: src.polygonOffsetUnits,
  });
  m.color.copy(src.color).multiplyScalar(metal ? (src.roughness < 0.09 ? 0.12 : 0.65) : 1); // with nothing to reflect, a mirror is just a dark pane
  // a material whose shader moves the mesh (a curtain, say) hands the same movement to its stand-in
  if (src.userData.litePatch && typeof src.userData.litePatch[1] === 'function') { const [key, fn] = src.userData.litePatch; m.onBeforeCompile = fn; m.customProgramCacheKey = () => `lite|${key}`; }
  REAL.set(m, src); LITE.set(src, m);
  return m;
}

// glows, fades and flickers happen on the real material: pass them on
function copy(m) {
  const s = REAL.get(m); if (!s) return;
  m.emissive.copy(s.emissive); m.emissiveIntensity = s.emissiveIntensity * (s.userData.liteGlow ?? 1); m.opacity = s.opacity;
  if (s.userData.liteColor) m.color.copy(s.color);
}

export class LiteSwap {
  constructor() { this.on = false; }
  // called every frame in lite mode: also catches materials that game code reassigned (bulbs, new objects)
  sync(scene) {
    this.on = true;
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.keepMaterial) return; // (the hand's shader knows to ignore the torch it is holding)
      if (Array.isArray(o.material)) { if (o.material.some(isPbr)) o.material = o.material.map((m) => (isPbr(m) ? liteOf(m) : m)); o.material.forEach(copy); return; }
      if (isPbr(o.material)) o.material = liteOf(o.material);
      copy(o.material);
    });
  }
  restore(scene) {
    if (!this.on) return;
    this.on = false;
    scene.traverse((o) => { if (!o.isMesh) return; if (Array.isArray(o.material)) o.material = o.material.map(realOf); else if (REAL.has(o.material)) o.material = REAL.get(o.material); });
  }
}
