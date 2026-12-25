// UPSTAIRS. The first house never had one. Four corridors go round in a ring, and more go off it, and round again behind that.
// This is only the floor plan: which rooms there are, what they are joined to, and where the doors go. upstairs.js fills them.
import { Plan } from '../gfx/plan.js';

export const UZ = -116; // the front of the second lift
const C = 2.7, R = (x0, z0, x1, z1, o = {}) => ({ r: [x0, z0, x1, z1], h: 2.9, ...o }), cor = (...a) => R(...a.slice(0, 4), { h: C, cor: true, ...a[4] });
export const UP_ROOMS = {
  u_land: R(3, -0.08, 7, 8, { h: 3.6, wing: 'mid' }),
  // the ring
  u_c1: cor(3.9, 8, 6.1, 18, { wing: 'mid' }), u_c2: cor(-8, 15.8, 3.9, 18, { wing: 'mid' }), u_c5: cor(6.1, 15.8, 18, 18, { wing: 'mid' }), u_c3: cor(-10.2, 15.8, -8, 40, { wing: 'west' }), u_c6: cor(18, 15.8, 20.2, 40, { wing: 'east' }), u_c4: cor(-8, 37.8, 6, 40, { wing: 'north' }), u_c7: cor(6, 37.8, 18, 40, { wing: 'north' }),
  // inside it
  u_nursery: R(-8, 18, 1, 29, { wing: 'child' }), u_play: R(-8, 29, 1, 37.8, { wing: 'child' }), u_bath: R(1, 18, 9, 27, { wing: 'tile' }), u_wash: R(1, 27, 9, 37.8, { wing: 'tile' }), u_sew: R(9, 18, 18, 28, { wing: 'east' }), u_music: R(9, 28, 18, 37.8, { wing: 'red' }),
  // west
  u_c8: cor(-22, 27.8, -10.2, 30, { wing: 'west' }), u_c9: cor(-24.2, 6, -22, 30, { wing: 'west' }), u_c9b: cor(-24.2, 30, -22, 52, { wing: 'west' }), u_dine: R(-22, 6, -10.2, 27.8, { h: 3.8, wing: 'red' }), u_study: R(-22, 30, -10.2, 40, { wing: 'west' }), u_store: R(-22, 40, -10.2, 49.8, { wing: 'bare' }), u_c10: cor(-22, 49.8, -4, 52, { wing: 'north' }), u_c11: cor(-10.2, 40, -8, 49.8, { wing: 'north' }), u_lib: R(-10.2, 2, 3, 15.8, { h: 3.4, wing: 'west' }),
  // east
  u_beds: R(20.2, 10, 28.2, 42, { h: 3.2, wing: 'child' }), u_c12: cor(28.2, 4, 29.8, 52, { h: 2.5, wing: 'bare' }), u_c13: cor(7, 4, 28.2, 6.2, { wing: 'east' }), u_guest: R(7, 6.2, 18, 15.8, { wing: 'east' }), u_closet: R(18, 6.2, 20.2, 15.8, { h: 2.5, wing: 'bare' }),
  // the far side
  u_stair: R(6, 40, 18, 52, { h: 4.4, wing: 'mid' }), u_c14: cor(18, 49.8, 28.2, 52, { wing: 'bare' }), u_c15: cor(-4, 49.8, 6, 52, { wing: 'north' }), u_sun: R(-8, 40, 6, 49.8, { h: 3.4, wing: 'north' }),
};
const O = (a, b) => ({ a, b, open: true }), L = (a, b, at, o = {}) => ({ a, b, at, leaf: true, id: `${a.slice(2)}_${b.slice(2)}`, ...o }), G = (a, b, at, o = {}) => ({ a, b, at, ...o });
export const UP_DOORS = [
  O('u_land', 'u_c1'), O('u_c1', 'u_c2'), O('u_c1', 'u_c5'), O('u_c2', 'u_c3'), O('u_c5', 'u_c6'), O('u_c3', 'u_c4'), O('u_c4', 'u_c7'), O('u_c6', 'u_c7'), O('u_c3', 'u_c8'), O('u_c8', 'u_c9'), O('u_c9', 'u_c9b'), O('u_c9b', 'u_c10'), O('u_c3', 'u_c11'), O('u_c11', 'u_c10'), O('u_c10', 'u_c15'), O('u_c13', 'u_c12'), O('u_c12', 'u_c14'),
  L('u_nursery', 'u_c2', -4), L('u_nursery', 'u_c3', 25), G('u_nursery', 'u_play', -5, { w: 1.3 }), L('u_play', 'u_c4', -2.6), L('u_bath', 'u_c1', 5, { locked: true }), L('u_wash', 'u_c4', 4.4), L('u_wash', 'u_music', 33), L('u_sew', 'u_c5', 15.4), L('u_sew', 'u_c6', 24.6), G('u_sew', 'u_music', 11.4, { w: 1.2 }), L('u_music', 'u_c7', 12.8),
  L('u_dine', 'u_c9', 9.4), L('u_dine', 'u_c3', 23.4), L('u_dine', 'u_lib', 12.6), L('u_dine', 'u_c8', -19.6), L('u_study', 'u_c8', -13), L('u_study', 'u_c9b', 37.4), G('u_study', 'u_store', -20.4), L('u_store', 'u_c11', 46.6), L('u_lib', 'u_c2', -5.4), L('u_lib', 'u_land', 5.4),
  L('u_beds', 'u_c6', 19.6), L('u_beds', 'u_c6', 35.4, { id: 'beds_c6b' }), L('u_beds', 'u_c12', 13), L('u_beds', 'u_c12', 38.6, { id: 'beds_c12b' }), L('u_land', 'u_c13', 5.1), L('u_guest', 'u_c13', 9.4), L('u_guest', 'u_c5', 13), L('u_guest', 'u_closet', 8), L('u_closet', 'u_c13', 19.1, { w: 0.9 }),
  L('u_stair', 'u_c7', 9.2, { w: 1.5, y: 2.3 }), L('u_stair', 'u_c14', 50.9), L('u_stair', 'u_c15', 50.9), L('u_sun', 'u_c4', -5), L('u_sun', 'u_c15', 3.4), L('u_sun', 'u_c11', 43.4),
  { a: 'u_stair', side: 's', at: 12, w: 1.7, y: 2.5, id: 'down', leaf: true, locked: true },
];
export const upPlan = () => Object.assign(new Plan({ rooms: UP_ROOMS, doors: UP_DOORS, dz: UZ }), { key: 'up', cab: UZ + 36, z0: UZ - 2.2, z1: UZ + 52 });
// what the rooms are called, on the bells
export const UP_NAMES = { u_nursery: 'NURSERY', u_dine: 'DINING ROOM', u_lib: 'LIBRARY', u_music: 'MUSIC ROOM', u_guest: 'GUEST ROOM', u_sun: 'SUN ROOM', u_study: 'STUDY', u_wash: 'LAUNDRY' };
