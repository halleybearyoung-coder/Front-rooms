// The motel is cut into zones (lobby, corridor, each room, pool hall …) and only the ones you could see into are drawn.
import * as THREE from 'three';
import { Batcher } from '../gfx/builder.js';
import { zoneAt } from './motel.js';

export const ZONES = ['lobby', 'hall', 'pass', 'pool', 'pump', 'out', 'r101', 'r102', 'r103', 'r104', 'r105', 'r106'];
export class ZoneBatcher {
  constructor() { this.b = {}; for (const z of ZONES) this.b[z] = new Batcher(); this.box = new THREE.Box3(); this.c = new THREE.Vector3(); }
  addGeo(geo, mat, opts) { this.box.setFromBufferAttribute(geo.attributes.position).getCenter(this.c); this.b[zoneAt(this.c.x, this.c.z)].addGeo(geo, mat, opts); }
  add(mesh, opts = {}) { mesh.updateMatrixWorld(true); this.addGeo(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), mesh.material, { cast: mesh.castShadow, receive: mesh.receiveShadow, ...opts }); }
  addObject(obj, opts = {}) { obj.updateMatrixWorld(true); obj.traverse((o) => { if (o.isMesh && !o.userData.dynamic) this.add(o, opts); }); }
  // merge everything, then move the loose static objects into the same groups
  build(scene, free = []) {
    const groups = {}, keep = new Set(free), loose = scene.children.filter((o) => (o.isMesh || o.isGroup) && !keep.has(o)); scene.updateMatrixWorld(true);
    for (const z of ZONES) { const g = (groups[z] = new THREE.Group()); this.b[z].build(g); scene.add(g); }
    for (const o of loose) { this.box.setFromObject(o); if (this.box.isEmpty()) continue; this.box.getCenter(this.c); groups[zoneAt(this.c.x, this.c.z)].add(o); }
    return groups;
  }
}
// what might be in view from a zone (generous: a corridor is a long line of sight)
export function seenFrom(z, open) {
  const s = new Set([z]), add = (...a) => a.forEach((k) => s.add(k)); if (z === 'lobby') add('hall', 'pass', 'out'); else if (z === 'hall') { add('lobby', 'pool', 'out'); for (const r of open) s.add(r); } else if (z === 'pool') { add('hall', 'pass'); if (open.has('pump')) s.add('pump'); } else if (z === 'pass') add('lobby', 'pool', 'hall', 'out'); else if (z === 'pump') add('hall', 'pool'); else if (z === 'out') add('lobby', 'hall'); else if (open.has(z)) add('hall'); return s;
}
