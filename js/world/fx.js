// Atmosphere: volumetric moon shafts, dust motes, the torch beam, glow-in-the-dark paint, sparks.
import * as THREE from 'three';
import { shaftMaterial, dustMaterial, beamMaterial } from '../gfx/shaders.js';
import { radialSprite } from '../gfx/textures.js';
import { WINDOWS, H } from './house.js';
import { MOON_DIR } from './lighting.js';

export class FX {
  constructor(ctx) {
    this.scene = ctx.scene;
    this.shafts = [];
    this.sprite = radialSprite(64);
    // ---- moon shafts through the two front windows (wall plane z = 4)
    for (const w of WINDOWS.front) {
      const y0 = WINDOWS.y0 + 0.03, y1 = WINDOWS.y1 - 0.03, a = w.a + 0.03, b = w.b - 0.03;
      const center = new THREE.Vector3((a + b) / 2, (y0 + y1) / 2, 4.0);
      const mat = shaftMaterial({
        windowCenter: center, axisU: new THREE.Vector3(1, 0, 0), axisV: new THREE.Vector3(0, 1, 0),
        halfU: (b - a) / 2, halfV: (y1 - y0) / 2, lightDir: MOON_DIR, panesU: 3, panesV: 4, bar: 0.028,
        color: new THREE.Color(0.5, 0.62, 1.0), intensity: 0.75,
      });
      mat.uniforms.curtainL.value = 0.12; mat.uniforms.curtainR.value = 0.12;
      const geo = prismGeometry(a, b, y0, y1, 4.0, MOON_DIR);
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false; m.renderOrder = 5;
      this.scene.add(m);
      this.shafts.push({ mesh: m, mat, a, b, y0, y1 });
    }
    // ---- dust
    const N = 3200, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      let x, z;
      const r = Math.random();
      if (r < 0.7) { x = -6.9 + Math.random() * 9.8; z = -3.9 + Math.random() * 7.8; }
      else if (r < 0.85) { x = 3.1 + Math.random() * 3.6; z = -0.9 + Math.random() * 4.8; }
      else { x = 3.1 + Math.random() * 6.8; z = -6.9 + Math.random() * 5.8; }
      pos.set([x, 0.05 + Math.random() * (H - 0.1), z], i * 3);
      seed.set([0.3 + Math.random(), Math.random(), Math.random()], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    this.dustMat = dustMaterial(this.sprite);
    const u = this.dustMat.uniforms;
    u.moonL.value.copy(MOON_DIR);
    u.win0.value.set(WINDOWS.front[0].a, WINDOWS.front[0].b, 0, 0);
    u.win1.value.set(WINDOWS.front[1].a, WINDOWS.front[1].b, 0, 0);
    u.winY.value.set(WINDOWS.y0, WINDOWS.y1);
    this.dust = new THREE.Points(g, this.dustMat);
    this.dust.frustumCulled = false; this.dust.renderOrder = 6;
    this.scene.add(this.dust);
    // ---- torch beam
    const cone = new THREE.CylinderGeometry(0.02, 1.25, 4.2, 48, 6, true);
    cone.translate(0, -2.1, 0); cone.rotateX(-Math.PI / 2); // tip at origin, opening along +z (lookAt aims +z)
    this.beamMat = beamMaterial();
    this.beam = new THREE.Mesh(cone, this.beamMat);
    this.beam.frustumCulled = false; this.beam.renderOrder = 7;
    this.scene.add(this.beam);
    // ---- sparks
    this.sparks = [];
    const sg = new THREE.BufferGeometry();
    this.sparkPos = new Float32Array(160 * 3);
    sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkPts = new THREE.Points(sg, new THREE.PointsMaterial({ map: this.sprite, size: 0.05, color: new THREE.Color(4, 2.6, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparkPts.frustumCulled = false;
    this.scene.add(this.sparkPts);
    // ---- embers drifting up the chimney
    this.embers = [];
    const eg = new THREE.BufferGeometry();
    this.emberPos = new Float32Array(40 * 3);
    eg.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.emberPts = new THREE.Points(eg, new THREE.PointsMaterial({ map: this.sprite, size: 0.025, color: new THREE.Color(5, 1.6, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.emberPts.frustumCulled = false;
    this.scene.add(this.emberPts);
    for (let i = 0; i < 40; i++) this.embers.push(this.newEmber(true));
    this.glows = [];
  }

  newEmber(init) {
    return { x: -6.72 + (Math.random() - 0.5) * 0.2, y: 0.15 + (init ? Math.random() * 0.6 : 0), z: (Math.random() - 0.5) * 0.5, v: 0.08 + Math.random() * 0.15, life: Math.random() };
  }

  burst(p, n = 60) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 2.5;
      this.sparks.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * s * 0.5, Math.random() * 1.6, Math.sin(a) * s * 0.5), life: 0.4 + Math.random() * 0.6 });
    }
    if (this.sparks.length > 160) this.sparks.splice(0, this.sparks.length - 160);
  }

  addGlow(tex, pos, normal, parent = this.scene) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.8, 3.2, 1.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), mat);
    m.position.copy(pos);
    if (normal) { m.position.addScaledVector(normal, 0.006); m.lookAt(pos.clone().add(normal.clone().multiplyScalar(2))); }
    m.renderOrder = 4;
    parent.add(m);
    this.glows.push(m);
    return m;
  }

  update(dt, t, cam, torch) {
    for (const s of this.shafts) {
      s.mat.uniforms.time.value = t;
      s.mat.uniforms.camInside.value = insidePrism(cam.position, s) ? 1 : 0;
    }
    const u = this.dustMat.uniforms;
    u.time.value = t;
    u.fOn.value = torch.on ? 1 : 0;
    u.fPos.value.copy(torch.pos); u.fDir.value.copy(torch.dir);
    u.scale.value = 7.0 * (innerHeight / 900) * (window.game ? window.game.gfx.pixelRatio : 1);
    // beam
    this.beam.visible = torch.on && !this.lite;
    this.beam.position.copy(torch.pos);
    this.beam.lookAt(torch.pos.clone().add(torch.dir));
    this.beamMat.uniforms.time.value = t;
    this.beamMat.uniforms.strength.value = torch.on ? 0.05 : 0;
    // sparks
    let k = 0;
    for (const s of this.sparks) {
      s.life -= dt; s.v.y -= 6 * dt; s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.01) { s.p.y = 0.01; s.v.y *= -0.3; s.v.x *= 0.6; s.v.z *= 0.6; }
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const s of this.sparks) { this.sparkPos.set([s.p.x, s.p.y, s.p.z], k * 3); k++; }
    for (; k < 160; k++) this.sparkPos.set([0, -50, 0], k * 3);
    this.sparkPts.geometry.attributes.position.needsUpdate = true;
    // embers
    this.embers.forEach((e, i) => {
      e.y += e.v * dt; e.x += Math.sin(t * 2 + i) * 0.02 * dt; e.life -= dt * 0.3;
      if (e.y > 0.9 || e.life < 0) this.embers[i] = this.newEmber(false);
      this.emberPos.set([e.x, e.y, e.z], i * 3);
    });
    this.emberPts.geometry.attributes.position.needsUpdate = true;
  }
}

// window rectangle swept along the light direction down to the floor (a sheared box)
function prismGeometry(a, b, y0, y1, zw, L) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, t = 0.5 - p.getZ(i);
    const wx = a + (b - a) * u, wy = y0 + (y1 - y0) * v;
    const s = ((wy - 0.003) / -L.y) * t;
    p.setXYZ(i, wx + L.x * s, wy + L.y * s, zw + L.z * s);
  }
  g.computeVertexNormals();
  return g;
}
function insidePrism(c, s) {
  const L = MOON_DIR;
  if (c.z > 4 || c.y < 0) return false;
  const t = (c.z - 4) / L.z;
  const wx = c.x - L.x * t, wy = c.y - L.y * t;
  return wx > s.a && wx < s.b && wy > s.y0 && wy < s.y1;
}

// glow paint symbol + digit, hand-daubed
export function glowTexture(symbol, digit) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
  const j = () => (Math.random() - 0.5) * 6;
  x.lineWidth = 11;
  x.save(); x.translate(80, 100);
  const R = 52;
  x.beginPath();
  if (symbol === 'triangle') { x.moveTo(0 + j(), -R + j()); x.lineTo(R * 0.9 + j(), R * 0.6 + j()); x.lineTo(-R * 0.9 + j(), R * 0.6 + j()); x.closePath(); }
  else if (symbol === 'moon') { x.arc(0, 0, R, 0.6, Math.PI * 2 - 0.6); x.arc(R * 0.55, 0, R * 0.75, Math.PI * 2 - 1.1, 1.1, true); }
  else if (symbol === 'cross') { x.moveTo(0, -R); x.lineTo(j(), R); x.moveTo(-R, j()); x.lineTo(R, j()); }
  else if (symbol === 'circle') { x.arc(j(), j(), R * 0.85, 0, Math.PI * 2); }
  else if (symbol === 'diamond') { x.moveTo(0, -R); x.lineTo(R * 0.7, 0); x.lineTo(0, R); x.lineTo(-R * 0.7, 0); x.closePath(); }
  else if (symbol === 'star') { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4 / 5); i ? x.lineTo(Math.cos(a) * R, Math.sin(a) * R) : x.moveTo(Math.cos(a) * R, Math.sin(a) * R); } x.closePath(); }
  x.stroke();
  x.restore();
  x.font = 'bold 140px "Special Elite", "Courier New", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(digit), 190, 120);
  // drips
  x.lineWidth = 4;
  for (let i = 0; i < 6; i++) { const dx = 40 + Math.random() * 190, dy = 110 + Math.random() * 40; x.beginPath(); x.moveTo(dx, dy); x.lineTo(dx + j() * 0.3, dy + 30 + Math.random() * 70); x.stroke(); x.beginPath(); x.arc(dx, dy + 40 + Math.random() * 60, 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const SYMBOLS = ['triangle', 'moon', 'cross', 'circle', 'diamond', 'star'];
export const SYMBOL_GLYPH = { triangle: '▲', moon: '☾', cross: '✚', circle: '●', diamond: '◆', star: '★' };
