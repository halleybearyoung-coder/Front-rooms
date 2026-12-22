// Sparks, drawn as what a camera sees: short bright streaks that cool from white to red as they die. One batch, used by every level.
import * as THREE from 'three';

const N = 280;
function glow() { const c = document.createElement('canvas'); c.width = 64; c.height = 16; const x = c.getContext('2d'), im = x.createImageData(64, 16); for (let j = 0; j < 16; j++) for (let i = 0; i < 64; i++) { const u = i / 63, v = (j - 7.5) / 7.5, a = Math.exp(-v * v * 5) * Math.pow(u, 1.6) * Math.min(1, (1 - u) * 7), k = (j * 64 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255 * a; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export class Streaks {
  constructor() {
    const m = (this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0), new THREE.MeshBasicMaterial({ map: glow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), N)); m.frustumCulled = false; m.renderOrder = 6; Object.assign(m.userData, { always: true, dynamic: true, noAO: true }); this.c = new THREE.Color(); m.setColorAt(0, this.c.setRGB(0, 0, 0)); m.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); m.count = 1; this.M = new THREE.Matrix4(); this.x = new THREE.Vector3(); this.y = new THREE.Vector3(); this.z = new THREE.Vector3(); this.n = 0;
  }
  draw(scene, list, cam) {
    const m = this.mesh; if (m.parent !== scene) scene.add(m); const n = Math.min(N, list ? list.length : 0); if (!n && !this.n) return; this.n = n; const { x, y, z, M, c } = this;
    for (let i = 0; i < n; i++) { const s = list[i], sp = s.v.length(); s.max ||= Math.max(0.05, s.life); const k = Math.min(1, s.life / s.max), len = Math.min(0.42, 0.02 + sp * 0.034), w = (s.w || 1) * 0.0085 * (0.6 + 0.6 * k); x.copy(s.v).divideScalar(sp || 1); if (!sp) x.set(0, 1, 0); z.subVectors(cam.position, s.p); const d = z.length() || 1; y.crossVectors(z, x); const q = y.length() || 1; y.divideScalar(q); z.crossVectors(x, y); const wide = Math.max(w, d * 0.0011); M.makeBasis(x.multiplyScalar(len), y.multiplyScalar(wide * 2), z); M.setPosition(s.p.x + x.x * 0.12, s.p.y + x.y * 0.12, s.p.z + x.z * 0.12); m.setMatrixAt(i, M); const e = (w / wide) * (0.25 + 0.75 * k); m.setColorAt(i, s.cool ? c.setRGB(1.2 * e, 3.2 * e, 5.5 * e) : c.setRGB(9 * e, (1.2 + 5.2 * k * k) * e, (0.2 + 3.2 * k * k * k) * e)); }
    m.count = Math.max(1, n); if (!n) m.setMatrixAt(0, M.makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}
