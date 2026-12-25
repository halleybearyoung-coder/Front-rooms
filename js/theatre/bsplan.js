// BEHIND THE SCENES. Down the stairs from the lime store: everything an opera house keeps underneath itself. Only the floor plan.
// A ring of corridors, the winding room under the stage in the middle of it, and the star's own dressing room at the far end.
import { Plan } from '../gfx/plan.js';

export const BZ = 70; // well behind the foyer, where nobody goes
const R = (x0, z0, x1, z1, o = {}) => ({ r: [x0, z0, x1, z1], h: 3, ...o }), cor = (...a) => R(a[0], a[1], a[2], a[3], { h: 2.7, cor: true });
export const BS_ROOMS = {
  b_foot: R(-2, 0, 2, 5), b_c1: cor(-12, 5, 12, 7.2), b_c2: cor(-14.2, 5, -12, 44), b_c3: cor(12, 5, 14.2, 40), b_c4: cor(-12, 37.8, 12, 40), b_c5: cor(-1.1, 19, 1.1, 37.8), b_c7: cor(14.2, 29, 24, 31.2), b_c8: cor(24, 18, 26.2, 44), b_c9: cor(-14.2, 44, 26.2, 46.2),
  // inside the ring
  b_band: R(-12, 7.2, -5, 19), b_trap: R(-5, 7.2, 6, 19, { h: 4.6, wood: true }), b_prompt: R(6, 7.2, 12, 13), b_cant: R(6, 13, 12, 19, { tile: true }), b_ward: R(-12, 19, -1.1, 30, { h: 3.4 }), b_wig: R(-12, 30, -1.1, 37.8), b_props: R(1.1, 19, 12, 28, { h: 3.4, wood: true }), b_paint: R(1.1, 28, 12, 37.8, { h: 3.8, wood: true }),
  // dressing rooms, down the west side
  b_d2: R(-21, 5, -14.2, 11.5, { dr: 2 }), b_d3: R(-21, 11.5, -14.2, 18, { dr: 3 }), b_d4: R(-21, 18, -14.2, 24.5, { dr: 4 }), b_d5: R(-21, 24.5, -14.2, 31, { dr: 5 }), b_d6: R(-21, 31, -14.2, 37.5, { dr: 6 }),
  // and what keeps it going, down the east
  b_keep: R(14.2, 5, 21, 11), b_laun: R(14.2, 11, 22, 20, { tile: true }), b_boil: R(14.2, 20, 22, 29, { brick: true }), b_lime: R(16, 31.2, 24, 40, { brick: true }), b_dock: R(-12, 40, 12, 44, { h: 3.6, wood: true }), b_star: R(-4, 46.2, 5, 54, { dr: 1, h: 3.4 }),
};
const O = (a, b) => ({ a, b, open: true }), L = (a, b, at, o = {}) => ({ a, b, at, leaf: true, id: `${a}_${b.slice(2)}`, ...o });
export const BS_DOORS = [
  O('b_foot', 'b_c1'), O('b_c1', 'b_c2'), O('b_c1', 'b_c3'), O('b_c2', 'b_c4'), O('b_c3', 'b_c4'), O('b_c4', 'b_c5'), O('b_c3', 'b_c7'), O('b_c7', 'b_c8'), O('b_c8', 'b_c9'), O('b_c2', 'b_c9'),
  L('b_band', 'b_c1', -8.5), L('b_band', 'b_c2', 16), L('b_trap', 'b_c1', 0.5), L('b_trap', 'b_c5', 0, { w: 1.2 }), L('b_trap', 'b_band', 12), L('b_prompt', 'b_c1', 9), L('b_prompt', 'b_trap', 10), L('b_cant', 'b_c3', 16), L('b_cant', 'b_trap', 17), L('b_ward', 'b_c2', 22), L('b_ward', 'b_c5', 27), { a: 'b_ward', b: 'b_wig', at: -9, w: 1.4 }, L('b_wig', 'b_c4', -5), L('b_props', 'b_c5', 21), L('b_props', 'b_c3', 25), L('b_paint', 'b_c5', 35), L('b_paint', 'b_props', 9.6), L('b_paint', 'b_c3', 33),
  L('b_d2', 'b_c2', 8), L('b_d3', 'b_c2', 14), L('b_d4', 'b_c2', 20), L('b_d5', 'b_c2', 28), L('b_d6', 'b_c2', 34), { a: 'b_d3', b: 'b_d4', at: -19.4, w: 0.9 }, { a: 'b_d5', b: 'b_d6', at: -16.4, w: 0.9 },
  L('b_keep', 'b_c3', 8), L('b_laun', 'b_c3', 14), L('b_laun', 'b_boil', 20), L('b_boil', 'b_c7', 18), L('b_lime', 'b_c7', 20, { locked: true }), L('b_lime', 'b_c8', 37, { locked: true, id: 'b_lime_back' }), L('b_dock', 'b_c4', -9), L('b_dock', 'b_c4', 8, { id: 'b_dock_e' }), L('b_dock', 'b_c9', 1), L('b_star', 'b_c9', 0.5, { w: 1.1, locked: true }),
];
export const bsPlan = () => Object.assign(new Plan({ rooms: BS_ROOMS, doors: BS_DOORS, dz: BZ }), { key: 'bs', z0: BZ, z1: BZ + 54 });
export const BS_NAMES = { b_band: 'BAND ROOM', b_ward: 'WARDROBE', b_cant: 'CANTEEN', b_laun: 'LAUNDRY', b_paint: 'PAINT ROOM', b_d6: 'DRESSING ROOM 6', b_dock: 'SCENE DOCK', b_boil: 'BOILER' };
