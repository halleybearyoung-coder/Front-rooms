// Loaded only with ?debug. Helpers for looking at the game and playing it from the console.
export function installDebug({ director, player, gfx, ui, game, stages, start, get }) {
  const W = window, rest = (ms) => new Promise((r) => setTimeout(r, ms));
  W.dbg = { get level() { return get().level; }, get W() { return get().W; }, player, director, gfx, audio: game.audio, stages };
  W.start = async (no = 1, seed = 12345) => { await start(seed, false, no); W.__hold = true; await W.__advance(0.3); return [game.mode, game.levelNo]; };
  // a free camera, and the player's own eyes
  W.shot = async (p, l, fov = 62, secs = 0.3) => { const d = director; d.active = true; d.skippable = false; d.tasks = []; d.pos.set(...p); d.look.set(...l); d.fov = fov; d.roll = 0; ui.hud(false); await W.__advance(secs); };
  W.view = async (x, z, yaw, pitch = -0.05, secs = 0.5) => { const d = director; d.active = false; d.handback = 0; d.focus = null; gfx.camera.fov = 72; gfx.camera.updateProjectionMatrix(); player.enabled = true; player.pos.set(x, player.pos.y, z); player.setView(yaw, pitch); player.torch.yaw = yaw; player.torch.pitch = pitch; ui.hud(true); await W.__advance(secs); };
  W.keyp = (code) => dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
  W.look = (x, y, z) => { const p = gfx.camera.position, dx = x - p.x, dy = y - p.y, dz = z - p.z; player.setView(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))); };
  W.goto = async (x, z, tx, ty, tz) => { player.pos.set(x, player.pos.y, z); await W.__advance(0.15); W.look(tx, ty, tz); await W.__advance(0.3); W.look(tx, ty, tz); await W.__advance(0.25); const h = get().level.hover; return h && h.lab; };
  W.use = (id) => get().level.hits.find((h) => h.userData.inter.id === id).userData.inter.use();
  W.settle = async () => { await W.__advance(0.4); for (let n = 0; n < 60 && (director.active || get().level.inspecting || director.handback > 0); n++) { const I = get().level.inspecting; if (I && I.t > 0.5) W.keyp('KeyE'); if (director.active) director.skip(); await W.__advance(0.6, 1 / 15); await rest(5); } };
  W.bench = async (n = 30) => { const r = gfx.renderer, gl = r.getContext(), px = new Uint8Array(4); await W.__advance(0.2); const t0 = performance.now(); for (let i = 0; i < n; i++) { await W.__advance(1 / 60, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const ms = (performance.now() - t0) / n; r.info.autoReset = false; r.info.reset(); await W.__advance(1 / 60, 1 / 60); const i = r.info.render, o = { ms: +ms.toFixed(1), calls: i.calls, tris: i.triangles }; r.info.autoReset = true; return o; };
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
