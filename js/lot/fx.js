// Weather and atmosphere: rain that lights up under lamps and in the torch beam, lamp halos in the fog, planar
// reflections for the wet ground, a low cloud deck that flashes with lightning, sparks, and the torch beam.
import * as THREE from 'three';
import { beamMaterial } from '../gfx/shaders.js';
import { radialSprite, fbm } from '../gfx/textures.js';
import { Reflector, glowTexture2D } from '../gfx/reflect.js';
import { LAMP_H } from './lot.js';

export class LotFX {
  constructor(ctx, P, lights) {
    this.scene = ctx.scene; this.M = ctx.M; this.P = P; this.L = lights; this.sprite = radialSprite(128); this.glow = glowTexture2D();
    this.hideInReflection = []; this.buildSky(); this.buildRain(); this.buildSplashes(); this.buildMist(); this.buildHalos();
    const cone = new THREE.CylinderGeometry(0.02, 1.5, 5.4, 48, 6, true); cone.translate(0, -2.7, 0); cone.rotateX(-Math.PI / 2);
    this.beamMat = beamMaterial(); this.beam = new THREE.Mesh(cone, this.beamMat); this.beam.frustumCulled = false; this.beam.renderOrder = 7; this.beam.userData.noAO = true; this.scene.add(this.beam);
    // sparks
    this.sparks = []; this.sparkPos = new Float32Array(160 * 3); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkPts = new THREE.Points(sg, new THREE.PointsMaterial({ map: this.sprite, size: 0.06, color: new THREE.Color(5, 3, 1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.sparkPts.frustumCulled = false; this.scene.add(this.sparkPts);
    // reflection camera
    this.refl = new Reflector(ctx.M.wet); this.hideInReflection.push(this.beam, this.rain);
    this.scene.traverse((o) => { if (o.isMesh && (o.material === ctx.M.asphalt || o.material === ctx.M.paint)) this.hideInReflection.push(o); });
    this.rainAmt = 1;
  }

  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, bolt: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform float uT, bolt;
        float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float n(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+11.; a*=.5; } return s; }
        void main(){ float y = max(vP.y, 0.0); vec2 uv = vP.xz/(y+0.16); float c = fb(uv*1.1 + vec2(uT*0.012, uT*0.005)); float d = fb(uv*2.6 - uT*0.01);
          vec3 low = vec3(0.034,0.036,0.043), hi = vec3(0.010,0.012,0.018); vec3 col = mix(low, hi, pow(max(y,0.0),0.4)); col += vec3(0.030,0.021,0.013)*smoothstep(0.42,0.75,c)*(1.0-y*0.7)*(0.6+d);
          col += bolt*vec3(0.55,0.62,0.85)*(0.12 + smoothstep(0.35,0.8,c)*exp(-length(vP.xz-vec2(0.55,-0.75))*1.6)*2.4); gl_FragColor = vec4(col,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), this.skyMat); this.sky.frustumCulled = false; this.sky.userData.noAO = true; this.scene.add(this.sky);
  }

  buildRain() {
    const N = 4500, pos = new Float32Array(N * 6), end = new Float32Array(N * 2), sd = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const p = [Math.random(), Math.random(), Math.random()], s = Math.random(); pos.set([...p, ...p], i * 6); end.set([0, 1], i * 2); sd.set([s, s], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 1));
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, cam: { value: new THREE.Vector3() }, lamps: { value: this.L.lamps.map((l) => new THREE.Vector4(l.x, l.y, l.z, 0)) }, tp: { value: new THREE.Vector3() }, td: { value: new THREE.Vector3(0, 0, -1) }, ton: { value: 0 }, bolt: { value: 0 }, amt: { value: 1 }, minZ: { value: -1e4 } },
      vertexShader: `uniform float uT, ton, bolt, minZ; uniform vec3 cam, tp, td; uniform vec4 lamps[6]; attribute float end, sd; varying float vB;
        void main(){ vec3 box = vec3(17.0, 9.0, 17.0); vec3 vel = vec3(-0.9, -8.5 - sd*3.0, 0.5); vec3 p = position*box + vel*uT; p = mod(p - cam + box*0.5, box) - box*0.5 + cam; p.y = mod(p.y, box.y); p -= vel*0.03*end*(0.6+sd);
          float b = 0.018 + bolt*0.25; for (int i=0;i<6;i++){ vec3 d = p - lamps[i].xyz; float r = length(d.xz), cone = 0.25 + (-d.y/${LAMP_H.toFixed(1)})*4.6; b += lamps[i].w*smoothstep(cone*1.15, cone*0.55, r)*step(d.y,0.0)*0.34/(1.0+0.05*dot(d,d)); }
          vec3 q = p - tp; float l = length(q); b += ton*smoothstep(0.90,0.985, dot(q/l, td))*0.55/(1.0+l*l*0.12)*smoothstep(0.25,0.8,l);
          vB = b*(0.45+0.55*sd)*smoothstep(9.5,5.0,length(p.xz-cam.xz))*step(minZ, p.z); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`,
      fragmentShader: 'uniform float amt; varying float vB; void main(){ gl_FragColor = vec4(vec3(1.0,0.90,0.76)*vB*amt, 1.0); }',
    });
    this.rain = new THREE.LineSegments(g, this.rainMat); this.rain.frustumCulled = false; this.rain.renderOrder = 8; this.scene.add(this.rain);
  }
  setQuality(q) { this.lite = !!q.lite; this.q = q; this.rain.geometry.setDrawRange(0, q.rain * 2); if (!q.reflect) this.refl.off(); this.splash.visible = !q.lite; this.mist.forEach((m) => { m.s.visible = !q.lite; }); }

  // every drop that lands throws up a tiny crown of water
  buildSplashes() {
    const N = 1500, p = new Float32Array(N * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < N * 3; i++) p[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const R = this.rainMat.uniforms;
    this.splashMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: R.uT, cam: R.cam, lamps: R.lamps, tp: R.tp, td: R.td, ton: R.ton, bolt: R.bolt, amt: R.amt, minZ: R.minZ, scale: { value: 700 } },
      vertexShader: `uniform float uT, ton, bolt, scale, minZ; uniform vec3 cam, tp, td; uniform vec4 lamps[6]; varying float vB, vL; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        void main(){ float ph = uT*(2.2+position.y*1.6) + position.x*19.0, n = floor(ph); vL = fract(ph); vec2 r = vec2(h(vec2(n, position.x*91.0)), h(vec2(n+3.0, position.z*77.0))) - 0.5; vec3 p = vec3(cam.x + r.x*15.0, 0.012, cam.z + r.y*15.0);
          float b = 0.05 + bolt*0.5; for (int i=0;i<6;i++){ float d = length(p.xz - lamps[i].xz); b += lamps[i].w*smoothstep(5.6, 2.4, d)*0.9; } vec3 q = p - tp; float l = length(q); b += ton*smoothstep(0.90,0.985, dot(q/l, td))*1.6/(1.0+l*l*0.1);
          vB = b*smoothstep(7.5, 4.0, length(p.xz-cam.xz))*step(minZ, p.z); vec4 mv = viewMatrix*vec4(p + vec3(0.0, 0.02+0.035*vL, 0.0),1.0); gl_PointSize = max(1.5, scale*(0.018+0.034*vL)/-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float amt; varying float vB, vL; void main(){ vec2 c = (gl_PointCoord-0.5)*2.0; float r = length(c*vec2(1.0,2.4)+vec2(0.0,-0.9)); float ring = smoothstep(0.22,0.0,abs(r-(0.15+0.6*vL)))*0.35; float bead = smoothstep(0.3,0.0,length(c-vec2(0.0,-0.5*sin(vL*3.14159)))); gl_FragColor = vec4(vec3(1.0,0.93,0.82)*(ring+bead*bead)*(1.0-vL)*(1.0-vL)*vB*amt*0.8, 1.0); }` });
    this.splash = new THREE.Points(g, this.splashMat); this.splash.frustumCulled = false; this.splash.renderOrder = 7; this.scene.add(this.splash); this.hideInReflection.push(this.splash);
  }
  // slow banks of ground mist that pick up whatever light they drift through
  buildMist() {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = i / S - 0.5, dy = (j / S - 0.5) * 1.15, r = Math.hypot(dx, dy) * 2, n = fbm(i / S * 4, j / S * 5, 16, 5, 7), v = Math.max(0, n * 1.7 - 0.45) * Math.pow(Math.max(0, 1 - r), 1.3), k = (j * S + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = Math.min(255, v * 255); }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c);
    this.mist = Array.from({ length: 16 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, opacity: 0, rotation: (i % 3 - 1) * 0.12 })); s.scale.set(11 + (i % 4) * 2.5, 2.6 + (i % 3) * 0.7, 1); s.renderOrder = 6; this.scene.add(s); this.hideInReflection.push(s); return { s, x: ((i * 7.7) % 40) - 20, z: ((i * 11.3) % 42) - 21, v: 0.12 + (i % 5) * 0.05, a: 0.1 + (i % 4) * 0.035 }; });
  }

  buildHalos() {
    const mk = (pos, color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 })); s.position.copy(pos); s.scale.setScalar(size); s.renderOrder = 7; this.scene.add(s); return s; };
    this.halos = this.L.lamps.map((l) => ({ s: mk(new THREE.Vector3(l.x, l.y + 0.02, l.z), new THREE.Color(1.0, 0.5, 0.17), 7.5), get: () => l.k * 0.85 }));
    this.halos.push({ s: mk(this.P.neonPos.clone().add(new THREE.Vector3(0, 0.25, -0.5)), new THREE.Color(1, 0.16, 0.07), 1), get: () => this.L.neonNow * 0.34, sx: 13, sy: 4.4 });
    this.halos.push({ s: mk(new THREE.Vector3(0, 1.9, -21.4), new THREE.Color(1, 0.55, 0.22), 1), get: () => 0.13 * (this.L.windowLevel ?? 1), sx: 14, sy: 5.5 });
    for (const h of this.halos) if (h.sx) h.s.scale.set(h.sx, h.sy, 1);
    this.halo = mk; // reused for car lamps
  }
  burst(p, n = 60) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 0.8 + Math.random() * 2.8; this.sparks.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * s * 0.55, Math.random() * 2, Math.sin(a) * s * 0.55), life: 0.4 + Math.random() * 0.7 }); }
    if (this.sparks.length > 160) this.sparks.splice(0, this.sparks.length - 160);
  }

  // the asphalt shader does the interesting part
  renderReflection(renderer, camera, pixelRatio) { this.refl.render(renderer, this.scene, camera, this.q ? this.q.reflect : 0, pixelRatio, this.hideInReflection); }

  update(dt, t, cam, torch) {
    const L = this.L, R = this.rainMat.uniforms; this.sky.position.set(cam.position.x, 0, cam.position.z); this.skyMat.uniforms.uT.value = t; this.skyMat.uniforms.bolt.value = L.boltNow || 0;
    R.uT.value = t; R.cam.value.copy(cam.position); R.bolt.value = L.boltNow || 0; R.amt.value = this.rainAmt; L.lamps.forEach((l, i) => { R.lamps.value[i].w = l.k; }); R.ton.value = torch.on ? 1 : 0; R.tp.value.copy(torch.pos); R.td.value.copy(torch.dir);
    this.M.wet.uTime.value = t; this.M.wet.uRain.value = this.rainAmt;
    for (const h of this.halos) { const d = h.s.position.distanceTo(cam.position); h.s.material.opacity = h.get() * Math.exp(-Math.pow(d * 0.021, 2)) * Math.min(1, d / 5); }
    this.beam.visible = torch.on && !this.lite; this.beam.position.copy(torch.pos); this.beam.lookAt(torch.pos.clone().add(torch.dir)); this.beamMat.uniforms.time.value = t; this.beamMat.uniforms.strength.value = torch.on ? 0.042 : 0;
    this.splashMat.uniforms.scale.value = innerHeight * (window.game ? window.game.gfx.pixelRatio : 1) * 0.9;
    if (!this.lite) for (const m of this.mist) { m.x += m.v * dt; if (m.x > 24) m.x = -24; m.s.position.set(m.x, 0.95, m.z + Math.sin(t * 0.05 + m.a * 90) * 1.5); let r = 0.05, g = 0.055, b = 0.068; const bo = L.boltNow || 0; r += bo * 0.25; g += bo * 0.28; b += bo * 0.36; for (const l of L.lamps) { const w = l.k * Math.exp(-((m.s.position.x - l.x) ** 2 + (m.s.position.z - l.z) ** 2) / 34); r += w * 0.5; g += w * 0.27; b += w * 0.1; } m.s.material.color.setRGB(r, g, b); const d = m.s.position.distanceTo(cam.position); m.s.material.opacity = m.a * 2.2 * Math.min(1, Math.max(0, (d - 2.5) / 5)) * Math.exp(-d * d * 0.0012); }
    let k = 0; for (const s of this.sparks) { s.life -= dt; s.v.y -= 7 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < 0.01) { s.p.y = 0.01; s.v.y *= -0.3; } } this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const s of this.sparks) { this.sparkPos.set([s.p.x, s.p.y, s.p.z], k * 3); k++; } for (; k < 160; k++) this.sparkPos.set([0, -50, 0], k * 3); this.sparkPts.geometry.attributes.position.needsUpdate = true;
  }
}
