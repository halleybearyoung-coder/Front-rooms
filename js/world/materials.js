// Material library for the house. Texture-heavy materials get world-space grime so tiling never shows.
import * as THREE from 'three';
import * as TX from '../gfx/textures.js';
import { addGrime } from '../gfx/shaders.js';

function std(opts, uv = 1, grime = null) {
  const m = new THREE.MeshStandardMaterial(opts);
  m.userData.uv = uv;
  if (grime) addGrime(m, grime);
  return m;
}
function phys(opts, uv = 1, grime = null) {
  const m = new THREE.MeshPhysicalMaterial(opts);
  m.userData.uv = uv;
  if (grime) addGrime(m, grime);
  return m;
}
const n2 = (s) => new THREE.Vector2(s, s);

export async function makeMaterials(progress = () => {}) {
  const M = {};
  const step = async (label, fn) => { fn(); progress(label); await new Promise((r) => setTimeout(r, 0)); };

  await step('wallpaper', () => {
    const a = TX.wallpaper({ base: '#cbbb8a', ink: '#9b8a55', stripe: '#c0ae7d', seed: 3 });
    M.wallLiving = std({ map: a.map, normalMap: a.normalMap, normalScale: n2(0.5), roughness: 0.86 }, 1 / 0.8, { amount: 0.4, stains: 0.55, floorDark: 0.3, peel: 0.86, rich: 0.8 });
    const d = TX.wallpaper({ base: '#6a2727', ink: '#55191d', stripe: '#753230', motif: 'flower', seed: 5 });
    M.wallDining = std({ map: d.map, normalMap: d.normalMap, normalScale: n2(0.5), roughness: 0.8 }, 1 / 0.6, { amount: 0.35, stains: 0.4, floorDark: 0.2, seed: 3, peel: 0.84, rich: 0.8 });
    const f = TX.wallpaper({ base: '#55655f', ink: '#44524d', stripe: '#5f6f69', seed: 8 });
    M.wallFoyer = std({ map: f.map, normalMap: f.normalMap, normalScale: n2(0.5), roughness: 0.84 }, 1 / 0.7, { amount: 0.35, stains: 0.45, floorDark: 0.25, seed: 7, peel: 0.86, rich: 0.8 });
  });
  await step('carpet', () => {
    const c = TX.carpet({ base: '#62513f', seed: 7 });
    M.carpet = std({ map: c.map, normalMap: c.normalMap, normalScale: n2(0.8), roughness: 0.97 }, 1 / 0.6, { amount: 0.5, stains: 0.6, floorDark: 0, scale: 0.45, seed: 11 });
    const r = TX.carpet({ base: '#5d2a24', seed: 19 });
    M.rug = std({ map: r.map, normalMap: r.normalMap, normalScale: n2(1), roughness: 0.98 }, 1 / 0.5);
    const rn = TX.carpet({ base: '#3e4a3c', seed: 21 });
    M.runner = std({ map: rn.map, normalMap: rn.normalMap, roughness: 0.98 }, 1 / 0.5);
  });
  await step('floorboards', () => {
    const w = TX.hardwood({ base: '#6e4527', seed: 11 });
    M.floorWood = std({ map: w.map, normalMap: w.normalMap, normalScale: n2(0.6), roughnessMap: w.roughnessMap, roughness: 1, envMapIntensity: 1.2 }, 1 / 2.0, { amount: 0.35, stains: 0.25, floorDark: 0, scale: 0.5, seed: 5 });
    const w2 = TX.hardwood({ base: '#5a3a22', seed: 12, planks: 10 });
    M.floorWood2 = std({ map: w2.map, normalMap: w2.normalMap, normalScale: n2(0.6), roughnessMap: w2.roughnessMap, roughness: 1, envMapIntensity: 1.2 }, 1 / 2.0, { amount: 0.35, stains: 0.25, floorDark: 0, scale: 0.5, seed: 9 });
  });
  await step('ceiling', () => {
    const p = TX.plaster({ base: '#d4ccbb', seed: 17 });
    const ceil = (seed) => std({ map: p.map, normalMap: p.normalMap, normalScale: n2(0.35), roughness: 0.95 }, 1 / 0.7, { amount: 0.3, stains: 0.7, floorDark: 0, scale: 0.4, seed });
    M.ceiling = ceil(2); M.ceilingF = ceil(5); M.ceilingD = ceil(8);
    const q = TX.plaster({ base: '#b9b2a3', seed: 18, bumps: 1.2 });
    M.plaster = std({ map: q.map, normalMap: q.normalMap, normalScale: n2(0.4), roughness: 0.9 }, 1 / 1.5, { amount: 0.5, stains: 0.6, floorDark: 0.4, peel: 0.95 });
    M.closet = std({ map: q.map, normalMap: q.normalMap, color: 0x8a8476, roughness: 0.92 }, 1 / 1.5, { amount: 0.6, stains: 0.7, floorDark: 0.5 });
    M.void = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 1 });
  });
  await step('wood', () => {
    const a = TX.woodGrain({ base: '#5a3720', seed: 5 });
    M.wood = phys({ map: a.map, normalMap: a.normalMap, normalScale: n2(0.4), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35 }, 1 / 0.9);
    const b = TX.woodGrain({ base: '#2f1b0f', seed: 6, ring: 30 });
    M.woodDark = phys({ map: b.map, normalMap: b.normalMap, normalScale: n2(0.4), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 }, 1 / 0.9);
    const c = TX.woodGrain({ base: '#6b2f1c', seed: 7, ring: 18 });
    M.cherry = phys({ map: c.map, normalMap: c.normalMap, normalScale: n2(0.4), roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 }, 1 / 0.9);
    const o = TX.woodGrain({ base: '#7d5a36', seed: 9, ring: 14 });
    M.oak = phys({ map: o.map, normalMap: o.normalMap, normalScale: n2(0.3), roughness: 0.6, clearcoat: 0.2 }, 1 / 0.9);
    M.wainscot = phys({ map: b.map, normalMap: b.normalMap, normalScale: n2(0.28), color: 0xb0a090, roughness: 0.56, clearcoat: 0.4 }, 1 / 0.9, { amount: 0.25, stains: 0.1, floorDark: 0.2 });
    M.bark = std({ map: TX.woodGrain({ base: '#2a1d14', seed: 13, ring: 60 }).map, roughness: 1 }, 1 / 0.4);
  });
  await step('brick', () => {
    const k = TX.brick({ seed: 13 });
    M.brick = std({ map: k.map, normalMap: k.normalMap, normalScale: n2(1), roughness: 0.92 }, 1 / 1.1, { amount: 0.45, stains: 0.2, floorDark: 0, seed: 4 });
    const s = TX.plaster({ base: '#6f6a62', seed: 31, bumps: 2 });
    M.stone = std({ map: s.map, normalMap: s.normalMap, roughness: 0.75 }, 1 / 0.6);
    M.soot = std({ color: 0x0d0b0a, roughness: 1 });
  });
  await step('fabric', () => {
    const f = TX.fabric({ base: '#4c5a3c', accent: '#6a5a34', seed: 23 });
    M.couch = phys({ map: f.map, normalMap: f.normalMap, normalScale: n2(0.26), roughness: 0.92, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x8a9a70) }, 1 / 0.5);
    const g = TX.fabric({ base: '#6a3a2a', accent: '#7a4a2c', seed: 24, pattern: false });
    M.armchair = phys({ map: g.map, normalMap: g.normalMap, normalScale: n2(0.7), roughness: 0.9, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xa06048) }, 1 / 0.4);
    const h = TX.fabric({ base: '#3d1518', accent: '#4a1c1e', seed: 25, pattern: false });
    M.curtain = phys({ map: h.map, normalMap: h.normalMap, roughness: 0.85, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x9a4048), side: THREE.DoubleSide }, 1 / 0.35);
    const k = TX.fabric({ base: '#2d3b32', accent: '#33443a', seed: 26, pattern: false });
    M.curtainGreen = phys({ map: k.map, normalMap: k.normalMap, roughness: 0.85, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x5a8a70), side: THREE.DoubleSide }, 1 / 0.35);
    M.velvet = phys({ color: 0x4a0f18, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xc04050) });
    M.linen = phys({ color: 0xd8d0c0, roughness: 0.9, sheen: 0.5, sheenColor: new THREE.Color(0xffffff) });
    M.coat1 = phys({ color: 0x2b2a30, roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color(0x666677) });
    M.coat2 = phys({ color: 0x4a3a28, roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color(0x8a7050) });
  });
  await step('exterior', () => {
    const s = TX.siding({ seed: 29 });
    M.siding = std({ map: s.map, normalMap: s.normalMap, roughness: 0.85 }, 1 / 1.6, { amount: 0.5, stains: 0.8, floorDark: 0.4, ceiling: 40, seed: 21 });
    const sd = TX.siding({ base: '#7d7a70', seed: 30 });
    M.sidingB = std({ map: sd.map, normalMap: sd.normalMap, roughness: 0.85 }, 1 / 1.6, { amount: 0.5, stains: 0.8, floorDark: 0.4, ceiling: 40, seed: 22 });
    const g = TX.ground({ seed: 31 });
    M.ground = std({ map: g.map, roughness: 1 }, 1 / 3);
    M.road = std({ color: 0x1c1d1f, roughness: 0.9 });
    M.roof = std({ color: 0x1d1a18, roughness: 0.95 });
    M.tree = std({ color: 0x0c110c, roughness: 1 });
  });

  // plain materials
  const trim = (seed) => std({ color: 0xd6ccb2, roughness: 0.42 }, 1, { amount: 0.25, stains: 0.15, floorDark: 0.15, seed });
  M.trim = trim(21); M.trimF = trim(22); M.trimD = trim(23);
  M.doorPaint = std({ color: 0x3d1210, roughness: 0.42 });
  M.deadShade = std({ color: 0xcdb894, roughness: 0.9, side: THREE.DoubleSide });
  M.trimDark = std({ color: 0x2a1a10, roughness: 0.4 });
  M.paint = std({ color: 0xcfc7b4, roughness: 0.6 });
  M.iron = std({ color: 0x18181a, metalness: 0.85, roughness: 0.55 });
  M.brass = std({ color: 0xc09a4a, metalness: 1, roughness: 0.28 });
  M.brassDull = std({ color: 0x8a6a34, metalness: 1, roughness: 0.5 });
  M.chrome = std({ color: 0xdddddd, metalness: 1, roughness: 0.12 });
  M.steel = std({ color: 0x8f9296, metalness: 0.9, roughness: 0.4 });
  M.metalGrey = std({ color: 0x5f6166, metalness: 0.6, roughness: 0.5 });
  M.plasticBlack = std({ color: 0x141414, roughness: 0.35 });
  M.plasticBeige = std({ color: 0xc8bc9c, roughness: 0.4 });
  M.plasticRed = std({ color: 0x7a1a14, roughness: 0.35 });
  M.rubber = std({ color: 0x1a1a1a, roughness: 0.9 });
  M.paper = std({ color: 0xe6dfcc, roughness: 0.9, side: THREE.DoubleSide });
  M.ceramic = phys({ color: 0xece6da, roughness: 0.2, clearcoat: 1 });
  M.ceramicBlue = phys({ color: 0x40587a, roughness: 0.25, clearcoat: 1 });
  M.leaf = std({ color: 0x3a3a1c, roughness: 0.8, side: THREE.DoubleSide });
  M.dirt = std({ color: 0x2a1e14, roughness: 1 });
  M.glass = phys({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.07, envMapIntensity: 1.0, depthWrite: false });
  M.glassDark = phys({ color: 0x0a0c0e, roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 2 });
  M.frosted = phys({ color: 0xbfcad2, roughness: 0.35, transparent: true, opacity: 0.55, emissive: 0x24303c, emissiveIntensity: 0.6, depthWrite: false });
  M.lampshade = std({ color: 0xe8d2a8, roughness: 0.9, emissive: 0xffb566, emissiveIntensity: 0.0, side: THREE.DoubleSide });
  M.bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.85, 0.6) });
  M.bulbOff = std({ color: 0xcfc6b0, roughness: 0.2, transparent: true, opacity: 0.7 });
  M.fixtureGlass = std({ color: 0xe9dcc0, roughness: 0.4, emissive: 0xffc890, emissiveIntensity: 0, transparent: true, opacity: 0.92 });
  M.probe = {
    living: [M.wallLiving, M.carpet, M.ceiling, M.trim, M.rug, M.curtain],
    foyer: [M.wallFoyer, M.floorWood, M.ceilingF, M.trimF, M.runner, M.closet, M.doorPaint, M.oak, M.coat1, M.coat2],
    dining: [M.wallDining, M.floorWood2, M.ceilingD, M.trimD, M.wainscot, M.curtainGreen, M.velvet],
  };
  return M;
}
