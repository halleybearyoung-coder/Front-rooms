// THIRD CLASS. Behind the luggage door of the baggage car, where there ought to be nothing but snow going past: more carriages. They are
// joined side by side, and at the ends, and in the middle. Trains don't have corners. This is only the floor plan.
import { Plan } from '../gfx/plan.js';

export const TZ = 80;
const R = (x0, z0, x1, z1, o = {}) => ({ r: [x0, z0, x1, z1], h: 2.6, ...o }), cor = (...a) => R(a[0], a[1], a[2], a[3], { h: 2.45, cor: true });
const rooms = {
  t_vest: R(-1.6, 0, 1.6, 4), t_n: cor(-16, 4, 16, 5.6), t_m: cor(-16, 22, 16, 23.6), t_s: cor(-16, 44, 16, 45.6),
  t_a1: cor(-12.6, 5.6, -11, 22), t_a2: cor(-12.6, 23.6, -11, 44), t_b1: cor(-4, 5.6, -2.4, 22), t_b2: cor(-4, 23.6, -2.4, 44), t_c1: cor(5, 5.6, 6.6, 22), t_c2: cor(5, 23.6, 6.6, 44),
  t_kit: R(-11, 5.6, -4, 14, { tile: true }), t_dorm: R(-11, 14, -4, 22), t_mail: R(-11, 23.6, -4, 34, { wood: true }), t_lost: R(-11, 34, -4, 44, { wood: true }),
  t_smoke: R(-2.4, 5.6, 5, 15), t_o1: R(-2.4, 15, 5, 22), t_o2: R(-2.4, 23.6, 5, 34), t_child: R(-2.4, 34, 5, 44),
  t_amb: R(6.6, 5.6, 16, 13, { tile: true }), t_chap: R(6.6, 13, 16, 22, { h: 3.2 }), t_horse: R(6.6, 23.6, 16, 33, { wood: true, h: 3 }), t_lug: R(6.6, 33, 16, 44, { wood: true, h: 3 }), t_van: R(-4, 45.6, 6, 52, { wood: true }),
};
export const COMPS = []; const O = (a, b) => ({ a, b, open: true }), L = (a, b, at, o = {}) => ({ a, b, at, leaf: true, id: `${a}_${b.slice(2)}`, ...o }), doors = [
  O('t_vest', 't_n'), ...['a', 'b', 'c'].flatMap((k) => [O('t_n', `t_${k}1`), O(`t_${k}1`, 't_m'), O('t_m', `t_${k}2`), O(`t_${k}2`, 't_s')]),
  L('t_kit', 't_n', -7.5), L('t_kit', 't_a1', 10), L('t_kit', 't_b1', 12), L('t_dorm', 't_a1', 18), L('t_dorm', 't_b1', 20.4), { a: 't_kit', b: 't_dorm', at: -9.6, w: 0.9 }, L('t_mail', 't_b2', 28, { locked: true }), L('t_lost', 't_a2', 41), L('t_lost', 't_b2', 37), L('t_lost', 't_s', -8),
  L('t_smoke', 't_b1', 9), L('t_smoke', 't_c1', 12), { a: 't_smoke', b: 't_o1', at: 1.3, w: 1.3 }, L('t_o1', 't_m', 1.3), L('t_o1', 't_c1', 20), L('t_o2', 't_m', 1.3), L('t_o2', 't_c2', 30), { a: 't_o2', b: 't_child', at: 1.3, w: 1.3 }, L('t_child', 't_b2', 41), L('t_child', 't_s', 3),
  L('t_amb', 't_c1', 9), L('t_amb', 't_n', 13), L('t_chap', 't_c1', 17), L('t_chap', 't_m', 11), L('t_horse', 't_c2', 27), L('t_horse', 't_m', 13.4), L('t_lug', 't_c2', 36), L('t_lug', 't_s', 14.6), { a: 't_horse', b: 't_lug', at: 14.6, w: 1.2 }, L('t_van', 't_s', 1),
];
for (let i = 0; i < 9; i++) { const n = i < 4, a = n ? 5.6 + i * 4.1 : 23.6 + (i - 4) * 4.08, b = n ? a + 4.1 : a + 4.08, id = `t_k${i + 1}`; rooms[id] = R(-15.8, +a.toFixed(2), -12.6, +b.toFixed(2), { comp: i + 1 }); doors.push(L(id, n ? 't_a1' : 't_a2', +((a + b) / 2).toFixed(2), { w: 0.86, glass: true })); COMPS.push(id); }
export const TR_ROOMS = rooms, TR_DOORS = doors;
export const trPlan = () => Object.assign(new Plan({ rooms: TR_ROOMS, doors: TR_DOORS, dz: TZ }), { key: 'tr', z0: TZ, z1: TZ + 52 });
