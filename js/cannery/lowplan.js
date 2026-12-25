// THE LOWER WORKS. Under the quay, under the cannery: brick tunnels that somebody dug by hand, a boiler, and everything the tide has a
// claim on. Two of the tunnels are never dry at the same time. This is only the floor plan.
import { Plan } from '../gfx/plan.js';

export const LZ = 80;
const R = (x0, z0, x1, z1, o = {}) => ({ r: [x0, z0, x1, z1], h: 2.8, ...o }), cor = (...a) => R(a[0], a[1], a[2], a[3], { h: 2.7, cor: true });
export const LO_ROOMS = {
  l_lift: R(-2, 0, 2, 4, { h: 7 }), l_clk: R(6, 0, 12, 4), l_lamp: R(-12, 0, -6, 4),
  l_t1: cor(-18, 4, 18, 6.2), l_w1: cor(-10, 6.2, -7.8, 18), l_e1: cor(4, 6.2, 6.2, 18), l_t2: cor(-18, 18, 18, 20.2), l_mid: cor(-1, 20.2, 1.2, 36), l_t3: cor(-8, 36, 13, 38.2), l_wet: cor(-18, 20.2, -15.8, 36), l_et: cor(15.8, 20.2, 18, 36),
  l_off: R(-18, 6.2, -10, 12), l_mess: R(-18, 12, -10, 18), l_boil: R(-7.8, 6.2, 4, 18, { h: 4.8 }), l_tin: R(6.2, 6.2, 18, 12), l_salt: R(6.2, 12, 18, 18, { h: 3.4 }),
  l_bunk: R(-15.8, 20.2, -8, 27), l_net: R(-15.8, 27, -8, 36, { h: 3.2 }), l_slu: R(-8, 20.2, -1, 28, { h: 3.2 }), l_dock: R(-8, 28, -1, 36, { h: 3.2 }), l_ice: R(1.2, 20.2, 8, 28), l_coat: R(1.2, 28, 8, 36), l_gut: R(8, 20.2, 15.8, 28), l_rope: R(8, 28, 15.8, 36),
  l_smoke: R(-18, 36, -8, 47, { h: 3.4 }), l_ash: R(-8, 38.2, -5, 47), l_sons: R(-5, 38.2, 5, 47), l_pump: R(5, 38.2, 13, 47, { h: 3.4 }), l_coal: R(13, 36, 18, 47, { h: 3.4 }),
};
const O = (a, b) => ({ a, b, open: true }), L = (a, b, at, o = {}) => ({ a, b, at, leaf: true, id: `${a}_${b.slice(2)}`, ...o }), G = (a, b, at, w) => ({ a, b, at, w });
export const LO_DOORS = [
  O('l_lift', 'l_t1'), O('l_t1', 'l_w1'), O('l_t1', 'l_e1'), O('l_w1', 'l_t2'), O('l_e1', 'l_t2'), O('l_t2', 'l_mid'), O('l_mid', 'l_t3'),
  L('l_clk', 'l_t1', 9), L('l_lamp', 'l_t1', -9), L('l_off', 'l_t1', -14), L('l_off', 'l_w1', 9), L('l_mess', 'l_w1', 15), L('l_mess', 'l_t2', -15), G('l_off', 'l_mess', -12, 0.95),
  G('l_boil', 'l_t1', -4.6, 2), G('l_boil', 'l_t2', 0.1, 2), L('l_boil', 'l_w1', 14), L('l_boil', 'l_e1', 10), L('l_tin', 'l_e1', 9), L('l_tin', 'l_t1', 14), L('l_salt', 'l_e1', 15), L('l_salt', 'l_t2', 12), G('l_tin', 'l_salt', 16, 1.2),
  L('l_wet', 'l_t2', -16.9, { glass: true, w: 1.1 }), L('l_et', 'l_t2', 16.9, { glass: true, w: 1.1, locked: true }), L('l_wet', 'l_smoke', -16.9, { glass: true, w: 1.1 }), L('l_et', 'l_coal', 16.9, { glass: true, w: 1.1, locked: true }),
  L('l_bunk', 'l_t2', -12), G('l_bunk', 'l_net', -14.4, 1), L('l_net', 'l_dock', 28.65), L('l_slu', 'l_t2', -5), L('l_slu', 'l_mid', 25), G('l_slu', 'l_dock', -6.5, 1.2), L('l_dock', 'l_mid', 33),
  L('l_ice', 'l_mid', 24), L('l_ice', 'l_t2', 5), L('l_coat', 'l_mid', 31), G('l_ice', 'l_coat', 6.8, 1.1), L('l_gut', 'l_t2', 12), G('l_ice', 'l_gut', 25, 1.2), G('l_gut', 'l_rope', 10, 1.2), L('l_coat', 'l_rope', 33), L('l_rope', 'l_t3', 10), L('l_coat', 'l_t3', 4),
  L('l_sons', 'l_t3', -2.6), L('l_smoke', 'l_t3', 37.1, { locked: true }), G('l_smoke', 'l_ash', 43, 0.95), L('l_coal', 'l_t3', 37.1, { locked: true, w: 1.7, gate: true }), G('l_coal', 'l_pump', 43, 1.4),
];
export const lowPlan = () => Object.assign(new Plan({ rooms: LO_ROOMS, doors: LO_DOORS, dz: LZ }), { key: 'lo', z0: LZ, z1: LZ + 47 });
