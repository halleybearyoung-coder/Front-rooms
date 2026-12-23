// Upgrades to the engine's own shading, applied once before any material compiles, so every level gets them:
//  · shadows that are sharp where things touch and soften with distance (spot, moon and room lamps alike)
//  · fine wear on every surface when you are close to it, so walls and floors don't turn to mush under the torch
import * as THREE from 'three';

let done = false;
export function upgradeShading() {
  if (done) return; done = true; const C = THREE.ShaderChunk;
  const cut = (s, a, b, put) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) { console.warn('shading: engine text changed, keeping the stock version'); return s; } return s.slice(0, i) + put + s.slice(j); };
  let S = C.shadowmap_pars_fragment;
  S = S.replace('float getShadow(', `float shIgn() { return fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
	float shDepth( sampler2D m, vec2 uv ) { return unpackRGBAToDepth( texture2D( m, uv ) ); }
	float getShadow(`);
  // spot and directional lights: find what is in the way, then blur by how far away it is
  S = cut(S, '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', '#elif defined( SHADOWMAP_TYPE_VSM )', `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			float shA = shIgn()*6.2831853, shT = 1.0/shadowMapSize.x, bs = 0.0, bn = 0.0, zr = shadowCoord.z;
			for (int i = 0; i < 6; i++) { float a = float(i)*2.3999632 + shA, q = sqrt((float(i)+0.5)/6.0)*max(0.011, shT*3.0); float z = shDepth(shadowMap, shadowCoord.xy + vec2(cos(a), sin(a))*q); if (z < zr) { bs += z; bn += 1.0; } }
			if (bn > 0.0) {
				float ratio = max(0.0, (1.0005 - bs/bn)/max(1.0005 - zr, 1e-4) - 1.0), pr = clamp(ratio*0.02, shT*1.1, 0.012); shadow = 0.0;
				for (int i = 0; i < 11; i++) { float a = float(i)*2.3999632 + shA, q = sqrt((float(i)+0.5)/11.0)*pr; shadow += step(zr - pr*0.02, shDepth(shadowMap, shadowCoord.xy + vec2(cos(a), sin(a))*q)); }
				shadow /= 11.0;
			}
		`);
  // room lamps: the same idea on a cube map
  S = cut(S, '#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )', '#else\n\t\t\t\tshadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );', `#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec3 shU = normalize(cross(bd3D, abs(bd3D.y) > 0.9 ? vec3(1.0,0.0,0.0) : vec3(0.0,1.0,0.0))), shV = cross(bd3D, shU); float shA = shIgn()*6.2831853, bs = 0.0, bn = 0.0;
				for (int i = 0; i < 4; i++) { float a = float(i)*2.3999632 + shA, q = sqrt((float(i)+0.5)/4.0)*0.035; float z = shDepth(shadowMap, cubeToUV(bd3D + (shU*cos(a) + shV*sin(a))*q, texelSize.y)); if (z < dp) { bs += z; bn += 1.0; } }
				if (bn > 0.0) {
					float pr = clamp((dp/max(bs/bn, 0.01) - 1.0)*0.09, texelSize.y*3.0, 0.05); shadow = 0.0;
					for (int i = 0; i < 8; i++) { float a = float(i)*2.3999632 + shA, q = sqrt((float(i)+0.5)/8.0)*pr; shadow += step(dp - pr*0.05, shDepth(shadowMap, cubeToUV(bd3D + (shU*cos(a) + shV*sin(a))*q, texelSize.y))); }
					shadow /= 8.0;
				}
			`);
  const off = new URLSearchParams(location.search).get('off') || ''; // ?off=shadow,micro compares against the stock shading
  if (!off.includes('shadow')) C.shadowmap_pars_fragment = S; if (off.includes('micro')) return;
  // fine wear: two scales of noise in world space, fading out a few metres away. Things that move opt out (NO_MICRO).
  C.roughnessmap_fragment += `
#if defined( STANDARD ) && ! defined( NO_MICRO )
	{ float mdD = length(vViewPosition); if (mdD < 4.5) {
		vec3 mdW = cameraPosition - vViewPosition*mat3(viewMatrix); float mdF = 1.0 - smoothstep(1.2, 4.5, mdD), mdN = mdNoise(mdW*41.0)*0.55 + mdNoise(mdW*113.0)*0.45 - 0.5;
		roughnessFactor = clamp(roughnessFactor + mdN*0.3*mdF, 0.04, 1.0); diffuseColor.rgb *= 1.0 + mdN*0.2*mdF;
	} }
#endif
`;
  C.roughnessmap_pars_fragment += `
#if defined( STANDARD ) && ! defined( NO_MICRO )
	float mdHash(vec3 p){ p = fract(p*vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
	float mdNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(mdHash(i), mdHash(i+vec3(1,0,0)), f.x), mix(mdHash(i+vec3(0,1,0)), mdHash(i+vec3(1,1,0)), f.x), f.y), mix(mix(mdHash(i+vec3(0,0,1)), mdHash(i+vec3(1,0,1)), f.x), mix(mdHash(i+vec3(0,1,1)), mdHash(i+vec3(1,1,1)), f.x), f.y), f.z); }
#endif
`;
}
// for anything that walks, swings or is carried: world-space wear would crawl across it
export function noMicro(root) { root.traverse((o) => { for (const m of [o.material].flat()) if (m && m.isMeshStandardMaterial) { m.defines = m.defines || {}; if (!('NO_MICRO' in m.defines)) { m.defines.NO_MICRO = ''; m.needsUpdate = true; } } }); return root; }

// How each level is graded: shadows, highlights, saturation, contrast.
export const GRADES = {
  1: { lo: [-0.008, 0.004, 0.012], hi: [1.05, 1.0, 0.82], sat: 0.76, con: 0.3 },    // nicotine and moonlight
  2: { lo: [-0.008, 0.006, 0.014], hi: [1.02, 1.02, 0.92], sat: 0.72, con: 0.26 },  // sodium in the rain
  3: { lo: [-0.002, 0.007, 0.008], hi: [1.04, 1.02, 0.84], sat: 0.8, con: 0.28 },   // old carpet and pool water
  4: { lo: [0.004, -0.002, 0.014], hi: [1.02, 0.98, 1.0], sat: 0.86, con: 0.26 },   // neon after closing
  5: { lo: [-0.006, 0.006, 0.014], hi: [1.0, 1.02, 0.94], sat: 0.84, con: 0.26 },   // deep water, brass, one warm lamp
  6: { lo: [-0.006, 0.0, 0.010], hi: [1.04, 0.98, 0.9], sat: 0.84, con: 0.28 },     // fairground bulbs over black water
  7: { lo: [-0.006, 0.008, 0.006], hi: [1.0, 1.03, 0.9], sat: 0.8, con: 0.28 },     // green tubes, yellow coats
  8: { lo: [-0.006, 0.001, 0.016], hi: [1.06, 0.99, 0.86], sat: 0.84, con: 0.28 },  // lamplight inside, snow outside
  9: { lo: [0.006, -0.001, 0.010], hi: [1.06, 0.98, 0.86], sat: 0.88, con: 0.3 },   // gold leaf and dried red
  9.5: { lo: [0.004, 0.0, 0.004], hi: [1.08, 0.95, 0.74], sat: 0.8, con: 0.34 },    // the same house, under a forty-watt bulb
  10: { lo: [0.002, 0.001, 0.006], hi: [1.06, 0.97, 0.78], sat: 0.7, con: 0.38 },      // the same yellow, gone bad
  11: { lo: [-0.004, 0.001, 0.012], hi: [1.04, 1.0, 0.94], sat: 0.86, con: 0.3 },      // moonlight on a wet road, one window lit
};
