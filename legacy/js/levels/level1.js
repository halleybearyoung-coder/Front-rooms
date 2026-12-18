// LEVEL 1 — THE FRONT ROOM
// Couch → remote. Drawer → batteries. TV → "the time on the wall". Clock → code. Keypad → door.
import * as THREE from 'three';
import * as W from '../world.js';
import * as T from '../textures.js';

export const META = { id: 1, title: 'THE FRONT ROOM', sub: 'Level 1' };

export function build(game) {
  const b = new W.Builder();
  const r = game.rng(1);
  const hour = 1 + Math.floor(r() * 12);
  const minute = 5 * Math.floor(r() * 12);
  const code = String(hour).padStart(2, '0') + String(minute).padStart(2, '0');
  const altCode = String(hour) + String(minute).padStart(2, '0');
  const timeStr = `${hour}:${String(minute).padStart(2, '0')}`;

  const RW = 7, RD = 6, RH = 2.6;
  const shell = W.roomShell(b, { w: RW, d: RD, h: RH, wall: 'mustard', floor: 'beige', ceil: 'plaster', openings: { n: [{ at: 1.5, w: 0.96, h: 2.08 }] } });

  // vestibule behind the front door: pitch dark
  W.roomShell(b, { cx: 1.5, cz: -3.9, w: 1.3, d: 1.8, h: 2.3, wall: 'dark', floor: 'damp', openings: { s: [{ at: 0, w: 0.96, h: 2.08, casing: false }] } });

  W.at(b.add(W.rugMesh(2.8, 2.0)), -0.9, 0.006, 0.3);

  // couch (west wall, facing the TV)
  const couch = W.couch(2.2, '#5d6b45', 11);
  W.at(couch, -3.02, 0, 0.3, Math.PI / 2);
  b.add(couch); b.solid(couch);
  b.interact(couch, 'couch', {
    label: (s) => (!s.l1_remote ? 'Search the couch' : null),
    use: () => {
      game.audio.pickup();
      game.set('l1_remote', true, 'found a TV remote in the couch');
      game.ui.subtitle('Wedged deep between the cushions: <b>a TV remote</b>. The battery cover is empty.', 5);
    },
  });

  // side table + drawer + lamp
  const st = W.sideTable('oak');
  W.at(st.group, -3.05, 0, -1.35, Math.PI / 2);
  b.add(st.group); b.solid(st.group);
  const lamp = W.lamp(0xffa850, 2.6, false);
  W.at(lamp.group, -3.05, 0.62, -1.35);
  b.add(lamp.group);
  const drawerClosedZ = st.drawer.position.z;
  b.interact(st.drawer, 'drawer', {
    label: (s) => (!s.l1_batt ? 'Open the drawer' : null),
    use: () => {
      game.audio.creak(st.group.position, 0.4);
      game.audio.pickup();
      game.set('l1_batt', true, 'found batteries in the drawer');
      game.ui.subtitle('The drawer sticks, then gives. Inside: <b>two AA batteries</b>, a hair clip, and a lot of dust.', 5);
    },
  });

  // coffee table + note
  const ct = W.coffeeTable(1.1, 0.6, 0.42, 'oak');
  W.at(ct, -1.5, 0, 0.3, Math.PI / 2);
  b.add(ct); b.solid(ct);
  const note = W.notePaper();
  W.at(note, -1.45, 0.445, 0.45); note.rotation.z = 0.4;
  b.add(note);
  b.interact(note, 'note', {
    label: () => 'Read the note',
    use: () => game.ui.note(`If you're reading this, you came in through the front room too.<br><br>
      The front door doesn't want a key. It wants a <b>time</b>. Four numbers.<br><br>
      The telly knows which time. The telly always knows.<br><br>
      Don't let it watch you sleep.`, 'Someone who was here first'),
  });

  // TV (east wall, facing the couch)
  const tv = W.crtTV(true);
  W.at(tv.group, 3.05, 0, 0.3, -Math.PI / 2);
  b.add(tv.group); b.solid(tv.group);
  b.interact(tv.group, 'tv', {
    label: (s) => (s.l1_tv ? 'Watch the TV' : s.l1_remote && s.l1_batt ? 'Turn on the TV (remote)' : 'Look at the TV'),
    use: (s) => {
      if (s.l1_tv) {
        game.ui.subtitle('<i>The screen hisses:</i> WE LEFT AT THE TIME ON THE WALL.', 5);
        return;
      }
      if (!s.l1_remote) return game.ui.subtitle('An old CRT telly. No buttons on the front. The red standby light watches you.', 4);
      if (!s.l1_batt) return game.ui.subtitle('You press the remote. Nothing. It needs batteries.', 4);
      game.set('l1_tv', true, 'turned on the TV');
    },
  });

  // wall clock (south wall)
  const clock = W.wallClock();
  W.at(clock.group, 0.4, 1.85, RD / 2 - 0.03, Math.PI);
  b.add(clock.group);
  b.interact(clock.group, 'clock', {
    label: () => 'Look at the clock',
    use: (s) => game.ui.clock({
      get: () => clockTime,
      caption: s.l1_tv ? `It stopped the moment the TV came on. It hasn't moved since.` : 'The hands won\'t sit still.',
    }),
  });

  // front door + keypad
  const dr = W.door(0.92, 2.05);
  dr.pivot.position.set(1.04, 0, -RD / 2);
  b.add(dr.pivot);
  const doorCol = b.collider(1.0, 2.0, -3.08, -2.92, 'door');
  b.interact(dr.leaf, 'door', {
    label: (s) => (s.l1_open ? null : 'Try the front door'),
    use: () => {
      game.audio.thud(new THREE.Vector3(1.5, 1, -3), false);
      game.ui.subtitle('Locked. The handle doesn\'t even turn. There\'s a keypad beside it.', 3.5);
    },
  });
  const kp = W.keypad();
  W.at(kp.group, 2.3, 1.25, -RD / 2 + 0.025);
  b.add(kp.group);
  b.interact(kp.group, 'keypad', {
    label: (s) => (s.l1_open ? null : 'Use the keypad'),
    use: () => game.ui.keypad({
      title: 'FRONT DOOR',
      digits: 4,
      check: (v) => v === code || v === altCode,
      onSuccess: () => game.set('l1_open', true, 'opened the front door'),
    }),
  });

  // photos + paintings
  const fam = W.pictureFrame(0.5, 0.62, T.paintingTexture('family', 3));
  W.at(fam.group, -RW / 2 + 0.03, 1.62, 0.3, Math.PI / 2);
  b.add(fam.group);
  b.interact(fam.group, 'photo', {
    label: () => 'Look at the photo',
    use: () => game.ui.subtitle('A family photo. None of them have faces. The one on the left is wearing your jumper.', 5),
  });
  const house = W.pictureFrame(0.46, 0.58, T.paintingTexture('house', 5));
  W.at(house.group, -1.6, 1.55, -RD / 2 + 0.03);
  b.add(house.group);
  b.interact(house.group, 'house', {
    label: () => 'Look at the painting',
    use: () => game.ui.subtitle('A painting of a house at night. Both front windows are lit. You can see a TV glowing in one.', 4.5),
  });

  // fake window (east wall): nothing outside
  const win = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.15), new THREE.MeshStandardMaterial({ color: '#020306', roughness: 0.05, metalness: 0.6, emissive: '#04060a' }));
  win.add(glass);
  const wm = W.M.paint('#e6dcc0', 0.5);
  for (const [x, y, w, h] of [[0, 0.6, 1.12, 0.07], [0, -0.6, 1.2, 0.09], [-0.53, 0, 0.07, 1.25], [0.53, 0, 0.07, 1.25], [0, 0, 0.03, 1.15], [0, 0, 1.0, 0.03]]) win.add(W.at(W.box(w, h, 0.06, wm, false), x, y, 0.02));
  for (const sx of [-1, 1]) {
    const cur = W.box(0.34, 1.7, 0.06, W.M.fabric('#6b2a22', 41));
    cur.position.set(sx * 0.72, -0.05, 0.08); win.add(cur);
  }
  W.at(win, RW / 2 - 0.02, 1.45, -1.75, -Math.PI / 2);
  b.add(win);
  b.interact(win, 'window', {
    label: () => 'Look outside',
    use: () => game.ui.subtitle('There\'s nothing out there. Not darkness. <i>Nothing.</i> Your reflection is a second late.', 5),
  });

  // bookshelf
  const shelf = W.bookshelf(1.1, 1.85, 0.32, 4);
  W.at(shelf, -1.9, 0, RD / 2 - 0.17, Math.PI);
  b.add(shelf); b.solid(shelf);
  b.interact(shelf, 'shelf', {
    label: () => 'Browse the books',
    use: () => game.ui.subtitle('Every spine says the same thing: <b>THE FRONT ROOM</b>. Volume one. Volume one. Volume one.', 4.5),
  });

  // armchair (it will turn to face you)
  const chair = W.couch(1.0, '#7a5a3a', 23);
  W.at(chair, 1.9, 0, 2.15, -2.5);
  b.add(chair);
  const chairCol = b.solid(chair, 0.0);
  let chairTurned = false;
  b.interact(chair, 'chair', {
    label: () => 'Armchair',
    use: () => game.ui.subtitle(chairTurned ? 'It\'s facing you now. It wasn\'t before.' : 'An armchair. The seat is still warm.', 4),
  });

  // plant
  const pl = W.plant();
  W.at(pl, 3.0, 0, -2.55);
  b.add(pl); b.solid(pl, -0.05);

  // ceiling light
  const dome = W.ceilingDome(0xffd08a, 8.5, true);
  W.at(dome.group, 0, RH, 0.3);
  b.add(dome.group);

  const hemi = new THREE.HemisphereLight(0xffe2b0, 0x2a2010, 0.3);
  b.add(hemi);

  // scrawl that appears behind you later
  const scrawl = W.decal(T.scrawlTexture('THIS ISN\'T\nYOUR HOUSE', { seed: 3, size: 64 }), 1.6, 0.8);
  W.at(scrawl, -0.25, 1.65, -RD / 2 + 0.015);
  scrawl.visible = false;
  b.add(scrawl);

  /* ---------------- state → world ---------------- */
  let clockTime = { h: hour, m: minute, s: 0, spinning: true };
  let tvMode = 0, tvT = 0, doorAngle = 0, doorTarget = 0, drawerT = 0;
  const lights = { dome, lamp };
  let blackout = 0;

  function setTV(on) {
    tv.mat.uniforms.mode.value = on ? 1 : 0;
    tv.light.intensity = on ? 1.4 : 0;
    tv.led.emissive.set(on ? 0x22ff44 : 0xff2a10);
  }

  const level = {
    ...META,
    group: b.group,
    colliders: b.colliders,
    interactables: b.interactables,
    spawn: { x: -1.0, z: 0.3, yaw: -Math.PI / 2 },
    fog: { color: 0x0b0905, density: 0.045 },
    ambient: 'house',
    flashlight: false,
    answer: code,

    objective(s) {
      if (s.l1_open) return 'Go through the front door.';
      if (s.l1_tv) return 'The front door wants a time. Enter it on the keypad.';
      if (s.l1_remote || s.l1_batt) return 'Get the TV working.';
      return 'Find a way out of the front room.';
    },
    hint(s) {
      if (s.l1_open) return 'The door is open. Walk through it.';
      if (s.l1_tv) return `The TV said: "the time on the wall". Find the clock on the back wall near the bookshelf and type its time on the door keypad as HHMM — e.g. 7:25 → 0725.`;
      if (s.l1_remote && s.l1_batt) return 'You have a remote with batteries. Use it on the TV.';
      if (s.l1_remote) return 'Remotes need batteries. Check the drawer of the little table by the lamp.';
      if (s.l1_batt) return 'Batteries for what? Something with buttons — maybe swallowed by the couch.';
      return 'Read the note on the coffee table. Then: couches tend to eat small things.';
    },
    inventory(s) {
      const inv = [];
      if (s.l1_remote && !s.l1_tv) inv.push({ name: s.l1_batt ? 'Remote (loaded)' : 'TV remote' });
      if (s.l1_batt && !s.l1_remote && !s.l1_tv) inv.push({ name: 'AA batteries ×2' });
      return inv;
    },

    apply(s, changed, initial) {
      if (changed.has('l1_batt') && s.l1_batt) drawerT = initial ? 1 : 0.001;
      if (changed.has('l1_tv') && s.l1_tv) {
        setTV(true);
        clockTime.spinning = false;
        if (!initial) {
          tvMode = 1; tvT = 0;
          game.audio.thud(tv.group.position, false);
          game.audio.staticBurst(1.2, 0.18, tv.group.position);
          game.engine.glitch = 1;
          game.later(1.4, () => game.audio.tick(clock.group.position, 0.9));
          game.later(2.0, () => {
            game.audio.speak('we left at the time on the wall', { pitch: 0.1, rate: 0.6 });
            game.ui.subtitle('<i>A flat voice from the TV:</i> "We left at the time on the wall."', 5);
          });
        } else {
          tvMode = 2;
          tv.mat.uniforms.msg.value = W.screenText(['WE LEFT AT', 'THE TIME ON', 'THE WALL']);
          tv.mat.uniforms.msgAmt.value = 0.9;
        }
      }
      if (changed.has('l1_open') && s.l1_open) {
        doorTarget = -1.75;
        doorCol.enabled = false;
        if (!initial) {
          kp.screenMat.emissive.set(0x33ff55);
          kp.led.emissive.set(0x33ff55);
          game.audio.unlock(new THREE.Vector3(1.5, 1, -3));
          game.later(0.4, () => game.audio.creak(new THREE.Vector3(1.5, 1, -3), 1.6));
          game.ui.toast('THE DOOR IS OPEN');
        } else doorAngle = doorTarget;
      }
    },

    update(dt, t, s) {
      // clock: spins until the TV is on, then freezes on the answer
      if (clockTime.spinning) {
        const sp = 0.6 + Math.sin(t * 0.37) * 0.5 + (Math.sin(t * 2.1) > 0.8 ? 3 : 0);
        clockTime.m = (clockTime.m + dt * 60 * sp) % 60;
        clockTime.h = (clockTime.h + dt * sp) % 12;
        clock.setTime(clockTime.h, clockTime.m, (t * 60) % 60);
        if (Math.random() < dt * 2) game.audio.tick(clock.group.position, 0.05);
      } else {
        clock.setTime(hour, minute, 0);
      }
      // TV
      tv.mat.uniforms.time.value = t;
      if (tvMode === 1) {
        tvT += dt;
        if (tvT < 1.2) tv.mat.uniforms.msgAmt.value = 0;
        else if (tvT < 1.35) { tv.mat.uniforms.msg.value = W.screenText(['THIS ISN\'T', 'YOUR HOUSE'], { color: '#ff6a5a' }); tv.mat.uniforms.msgAmt.value = 1; }
        else { tv.mat.uniforms.msg.value = W.screenText(['WE LEFT AT', 'THE TIME ON', 'THE WALL']); tv.mat.uniforms.msgAmt.value = Math.min(0.9, (tvT - 1.35) * 2); if (tvT > 2) tvMode = 2; }
      }
      if (tv.mat.uniforms.mode.value) tv.light.intensity = 1.1 + Math.random() * 0.5;
      // drawer slide
      if (drawerT > 0 && drawerT < 1) { drawerT = Math.min(1, drawerT + dt * 3); }
      st.drawer.position.z = drawerClosedZ + (drawerT > 0 ? 0.24 * easeOut(drawerT) : 0);
      // door swing
      doorAngle += (doorTarget - doorAngle) * Math.min(1, dt * 1.6);
      dr.pivot.rotation.y = doorAngle;
      // lights
      blackout = Math.max(0, blackout - dt);
      const fk = W.flickerValue(t, 1.3, 0.9);
      const on = blackout > 0 ? 0 : 1;
      dome.light.intensity = dome.base * fk * on;
      dome.mat.emissiveIntensity = dome.baseE * fk * on;
      lamp.light.intensity = lamp.base * on * (blackout > 0 ? 0 : 1);
      lamp.bulbMat.emissiveIntensity = 4 * on;
      lamp.shadeMat.emissiveIntensity = 0.9 * on;
      // armchair slowly turns to face you when you aren't looking
      if (chairTurning) {
        const target = Math.atan2(game.player.pos.x - chair.position.x, game.player.pos.z - chair.position.z);
        let d = target - chair.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        chair.rotation.y += d * Math.min(1, dt * 6);
        if (Math.abs(d) < 0.02) chairTurning = false;
      }
    },

    exitCheck(p, s) { return s.l1_open && p.z < -3.6 && p.x > 0.9 && p.x < 2.1; },

    scares() {
      game.later(32, () => {
        game.audio.knock(new THREE.Vector3(1.5, 1.4, -3.6), 3);
        game.ui.subtitle('<i>[three slow knocks — from the other side of the front door]</i>', 4);
      });
      game.later(55, function tryChair() {
        if (game.isLooking(chair.position, 0.3)) return game.later(3, tryChair);
        chairTurning = true; chairTurned = true;
        game.audio.creak(chair.position, 0.7);
      });
      game.later(80, () => {
        blackout = 2.6;
        game.audio.thud(new THREE.Vector3(0, 2.6, 0), false);
        game.later(0.8, () => game.audio.whisper(new THREE.Vector3(game.player.pos.x - 1, 1.6, game.player.pos.z + 1), 1.8));
      });
      game.later(110, function tryScrawl() {
        if (game.isLooking(scrawl.position, 0.0)) return game.later(2, tryScrawl);
        scrawl.visible = true;
      });
      const flick = () => { blackout = 0.12 + Math.random() * 0.25; game.later(14 + Math.random() * 20, flick); };
      game.later(20, flick);
    },
  };
  let chairTurning = false;
  return level;
}

const easeOut = (x) => 1 - Math.pow(1 - x, 3);
