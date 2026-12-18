// Other players in co-op: a simple coloured figure with a name tag and their own torch beam.
import * as THREE from 'three';

export const COLORS = ['#e0b060', '#6fb0e0', '#e07a6a', '#8ad07a', '#c68ae0', '#e0e07a'];

export class Avatars {
  constructor(scene, torches) {
    this.scene = scene;
    this.torches = torches; // pre-allocated spot lights
    this.list = new Map();
  }
  make(p) {
    const g = new THREE.Group();
    const col = new THREE.Color(p.color || '#e0b060');
    const body = new THREE.MeshPhysicalMaterial({ color: col.clone().multiplyScalar(0.55), roughness: 0.7, sheen: 1, sheenColor: col });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd8c0a8, roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.62, 6, 14), body); torso.position.y = 1.0; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), skin); head.position.y = 1.58; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.9 }));
    hair.position.y = 1.6; g.add(hair);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 4, 8), new THREE.MeshStandardMaterial({ color: 0x23252b, roughness: 0.8 }));
      leg.position.set(s * 0.09, 0.35, 0); g.add(leg);
    }
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.45, 4, 8), body); arm.position.set(0.24, 1.05, -0.12); arm.rotation.x = -1.1; g.add(arm);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // name tag
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.font = '40px VT323, monospace'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, 8, 256, 48);
    x.fillStyle = p.color || '#fff'; x.fillText(String(p.name || '?').slice(0, 14), 128, 46);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    tag.scale.set(0.6, 0.15, 1); tag.position.y = 1.95; tag.renderOrder = 10; g.add(tag);
    this.scene.add(g);
    return { g, head, target: new THREE.Vector3(p.x || 0, 0, p.z || 0), yaw: p.yaw || 0, pitch: p.pitch || 0, flash: false, torch: null, seen: performance.now() };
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
      if (before.distanceToSquared(a.g.position) > 1e-6) moving = true;
      let dy = a.yaw - a.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      a.g.rotation.y += dy * k;
      a.head.rotation.x = a.pitch * 0.6;
      if (a.torch) {
        const p = a.g.position.clone().add(new THREE.Vector3(0, 1.3, 0));
        const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(a.pitch, a.g.rotation.y, 0, 'YXZ'));
        a.torch.position.copy(p); a.torch.target.position.copy(p).add(dir);
        a.torch.intensity = a.flash ? 12 : 0;
      }
    }
    return moving;
  }
  clear() { for (const a of this.list.values()) { a.g.removeFromParent(); if (a.torch) a.torch.intensity = 0; } this.list.clear(); }
}
