// THE STREET. It goes nowhere at both ends, and every house in it is the same house. This is only the floor plan.
// West is x < 0. Houses are joined together; brick passages go through between them to the lanes at the back.
import { Plan } from '../gfx/plan.js';

export const SZ = -280, HX = 14.8, YX = 20.8, LX = 23;
const R = (x0, z0, x1, z1, o = {}) => ({ r: [x0, z0, x1, z1], h: 2.7, ...o }), out = (x0, z0, x1, z1, o = {}) => R(x0, z0, x1, z1, { h: 2.1, out: true, step: 'stone', ...o }), arch = (...a) => out(a[0], a[1], a[2], a[3], { h: 2.4, tunnel: true });
export const ST_ROOMS = {
  x_st: out(-5, 0, 5, 60, { h: 6.4, street: true }), x_lw: out(-LX, 0, -YX, 60, { lane: true }), x_le: out(YX, 0, LX, 60, { lane: true }),
  x_g1: arch(-HX, 22, -5, 23.6), x_p1: out(-YX, 22, -HX, 23.6), x_g2: arch(-HX, 44, -5, 45.6), x_p2: out(-YX, 44, -HX, 45.6), x_g3: arch(5, 14, HX, 15.6), x_p3: out(HX, 14, YX, 15.6), x_g4: arch(5, 38, HX, 39.6), x_p4: out(HX, 38, YX, 39.6),
  // the one you come out of
  x_ah: R(-HX, 0, -5, 2.2, { hall: true }), x_al: R(-HX, 2.2, -5, 9.4, { h: 2.9 }), x_ay: out(-YX, 0, -HX, 9.4, { yard: true }),
  // three that have the television on
  x_bh: R(5, 15.6, HX, 17.8, { hall: true }), x_bl: R(5, 17.8, 10.4, 26), x_bd: R(10.4, 17.8, HX, 26), x_bk: R(HX, 15.6, 19, 20.4, { tile: true }), x_by: out(HX, 20.4, YX, 26, { yard: true }),
  x_ch: R(-HX, 23.6, -5, 25.8, { hall: true }), x_cl: R(-10.4, 25.8, -5, 34), x_cd: R(-HX, 25.8, -10.4, 34), x_ck: R(-19, 29.2, -HX, 34, { tile: true }), x_cy: out(-YX, 23.6, -HX, 29.2, { yard: true }),
  x_dh: R(5, 39.6, HX, 41.8, { hall: true }), x_dl: R(5, 41.8, HX, 52), x_dk: R(HX, 39.6, 19, 44.4, { tile: true }), x_dy: out(HX, 44.4, YX, 52, { yard: true }),
};
const O = (a, b) => ({ a, b, open: true }), L = (a, b, at, id, o = {}) => ({ a, b, at, leaf: true, id: 'x_' + id, ...o });
export const ST_DOORS = [
  O('x_g1', 'x_st'), O('x_g1', 'x_p1'), O('x_p1', 'x_lw'), O('x_g2', 'x_st'), O('x_g2', 'x_p2'), O('x_p2', 'x_lw'), O('x_g3', 'x_st'), O('x_g3', 'x_p3'), O('x_p3', 'x_le'), O('x_g4', 'x_st'), O('x_g4', 'x_p4'), O('x_p4', 'x_le'),
  L('x_ah', 'x_st', 1.1, 'af'), L('x_al', 'x_ah', -7, 'al'), L('x_ah', 'x_ay', 1.1, 'ab'), L('x_ay', 'x_lw', 7, 'ag', { y: 1.85, gate: true }),
  L('x_bh', 'x_st', 16.7, 'bf'), L('x_bl', 'x_bh', 8.4, 'bl'), { a: 'x_bl', b: 'x_bd', at: 23.6, w: 1.5 }, L('x_bd', 'x_bh', 12.8, 'bd'), L('x_bk', 'x_bh', 16.7, 'bk'), L('x_bk', 'x_by', 17.4, 'by'), L('x_by', 'x_le', 23.4, 'bg', { y: 1.85, gate: true }),
  L('x_ch', 'x_st', 24.7, 'cf', { locked: true }), L('x_ch', 'x_cl', -8.6, 'cl'), { a: 'x_cl', b: 'x_cd', at: 28.4, w: 1.5 }, L('x_cd', 'x_ck', 31.6, 'ck'), L('x_ck', 'x_cy', -16.6, 'cy'), L('x_cy', 'x_lw', 26.4, 'cg', { y: 1.85, gate: true }),
  L('x_dh', 'x_st', 40.7, 'df'), L('x_dh', 'x_dl', 13.2, 'dl'), L('x_dh', 'x_dk', 40.7, 'dk'), L('x_dk', 'x_dy', 17.2, 'dy'), L('x_dy', 'x_le', 48, 'dg', { y: 1.85, gate: true }),
  { a: 'x_st', side: 'w', at: 51.1, w: 1.0, y: 2.08, leaf: true, id: 'x_home', locked: true },
];
export const stPlan = () => Object.assign(new Plan({ rooms: ST_ROOMS, doors: ST_DOORS, dz: SZ }), { key: 'st', z0: SZ, z1: SZ + 60 });
