// A lamp only lights the room it is in. Walls don't stop light by themselves, and real shadows from every lamp would be far too slow, so
// every lamp in a big place carries the number of its room (a decay of 10 n + d means room n), and stops at that room's walls.
// This has to be in place before anything is drawn, so all the floor plans in the game are listed here.
import * as THREE from 'three';
import { ROOMS } from '../terror/house.js';
import { upPlan } from '../terror/upplan.js';
import { stPlan } from '../terror/stplan.js';
import { bsPlan } from '../theatre/bsplan.js';
import { trPlan } from '../train/thirdplan.js';
import { lowPlan } from '../cannery/lowplan.js';
import { funPlan } from '../pier/funplan.js';

const boxes = { ...Object.fromEntries(['start', 'hall', 'low', 'flip', 'back', 'giant', 'lift', 'pass'].map((n) => [n, ROOMS[n]])), ...ROOMS }; for (const p of [upPlan(), stPlan(), bsPlan(), trPlan(), lowPlan(), funPlan()]) Object.assign(boxes, p.rooms);
export const ZN = Object.keys(boxes), zoneNo = (id) => ZN.indexOf(id) + 1;
const C = THREE.ShaderChunk, k = 'lights_fragment_begin', call = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
if (!C[k].includes('zoneQ') && C[k].includes(call)) {
  const box = ZN.map((n) => { const r = boxes[n], q = r.lb || [r.x0, r.z0, r.x1, r.z1]; return `vec4(${[q[0] - 0.03, q[1] - 0.03, q[2] + 0.03, q[3] + 0.03].map((v) => v.toFixed(3)).join(',')})`; });
  C.lights_pars_begin = `const vec4 ZBOX[${ZN.length}] = vec4[${ZN.length}](${box.join(', ')});\n` + C.lights_pars_begin;
  C[k] = C[k].replace(call, `{ float zoneQ = floor(pointLight.decay*0.1); pointLight.decay -= zoneQ*10.0; ${call} if (zoneQ > 0.5 && directLight.color.r + directLight.color.g + directLight.color.b > 0.0002) { vec3 zw = (geometryPosition - viewMatrix[3].xyz)*mat3(viewMatrix); int zi = int(zoneQ + 0.5) - 1; vec4 zb = ZBOX[zi]; vec2 zd = max(max(zb.xy - zw.xz, zw.xz - zb.zw), 0.0); directLight.color *= exp(-6.0*(zd.x + zd.y)); } }`);
}
