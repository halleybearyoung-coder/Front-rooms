// Other players in co-op: the same coat as yours, with their colour on a strip of tape round one arm, a name, and their own torch beam.
import * as THREE from 'three';
import { noMicro } from '../gfx/shading.js';
import { liteTextures } from '../gfx/textures.js';
import { body } from './body.js';

export const COLORS = ['#e0b060', '#6fb0e0', '#e07a6a', '#8ad07a', '#c68ae0', '#e0e07a'];

export class Avatars {
  constructor(scene, torches, no = 1) {
    this.no = no;
    this.scene = scene;
    this.torches = torches; // pre-allocated spot lights
    this.list = new Map();
  }
  make(p) {
    const { root: g, head, legs, arms } = body(this.no || 1, p.color || '#e0b060', liteTextures()), PI = Math.PI;
    // torch in the right hand
    const right = arms[1], el = right.userData.el, tb = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.0185, 0.23, 18), new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.7, roughness: 0.36 })); tb.castShadow = true; tb.position.set(-0.012, -0.292, -0.06); tb.rotation.x = -PI / 2; el.add(tb); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 18), new THREE.MeshBasicMaterial({ color: 0x33302a })); lens.position.set(-0.012, -0.292, -0.177); lens.rotation.y = PI; el.add(lens); el.rotation.x = 1.25; right.rotation.x = 0.25;
    // name tag
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.font = '40px VT323, monospace'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, 8, 256, 48);
    x.fillStyle = p.color || '#fff'; x.fillText(String(p.name || '?').slice(0, 14), 128, 46);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    tag.scale.set(0.6, 0.15, 1); tag.position.y = 2.0; tag.renderOrder = 10; g.add(tag);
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
