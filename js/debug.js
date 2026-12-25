// Loaded only with ?debug. Helpers for looking at the game and playing it from the console.
export function installDebug({ director, player, gfx, ui, game, stages, start, get }) {
  import("./fit.js").then((f) => { window.fit = (e) => f.fitLevel(stages[game.levelNo].scene, e); window.flicker = (a) => f.flicker(stages[game.levelNo].scene, a); window.fitModel = f.fitModel; });
  const W = window, rest = (ms) => new Promise((r) => setTimeout(r, ms));
  W.dbg = { get level() { return get().level; }, get W() { return get().W; }, player, director, gfx, audio: game.audio, stages };
  W.start = async (no = 1, seed = 12345) => { director.active = false; director.handback = 0; await start(seed, false, no); W.__hold = true; await W.__advance(0.3); return [game.mode, game.levelNo]; };
  // errors, level by level: go(n) starts level n and waits for it; report() lists loose pieces by the line that made them
  W.__errs = []; addEventListener('error', (e) => W.__errs.push('E ' + e.message)); addEventListener('unhandledrejection', (e) => W.__errs.push('R ' + ((e.reason && e.reason.stack) || e.reason))); { const c = console.error; console.error = (...a) => { W.__errs.push('C ' + a.map((x) => (x && x.stack) || x).join(' ').slice(0, 700)); c(...a); }; }
  W.go = async (no, seed = 5) => { const el = document.getElementById('loading'); if (el) el.style.transition = 'none'; let done = false; W.start(no, seed).then(() => { done = true; }).catch((e) => { W.__errs.push('start ' + e.stack); done = true; }); for (let i = 0; i < 120 && !done; i++) await rest(300); await rest(400); return [game.mode, game.levelNo, done]; };
  W.report = (e, min = 0.03) => { const f = W.fit(e), g = new Map(), sh = (s) => s.split(' < ').map((x) => x.replace(/js\/([\w/]+)\/(\w+)\.js/g, '$2')).filter((x) => !/^world|main|zones/.test(x)).join('<').replace(/dyn (\w+)Geometry/g, '$1'); for (const l of f.loose) { if (!(Math.max(...l.size) > min) || l.gap[0] < 18 || /Lathe M<G<G|Extrude M<G<G<G/.test(sh(l.src))) continue; const s = l.src.split(' | ').map(sh)[0], q = g.get(s) || { n: 0, ex: [] }; q.n++; if (q.ex.length < 2) q.ex.push(l.at.join(',') + '[' + l.size.join('x') + ']' + (l.n > 1 ? '*' + l.n : '') + ' gap ' + l.gap.join(',')); g.set(s, q); } return f.pieces + ' pieces\n' + [...g].map(([s, q]) => q.n + 'x ' + s + ' @' + q.ex.join(' ; ')).join('\n'); };
  // a free camera, and the player's own eyes
  W.shot = async (p, l, fov = 62, secs = 0.3) => { const d = director; d.active = true; d.skippable = false; d.tasks = []; d.pos.set(...p); d.look.set(...l); d.fov = fov; d.roll = 0; ui.hud(false); await W.__advance(secs); };
  W.view = async (x, z, yaw, pitch = -0.05, secs = 0.5) => { const d = director; d.active = false; d.handback = 0; d.focus = null; gfx.camera.fov = 72; gfx.camera.updateProjectionMatrix(); player.enabled = true; player.pos.set(x, player.pos.y, z); player.setView(yaw, pitch); player.torch.yaw = yaw; player.torch.pitch = pitch; ui.hud(true); await W.__advance(secs); };
  W.keyp = (code) => dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
  W.look = (x, y, z) => { const p = gfx.camera.position, dx = x - p.x, dy = y - p.y, dz = z - p.z; player.setView(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))); };
  W.goto = async (x, z, tx, ty, tz) => { player.pos.set(x, player.pos.y, z); await W.__advance(0.15); W.look(tx, ty, tz); await W.__advance(0.3); W.look(tx, ty, tz); await W.__advance(0.25); const h = get().level.hover; return h && h.lab; };
  W.use = (id) => get().level.hits.find((h) => h.userData.inter.id === id).userData.inter.use();
  W.settle = async () => { await W.__advance(0.4); for (let n = 0; n < 60 && (director.active || get().level.inspecting || director.handback > 0); n++) { const I = get().level.inspecting; if (I && I.t > 0.5) W.keyp('KeyE'); if (director.active) director.skip(); await W.__advance(0.6, 1 / 15); await rest(5); } };
  W.sim = async (s, dt = 1 / 20) => { const r = gfx.render; gfx.render = () => { gfx.camera.updateMatrixWorld(true); }; try { await W.__advance(s, dt); } finally { gfx.render = r; } }; // time passes, nothing is drawn
  // walk there on foot, round the furniture, bumping into things exactly as a player would
  W.route = (x1, z1, R = 0.25) => {
    const key = (i, j) => i * 4096 + j, X = Math.round(player.pos.x / R) + 2048, Z = Math.round(player.pos.z / R) + 2048, tx = Math.round(x1 / R) + 2048, tz = Math.round(z1 / R) + 2048, v = player.pos.clone(), ok = new Map();
    const free = (i, j) => { const k = key(i, j); if (!ok.has(k)) { v.set((i - 2048) * R, 0, (j - 2048) * R); const a = v.x, b = v.z; player.collide(v); ok.set(k, Math.hypot(v.x - a, v.z - b) < 0.06); } return ok.get(k); };
    const from = new Map([[key(X, Z), -1]]), q = [[X, Z]]; let best = [X, Z], bd = 1e9;
    for (let n = 0; n < q.length && n < 60000; n++) { const [i, j] = q[n], d = Math.hypot(i - tx, j - tz); if (d < bd) { bd = d; best = q[n]; if (d < 1) break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = key(i + a, j + b); if (from.has(k) || !free(i + a, j + b) || (a && b && (!free(i + a, j) || !free(i, j + b)))) continue; from.set(k, key(i, j)); q.push([i + a, j + b]); } }
    const out = []; for (let k = key(...best); k !== -1; k = from.get(k)) out.push([(Math.floor(k / 4096) - 2048) * R, (k % 4096 - 2048) * R]); out.reverse(); return { pts: out, gap: +(bd * R).toFixed(2) };
  };
  W.walkto = async (x, z, v = 3.4) => {
    const r = W.route(x, z), p = player.pos; let hurt = 0; for (const [a, b] of [...r.pts, ...(r.gap < 0.6 ? [[x, z]] : [])]) for (let n = 0; n < 12; n++) { const dx = a - p.x, dz = b - p.z, d = Math.hypot(dx, dz); if (d < 0.1) break; const s = Math.min(d, v * 0.1), q = p.clone(); q.x += (dx / d) * s; q.z += (dz / d) * s; player.collide(q); p.x = q.x; p.z = q.z; await W.sim(0.1, 0.05); if (director.active) { hurt++; await W.simset(); if (hurt > 3) return 'cut off'; } }
    return Math.hypot(p.x - x, p.z - z) < 0.45 ? 'ok' : `stopped at ${p.x.toFixed(1)},${p.z.toFixed(1)}, ${r.gap} short`;
  };
  // go to x,z, look at a thing, press E: says how the walk went and what the label was
  W.act = async (x, z, tx, ty, tz, press = true) => { const w = await W.walkto(x, z); for (let i = 0; i < 3; i++) { W.look(tx, ty, tz); await W.sim(0.2); } const h = get().level.hover, l = h && h.lab; if (press && l) { W.keyp('KeyE'); await W.sim(0.6); await W.simset(); } return [w, l]; };
  W.simset = async () => { for (let n = 0; n < 160 && (director.active || get().level.inspecting || director.handback > 0); n++) { const I = get().level.inspecting; if (I && I.t > 0.5) W.keyp('KeyE'); if (director.active) director.skip(); await W.sim(0.4); await rest(4); } };
  W.shoot = async (p, l, fov = 50) => { const L = get().W.lights; player.pos.set(p[0], player.pos.y, p[2]); if (L.snap) L.snap(player.pos.clone().set(...p)); await W.shot(p, l, fov, 0.35); };
  W.bench = async (n = 30) => { const r = gfx.renderer, gl = r.getContext(), px = new Uint8Array(4); await W.__advance(0.2); const t0 = performance.now(); for (let i = 0; i < n; i++) { await W.__advance(1 / 60, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const ms = (performance.now() - t0) / n; r.info.autoReset = false; r.info.reset(); await W.__advance(1 / 60, 1 / 60); const i = r.info.render, o = { ms: +ms.toFixed(1), calls: i.calls, tris: i.triangles }; r.info.autoReset = true; return o; };
  // does culling ever change the picture? Draws the same view with and without it and counts the pixels that differ
  W.cullDiff = (x, y, z, yaw, pitch = 0) => {
    const c = gfx.camera, st = stages[game.levelNo], gl = gfx.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, L = st.W.lights, grab = (on) => { gfx.cull.on = on; for (let i = 0; i < 2; i++) gfx.render(0, 7.7); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    c.position.set(x, y, z); c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld(); if (L.snap) L.snap(c.position); L.update(0.016, 7.7, c); const a = grab(false), b = grab(true); let n = 0, sx = 0, sy = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 45) { n++; sx += (i / 4) % w; sy += h - Math.floor(i / 4 / w); } gfx.cull.on = true; return { pct: +((100 * n) / (w * h)).toFixed(3), at: n ? [Math.round(sx / n), Math.round(sy / n)] : null, hid: gfx.cull.stat.hidden, of: gfx.cull.stat.units, ms: +gfx.cull.stat.ms.toFixed(2) };
  };
  // rough GPU memory per level, in MB
  W.mem = () => {
    const out = {}, bpp = (t) => (t.type === 1016 ? 8 : t.type === 1015 ? 16 : 4), P = gfx.renderer.properties;
    for (const [n, st] of Object.entries(stages)) {
      const seen = new Set(); let tex = 0, geo = 0, sh = 0, live = 0;
      const T = (t) => { if (!t || !t.isTexture || seen.has(t) || !P.get(t).__webglTexture) return; seen.add(t); live++; const im = t.image || {}; tex += (im.width || 0) * (im.height || 0) * bpp(t) * (t.generateMipmaps ? 1.33 : 1); };
      st.scene.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); for (const a of Object.values(o.geometry.attributes)) if (P && a.array) geo += a.array.byteLength; }
        for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) T(v); if (m.uniforms) for (const u of Object.values(m.uniforms)) T(u && u.value); }
        if (o.isLight && o.shadow && o.shadow.map) sh += o.shadow.map.width * o.shadow.map.height * 8;
      });
      out[n] = { tex: +(tex / 1048576).toFixed(0), live, geo: +(geo / 1048576).toFixed(0), shadow: +(sh / 1048576).toFixed(0) };
    }
    out.info = { ...gfx.renderer.info.memory, programs: gfx.renderer.info.programs.length }; if (performance.memory) out.heapMB = Math.round(performance.memory.usedJSHeapSize / 1048576); return out;
  };
}
