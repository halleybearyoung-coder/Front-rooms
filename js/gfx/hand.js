// The hand you see: a gloved fist around the torch, lagging a little behind the view. It draws in front of everything
// (its depth is squeezed towards the camera) so it never pokes through a wall.
import * as THREE from 'three';
import { mesh, lathe, rbox } from './builder.js';
import { patch, glowSprite } from './reflect.js';
import { noMicro } from './shading.js';
import { fabric } from './textures.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
// draws a viewmodel material in front of everything
export const front = (m) => patch(m, 'front', (s) => {
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.z*0.12 - gl_Position.w*0.88;');
      // the torch's own light starts behind the lens, so it must not light the hand that holds it
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight );\nif (distance(vec3(abs(spotLight.position.x), spotLight.position.yz), vec3(0.2,-0.2,-0.15)) < 0.4) directLight.color = vec3(0.0);'));
});
export class Hand {
  constructor() {
    const g = (this.root = new THREE.Group());
    const kn = fabric({ base: '#26282c', accent: '#2c2f34', size: 256, seed: 77, pattern: false }), sl = fabric({ base: '#2f352c', accent: '#353c31', size: 256, seed: 78, pattern: false });
    const glove = front(new THREE.MeshStandardMaterial({ map: kn.map, normalMap: kn.normalMap, roughness: 0.95 })), coat = front(new THREE.MeshPhysicalMaterial({ map: sl.map, normalMap: sl.normalMap, roughness: 0.75, sheen: 0.5, sheenColor: new THREE.Color(0x667066) }));
    const metal = front(new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.75, roughness: 0.34 })), ring = front(new THREE.MeshStandardMaterial({ color: 0xa8acb0, metalness: 1, roughness: 0.22 })), red = front(new THREE.MeshStandardMaterial({ color: 0x8a1a12, roughness: 0.4 }));
    this.mats = { glove, coat, metal, ring }; this.side = 1; this.lens = front(new THREE.MeshBasicMaterial({ color: 0x222018 }));
    const add = (m, p = g) => { m.castShadow = false; m.receiveShadow = true; p.add(m); return m; };
    // ---- torch, pointing down -z
    const t = (this.torch = new THREE.Group()); g.add(t);
    const body = lathe([[0, -0.115], [0.0165, -0.115], [0.0185, -0.108], [0.0185, 0.05], [0.0205, 0.06], [0.0255, 0.082], [0.0275, 0.1], [0.0275, 0.118], [0.024, 0.118], [0.022, 0.108]], 36); add(mesh(body, metal, 0, 0, 0, -PI / 2, 0, 0), t);
    for (const y of [-0.095, 0.052, 0.103]) add(mesh(new THREE.TorusGeometry(y > 0.1 ? 0.0278 : 0.0188, 0.0016, 8, 36), ring, 0, 0, -y), t);
    for (let i = 0; i < 18; i++) add(mesh(new THREE.TorusGeometry(0.0188, 0.0006, 5, 28), metal, 0, 0, 0.09 - i * 0.0075), t); // knurling
    add(mesh(new THREE.CircleGeometry(0.0235, 32), this.lens, 0, 0, -0.112, 0, PI, 0), t); add(mesh(rbox(0.009, 0.006, 0.017, 0.0025, 2), red, 0, 0.02, -0.036), t);
    // ---- fingers wrap the barrel; thumb rests along the top
    const R = 0.0285;
    for (let f = 0; f < 4; f++) {
      const z = 0.052 - f * 0.0232, pts = [], a0 = -0.5, a1 = 3.7 - (f === 3 ? 0.35 : 0); for (let i = 0; i <= 10; i++) { const a = a0 + ((a1 - a0) * i) / 10, r = R + 0.0035 * Math.sin((i / 10) * PI * 3) + (i < 2 ? 0.006 : 0); pts.push(V(Math.cos(a) * r, -Math.sin(a) * r, -z + 0.003 * Math.sin(i))); }
      const c = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(c, 26, 0.0112 - f * 0.0006, 12), end = add(mesh(new THREE.SphereGeometry(0.0112 - f * 0.0006, 14, 10), glove, ...pts[10].toArray())); void end; add(mesh(geo, glove));
    }
    const th = new THREE.CatmullRomCurve3([V(0.03, 0.004, 0.045), V(0.028, 0.026, 0.018), V(0.012, 0.0335, -0.012), V(0.002, 0.034, -0.034)]); add(mesh(new THREE.TubeGeometry(th, 20, 0.0125, 12), glove)); add(mesh(new THREE.SphereGeometry(0.0125, 14, 10), glove, 0.002, 0.034, -0.034));
    const palm = add(mesh(new THREE.SphereGeometry(1, 26, 20), glove, 0.036, -0.012, 0.022)); palm.scale.set(0.022, 0.034, 0.05); palm.rotation.set(0.1, 0.1, 0.25);
    // ---- wrist, knitted cuff, coat sleeve running off the bottom of the frame
    const arm = new THREE.CatmullRomCurve3([V(0.04, -0.018, 0.05), V(0.058, -0.05, 0.12), V(0.085, -0.1, 0.24), V(0.13, -0.17, 0.42)]); add(mesh(new THREE.TubeGeometry(arm, 20, 0.0255, 16), glove));
    const cuff = new THREE.CatmullRomCurve3([V(0.054, -0.044, 0.105), V(0.066, -0.066, 0.158)]), sleeve = new THREE.CatmullRomCurve3([V(0.062, -0.058, 0.14), V(0.085, -0.1, 0.24), V(0.13, -0.17, 0.42), V(0.17, -0.24, 0.6)]);
    add(mesh(new THREE.TubeGeometry(cuff, 8, 0.032, 20), glove)); const sg = new THREE.TubeGeometry(sleeve, 26, 0.049, 26), p = sg.attributes.position, n = sg.attributes.normal; // folds
    for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 27) / 26, w = 0.0045 * Math.sin(k * 46 + Math.sin(i * 0.9) * 1.3) * (0.4 + k) - (k < 0.05 ? 0.006 : 0); p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w); } sg.computeVertexNormals(); add(mesh(sg, coat));
    g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.userData.noAO = true; o.userData.keepMaterial = true; o.renderOrder = 3; } }); g.visible = false;
    this.show = 0; this.q = new THREE.Quaternion(); this.off = V(0, 0, 0); this.e = new THREE.Euler();
  }
  attach(scene) { if (!this._nm) { this._nm = true; noMicro(this.root); } scene.add(this.root); if (!this.glow) { this.glow = glowSprite(scene, V(0, 0, 0), new THREE.Color(1, 0.93, 0.78), 0.34); } else scene.add(this.glow); }
  update(dt, cam, player, on, visible) {
    this.show += ((visible ? 1 : 0) - this.show) * Math.min(1, dt * 7); const s = this.show, vis = s > 0.02; this.root.visible = vis; this.glow.visible = vis && on; this.lens.color.setRGB(...(on ? [9, 8, 6.2] : [0.05, 0.048, 0.04])); if (!vis) return;
    const T = player.torch, b = player.bob, a = player.bobAmt, sway = Math.sin(performance.now() * 0.0011) * 0.0025;
    // sits low on the right; swings with the step and drags behind quick turns
    const sd = (this.side += ((player.torch.side < 0 ? -1 : 1) - this.side) * Math.min(1, dt * 9)), left = sd < 0; this.root.scale.x = left ? -1 : 1; this.off.set((0.158 + Math.cos(b) * 0.008 * a) * (left ? -1 : 1), -0.148 - 0.34 * (1 - Math.abs(sd)) - 0.3 * (1 - s) - Math.abs(Math.sin(b)) * 0.012 * a + sway - 0.02 * Math.sin(b) * player.runK, -0.37 + 0.05 * Math.sin(b) * player.runK); this.root.position.copy(this.off).applyQuaternion(cam.quaternion).add(cam.position);
    this.e.set(T.pitch * 0.6 + player.pitch * 0.4 + 0.05 + 0.6 * (1 - s) - 0.16 * Math.sin(b) * player.runK, T.yaw + (left ? -0.07 : 0.07), Math.sin(b) * 0.018 * a, 'YXZ'); this.root.quaternion.setFromEuler(this.e);
    this.glow.position.set(0, 0, -0.125).applyQuaternion(this.root.quaternion).add(this.root.position); this.glow.material.opacity = 0.3 * s;
  }
}
