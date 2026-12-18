// LEVEL 2 — THE OTHER ROOMS
// A ring of identical front rooms in the dark. Find 3 fuses, restore power at the fuse box,
// read one digit from each of the 4 TVs, enter the code at the EXIT.
import * as THREE from 'three';
import * as W from '../world.js';
import * as T from '../textures.js';
import { shuffle } from '../rng.js';

export const META = { id: 2, title: 'THE OTHER ROOMS', sub: 'Level 2' };

const S = 7, H = 2.8;
const center = (i, j) => [(i - 1) * S, (j - 1) * S];
const EDGES = [
  [[0, 0], [1, 0]], [[1, 0], [2, 0]], [[2, 0], [2, 1]], [[2, 1], [1, 1]],
  [[1, 1], [1, 2]], [[1, 2], [0, 2]], [[0, 2], [0, 1]], [[0, 1], [0, 0]], [[2, 1], [2, 2]],
];
const sideTo = (a, b) => (b[0] > a[0] ? 'e' : b[0] < a[0] ? 'w' : b[1] > a[1] ? 's' : 'n');
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const NORMAL = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] };
const DIR = { n: [1, 0], s: [-1, 0], w: [0, -1], e: [0, 1] };

// point on a wall of room (i,j): s along the wall from its centre, `inset` into the room
function wallSpot(i, j, side, s, inset) {
  const [cx, cz] = center(i, j);
  const n = NORMAL[side], d = DIR[side];
  const wx = cx - n[0] * (S / 2), wz = cz - n[1] * (S / 2);
  return { x: wx + d[0] * s + n[0] * inset, z: wz + d[1] * s + n[1] * inset, ry: Math.atan2(n[0], n[1]) };
}

export function build(game) {
  const b = new W.Builder();
  const r = game.rng(2);
  const digits = [0, 0, 0, 0].map(() => 1 + Math.floor(r() * 9));
  const code = digits.join('');
  const fuseRooms = shuffle(r, [[1, 0], [2, 0], [0, 1], [0, 2], [1, 2], [2, 1]]).slice(0, 3);
  const tvRooms = shuffle(r, [[1, 0], [2, 0], [0, 1], [0, 2], [1, 2], [2, 1], [0, 0]]).slice(0, 4);
  const key = (i, j) => i + ',' + j;

  // openings per room
  const ops = {};
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ops[key(i, j)] = { n: [], s: [], e: [], w: [] };
  EDGES.forEach(([a, c], k) => {
    const sa = sideTo(a, c), sc = OPP[sa];
    ops[key(...a)][sa].push({ at: 0, w: 1.4, h: 2.25 });
    ops[key(...c)][sc].push({ at: 0, w: 1.4, h: 2.25, casing: false });
  });
  ops[key(2, 2)].s.push({ at: 0, w: 0.96, h: 2.08 }); // the exit door

  const rooms = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const [cx, cz] = center(i, j);
    W.roomShell(b, { cx, cz, w: S, d: S, h: H, wall: 'mustard', floor: 'damp', ceil: 'tiles', openings: ops[key(i, j)] });
    const fl = W.fluorescent(0xeff2d8, 10);
    W.at(fl.group, cx, H, cz);
    b.add(fl.group);
    rooms.push({ i, j, cx, cz, light: fl, delay: 0 });
  }
  // vestibule past the exit
  W.roomShell(b, { cx: 0 + S, cz: S + S / 2 + 0.9, w: 1.3, d: 1.8, h: 2.3, wall: 'dark', floor: 'damp', openings: { n: [{ at: 0, w: 0.96, h: 2.08, casing: false }] } });

  /* ---- furnish: every room is the same front room, give or take ---- */
  const fuses = [];
  const tvs = [];
  for (const room of rooms) {
    const { i, j } = room;
    const o = ops[key(i, j)];
    const free = ['n', 'w', 's', 'e'].filter((sd) => o[sd].length === 0);
    const couchSide = free[0] || 'n';
    const cs = wallSpot(i, j, couchSide, -2.0, 0.48);
    const couch = W.couch(2.0, (i + j) % 3 === 0 ? '#5d6b45' : '#6a5a3e', 11 + i * 3 + j);
    W.at(couch, cs.x, 0, cs.z, cs.ry);
    b.add(couch); b.solid(couch);
    const ts = wallSpot(i, j, couchSide, -2.0, 1.55);
    const table = W.coffeeTable(1.0, 0.55, 0.42, 'oak');
    W.at(table, ts.x, 0, ts.z, cs.ry);
    b.add(table); b.solid(table);
    const opp = OPP[couchSide];
    const as = wallSpot(i, j, opp, 2.5, 0.65);
    const arm = W.couch(0.95, '#7a5a3a', 23 + i);
    W.at(arm, as.x, 0, as.z, as.ry + 0.5);
    b.add(arm); b.solid(arm, -0.02);
    const rs = wallSpot(i, j, couchSide, -2.0, 1.5);
    W.at(b.add(W.rugMesh(2.4, 1.6)), rs.x, 0.006, rs.z, cs.ry);
    room.table = ts; room.couchSide = couchSide;

    if (tvRooms.some(([a, c]) => a === i && c === j)) {
      const idx = tvRooms.findIndex(([a, c]) => a === i && c === j);
      const tsp = wallSpot(i, j, opp, -2.0, 0.3);
      const tv = W.crtTV(true);
      tv.light.visible = false;
      W.at(tv.group, tsp.x, 0, tsp.z, tsp.ry);
      b.add(tv.group); b.solid(tv.group);
      const lines = [{ t: `DIGIT ${idx + 1} OF 4`, s: 34 }, { t: String(digits[idx]), s: 120 }];
      tvs.push({ tv, idx, lines });
      b.interact(tv.group, 'tv' + idx, {
        label: (s) => (s.l2_power ? `Read TV (${idx + 1} of 4)` : 'Look at the TV'),
        use: (s) => game.ui.subtitle(s.l2_power ? `The screen reads: <b>DIGIT ${idx + 1} OF 4 — ${digits[idx]}</b>` : 'Dead. Everything here is dead until the power comes back.', 4),
      });
    }
    if (i === 0 && j === 0) {
      // the spawn room's TV lies to you
      const tsp = wallSpot(0, 0, 'n', 2.1, 0.3);
      if (!tvRooms.some(([a, c]) => a === 0 && c === 0)) {
        const tv = W.crtTV(true);
        tv.light.visible = false;
        W.at(tv.group, tsp.x, 0, tsp.z, tsp.ry);
        b.add(tv.group); b.solid(tv.group);
        tvs.push({ tv, idx: -1, lines: [{ t: 'YOU\'RE GOING', s: 40, c: '#ff7a6a' }, { t: 'THE WRONG WAY', s: 40, c: '#ff7a6a' }] });
        b.interact(tv.group, 'tvliar', {
          label: () => 'Look at the TV',
          use: (s) => game.ui.subtitle(s.l2_power ? 'It says you\'re going the wrong way. It doesn\'t show a digit.' : 'Dead.', 3.5),
        });
      }
    }
  }

  // fuses on coffee tables
  fuseRooms.forEach(([i, j], k) => {
    const room = rooms.find((q) => q.i === i && q.j === j);
    const f = W.fuseMesh();
    f.rotation.z = Math.PI / 2; f.rotation.y = r() * Math.PI;
    W.at(f, room.table.x + (r() - 0.5) * 0.4, 0.445, room.table.z + (r() - 0.5) * 0.2);
    f.rotation.z = Math.PI / 2;
    b.add(f);
    fuses.push(f);
    b.interact(f, 'fuse' + k, {
      label: (s) => (s['l2_f' + k] ? null : 'Take the fuse'),
      use: () => {
        game.audio.pickup();
        game.set('l2_f' + k, true, `found a fuse (${countFuses(game.state) + 1}/3)`);
        game.ui.subtitle(`A glass cartridge <b>fuse</b>, still warm. (${countFuses(game.state)}/3)`, 3);
      },
    });
  });

  // fuse box, centre room north wall
  const fb = W.fuseBox();
  const fbs = wallSpot(1, 1, 'n', 0, 0.07);
  W.at(fb.group, fbs.x, 1.45, fbs.z, fbs.ry);
  b.add(fb.group);
  b.interact(fb.group, 'fusebox', {
    label: (s) => {
      if (s.l2_power) return null;
      const carried = countFuses(s) - (s.l2_in || 0);
      return carried > 0 ? `Insert fuses (${carried} in hand)` : 'Fuse box';
    },
    use: (s) => {
      const have = countFuses(s);
      if (have === (s.l2_in || 0)) {
        game.ui.subtitle(have ? `${have}/3 slots filled. It needs ${3 - have} more fuse${3 - have > 1 ? 's' : ''}.` : 'MAINS. Three empty fuse slots. Somebody took them.', 3.5);
        return;
      }
      game.audio.clack(fb.group.position);
      if (have >= 3) {
        game.set('l2_in', 3);
        game.set('l2_power', true, 'restored the power');
      } else {
        game.set('l2_in', have, `inserted fuses (${have}/3)`);
        game.ui.subtitle(`${have}/3 slots filled. It needs ${3 - have} more.`, 3);
      }
    },
  });

  // exit door + keypad + sign (south wall of room 2,2)
  const [ex, ez] = center(2, 2);
  const dr = W.door(0.92, 2.05);
  dr.pivot.position.set(ex + 0.46, 0, ez + S / 2);
  dr.pivot.rotation.y = Math.PI;
  b.add(dr.pivot);
  const doorCol = b.collider(ex - 0.5, ex + 0.5, ez + S / 2 - 0.08, ez + S / 2 + 0.08, 'door');
  b.interact(dr.leaf, 'exitdoor', {
    label: (s) => (s.l2_open ? null : 'Try the exit door'),
    use: () => { game.audio.thud(new THREE.Vector3(ex, 1, ez + S / 2), false); game.ui.subtitle('Locked tight. There\'s a keypad.', 3); },
  });
  const kp = W.keypad();
  W.at(kp.group, ex - 0.85, 1.25, ez + S / 2 - 0.025, Math.PI);
  b.add(kp.group);
  b.interact(kp.group, 'keypad2', {
    label: (s) => (s.l2_open ? null : 'Use the keypad'),
    use: (s) => {
      if (!s.l2_power) return game.ui.subtitle('The keypad is dead. No power.', 3);
      game.ui.keypad({ title: 'EXIT', digits: 4, check: (v) => v === code, onSuccess: () => game.set('l2_open', true, 'opened the exit') });
    },
  });
  const exitSign = W.sign('EXIT', 0xff2a1a);
  W.at(exitSign.group, ex, 2.42, ez + S / 2 - 0.04, Math.PI);
  b.add(exitSign.group);

  // landmark: phone in room (0,2)
  const pr = rooms.find((q) => q.i === 0 && q.j === 2);
  const phoneTable = W.sideTable('dark');
  const pts = wallSpot(0, 2, pr.couchSide, -0.55, 0.3);
  W.at(phoneTable.group, pts.x, 0, pts.z, pts.ry);
  b.add(phoneTable.group); b.solid(phoneTable.group);
  const phone = W.telephone();
  W.at(phone.group, pts.x, 0.62, pts.z, pts.ry);
  b.add(phone.group);
  let ringing = false, answered = false;
  b.interact(phone.group, 'phone', {
    label: () => (ringing ? 'Answer the phone' : 'Telephone'),
    use: () => {
      if (ringing) {
        ringing = false; answered = true;
        game.audio.click();
        game.audio.staticBurst(2.2, 0.08, phone.group.position);
        game.later(0.8, () => game.audio.speak('you left the door open', { pitch: 0.05, rate: 0.55, volume: 0.6 }));
        game.ui.subtitle('<i>Static. Then, very quietly, your own voice:</i> "you left the door open."', 6);
      } else {
        game.ui.subtitle(answered ? 'The line is dead. It was always dead.' : 'A rotary phone. The cord isn\'t plugged into anything.', 3.5);
      }
    },
  });

  // landmark: stacked chairs that appear later in room (1,0)
  const stack = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const c = W.couch(0.9, '#6a4a32', 60 + k);
    c.scale.setScalar(0.85);
    c.position.set((k % 2 ? 0.1 : -0.1), k * 0.62, 0);
    c.rotation.y = k * 0.7;
    c.rotation.z = k % 2 ? Math.PI : 0;
    if (k % 2) c.position.y += 0.75;
    stack.add(c);
  }
  const [sx, sz] = center(1, 0);
  W.at(stack, sx + 1.6, 0, sz - 1.4);
  stack.visible = false;
  b.add(stack);
  const stackCol = b.collider(sx + 1.1, sx + 2.1, sz - 1.9, sz - 0.9, 'stack');
  stackCol.enabled = false;

  // landmark plants / paintings for orientation
  const pp = W.pictureFrame(0.5, 0.62, T.paintingTexture('family', 9));
  const fs = wallSpot(0, 1, 'w', 0, 0.03);
  W.at(pp.group, fs.x, 1.6, fs.z, fs.ry); b.add(pp.group);
  const hp = W.pictureFrame(0.46, 0.58, T.paintingTexture('house', 12));
  const hs = wallSpot(2, 0, 'n', 0, 0.03);
  W.at(hp.group, hs.x, 1.6, hs.z, hs.ry); b.add(hp.group);
  const plnt = W.plant(); const ps = wallSpot(1, 2, 's', 2.6, 0.4);
  W.at(plnt, ps.x, 0, ps.z); b.add(plnt);

  const hemi = new THREE.HemisphereLight(0x8a8a70, 0x1a140a, 0.05);
  b.add(hemi);

  // scrawls
  const scr = W.decal(T.scrawlTexture('IT\'S THE SAME\nROOM', { seed: 8, size: 58 }), 1.6, 0.8);
  const scs = wallSpot(2, 1, 'e', -1.8, 0.015);
  W.at(scr, scs.x, 1.7, scs.z, scs.ry); b.add(scr);

  /* ---------------- state ---------------- */
  let power = false, powerT = 0, doorAngle = 0, doorTarget = 0, hum = null;
  rooms.forEach((rm) => { rm.delay = Math.hypot(rm.cx - 0, rm.cz - 0) / S * 0.45 + Math.random() * 0.2; rm.flick = 0; });

  const level = {
    ...META,
    group: b.group,
    colliders: b.colliders,
    interactables: b.interactables,
    spawn: { x: center(0, 0)[0] + 0.5, z: center(0, 0)[1] + 0.4, yaw: -Math.PI / 2 },
    fog: { color: 0x050403, density: 0.085 },
    ambient: 'maze',
    flashlight: true,
    answer: code,

    objective(s) {
      if (s.l2_open) return 'Go through the EXIT.';
      if (s.l2_power) return 'Each TV shows one digit. Find all four, then use the keypad by the EXIT.';
      const n = countFuses(s);
      return `The power is out. Find the fuses (${n}/3) and the fuse box.`;
    },
    hint(s) {
      if (s.l2_open) return 'The exit door is open.';
      if (s.l2_power) return 'TVs are in four different rooms; each says "DIGIT n OF 4". The EXIT is in the far corner room, past the room with the scrawl on the wall.';
      const n = countFuses(s);
      if (n >= 3) return 'You have all three fuses. The fuse box is on the wall in the middle room.';
      return 'Fuses glow faintly orange — they\'re on coffee tables. Sweep each room with your torch (F). The rooms connect in a loop.';
    },
    inventory(s) {
      const carried = countFuses(s) - (s.l2_in || 0);
      return [{ name: 'Torch [F]' }, ...(carried > 0 ? [{ name: `Fuse ×${carried}` }] : [])];
    },

    apply(s, changed, initial) {
      fuses.forEach((f, k) => { f.visible = !s['l2_f' + k]; });
      const inN = s.l2_in || 0;
      fb.fuses.forEach((f, k) => { f.visible = k < inN; });
      fb.slots.forEach((l, k) => l.emissive.set(k < inN ? 0x33ff55 : 0xff2010));
      if (changed.has('l2_power') && s.l2_power && !power) {
        power = true; powerT = initial ? 99 : 0;
        fb.lever.rotation.x = -0.6;
        if (!initial) {
          game.audio.powerOn();
          game.engine.flashScreen(0.25, 0xfff3c0);
          game.ui.toast('POWER RESTORED');
          game.later(1.5, () => game.ui.subtitle('<i>The TVs flicker on, one room at a time.</i>', 4));
        }
        hum = game.audio.humLoop(null, 0.035);
        level._hum = hum;
        exitSign.mat.emissiveIntensity = 2.2;
        exitSign.mat.color.set('#fff');
        kp.screenMat.emissive.set(0x22aa33);
        tvs.forEach(({ tv, lines }) => {
          tv.mat.uniforms.mode.value = 1;
          tv.mat.uniforms.msg.value = W.screenText(lines);
          tv.mat.uniforms.msgAmt.value = 0.95;
          tv.light.intensity = 1.0;
          tv.led.emissive.set(0x22ff44);
        });
      }
      if (changed.has('l2_open') && s.l2_open) {
        doorTarget = Math.PI + 1.75; doorCol.enabled = false;
        if (!initial) {
          kp.led.emissive.set(0x33ff55);
          game.audio.unlock(new THREE.Vector3(ex, 1, ez + S / 2));
          game.later(0.4, () => game.audio.creak(new THREE.Vector3(ex, 1, ez + S / 2), 1.6));
          game.ui.toast('THE EXIT IS OPEN');
        } else doorAngle = doorTarget - Math.PI;
      }
    },

    update(dt, t, s) {
      if (power) powerT += dt;
      for (const rm of rooms) {
        const L = rm.light;
        let k = 0;
        if (power && powerT > rm.delay) {
          const since = powerT - rm.delay;
          k = since < 0.6 ? (Math.random() < 0.5 ? 1 : 0.05) : W.flickerValue(t, rm.i * 3 + rm.j, 0.6);
          if (!L.on) { L.on = true; game.audio.clack(new THREE.Vector3(rm.cx, H, rm.cz)); }
          if (rm.flick > 0) { rm.flick -= dt; k *= Math.random() < 0.6 ? 0 : 0.3; }
        }
        L.light.intensity = L.base * k;
        L.mat.emissiveIntensity = 2.5 * k;
      }
      tvs.forEach(({ tv }) => { tv.mat.uniforms.time.value = t; });
      doorAngle += (doorTarget - Math.PI - doorAngle) * Math.min(1, dt * 1.6);
      dr.pivot.rotation.y = Math.PI + doorAngle;
      
      if (ringing && Math.floor(t * 10) % 50 === 0 && !level._rang) { level._rang = true; game.audio.phoneRing(phone.group.position); }
      if (Math.floor(t * 10) % 50 !== 0) level._rang = false;
    },

    exitCheck(p, s) { return s.l2_open && p.z > ez + S / 2 + 0.6 && Math.abs(p.x - ex) < 0.7; },

    scares() {
      game.later(40, () => {
        const rm = rooms[Math.floor(Math.random() * rooms.length)];
        game.audio.slam(new THREE.Vector3(rm.cx, 1.2, rm.cz));
        game.ui.subtitle('<i>[a door slams somewhere in the rooms — there are no doors in the rooms]</i>', 4);
      });
      game.later(55, function ring() {
        const p = game.player.pos;
        if (Math.hypot(p.x - phone.group.position.x, p.z - phone.group.position.z) > 12) return game.later(4, ring);
        ringing = true;
        game.ui.subtitle('<i>[a telephone is ringing]</i>', 3);
        game.later(35, () => { ringing = false; });
      });
      game.later(70, function stackUp() {
        const p = game.player.pos;
        const far = Math.hypot(p.x - stack.position.x, p.z - stack.position.z) > 6;
        if (!far || game.isLooking(stack.position, 0.2)) return game.later(3, stackUp);
        stack.visible = true; stackCol.enabled = true;
      });
      const whisper = () => {
        const p = game.player.pos;
        game.audio.whisper(new THREE.Vector3(p.x + (Math.random() - 0.5) * 8, 1.5, p.z + (Math.random() - 0.5) * 8), 1.6);
        game.later(35 + Math.random() * 40, whisper);
      };
      game.later(25, whisper);
      const flick = () => {
        if (power) { const p = game.player.pos; const rm = rooms.reduce((a, q) => (Math.hypot(q.cx - p.x, q.cz - p.z) < Math.hypot(a.cx - p.x, a.cz - p.z) ? q : a)); rm.flick = 1.5 + Math.random() * 2; }
        game.later(18 + Math.random() * 20, flick);
      };
      game.later(15, flick);
    },

    dispose() { if (hum) hum.stop(); },
  };
  return level;
}

function countFuses(s) { return (s.l2_f0 ? 1 : 0) + (s.l2_f1 ? 1 : 0) + (s.l2_f2 ? 1 : 0); }
