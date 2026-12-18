// Custom shaders: VHS/film post pass, CRT screen, volumetric window shafts, dust motes, torch beam, world-space grime.
import * as THREE from 'three';

const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vn3(p); p*=2.03; a*=0.5; } return s; }
`;

// ---------------------------------------------------------------- post: VHS / film
export const FilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    res: { value: new THREE.Vector2(1, 1) },
    grain: { value: 0.055 },
    vignette: { value: 0.85 },
    aberration: { value: 0.0016 },
    scan: { value: 0.035 },
    distort: { value: 0.06 },
    glitch: { value: 0 },
    flash: { value: 0 },
    fade: { value: 0 },
    sat: { value: 0.88 },
    warmth: { value: 0 },
    pulse: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float time, grain, vignette, aberration, scan, distort, glitch, flash, fade, sat, warmth, pulse; uniform vec2 res;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 cc = vUv - 0.5; float r2 = dot(cc,cc);
      vec2 uv = 0.5 + cc*(1.0 + distort*r2 + pulse*0.04*r2);
      float row = floor(uv.y*90.0);
      float band = step(1.0 - glitch*0.18, hash(vec2(row, floor(time*24.0))));
      uv.x += (hash(vec2(floor(time*30.0), row)) - 0.5) * 0.07 * glitch * band;
      float tl = fract(time*0.11 + 0.3);
      float trk = smoothstep(0.035, 0.0, abs(uv.y - tl)) * (0.15 + glitch);
      uv.x += trk * 0.012 * sin(uv.y*500.0 + time*50.0);
      vec2 dir = cc * (aberration + glitch*0.008 + pulse*0.004) * 2.0;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + dir).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir).b;
      col += trk * 0.06;
      float l = dot(col, vec3(0.299,0.587,0.114));
      col = mix(vec3(l), col, sat);
      // split-tone: teal shadows, warm highlights
      col += vec3(-0.004, 0.006, 0.014) * (1.0 - smoothstep(0.0, 0.35, l));
      col *= mix(vec3(1.0), vec3(1.06, 1.0, 0.9), smoothstep(0.3, 1.0, l) * (0.5 + warmth));
      col *= 1.0 - scan * (0.5 + 0.5*sin(gl_FragCoord.y*3.14159));
      float g = hash(uv*res + fract(time*7.13)*91.7) - 0.5;
      col += g * grain * (1.0 - l*0.5) * (1.0 + glitch*2.0);
      float v = smoothstep(0.95, 0.25, length(cc)*1.15);
      col *= mix(1.0, v, vignette);
      col *= 1.0 - pulse*0.35*(1.0 - v);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec3(0.0);
      col = mix(col, vec3(1.0, 0.98, 0.95), flash);
      col = mix(col, vec3(0.0), fade);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// ---------------------------------------------------------------- CRT screen
export function crtMaterial(contentTexture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: contentTexture },
      time: { value: 0 },
      staticAmt: { value: 1 },
      power: { value: 1 },
      roll: { value: 0 },
      bright: { value: 2.2 },
      tint: { value: new THREE.Color(0.85, 0.95, 1.1) },
    },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float time, staticAmt, power, roll, bright; uniform vec3 tint; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 uv = vUv; vec2 cc = uv - 0.5;
        uv = 0.5 + cc*(1.0 + 0.08*dot(cc,cc));
        uv.y = fract(uv.y + roll);
        float wob = sin(uv.y*40.0 + time*8.0)*0.0015 + (hash(vec2(floor(uv.y*200.0), floor(time*30.0)))-0.5)*0.004*staticAmt;
        vec3 c = texture2D(map, vec2(uv.x + wob, uv.y)).rgb;
        float n = hash(floor(uv*vec2(320.0,240.0)) + floor(time*45.0)*vec2(1.7,9.1));
        float bandN = 0.6 + 0.4*sin(uv.y*6.0 + time*3.0);
        vec3 st = vec3(n*bandN);
        c = mix(c, st, staticAmt);
        c *= 0.82 + 0.18*sin(uv.y*480.0);
        float m = mod(gl_FragCoord.x, 3.0);
        c *= vec3(m < 1.0 ? 1.15 : 0.92, m >= 1.0 && m < 2.0 ? 1.12 : 0.93, m >= 2.0 ? 1.15 : 0.92);
        float v = smoothstep(0.75, 0.35, length(cc*vec2(1.0,1.15)));
        c *= v * power * bright * tint;
        // power-off collapse line
        gl_FragColor = vec4(c, 1.0);
      }`,
    toneMapped: true,
  });
}

// ---------------------------------------------------------------- volumetric window shaft
// The volume is a prism: the window rectangle swept along the light direction to the floor.
// Each fragment marches along the view ray and tests whether the sample, traced back along the light,
// passes through an open pane of the window (mullions block), giving real shafts with bar shadows.
export function shaftMaterial({ windowCenter, axisU, axisV, halfU, halfV, lightDir, panesU = 2, panesV = 2, bar = 0.035, color = new THREE.Color(0.55, 0.65, 1.0), intensity = 0.35, maxLen = 7 }) {
  const n = new THREE.Vector3().crossVectors(axisU, axisV).normalize();
  return new THREE.ShaderMaterial({
    uniforms: {
      wC: { value: windowCenter.clone() }, wU: { value: axisU.clone().normalize() }, wV: { value: axisV.clone().normalize() }, wN: { value: n },
      hU: { value: halfU }, hV: { value: halfV }, L: { value: lightDir.clone().normalize() },
      panes: { value: new THREE.Vector2(panesU, panesV) }, bar: { value: bar },
      color: { value: color }, intensity: { value: intensity }, time: { value: 0 },
      camInside: { value: 0 }, maxLen: { value: maxLen }, curtainL: { value: 0.0 }, curtainR: { value: 0.0 },
    },
    vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform vec3 wC, wU, wV, wN, L, color; uniform float hU, hV, bar, intensity, time, camInside, maxLen, curtainL, curtainR; uniform vec2 panes;
      varying vec3 vW;
      float paneMask(vec3 p){
        float s = dot(wC - p, wN) / dot(L, wN);        // distance back along light to window plane
        if (s < 0.0 || p.y < 0.0) return 0.0;
        vec3 w = p + L * s;
        vec3 d = w - wC;
        float u = dot(d, wU) / hU, v = dot(d, wV) / hV; // -1..1 across window
        float edge = smoothstep(1.0, 0.94, abs(u)) * smoothstep(1.0, 0.94, abs(v));
        vec2 g = fract((vec2(u, v) * 0.5 + 0.5) * panes);
        vec2 bw = vec2(bar) * panes / vec2(hU, hV) * 0.5;
        float bars = smoothstep(0.0, bw.x, g.x) * smoothstep(0.0, bw.x, 1.0 - g.x) * smoothstep(0.0, bw.y, g.y) * smoothstep(0.0, bw.y, 1.0 - g.y);
        float uu = u * 0.5 + 0.5;
        float curtain = smoothstep(curtainL, curtainL + 0.06, uu) * smoothstep(curtainR, curtainR + 0.06, 1.0 - uu);
        return edge * bars * curtain * (0.35 + 0.65 * smoothstep(0.0, 1.2, s)) * exp(-s * 0.05);
      }
      void main(){
        bool front = gl_FrontFacing;
        if (!front && camInside < 0.5) discard;
        vec3 ro = front ? vW : cameraPosition;
        vec3 rd = normalize(vW - cameraPosition);
        float len = front ? maxLen : distance(cameraPosition, vW);
        if (rd.y < 0.0) len = min(len, -ro.y / rd.y);
        const int N = 28;
        float dt = len / float(N);
        float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
        float acc = 0.0;
        for (int i = 0; i < N; i++){
          vec3 p = ro + rd * (float(i) + j) * dt;
          float m = paneMask(p);
          if (m > 0.0) {
            float dens = 0.55 + 0.9 * fbm3(p * 1.7 + vec3(0.0, time*0.04, time*0.025));
            acc += m * dens;
          }
        }
        acc *= dt * intensity;
        gl_FragColor = vec4(color * acc, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

// ---------------------------------------------------------------- dust motes
export function dustMaterial(sprite) {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, map: { value: sprite },
      fPos: { value: new THREE.Vector3() }, fDir: { value: new THREE.Vector3(0, 0, -1) }, fOn: { value: 0 }, fCos: { value: Math.cos(0.42) },
      moonL: { value: new THREE.Vector3(0, -1, 0) }, ambient: { value: 0.012 }, scale: { value: 7 },
      win0: { value: new THREE.Vector4() }, win1: { value: new THREE.Vector4() }, winZ: { value: 4 }, winY: { value: new THREE.Vector2(0.85, 2.3) },
    },
    vertexShader: /* glsl */`
      uniform float time, fOn, fCos, ambient, scale, winZ; uniform vec3 fPos, fDir, moonL; uniform vec4 win0, win1; uniform vec2 winY;
      attribute vec3 seed; varying float vB;
      void main(){
        vec3 p = position;
        p.x += sin(time*0.11*seed.x + seed.y*6.28)*0.25 + sin(time*0.37*seed.z)*0.05;
        p.y += sin(time*0.07*seed.y + seed.z*6.28)*0.18 - mod(time*0.01*seed.x, 0.3);
        p.z += cos(time*0.09*seed.z + seed.x*6.28)*0.25;
        vec4 w = modelMatrix * vec4(p, 1.0);
        float b = ambient;
        // torch
        vec3 d = w.xyz - fPos; float dl = length(d);
        float c = dot(d / max(dl, 1e-3), fDir);
        b += fOn * smoothstep(fCos, fCos + 0.06, c) * 2.2 / (1.0 + dl*dl*0.25);
        // moon shafts through the front windows
        float s = (winZ - w.z) / -moonL.z; vec3 wp = w.xyz - moonL * s;
        if (s > 0.0 && wp.y > winY.x && wp.y < winY.y && ((wp.x > win0.x && wp.x < win0.y) || (wp.x > win1.x && wp.x < win1.y))) b += 0.9 * exp(-s*0.2);
        vB = b * (0.5 + 0.5*seed.y);
        vec4 mv = viewMatrix * w;
        gl_PointSize = max(1.0, scale * (0.6 + seed.z) / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; varying float vB;
      void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * vB * a, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

// ---------------------------------------------------------------- torch beam (soft cone)
export function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, strength: { value: 0.0 }, color: { value: new THREE.Color(1.0, 0.92, 0.78) } },
    vertexShader: /* glsl */`varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vW;
      void main(){ vT = 1.0 - uv.y; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${NOISE}
      uniform float time, strength; uniform vec3 color; varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vW;
      void main(){
        float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
        float along = smoothstep(0.0, 0.08, vT) * (1.0 - vT);
        float n = 0.6 + 0.6*fbm3(vW*2.2 + vec3(0.0, time*0.05, 0.0));
        gl_FragColor = vec4(color * f * along * n * strength, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- world-space grime for standard materials
// Breaks up tiling: darkens corners near floor/ceiling, adds water stains and roughness variation.
export function addGrime(material, { amount = 0.35, scale = 0.6, stains = 0.4, ceiling = 2.9, floorDark = 0.25, seed = 0 } = {}) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.gAmount = { value: amount };
    sh.uniforms.gScale = { value: scale };
    sh.uniforms.gStains = { value: stains };
    sh.uniforms.gCeil = { value: ceiling };
    sh.uniforms.gFloor = { value: floorDark };
    sh.uniforms.gSeed = { value: seed };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGW; uniform float gAmount, gScale, gStains, gCeil, gFloor, gSeed;\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 gp = vGW * gScale + gSeed;
        float gN = fbm3(gp);
        float gS = smoothstep(0.62, 0.78, fbm3(gp * 0.7 + 13.0)) * gStains;
        float gRim = smoothstep(0.85, 0.0, vGW.y) * gFloor + smoothstep(gCeil - 0.6, gCeil, vGW.y) * gFloor * 0.6;
        float gK = 1.0 - gAmount * (gN - 0.35) - gS * 0.35 - gRim * 0.5;
        diffuseColor.rgb *= clamp(gK, 0.4, 1.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.95, 0.75), gS);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (gN - 0.5) * 0.25, 0.05, 1.0);`);
  };
  material.customProgramCacheKey = () => `grime${amount}${scale}${stains}${floorDark}`;
  return material;
}

// ---------------------------------------------------------------- animated ember / glow
export function emberMaterial(base) {
  const m = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.95, emissive: 0xff5a14, emissiveIntensity: 1.0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.time = { value: 0 };
    m.userData.shader = sh;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvEP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEP; uniform float time;\n${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float cr = fbm3(vEP * 26.0 + vec3(0.0, time*0.15, time*0.07));
        float cracks = smoothstep(0.52, 0.72, cr);
        float pulse = 0.65 + 0.35*sin(time*1.7 + cr*12.0);
        totalEmissiveRadiance *= cracks * pulse * 3.5;`);
  };
  return m;
}
