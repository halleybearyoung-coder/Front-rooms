// Electric arcs: jagged camera-facing ribbons that jump to a new shape many times a second.
import * as THREE from 'three';

const N = 18; // points per arc
export class Arcs {
  constructor(scene, max = 14) {
    this.max = max; this.list = []; this.v = [0, 1, 2, 3].map(() => new THREE.Vector3());
    const g = (this.geo = new THREE.BufferGeometry()), idx = [];
    this.pos = new Float32Array(max * N * 2 * 3); this.edge = new Float32Array(max * N * 2);
    for (let a = 0; a < max; a++) for (let i = 0; i < N; i++) { const k = (a * N + i) * 2; this.edge[k] = -1; this.edge[k + 1] = 1; if (i < N - 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('edge', new THREE.BufferAttribute(this.edge, 1)); g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float edge; varying float vE; void main(){ vE = edge; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying float vE; void main(){ float c = max(0.0, 1.0-abs(vE)); vec3 col = vec3(0.4,1.2,4.6)*pow(max(c,0.0),1.7) + vec3(4.0,6.5,11.0)*pow(max(c,0.0),6.0); gl_FragColor = vec4(col,1.0); }',
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.userData.noAO = true; this.mesh.visible = false; scene.add(this.mesh);
  }
  strike(a, b, life = 0.25, width = 0.02, jag = 0.16) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ a: a.clone(), b: b.clone(), life, t: 0, width, jag, q: -1 }); this.mesh.visible = true; }
  update(dt, cam) {
    if (!this.mesh.visible) return;
    for (const s of this.list) s.t += dt; this.list = this.list.filter((s) => s.t < s.life);
    this.pos.fill(0); const [p, d, side, prev] = this.v;
    this.list.forEach((s, k) => {
      const len = s.a.distanceTo(s.b), w = 1.35 * s.width * Math.min(1, 0.25 + 0.35 * s.a.distanceTo(cam.position)) * (0.45 + 0.55 * (1 - s.t / s.life)) * (Math.random() > 0.15 ? 1 : 0.3), pts = [], q = Math.floor(s.t * 28);
      if (q !== s.q) { s.q = q; const r = () => Math.random() - 0.5; s.big = Array.from({ length: 6 }, () => [r(), r(), r()]); s.small = Array.from({ length: N }, () => [r(), r(), r()]); } // broad kinks, then finer ones on top
      for (let i = 0; i < N; i++) { const u = i / (N - 1), e = Math.sin(u * Math.PI), f = u * 4.999, n0 = Math.floor(f), kf = f - n0, at = (c) => (s.big[n0][c] * (1 - kf) + s.big[n0 + 1][c] * kf) * s.jag * len * e * 1.5 + s.small[i][c] * s.jag * len * e * 0.6; pts.push([s.a.x + (s.b.x - s.a.x) * u + at(0), s.a.y + (s.b.y - s.a.y) * u + at(1), s.a.z + (s.b.z - s.a.z) * u + at(2)]); }
      pts.forEach((q, i) => { const r = pts[Math.min(N - 1, i + 1)], o = pts[Math.max(0, i - 1)]; p.set(...q); d.set(r[0] - o[0], r[1] - o[1], r[2] - o[2]); side.copy(cam.position).sub(p).cross(d).normalize().multiplyScalar(w * (0.3 + 0.7 * Math.sin((i / (N - 1)) * Math.PI) + 0.2)); const at = (k * N + i) * 6; this.pos[at] = p.x - side.x; this.pos[at + 1] = p.y - side.y; this.pos[at + 2] = p.z - side.z; this.pos[at + 3] = p.x + side.x; this.pos[at + 4] = p.y + side.y; this.pos[at + 5] = p.z + side.z; });
    });
    this.geo.attributes.position.needsUpdate = true; if (!this.list.length) this.mesh.visible = false; void prev;
  }
}
