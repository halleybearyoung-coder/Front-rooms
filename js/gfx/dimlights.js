// A lamp that can't reach a spot shouldn't cost anything there. three.js works out the whole shine of every lamp for every pixel, even
// when the answer is "nothing": this skips the ones that come to nothing. The picture is the same, and big levels run a lot faster.
import * as THREE from 'three';
const C = THREE.ShaderChunk, k = 'lights_fragment_begin', re = /RE_Direct\( directLight,/g;
if (!C[k].includes('0.0002')) C[k] = C[k].replace(re, 'if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0002 ) RE_Direct( directLight,');
