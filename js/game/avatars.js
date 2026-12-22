// Other players in co-op: a simple coloured figure with a name tag and their own torch beam.
import * as THREE from 'three';
import { noMicro } from '../gfx/shading.js';

export const COLORS = ['#e0b060', '#6fb0e0', '#e07a6a', '#8ad07a', '#c68ae0', '#e0e07a'];

export class Avatars {
  constructor(scene, torches) {
    this.scene = scene;
    this.torches = torches; // pre-allocated spot lights
    this.list = new Map();
  }
  make(p) {
    const g = new THREE.Group(), col = new THREE.Color(p.color || '#e0b060'), PI = Math.PI, cast = (m) => { m.castShadow = m.receiveShadow = true; return m; };
    const coat = new THREE.MeshPhysicalMaterial({ color: col.clone().multiplyScalar(0.42), roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.3, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: 0x14151a, roughness: 0.8 }), boot = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.35 }), skin = new THREE.MeshStandardMaterial({ color: 0xc09a80, roughness: 0.65 }), glove = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.95 });
    // coat: a lathe with folds that deepen towards the hem
    const prof = [[0, 0.262], [0.12, 0.25], [0.35, 0.215], [0.55, 0.2], [0.72, 0.212], [0.82, 0.19], [0.89, 0.12], [0.93, 0.075]], A = 48, R = 26, pos = [], idx = [], rad = (y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const [a0, r0] = prof[i - 1], [a1, r1] = prof[i], k = (y - a0) / (a1 - a0); return r0 + (r1 - r0) * k * k * (3 - 2 * k); } return 0.07; };
    for (let j = 0; j <= R; j++) { const y = (0.93 * j) / R, f = Math.max(0, 1 - y / 0.6); for (let i = 0; i <= A; i++) { const a = (i / A) * PI * 2, r = rad(y) * (1 + f * (0.075 * Math.sin(a * 9 + y * 3) + 0.03 * Math.sin(a * 17))); pos.push(Math.sin(a) * r * 1.12, y + 0.56, Math.cos(a) * r * 0.82); } }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); cg.computeVertexNormals(); g.add(cast(new THREE.Mesh(cg, coat)));
    g.add(cast(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.62, 0.012), dark))); g.children[1].position.set(0, 1.0, -0.178); // zip
    // head inside a hood (the figure faces -z)
    const head = new THREE.Group(); head.position.y = 1.56; const f = cast(new THREE.Mesh(new THREE.SphereGeometry(0.098, 24, 20), skin)); f.scale.set(0.86, 1.14, 0.94); f.position.set(0, 0.01, -0.012); head.add(f);
    const hood = cast(new THREE.Mesh(new THREE.SphereGeometry(0.142, 30, 22, 0, PI * 2, 0, PI * 0.72), coat)); { const h = hood.geometry.attributes.position; for (let i = 0; i < h.count; i++) { const z = h.getZ(i), y = h.getY(i); if (z < -0.055) h.setZ(i, -0.055 - (z + 0.055) * -0.25 - Math.max(0, y) * 0.32); h.setY(i, y * 1.12); } hood.geometry.computeVertexNormals(); } hood.position.set(0, 0.012, 0.016); head.add(hood);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), boot); e.position.set(s * 0.034, 0.02, -0.102); head.add(e); } g.add(head);
    const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.095, 0.68, 0); const th = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.058, 0.5, 14), dark)); th.position.y = -0.25; l.add(th); const bt = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.06, 0.26, 14), boot)); bt.position.y = -0.52; l.add(bt); const ft = cast(new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 10), boot)); ft.scale.set(0.9, 0.62, 1.75); ft.position.set(0, -0.642, -0.055); l.add(ft); g.add(l); return l; });
    const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.2, 1.33, 0); const up = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.24, 6, 14), coat)); up.position.set(s * 0.02, -0.15, 0); up.rotation.z = s * 0.12; a.add(up); const el = new THREE.Group(); el.position.set(s * 0.045, -0.3, 0); const lo = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.053, 0.2, 6, 14), coat)); lo.position.y = -0.13; el.add(lo); const hd = cast(new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 12), glove)); hd.scale.set(0.8, 1.15, 0.95); hd.position.y = -0.29; el.add(hd); a.add(el); a.userData.el = el; g.add(a); return a; });
    // torch in the right hand
    const right = arms[1], el = right.userData.el, tb = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.22, 16), boot)); tb.position.set(0, -0.31, -0.05); tb.rotation.x = -PI / 2; el.add(tb); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.023, 18), new THREE.MeshBasicMaterial({ color: 0x33302a })); lens.position.set(0, -0.31, -0.162); lens.rotation.y = PI; el.add(lens); el.rotation.x = 1.25; right.rotation.x = 0.25;
    // name tag
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.font = '40px VT323, monospace'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, 8, 256, 48);
    x.fillStyle = p.color || '#fff'; x.fillText(String(p.name || '?').slice(0, 14), 128, 46);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    tag.scale.set(0.6, 0.15, 1); tag.position.y = 1.96; tag.renderOrder = 10; g.add(tag);
    this.scene.add(noMicro(g));
    return { g, head, legs, arms, lens, walk: 0, stride: 0, target: new THREE.Vector3(p.x || 0, 0, p.z || 0), yaw: p.yaw || 0, pitch: p.pitch || 0, flash: false, torch: null, seen: performance.now() };
  }
  sync(players, myUid) {
    const seen = new Set();
    for (const [uid, p] of Object.entries(players || {})) {
      if (uid === myUid || !p) continue;
      seen.add(uid);
      let a = this.list.get(uid);
      if (!a) { a = this.make(p); this.list.set(uid, a); a.g.position.set(p.x || 0, 0, p.z || 0); }
      a.target.set(p.x || 0, 0, p.z || 0); a.yaw = p.yaw || 0; a.pitch = p.pitch || 0; a.flash = !!p.flash;
    }
    for (const [uid, a] of this.list) if (!seen.has(uid)) { a.g.removeFromParent(); if (a.torch) a.torch.intensity = 0; this.list.delete(uid); }
    // assign torches
    let i = 0;
    for (const a of this.list.values()) { a.torch = this.torches[i] || null; i++; }
    for (; i < this.torches.length; i++) this.torches[i].intensity = 0;
  }
  update(dt) {
    let moving = false;
    for (const a of this.list.values()) {
      const k = 1 - Math.exp(-dt * 10);
      const before = a.g.position.clone();
      a.g.position.lerp(a.target, k);
      const step = before.distanceTo(a.g.position); if (step > 1e-3) moving = true;
      // walk cycle driven by how far they actually moved
      a.walk += step * 4.4; a.stride += (Math.min(1, step / Math.max(dt, 1e-3) / 1.6) - a.stride) * Math.min(1, dt * 8); const sw = Math.sin(a.walk) * 0.62 * a.stride;
      a.legs[0].rotation.x = sw; a.legs[1].rotation.x = -sw; a.arms[0].rotation.x = -sw * 0.7; a.arms[0].userData.el.rotation.x = 0.22 + 0.3 * a.stride; a.arms[1].rotation.x = 0.25 + a.pitch * 0.5 + sw * 0.08; a.gy = (a.gy || 0) + ((this.groundAt ? this.groundAt(a.g.position.x, a.g.position.z) : 0) - (a.gy || 0)) * k; a.g.position.y = a.gy + Math.abs(Math.cos(a.walk)) * 0.022 * a.stride; a.target.y = a.g.position.y;
      a.lens.material.color.setRGB(...(a.flash ? [8, 7, 5.4] : [0.05, 0.05, 0.04]));
      let dy = a.yaw - a.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      a.g.rotation.y += dy * k;
      a.head.rotation.x = a.pitch * 0.6;
      if (a.torch) {
        const p = a.g.position.clone().add(new THREE.Vector3(0.25, 1.05, -0.42).applyAxisAngle(new THREE.Vector3(0, 1, 0), a.g.rotation.y));
        const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(a.pitch, a.g.rotation.y, 0, 'YXZ'));
        a.torch.position.copy(p); a.torch.target.position.copy(p).add(dir);
        a.torch.intensity = a.flash ? 12 : 0;
      }
    }
    return moving;
  }
  clear() { for (const a of this.list.values()) { a.g.removeFromParent(); if (a.torch) a.torch.intensity = 0; } this.list.clear(); }
}
