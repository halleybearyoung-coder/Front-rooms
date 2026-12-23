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
    grain: { value: 0.045 },
    vignette: { value: 0.8 },
    aberration: { value: 0.0013 },
    scan: { value: 0.022 }, tape: { value: 1 }, // tape: the tracking line that climbs the picture
    distort: { value: 0.055 },
    glitch: { value: 0 },
    flash: { value: 0 },
    flashTint: { value: new THREE.Vector3(1.0, 0.98, 0.95) },
    fade: { value: 0 },
    sat: { value: 0.92 },
    warmth: { value: 0 },
    pulse: { value: 0 },
    beat: { value: 0 },     // your heart, on the beat
    wet: { value: 0 },      // rain on the lens
    halation: { value: 0.55 },
    sharpen: { value: 0.32 },
    tintLo: { value: new THREE.Vector3(-0.004, 0.006, 0.014) },
    tintHi: { value: new THREE.Vector3(1.06, 1.0, 0.9) },
    contrast: { value: 0.16 },
    jolt: { value: 0 }, neg: { value: 0 }, // what a jumpscare does to the picture
    shut: { value: 0 },     // the edges of what you can see, closing in
    vel: { value: new THREE.Vector2() }, // motion blur
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float time, tape, grain, vignette, aberration, scan, distort, glitch, flash, fade, sat, warmth, pulse, beat, wet, halation, sharpen, contrast, shut; uniform vec2 res, vel; uniform float jolt, neg; uniform vec3 tintLo, tintHi, flashTint;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    float lum(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
    // Drops on the glass. Returns the refraction offset (xy) and coverage (z). Beads sit and evaporate; runners slide down and drag a trail.
    vec3 lensDrops(vec2 uv){
      float asp = res.x/res.y; vec2 p = uv*vec2(asp,1.0); vec3 acc = vec3(0.0);
      for (int k=0;k<2;k++){
        float s = k==0 ? 9.0 : 17.0; vec2 g = p*s + float(k)*3.7, id = floor(g); float h = hash(id+float(k)*17.0);
        float life = fract(time*(0.035+0.05*h) + h*7.0), n = floor(time*(0.035+0.05*h) + h*7.0); vec2 c = vec2(hash(id+n*1.3), hash(id+n*2.1+5.0))*0.56+0.22;
        float r = (0.10+0.17*hash(id+n+9.0))*smoothstep(0.0,0.05,life)*smoothstep(1.0,0.55,life)*step(hash(id+n*0.7+2.0), 0.6*wet); vec2 d = fract(g)-c; d.y *= 0.86; float l = length(d);
        d.x += 0.12*d.y*sin(h*40.0); l = length(d); float m = smoothstep(r, r*0.55, l); acc.xy += -d*m*(1.1/s)*3.2; acc.z = max(acc.z, m);
      }
      { vec2 g = p*vec2(5.0,1.6); float col = floor(g.x), h = hash(vec2(col,4.0)); float sp = 0.05+0.10*h; float y = fract(uv.y*0.8 + time*sp + h*9.0), n = floor(uv.y*0.8 + time*sp + h*9.0);
        float on = step(hash(vec2(col,n)), 0.42*wet); float cx = 0.3+0.4*hash(vec2(col,n+3.0)) + 0.07*sin(uv.y*21.0+h*30.0); vec2 d = vec2((fract(g.x)-cx)*0.2*asp*0.72, (y-0.22)*0.62); float r = 0.016+0.012*h;
        float m = smoothstep(r, r*0.6, length(d*vec2(1.0,0.86)))*on; acc.xy += -d*m*2.4; acc.z = max(acc.z, m);
        float tr = smoothstep(0.006,0.001,abs(d.x))*smoothstep(0.22,0.26,y)*smoothstep(0.75,0.3,y)*on; acc.x += sign(d.x)*tr*0.004; acc.z = max(acc.z, tr*0.35); }
      return acc;
    }
    void main(){
      vec2 cc = vUv - 0.5; float r2 = dot(cc,cc);
      vec2 uv = 0.5 + cc*(1.0 + distort*r2 + pulse*0.04*r2 + beat*0.045*r2);
      vec2 frame = uv; vec3 drop = vec3(0.0);
      if (wet > 0.01) { drop = lensDrops(uv); uv += drop.xy; }
      float row = floor(uv.y*90.0);
      float band = step(1.0 - glitch*0.18, hash(vec2(row, floor(time*24.0))));
      uv.x += (hash(vec2(floor(time*30.0), row)) - 0.5) * 0.07 * glitch * band;
      float tl = fract(time*0.11 + 0.3);
      float trk = smoothstep(0.035, 0.0, abs(uv.y - tl)) * (0.10*tape + glitch);
      uv.x += trk * 0.012 * sin(uv.y*500.0 + time*50.0);
      vec2 dir = cc * (aberration + glitch*0.008 + pulse*0.004 + beat*0.0035) * 2.0;
      vec2 px = 1.0/res; vec3 col, c0 = texture2D(tDiffuse, uv).rgb;
      col = vec3(texture2D(tDiffuse, uv + dir).r, c0.g, texture2D(tDiffuse, uv - dir).b);
      // light unsharp mask puts back the detail the lens and the resolve took
      vec3 nb = (texture2D(tDiffuse, uv+vec2(px.x,0.)).rgb + texture2D(tDiffuse, uv-vec2(px.x,0.)).rgb + texture2D(tDiffuse, uv+vec2(0.,px.y)).rgb + texture2D(tDiffuse, uv-vec2(0.,px.y)).rgb)*0.25;
      col += clamp(c0 - nb, -0.08, 0.08) * sharpen * (1.0 - drop.z);
      // a turning camera smears a little, like film
      float sp = length(vel); if (sp > 0.0012) { vec3 mb = col; float j0 = hash(uv*res*1.7) - 0.5; for (int i=0;i<6;i++) mb += texture2D(tDiffuse, uv + vel*((float(i)+0.5+j0)/6.0-0.5)).rgb; col = mix(col, mb/7.0, smoothstep(0.0012, 0.006, sp)); }
      // halation: bright areas bleed a warm red ring into the film base
      if (halation > 0.0) { vec3 hal = vec3(0.0); float j = hash(uv*res)*6.283; for (int i=0;i<8;i++){ float a = j + float(i)*0.7854, rad = i%2==0 ? 0.0075 : 0.017; vec3 s = texture2D(tDiffuse, uv + vec2(cos(a)*res.y/res.x, sin(a))*rad).rgb; hal += max(s - 0.62, 0.0); } col += hal*vec3(0.34,0.10,0.035)*halation*0.42; }
      // the picture being hit from behind: everything smears outwards, the colours come apart and the shadows go red
      if (jolt > 0.004) { vec3 zb = vec3(0.0); float jj = hash(uv*res*0.7 + time); for (int i=0;i<7;i++) { float z = (float(i) + jj)/7.0*jolt*0.17*(0.25 + 2.2*r2); vec3 s = texture2D(tDiffuse, uv - cc*z).rgb; zb += vec3(s.r, texture2D(tDiffuse, uv - cc*(z*1.25 + 0.006*jolt)).gb); } zb /= 7.0; col = mix(col, max(zb, col*0.55), min(1.0, jolt*1.3)); float jl = lum(col); col = mix(col, col*col*(3.0 - 2.0*col)*1.25, jolt*0.6); col = mix(col, vec3(jl*1.15, col.g*0.72, col.b*0.68), jolt*0.45); }
      col += trk * 0.05;
      float l = lum(col);
      col = mix(vec3(l), col, sat);
      // split-tone: cool shadows, warm highlights, and a gentle S-curve
      col += tintLo * (1.0 - smoothstep(0.0, 0.35, l));
      col *= mix(vec3(1.0), tintHi, smoothstep(0.3, 1.0, l) * (0.5 + warmth));
      col = mix(col, col*col*(3.0-2.0*col), contrast);
      col += drop.z*0.012;
      col *= 1.0 - scan * (0.5 + 0.5*sin(gl_FragCoord.y*3.14159));
      float g = hash(uv*res + fract(time*7.13)*91.7) - 0.5;
      col += g * grain * (1.0 - l*0.5) * (1.0 + glitch*2.0);
      float v = smoothstep(0.98 - shut*0.26, 0.25 - shut*0.2, length(cc)*1.15);
      col *= mix(1.0, v, min(1.0, vignette + shut*0.3));
      col *= 1.0 - pulse*0.35*(1.0 - v);
      col = mix(col, col*vec3(0.62, 0.16, 0.13) + vec3(0.030, 0.0, 0.0), beat*0.85*smoothstep(0.30, 0.74, length(cc)));
      if (frame.x < 0.0 || frame.x > 1.0 || frame.y < 0.0 || frame.y > 1.0) col = vec3(0.0);
      if (neg > 0.0) { float nl = 1.0 - lum(col); col = mix(col, vec3(nl*nl*0.42 + 0.02, nl*nl*nl*0.10, nl*nl*nl*0.08), neg); }
      col = mix(col, flashTint, flash);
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
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    toneMapped: true,
  });
}

// ---------------------------------------------------------------- volumetric window shaft
// The volume is a prism: the window rectangle swept along the light direction to the floor.
// Each fragment marches along the view ray and tests whether the sample, traced back along the light,
// passes through an open pane of the window (mullions block), giving real shafts with bar shadows.
export function shaftMaterial({ windowCenter, axisU, axisV, halfU, halfV, lightDir, panesU = 2, panesV = 2, bar = 0.035, color = new THREE.Color(0.55, 0.65, 1.0), intensity = 0.35, maxLen = 7, soft = 0 }) {
  const n = new THREE.Vector3().crossVectors(axisU, axisV).normalize();
  return new THREE.ShaderMaterial({
    uniforms: {
      wC: { value: windowCenter.clone() }, wU: { value: axisU.clone().normalize() }, wV: { value: axisV.clone().normalize() }, wN: { value: n },
      hU: { value: halfU }, hV: { value: halfV }, L: { value: lightDir.clone().normalize() },
      panes: { value: new THREE.Vector2(panesU, panesV) }, bar: { value: bar },
      color: { value: color }, intensity: { value: intensity }, time: { value: 0 },
      camInside: { value: 0 }, maxLen: { value: maxLen }, soft: { value: soft }, curtainL: { value: 0.0 }, curtainR: { value: 0.0 },
    },
    vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform vec3 wC, wU, wV, wN, L, color; uniform float hU, hV, bar, intensity, time, camInside, maxLen, curtainL, curtainR, soft; uniform vec2 panes;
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
        return edge * bars * curtain * (soft > 0.0 ? smoothstep(0.0, soft, s) : 0.35 + 0.65 * smoothstep(0.0, 1.2, s)) * exp(-s * 0.05);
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
    vertexShader: /* glsl */`varying vec3 vN; varying float vT; varying vec3 vW;
      void main(){ vT = 1.0 - uv.y; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${NOISE}
      uniform float time, strength; uniform vec3 color; varying vec3 vN; varying float vT; varying vec3 vW;
      void main(){
        // per pixel: across the long thin triangles of a cone, an interpolated view direction shows up as bands
        float f = pow(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 2.0);
        float along = smoothstep(0.0, 0.08, vT) * (1.0 - vT);
        float n = 0.6 + 0.6*fbm3(vW*2.2 + vec3(0.0, time*0.05, 0.0));
        gl_FragColor = vec4(color * f * along * n * strength, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- world-space grime for standard materials
// Breaks up tiling: darkens corners near floor/ceiling, adds water stains and roughness variation.
// What time has done to a place. The colours are shared by every wall in the level and change with it (ageFor): damp climbing up from the
// floor, a pale middle, smoke hanging under the ceiling, and two colours the paint drifts between. under: what shows where it has peeled.
const C3 = (r, g, b) => ({ value: new THREE.Vector3(r, g, b) }), AGE = { aDamp: C3(0.4, 0.46, 0.42), aCool: C3(0.82, 0.95, 1.02), aWarm: C3(1.12, 0.98, 0.78), aSmoke: C3(0.58, 0.47, 0.34), aUnder: C3(0.36, 0.32, 0.26), aVein: { value: 0.5 }, aBack: { value: new THREE.Vector4(0.042, 1.3, 0.005, 0) } };
const AGES = { // damp, cool, warm, smoke, under, cracks
  1: [[0.30, 0.36, 0.30], [0.74, 0.94, 0.92], [1.18, 0.98, 0.66], [0.52, 0.37, 0.22], [0.40, 0.35, 0.27], 0.45],     // nicotine and damp
  2: [[0.22, 0.30, 0.24], [0.62, 0.84, 0.98], [1.20, 0.92, 0.66], [0.42, 0.46, 0.54], [0.23, 0.105, 0.07], 0.8],      // moss, rain and rust
  3: [[0.24, 0.38, 0.30], [0.68, 0.98, 0.90], [1.16, 0.86, 0.72], [0.50, 0.40, 0.28], [0.42, 0.37, 0.28], 0.5],      // pool water behind the paper
  4: [[0.30, 0.24, 0.36], [0.84, 0.80, 1.06], [1.16, 0.90, 0.86], [0.46, 0.36, 0.42], [0.24, 0.23, 0.24], 0.6],      // a bruise
  5: [[0.16, 0.34, 0.32], [0.56, 0.98, 1.00], [1.10, 0.96, 0.70], [0.34, 0.42, 0.46], [0.20, 0.24, 0.21], 0.5],      // verdigris
  6: [[0.30, 0.30, 0.24], [0.76, 0.92, 0.96], [1.18, 0.90, 0.70], [0.54, 0.50, 0.46], [0.34, 0.30, 0.25], 0.7],      // salt and rust
  7: [[0.36, 0.17, 0.13], [0.74, 0.98, 0.84], [1.16, 0.92, 0.72], [0.36, 0.34, 0.26], [0.32, 0.27, 0.22], 0.6],      // what they hosed off the floor
  8: [[0.32, 0.26, 0.24], [0.82, 0.90, 1.04], [1.14, 0.94, 0.76], [0.44, 0.38, 0.34], [0.30, 0.24, 0.18], 0.35],     // soot
  9: [[0.30, 0.14, 0.14], [0.86, 0.76, 0.96], [1.22, 0.88, 0.62], [0.44, 0.28, 0.20], [0.38, 0.32, 0.25], 0.5],      // gold leaf over dried red
  10: [[0.26, 0.09, 0.07], [0.80, 0.74, 0.70], [1.18, 0.86, 0.54], [0.24, 0.15, 0.11], [0.30, 0.13, 0.10], 1.0],     // the same yellow, with something under it
};
AGES[9.5] = [[0.24, 0.20, 0.15], [0.78, 0.86, 0.80], [1.18, 0.94, 0.60], [0.36, 0.25, 0.15], [0.36, 0.30, 0.22], 0.7];
// what the wall is built of behind the paper: how tall and how long one piece is, how wide the gap, and whether it is wet
const BACK = { 1: [0.042, 1.3, 0.005, 0], 2: [0.078, 0.235, 0.006, 0], 3: [0.042, 1.3, 0.005, 0], 4: [0.2, 0.4, 0.006, 0], 5: [0.2, 0.4, 0.006, 0.4], 6: [0.14, 1.9, 0.004, 0], 7: [0, 1, 0, 0], 8: [0.12, 1.6, 0.003, 0], 9: [0.042, 1.3, 0.005, 0], 9.5: [0.042, 1.3, 0.005, 0], 10: [0, 1, 0, 1] };
export function ageFor(no) { const a = AGES[no] || AGES[1]; ['aDamp', 'aCool', 'aWarm', 'aSmoke', 'aUnder'].forEach((k, i) => AGE[k].value.set(...a[i])); AGE.aVein.value = a[5]; AGE.aBack.value.set(...(BACK[no] || BACK[1])); }
// peel: how much of the paint or paper has let go (0 for tile, metal and wood)
export function addGrime(material, { amount = 0.35, scale = 0.6, stains = 0.4, ceiling = 2.9, floorDark = 0.25, seed = 0, peel = 0, rich = null } = {}) {
  const own = { gAmount: { value: amount }, gScale: { value: scale }, gStains: { value: stains }, gCeil: { value: ceiling }, gFloor: { value: floorDark }, gSeed: { value: seed }, gPeel: { value: peel }, gRich: { value: rich ?? Math.min(1, 0.3 + stains * 0.8) } };
  const vary = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;'); };
  // Chromebook mode gets the gradients without the noise
  material.userData.litePatch = ['age', (sh) => { Object.assign(sh.uniforms, own, AGE); vary(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW; uniform float gCeil, gRich; uniform vec3 aDamp, aCool, aWarm, aSmoke;').replace('#include <map_fragment>', `#include <map_fragment>
        float gW = sin(vGW.x*1.7 + sin(vGW.z*2.3))*sin(vGW.z*1.3 + sin(vGW.x*1.9) + 1.0), gH = clamp(vGW.y/(gCeil > 20.0 ? 6.0 : gCeil), 0.0, 1.0);
        diffuseColor.rgb *= mix(vec3(1.0), mix(aCool, aWarm, gW*0.5 + 0.5), 0.5*gRich) * mix(vec3(1.0), aDamp, smoothstep(0.75 + gW*0.2, 0.0, vGW.y)*0.75*gRich) * mix(vec3(1.0), aSmoke, smoothstep(0.6, 1.05, gH + gW*0.08)*0.8*gRich);`); }];
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own, AGE); vary(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGW; uniform float gAmount, gScale, gStains, gCeil, gFloor, gSeed, gPeel, gRich, aVein; uniform vec4 aBack; uniform vec3 aDamp, aCool, aWarm, aSmoke, aUnder;\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 gp = vGW * gScale + gSeed;
        float gN = fbm3(gp), gWet = 0.0, gLift = 0.0;
        float gS = smoothstep(0.62, 0.78, fbm3(gp * 0.7 + 13.0)) * gStains;
        float gRim = smoothstep(0.85, 0.0, vGW.y) * gFloor + smoothstep(gCeil - 0.6, gCeil, vGW.y) * gFloor * 0.6;
        float gK = 1.0 - gAmount * (gN - 0.35) - gS * 0.35 - gRim * 0.5;
        diffuseColor.rgb *= clamp(gK, 0.4, 1.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.95, 0.75), gS);
        vec3 gFN = cross(dFdx(vGW), dFdy(vGW)); gFN /= max(length(gFN), 1e-9);
        float gA = (1.0 - smoothstep(0.45, 0.8, abs(gFN.y))) * gRich;
        if (gA > 0.02) { // anything that stands up
          float along = abs(gFN.x) > abs(gFN.z) ? vGW.z : vGW.x, hh = clamp(vGW.y / (gCeil > 20.0 ? 6.0 : gCeil), 0.0, 1.0), wob = gN - 0.47;
          float b2 = vn3(gp * 0.8 + 57.0), b1 = vn3(vGW * 1.7 + gSeed + 31.0), fine = vn3(vGW * 19.0), mid = vn3(vGW * 6.3 + 9.0);
          // two colours sliding into each other, like skin over a bruise, and a pale middle
          vec3 c = diffuseColor.rgb * mix(vec3(1.0), mix(aCool, aWarm, smoothstep(0.28, 0.72, b2 + wob * 0.5)), 0.72 * gA);
          c *= 1.0 + 0.2 * gA * smoothstep(0.16, 0.5, hh) * smoothstep(0.92, 0.5, hh) * (0.6 + 0.8 * b1);
          // damp: where it has got to so far, and the brown line where it stopped last time
          float tide = 0.16 + 0.75 * vn3(vec3(along * 0.62, gSeed, 2.0)) + 0.13 * vn3(vec3(along * 3.7, gSeed + 4.0, 2.0)), damp = smoothstep(tide + 0.22, tide - 0.42, vGW.y + wob * 0.3), ring = smoothstep(0.075, 0.0, abs(vGW.y - tide - 0.2 - wob * 0.24)) * smoothstep(0.35, 0.6, b1 + 0.15);
          c *= mix(vec3(1.0), aDamp, damp * 0.92 * gA); c = mix(c, c * vec3(0.60, 0.42, 0.24), ring * 0.62 * gA);
          // smoke under the ceiling
          float smoke = smoothstep(0.5, 1.06, hh + wob * 0.45); c *= mix(vec3(1.0), aSmoke, smoke * 0.95 * gA);
          // it has run down from the top
          float rn = vn3(vec3(along * 13.0, vGW.y * 0.5, gSeed + 7.0)) * 0.62 + vn3(vec3(along * 3.1, vGW.y * 0.22, gSeed + 3.0)) * 0.5, run = smoothstep(0.66, 0.86, rn) * smoothstep(0.02, 0.8, hh);
          c = mix(c, c * (aDamp * 0.75 + 0.12), run * 0.72 * gA);
          // mould, in the wet and in the corners
          float mould = smoothstep(0.60, 0.80, fine * 0.42 + b1 * 0.38 + mid * 0.22 + 0.12 * damp) * max(damp, smoke * 0.75); c = mix(c, vec3(0.012, 0.017, 0.010) + aDamp * 0.02, mould * 0.8 * gA);
          // hairline cracks, thick as veins on the last level
          float vq = abs(vn3(gp * 2.6 + vec3(gN * 3.4, b1 * 1.3, 0.0) + 5.0) - 0.5), crack = smoothstep(0.022 + 0.02 * aVein, 0.0, vq) * smoothstep(0.50, 0.66, b2 + 0.1 * smoke) * aVein; c *= 1.0 - crack * 0.72 * gA;
          // paint that has let go: a dark edge, a pale lip, and what is behind it
          float pe = b1 * 0.42 + mid * 0.34 + gN * 0.34 + 0.07 * damp + 0.05 * smoke - (1.0 - gPeel) * 0.6, bare = smoothstep(0.700, 0.712, pe), lip = smoothstep(0.676, 0.700, pe) - bare, dark = smoothstep(0.735, 0.712, pe) * bare;
          float slip = 0.0; if (bare > 0.01) { // bricks, blocks or laths
            vec3 u = aUnder * (0.5 + 0.5 * fine + 0.35 * b2) * mix(0.3, 1.0, smoothstep(0.01, 0.16, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)))); if (aBack.x > 0.0) { float cy = vGW.y / aBack.x, ro = floor(cy), cx = along / aBack.y + 0.5 * mod(ro, 2.0) + 0.13 * h31(vec3(ro, 3.0, 1.0)), co = floor(cx); vec2 q = vec2(fract(cx) * aBack.y, fract(cy) * aBack.x); float jd = min(min(q.x, aBack.y - q.x), min(q.y, aBack.x - q.y)), aa = length(fwidth(vec2(vGW.y, along))) + 0.002, joint = smoothstep(aBack.z + aa, aBack.z - aa * 0.3, jd); u *= 0.72 + 0.6 * h31(vec3(ro, co, 7.0)); u *= 1.0 - 0.72 * joint; slip = joint * 0.8; }
            c = mix(c, u * mix(1.0, 0.55, damp) * (1.0 - 0.6 * dark), bare * 0.96); } c *= 1.0 + 0.4 * lip;
          gWet = max(max(damp * 0.75, run * 0.6) * (1.0 - mould), bare * aBack.w) * gA; gLift = (lip - dark - crack * 0.6 - slip) * gA; diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor, 0.24, gWet * 0.7) + (gN - 0.5) * 0.25 + abs(gLift) * 0.2, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float gd = length(vViewPosition); if (gd < 9.0) { vec3 gX = dFdx(-vViewPosition), gY = dFdy(-vViewPosition), r1 = cross(gY, normal), r2 = cross(normal, gX); float det = dot(gX, r1); vec3 gg = sign(det) * (dFdx(gLift) * r1 + dFdy(gLift) * r2); normal = normalize(abs(det) * normal - gg * 0.012 * (1.0 - gd / 9.0)); } }`);
  };
  material.customProgramCacheKey = () => 'grime3';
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
