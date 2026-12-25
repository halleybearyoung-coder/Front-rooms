// THE HOUSE OF FUN. Thirty-two rooms of painted plywood behind one big face. Nothing in here is quite straight, and most of it pays out.
// This is only the floor plan.
import { Plan } from '../gfx/plan.js';

export const FZ = 80;
const R = (x0, z0, x1, z1, o = {}) => ({ r: [x0, z0, x1, z1], h: 2.9, ...o }), cor = (a, b, c, d, o = {}) => R(a, b, c, d, { h: 2.8, cor: true, ...o });
export const FU_ROOMS = {
  f_mouth: R(-2, 0, 2, 4, { h: 3.4 }), f_a: cor(-12, 4, 12, 6.2), f_hub: R(-5, 6.2, 5, 12, { h: 4.4 }), f_shop: R(-9.8, 6.2, -5, 12), f_wt: R(5, 6.2, 9.8, 12), f_w1: cor(-12, 6.2, -9.8, 20), f_e1: cor(9.8, 6.2, 12, 20),
  f_arc: R(-18, 4, -12, 13), f_heads: R(-18, 13, -12, 20), f_floss: R(12, 4, 18, 12), f_up: R(12, 12, 18, 20), f_duck: R(-9.8, 12, -1.3, 20, { h: 3.2 }), f_bar: cor(-1.3, 12, 1.3, 20, { h: 2.7 }), f_str: R(1.3, 12, 9.8, 20, { h: 5 }), f_b: cor(-18, 20, 18, 22.2),
  f_mir: R(-18, 22.2, -7, 33, { h: 2.6 }), f_pit: R(-7, 22.2, 1, 30, { h: 3.6 }), f_mid: cor(1, 22.2, 3.2, 36), f_org: R(3.2, 22.2, 10.5, 30, { h: 3.8 }), f_dress: R(10.5, 22.2, 18, 30, { h: 4.2 }), f_work: R(-7, 30, 1, 36), f_stab: R(3.2, 30, 10.5, 36, { h: 3.4 }),
  f_pop: R(-18, 33, -7, 36, { h: 2.6 }), f_c: cor(-18, 36, 10.5, 38.2), f_dock: R(-4, 38.2, 2.5, 44, { h: 3.4 }), f_sit: R(-11, 38.2, -4, 44), f_straw: R(-18, 38.2, -11, 44), f_store: R(2.5, 38.2, 10.5, 41.2),
  f_ch1: R(2.5, 41.2, 18, 44, { h: 3 }), f_ch2: R(15.2, 30, 18, 41.2, { h: 3 }), f_ch3: R(10.5, 30, 15.2, 32.6, { h: 3 }), f_photo: R(10.5, 32.6, 15.2, 41.2),
};
const O = (a, b) => ({ a, b, open: true }), L = (a, b, at, o = {}) => ({ a, b, at, leaf: true, id: `${a}_${b.slice(2)}`, ...o }), G = (a, b, at, w, o = {}) => ({ a, b, at, w, ...o });
export const FU_DOORS = [
  O('f_mouth', 'f_a'), O('f_a', 'f_w1'), O('f_a', 'f_e1'), O('f_w1', 'f_b'), O('f_e1', 'f_b'), O('f_b', 'f_mid'), O('f_mid', 'f_c'), O('f_ch1', 'f_ch2'), O('f_ch2', 'f_ch3'),
  G('f_hub', 'f_a', 0, 2.4, { y: 2.4 }), G('f_hub', 'f_bar', 0, 1.5, { y: 2.2 }), G('f_bar', 'f_b', 0, 1.5, { y: 2.2 }), L('f_shop', 'f_hub', 9), L('f_wt', 'f_hub', 9), L('f_shop', 'f_w1', 8), L('f_wt', 'f_e1', 10),
  L('f_arc', 'f_w1', 9), G('f_arc', 'f_heads', -15, 1.2), L('f_heads', 'f_w1', 16), L('f_floss', 'f_e1', 8), L('f_floss', 'f_up', 15), L('f_up', 'f_e1', 17), L('f_duck', 'f_w1', 18), L('f_duck', 'f_shop', -8.4), L('f_str', 'f_e1', 15), L('f_str', 'f_wt', 7.5), G('f_str', 'f_b', 5.5, 1.4),
  G('f_mir', 'f_b', -16.6, 1.1), G('f_mir', 'f_pop', -8.4, 1.1), L('f_pit', 'f_b', -3), L('f_pit', 'f_mid', 24.4), L('f_pit', 'f_work', -5.6), L('f_work', 'f_mid', 33), L('f_work', 'f_c', -2), L('f_pop', 'f_c', -16.6),
  L('f_org', 'f_mid', 25), L('f_org', 'f_b', 8), L('f_org', 'f_dress', 26, { w: 1.4, y: 3.3 }), L('f_dress', 'f_b', 14), L('f_stab', 'f_mid', 33), G('f_stab', 'f_org', 7, 1.2), L('f_stab', 'f_c', 8),
  L('f_dock', 'f_c', -1, { w: 1.4 }), L('f_sit', 'f_c', -7.5), G('f_sit', 'f_dock', 40.4, 1.2), L('f_straw', 'f_c', -14.5), L('f_straw', 'f_sit', 41), L('f_store', 'f_c', 6), L('f_photo', 'f_c', 37.1), L('f_photo', 'f_store', 39.7), G('f_dock', 'f_ch1', 42.6, 2.2, { y: 2.3 }), G('f_photo', 'f_ch3', 12.4, 2.2, { y: 2.3 }),
];
export const funPlan = () => Object.assign(new Plan({ rooms: FU_ROOMS, doors: FU_DOORS, dz: FZ }), { key: 'fu', z0: FZ, z1: FZ + 44 });
