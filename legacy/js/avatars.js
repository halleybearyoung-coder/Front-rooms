// Other players in a co-op room: a soft silhouette in their colour, a name tag and their torch beam.
import * as THREE from 'three';

function nameSprite(name, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '40px "VT323", monospace';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.55)';
  const w = Math.min(250, g.measureText(name).width + 24);
  g.fillRect(128 - w / 2, 10, w, 44);
  g.fillStyle = color; g.fillText(name, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  s.scale.set(0.9, 0.225, 1);
  s.renderOrder = 10;
  return s;
}

class Avatar {
  constructor(scene, data) {
    this.g = new THREE.Group();
    const col = new THREE.Color(data.color || '#d9bf5f');
    const mat = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.55), roughness: 0.8, emissive: col, emissiveIntensity: 0.08 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.85, 6, 14), mat);
    body.position.y = 0.75; body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshStandardMaterial({ color: '#c9b39a', roughness: 0.7 }));
    head.position.y = 1.52; head.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    cap.position.y = 1.54;
    // torch held at chest
    this.torch = new THREE.Group();
    this.torch.position.set(0.18, 1.25, -0.15);
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 10), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.5, roughness: 0.4 }));
    tb.rotation.x = Math.PI / 2;
    this.torch.add(tb);
    const beamGeo = new THREE.ConeGeometry(0.9, 4.5, 24, 1, true);
    beamGeo.translate(0, -2.25, 0); beamGeo.rotateX(Math.PI / 2);
    this.beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true }));
    this.beam.position.z = -0.1;
    this.torch.add(this.beam);
    this.tag = nameSprite(data.name || '?', data.color || '#d9bf5f');
    this.tag.position.y = 1.95;
    this.g.add(body, head, cap, this.torch, this.tag);
    this.target = new THREE.Vector3(data.x || 0, 0, data.z || 0);
    this.g.position.copy(this.target);
    this.yaw = data.yaw || 0;
    this.targetYaw = this.yaw;
    this.bob = 0;
    scene.add(this.g);
  }
  set(data) {
    this.target.set(data.x || 0, 0, data.z || 0);
    this.targetYaw = data.yaw || 0;
    this.beam.visible = !!data.flash;
    this.pitch = data.pitch || 0;
  }
  tick(dt) {
    const before = this.g.position.clone();
    this.g.position.lerp(this.target, Math.min(1, dt * 10));
    let d = this.targetYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 10);
    this.g.rotation.y = this.yaw;
    this.torch.rotation.x = this.pitch || 0;
    const sp = before.distanceTo(this.g.position) / Math.max(dt, 1e-3);
    this.bob += dt * sp * 3;
    this.g.children[0].position.y = 0.75 + Math.abs(Math.sin(this.bob)) * 0.04;
  }
  dispose(scene) {
    scene.remove(this.g);
    this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  }
}

export class Avatars {
  constructor(scene) { this.scene = scene; this.map = new Map(); }
  sync(players, myUid, level) {
    const seen = new Set();
    for (const [uid, p] of Object.entries(players)) {
      if (uid === myUid || p.lvl !== level) continue;
      seen.add(uid);
      let a = this.map.get(uid);
      if (!a) { a = new Avatar(this.scene, p); this.map.set(uid, a); }
      a.set(p);
    }
    for (const [uid, a] of this.map) if (!seen.has(uid)) { a.dispose(this.scene); this.map.delete(uid); }
  }
  tick(dt) { for (const a of this.map.values()) a.tick(dt); }
  clear() { for (const a of this.map.values()) a.dispose(this.scene); this.map.clear(); }
}
