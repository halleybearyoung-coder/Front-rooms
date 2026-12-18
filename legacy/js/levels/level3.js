// LEVEL 3 — THE LAST ROOM
// Paintings hide scratched notes; one is a radio frequency. Tune the radio, hear a colour sequence,
// enter it on the door panel, walk into the light.
import * as THREE from 'three';
import * as W from '../world.js';
import * as T from '../textures.js';
import { pick } from '../rng.js';

export const META = { id: 3, title: 'THE LAST ROOM', sub: 'Level 3' };

const TONES = { red: 330, green: 392, blue: 262, yellow: 523 };
const HEX = { red: 0xff2a1a, green: 0x2aff4a, blue: 0x2a6aff, yellow: 0xffd21a };

export function build(game) {
  const b = new W.Builder();
  const r = game.rng(3);
  const freq = pick(r, [88.7, 91.3, 94.1, 97.9, 101.5, 104.3, 106.7]);
  const seq = Array.from({ length: 5 }, () => pick(r, ['red', 'green', 'blue', 'yellow']));
  const answerPainting = Math.floor(r() * 3);

  const RW = 10, RD = 14, RH = 4.2;
  const breath = { value: 0 };
  const wallMat = new THREE.MeshStandardMaterial({ map: T.wallpaper('rose', 19), roughness: 0.92 });
  wallMat.onBeforeCompile = (sh) => {
    sh.uniforms.uBreath = breath;
    sh.vertexShader = 'uniform float uBreath;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wpB = modelMatrix * vec4(position, 1.0);
      float brB = sin(uBreath * 0.8) * 0.5 + 0.5;
      float hB = smoothstep(0.2, 1.4, wpB.y) * (1.0 - smoothstep(3.4, 4.2, wpB.y));
      transformed.z -= ((sin(wpB.x * 1.1 + wpB.z * 0.9 + uBreath * 1.3) + 1.0) * 0.012 + brB * 0.035) * hB;`);
  };
  wallMat.customProgramCacheKey = () => 'breathing-wall';
  W.roomShell(b, { w: RW, d: RD, h: RH, wallMat, segs: true, floor: 'red', ceil: 'plaster', trim: '#3a2a22', openings: { n: [{ at: 0, w: 1.1, h: 2.4 }] } });

  // the light beyond the door
  const lightBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 3.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.8, 4.4), side: THREE.BackSide, fog: false }));
  lightBox.position.set(0, 1.6, -8.55);
  lightBox.visible = false;
  b.add(lightBox);
  const doorLight = new THREE.PointLight(0xfff2dd, 0, 18, 1.6);
  doorLight.position.set(0, 1.6, -7.3);
  b.add(doorLight);
  b.collider(-1.3, 1.3, -10.2, -9.9, 'end');
  b.collider(-1.5, -1.2, -10, -7, 'end');
  b.collider(1.2, 1.5, -10, -7, 'end');

  // hanging bulb that swings
  const bulbPivot = new THREE.Group(); bulbPivot.position.set(0, RH, 0.5);
  const cord = W.cyl(0.006, 0.006, 1.3, W.M.black(), 6); cord.position.y = -0.65; bulbPivot.add(cord);
  const bulbMat = W.M.glow(0xffc070, 3);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), bulbMat); bulb.position.y = -1.33; bulbPivot.add(bulb);
  const bulbLight = new THREE.PointLight(0xffb060, 4, 12, 2);
  bulbLight.position.y = -1.4; bulbLight.castShadow = true; bulbLight.shadow.mapSize.set(512, 512); bulbLight.shadow.bias = -0.003; bulbLight.shadow.radius = 3;
  bulbPivot.add(bulbLight);
  b.add(bulbPivot);

  W.at(b.add(W.rugMesh(2.8, 2.0)), -2.9, 0.006, 1);
  const couch = W.couch(2.2, '#4a3a2a', 77);
  W.at(couch, -4.52, 0, 1, Math.PI / 2); b.add(couch); b.solid(couch);
  b.interact(couch, 'couch3', { label: () => 'Search the couch', use: () => game.ui.subtitle('Nothing in the cushions. Not this time. Just warmth, like someone just got up.', 4) });
  const ct = W.coffeeTable(1.1, 0.6, 0.42, 'dark');
  W.at(ct, -3.0, 0, 1, Math.PI / 2); b.add(ct); b.solid(ct);

  const st = W.sideTable('dark');
  W.at(st.group, -4.55, 0, -0.75, Math.PI / 2); b.add(st.group); b.solid(st.group);
  const red = W.lamp(0xff3a22, 1.6, false);
  W.at(red.group, -4.55, 0.62, -0.75); b.add(red.group);

  const tv = W.crtTV(true);
  W.at(tv.group, 4.7, 0, 1, -Math.PI / 2); b.add(tv.group); b.solid(tv.group);
  tv.mat.uniforms.mode.value = 1; tv.light.intensity = 0.8;
  b.interact(tv.group, 'tv3', { label: () => 'Watch the TV', use: () => game.ui.subtitle('Static. For half a second it showed this room — from exactly where you\'re standing.', 4.5) });

  // sideboard + radio
  const sb = W.box(0.48, 0.82, 1.5, W.M.wood('dark'));
  W.at(sb, 4.74, 0.41, -3.8); b.add(sb); b.solid(sb);
  const rad = W.radio();
  W.at(rad.group, 4.68, 0.82, -3.8, -Math.PI / 2); b.add(rad.group);
  const radioPos = new THREE.Vector3(4.6, 1.0, -3.8);
  let staticH = null;

  // paintings with something scratched behind them
  const pDefs = [
    { wall: 'w', pos: [-RW / 2, 4.6], ry: Math.PI / 2, kind: 'room' },
    { wall: 'e', pos: [RW / 2, 4.3], ry: -Math.PI / 2, kind: 'family' },
    { wall: 's', pos: [-2.6, RD / 2], ry: Math.PI, kind: 'house' },
  ];
  const decoys = ['NOT HERE', 'LEAVE THE\nRADIO ON'];
  const paintings = pDefs.map((d, k) => {
    const n = [Math.sin(d.ry), Math.cos(d.ry)];
    const holder = new THREE.Group();
    holder.position.set(d.pos[0] + n[0] * 0.01, 0, d.pos[1] + n[1] * 0.01);
    holder.rotation.y = d.ry;
    const pf = W.pictureFrame(0.72, 0.92, T.paintingTexture(d.kind, 40 + k), 'dark');
    pf.group.position.set(0, 1.8, 0.03);
    holder.add(pf.group);
    const text = k === answerPainting ? `${freq.toFixed(1)}\nFM` : decoys[(k + (k > answerPainting ? -1 : 0)) % 2];
    const sc = W.decal(T.scrawlTexture(text, { seed: 70 + k, size: k === answerPainting ? 92 : 62 }), 0.8, 0.5);
    sc.position.set(0, 1.8, 0.004);
    holder.add(sc);
    b.add(holder);
    const label = text.replace('\n', ' ');
    b.interact(pf.group, 'painting' + k, {
      label: (s) => (s['l3_p' + k] ? null : 'Move the painting'),
      use: () => {
        game.set('l3_p' + k, true, k === answerPainting ? `found "${label}" behind a painting` : null);
        game.later(0.9, () => game.ui.subtitle(`Scratched into the wallpaper behind it: <b>"${label}"</b>`, 5));
      },
    });
    b.interact(sc, 'scrawl' + k, { label: (s) => (s['l3_p' + k] ? 'Read the scratches' : null), use: () => game.ui.subtitle(`Scratched into the wallpaper: <b>"${label}"</b>`, 4) });
    return { pf, holder, t: 0, falling: false, k };
  });

  b.interact(rad.group, 'radio', {
    label: (s) => (s.l3_radio ? 'Listen to the radio again' : 'Tune the radio'),
    use: () => game.ui.radio({
      target: freq,
      onOpen: () => { staticH = game.audio.staticLoop(radioPos, 0.0); },
      onSignal: (sig) => { if (staticH) staticH.set(0.22 * (1 - sig) + 0.02); rad.dialMat.emissiveIntensity = 1.2 + sig * 3; },
      onTuned: () => { broadcast(); },
      onClose: () => { if (staticH) staticH.stop(); staticH = null; rad.dialMat.emissiveIntensity = 1.2; },
    }),
  });

  let broadcasting = false;
  function broadcast() {
    if (broadcasting) return;
    broadcasting = true;
    game.ui.radioText('"…this is the front room. The door remembers colours…"');
    game.ui.subtitle('<i>The radio, through the static:</i> "…this is the front room. The door remembers colours…"', 4);
    game.audio.speak('this is the front room. the door remembers colours.', { pitch: 0.1, rate: 0.62 });
    seq.forEach((c, i) => {
      game.later(3.6 + i * 1.3, () => {
        game.audio.tone(TONES[c], 0.8, 0.22, radioPos);
        game.audio.speak(c, { pitch: 0.1, rate: 0.6 });
        game.ui.radioText(seq.slice(0, i + 1).map((x) => x.toUpperCase()).join(' · '));
        game.ui.subtitle(`<b style="color:#${HEX[c].toString(16).padStart(6, '0')}">${c.toUpperCase()}</b>`, 1.2);
        rad.dialMat.emissive.set(HEX[c]);
      });
    });
    game.later(3.6 + seq.length * 1.3 + 0.8, () => {
      rad.dialMat.emissive.set(0xffa64a);
      game.ui.radioText(seq.map((x) => x.toUpperCase()).join(' · ') + '   …again?');
      broadcasting = false;
      game.set('l3_radio', true, 'heard the broadcast');
    });
  }

  // door + colour panel
  const dr = W.door(1.04, 2.35);
  dr.pivot.position.set(-0.52, 0, -RD / 2);
  b.add(dr.pivot);
  const doorCol = b.collider(-0.6, 0.6, -7.08, -6.92, 'door');
  b.interact(dr.leaf, 'door3', {
    label: (s) => (s.l3_open ? null : 'Try the door'),
    use: () => { game.audio.thud(new THREE.Vector3(0, 1, -7), false); game.ui.subtitle('It won\'t move. Light leaks under it — too much light. Beside it: four coloured buttons.', 4); },
  });
  const panel = W.colorPanel();
  W.at(panel.group, 1.05, 1.35, -RD / 2 + 0.02); b.add(panel.group);
  const panelPos = new THREE.Vector3(1.05, 1.35, -6.9);
  let input = [];
  const glowB = { red: 0, green: 0, blue: 0, yellow: 0 };
  for (const c of Object.keys(panel.buttons)) {
    b.interact(panel.buttons[c].mesh, 'btn_' + c, {
      label: (s) => (s.l3_open ? null : `Press ${c.toUpperCase()}`),
      use: () => press(c),
    });
  }
  function press(c) {
    glowB[c] = 1;
    game.audio.tone(TONES[c], 0.35, 0.16, panelPos);
    input.push(c);
    const i = input.length - 1;
    if (input[i] !== seq[i]) {
      input = [];
      game.later(0.35, () => { game.audio.error(); game.engine.glitch = 0.7; dim = 1.2; });
      game.ui.subtitle('The panel buzzes. The bulb dips. Start again.', 2.5);
      return;
    }
    if (input.length === seq.length) {
      input = [];
      game.set('l3_open', true, 'opened the last door');
    }
  }

  // clock running backwards
  const clock = W.wallClock();
  W.at(clock.group, RW / 2 - 0.03, 2.3, -1.2, -Math.PI / 2); b.add(clock.group);
  let back = 3 * 3600 + 33 * 60;
  b.interact(clock.group, 'clock3', {
    label: () => 'Look at the clock',
    use: () => game.ui.clock({ get: () => ({ h: (back / 3600) % 12, m: (back / 60) % 60, s: back % 60 }), caption: 'It\'s running backwards. Steadily. Like it\'s counting down to when you arrived.' }),
  });

  // creeping armchair
  const chair = W.couch(1.0, '#7a5a3a', 23);
  W.at(chair, 2.8, 0, 5.0, -2.4); b.add(chair);
  const chairCol = b.collider(0, 0, 0, 0, 'chair');
  const syncChair = () => { chairCol.minX = chair.position.x - 0.48; chairCol.maxX = chair.position.x + 0.48; chairCol.minZ = chair.position.z - 0.48; chairCol.maxZ = chair.position.z + 0.48; };
  syncChair();
  let chairSteps = 0, nextCreep = 25;
  b.interact(chair, 'chair3', { label: () => 'Armchair', use: () => game.ui.subtitle(chairSteps ? 'It keeps getting closer. You never see it move.' : 'The same armchair. It followed you.', 4) });

  const shelf = W.bookshelf(1.1, 2.2, 0.32, 9);
  W.at(shelf, -RW / 2 + 0.17, 0, -4.5, Math.PI / 2); b.add(shelf); b.solid(shelf);
  b.interact(shelf, 'shelf3', { label: () => 'Browse the books', use: () => game.ui.subtitle('THE FRONT ROOM, volume one. Every copy has a bookmark on the last page.', 4) });
  const pl = W.plant(); W.at(pl, -4.4, 0, -6.3); b.add(pl); b.solid(pl, -0.05);

  const late = W.decal(T.scrawlTexture('YOU ALWAYS\nCOME BACK', { seed: 99, size: 70 }), 2.2, 1.1);
  W.at(late, 1.6, 2.4, RD / 2 - 0.02, Math.PI); late.visible = false; b.add(late);

  b.add(new THREE.HemisphereLight(0x6a5040, 0x100806, 0.06));

  /* ---------------- state ---------------- */
  let doorAngle = 0, doorTarget = 0, dim = 0, tvMsgT = 0;
  const youCame = W.screenText(['YOU CAME', 'BACK'], { color: '#ff7a6a' });

  const level = {
    ...META,
    group: b.group,
    colliders: b.colliders,
    interactables: b.interactables,
    spawn: { x: 0, z: 5.6, yaw: 0 },
    fog: { color: 0x0a0504, density: 0.07 },
    ambient: 'last',
    flashlight: true,
    answer: `${freq} / ${seq.join(',')}`,

    objective(s) {
      if (s.l3_open) return 'Walk into the light.';
      if (s.l3_radio) return 'Press the door\'s colour buttons in the order the radio said.';
      if ([0, 1, 2].some((k) => s['l3_p' + k] && k === answerPainting)) return `Tune the radio to ${freq.toFixed(1)}.`;
      return 'The radio is waiting for something. So is the door.';
    },
    hint(s) {
      if (s.l3_open) return 'The door is open. Go.';
      if (s.l3_radio) return `The radio said: ${seq.map((c) => c.toUpperCase()).join(', ')}. Press the buttons beside the door in that order.`;
      if (s['l3_p' + answerPainting]) return `Use the radio on the sideboard and tune it to ${freq.toFixed(1)} FM (scroll, arrow keys or drag). Hold it there.`;
      return 'Those paintings hang a little crooked. Something might be behind them.';
    },
    inventory() { return [{ name: 'Torch [F]' }]; },

    apply(s, changed, initial) {
      paintings.forEach((p) => {
        if (s['l3_p' + p.k] && !p.falling) {
          p.falling = true; p.t = initial ? 1 : 0;
          if (!initial) game.later(0.35, () => game.audio.thud(p.holder.position.clone().setY(0.3), false));
        }
      });
      if (changed.has('l3_open') && s.l3_open) {
        doorTarget = -1.65; doorCol.enabled = false; lightBox.visible = true;
        for (const c of Object.keys(glowB)) glowB[c] = 1;
        if (!initial) {
          game.audio.unlock(new THREE.Vector3(0, 1, -7));
          game.later(0.3, () => game.audio.creak(new THREE.Vector3(0, 1, -7), 2.2));
          game.engine.flashScreen(0.6, 0xfff6e0);
          game.ui.toast('THE LAST DOOR IS OPEN');
        } else doorAngle = doorTarget;
      }
    },

    update(dt, t, s) {
      breath.value = t;
      bulbPivot.rotation.z = Math.sin(t * 0.9) * 0.12;
      bulbPivot.rotation.x = Math.sin(t * 0.63 + 1) * 0.07;
      dim = Math.max(0, dim - dt);
      const fk = W.flickerValue(t, 7.7, 1.0) * (dim > 0 ? 0.08 : 1);
      bulbLight.intensity = 4 * fk;
      bulbMat.emissiveIntensity = 3 * fk;
      red.light.intensity = red.base * (0.85 + Math.sin(t * 3.1) * 0.1) * (dim > 0 ? 0.1 : 1);
      tv.mat.uniforms.time.value = t;
      tvMsgT -= dt;
      if (tvMsgT < -9 && Math.random() < dt * 0.3) tvMsgT = 0.25;
      tv.mat.uniforms.msg.value = youCame;
      tv.mat.uniforms.msgAmt.value = tvMsgT > 0 ? 1 : 0;
      tv.light.intensity = 0.6 + Math.random() * 0.4;
      // clock ticks backwards
      const before = Math.floor(back);
      back -= dt;
      if (Math.floor(back) !== before) game.audio.tick(clock.group.position, 0.18);
      clock.setTime((back / 3600) % 12, (back / 60) % 60, back % 60);
      // paintings slide down the wall
      paintings.forEach((p) => {
        if (!p.falling) return;
        p.t = Math.min(1, p.t + dt * 2.2);
        const e = p.t * p.t;
        p.pf.group.position.y = 1.8 - e * 1.32;
        p.pf.group.position.z = 0.03 + e * 0.16;
        p.pf.group.rotation.x = -e * 0.22;
      });
      // panel glow
      for (const c of Object.keys(glowB)) {
        if (!s.l3_open) glowB[c] = Math.max(0, glowB[c] - dt * 2.5);
        panel.buttons[c].mat.emissiveIntensity = 0.25 + glowB[c] * 3.5;
      }
      doorAngle += (doorTarget - doorAngle) * Math.min(1, dt * 1.2);
      dr.pivot.rotation.y = doorAngle;
      doorLight.intensity = s.l3_open ? 12 * Math.min(1, Math.abs(doorAngle) / 1.2) : 0;
      // creeping chair
      if (t > nextCreep && chairSteps < 7) {
        const p = game.player.pos;
        const dx = p.x - chair.position.x, dz = p.z - chair.position.z, d = Math.hypot(dx, dz);
        if (d > 3.4 && !game.isLooking(chair.position, 0.05)) {
          const step = Math.min(0.7, d - 3);
          chair.position.x = Math.max(-3.8, Math.min(3.8, chair.position.x + (dx / d) * step));
          chair.position.z = Math.max(-5.5, Math.min(6.2, chair.position.z + (dz / d) * step));
          chair.rotation.y = Math.atan2(dx, dz);
          syncChair();
          chairSteps++;
          if (Math.random() < 0.4) game.audio.creak(chair.position, 0.35);
        }
        nextCreep = t + 7 + Math.random() * 7;
      }
    },

    exitCheck(p, s) { return s.l3_open && p.z < -7.5 && Math.abs(p.x) < 0.7; },

    scares() {
      game.later(18, () => { game.audio.staticBurst(1.4, 0.12, radioPos); game.audio.whisper(radioPos, 1.4); game.ui.subtitle('<i>[the radio crackles on by itself, then off]</i>', 3); });
      game.later(45, function scrawlLate() {
        if (game.isLooking(late.position, 0.0)) return game.later(2, scrawlLate);
        late.visible = true;
      });
      game.later(75, () => { dim = 3; game.audio.knock(new THREE.Vector3(0, 3.8, 0), 4); game.ui.subtitle('<i>[knocking — from the ceiling]</i>', 3.5); });
      const whisper = () => { const p = game.player.pos; game.audio.whisper(new THREE.Vector3(p.x - Math.sin(game.player.yaw) * -2, 1.6, p.z - Math.cos(game.player.yaw) * -2), 1.6); game.later(40 + Math.random() * 40, whisper); };
      game.later(60, whisper);
    },

    dispose() { if (staticH) staticH.stop(); },
  };
  return level;
}
