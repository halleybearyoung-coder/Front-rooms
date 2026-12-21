// Firebase Realtime Database multiplayer: rooms, shared puzzle state, player positions, chat, leaderboard.
import { firebaseConfig, FIREBASE_SDK } from './firebase-config.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export class Net {
  constructor() {
    this.ready = false;
    this.uid = null;
    this.code = null;
    this.unsubs = [];
    this.handlers = { meta() {}, state() {}, players() {}, chat() {} };
    this.offset = 0;
    this.lastSend = 0;
  }

  async init() {
    const [app, auth, db] = await Promise.all([
      import(`${FIREBASE_SDK}/firebase-app.js`),
      import(`${FIREBASE_SDK}/firebase-auth.js`),
      import(`${FIREBASE_SDK}/firebase-database.js`),
    ]);
    this.f = { ...app, ...auth, ...db };
    const fbApp = app.initializeApp(firebaseConfig);
    // per-tab session: two tabs/windows on one machine are two different players
    this.auth = auth.initializeAuth(fbApp, { persistence: auth.browserSessionPersistence });
    const cred = await auth.signInAnonymously(this.auth);
    this.uid = cred.user.uid;
    this.db = db.getDatabase(fbApp);
    db.onValue(db.ref(this.db, '.info/serverTimeOffset'), (s) => { this.offset = s.val() || 0; });
    this.ready = true;
  }

  now() { return Date.now() + this.offset; }
  ref(path) { return this.f.ref(this.db, path); }
  get online() { return !!this.code; }

  async createRoom({ name, level, seed, color }) {
    const { get, set, serverTimestamp } = this.f;
    let code;
    for (let tries = 0; tries < 8; tries++) {
      code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
      const snap = await get(this.ref(`rooms/${code}/meta`));
      if (!snap.exists()) break;
    }
    await set(this.ref(`rooms/${code}/meta`), {
      host: this.uid, seed, level, startLevel: level, created: serverTimestamp(), startedAt: serverTimestamp(), finishedAt: 0,
    });
    return this.joinRoom(code, { name, color });
  }

  async joinRoom(code, { name, color }) {
    const { get, set, onDisconnect, serverTimestamp } = this.f;
    code = code.toUpperCase().trim();
    const metaSnap = await get(this.ref(`rooms/${code}/meta`));
    if (!metaSnap.exists()) throw new Error(`No room called ${code}.`);
    const players = (await get(this.ref(`rooms/${code}/players`))).val() || {};
    if (Object.keys(players).length >= 6 && !players[this.uid]) throw new Error('That room is full (6 players).');
    const meRef = this.ref(`rooms/${code}/players/${this.uid}`);
    await set(meRef, { name, color, x: 0, y: 0, z: 0, yaw: 0, flash: false, lvl: metaSnap.val().level, t: serverTimestamp() });
    onDisconnect(meRef).remove();
    this.code = code;
    return { code, meta: metaSnap.val() };
  }

  listen(h) {
    const { onValue, onChildAdded, query, limitToLast } = this.f;
    Object.assign(this.handlers, h);
    const base = `rooms/${this.code}`;
    this.unsubs.push(onValue(this.ref(`${base}/meta`), (s) => s.exists() && this.handlers.meta(s.val())));
    this.unsubs.push(onValue(this.ref(`${base}/state`), (s) => this.handlers.state(s.val() || {})));
    this.unsubs.push(onValue(this.ref(`${base}/players`), (s) => this.handlers.players(s.val() || {})));
    const joinedAt = this.now();
    this.unsubs.push(onChildAdded(query(this.ref(`${base}/chat`), limitToLast(20)), (s) => {
      const m = s.val();
      if (m && m.t >= joinedAt - 2000) this.handlers.chat(m);
    }));
  }

  setState(obj) {
    if (!this.code) return;
    return this.f.update(this.ref(`rooms/${this.code}/state`), obj).catch((e) => console.warn('state write failed', e));
  }

  updateMeta(obj) {
    if (!this.code) return;
    return this.f.update(this.ref(`rooms/${this.code}/meta`), obj).catch((e) => console.warn('meta write failed', e));
  }

  sendPlayer(p) {
    if (!this.code) return;
    const t = performance.now();
    if (t - this.lastSend < 90) return;
    this.lastSend = t;
    this.f.update(this.ref(`rooms/${this.code}/players/${this.uid}`), { ...p, t: this.f.serverTimestamp() }).catch(() => {});
  }

  sendChat(name, text, sys = false) {
    if (!this.code || !text) return;
    const { push, serverTimestamp } = this.f;
    return push(this.ref(`rooms/${this.code}/chat`), { uid: this.uid, name, text: String(text).slice(0, 160), sys, t: serverTimestamp() }).catch(() => {});
  }

  async leave() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    const code = this.code;
    this.code = null; // first, so the game loop doesn't write this player back while the entry is being removed
    if (code) {
      try { await this.f.remove(this.ref(`rooms/${code}/players/${this.uid}`)); } catch (e) { /* offline */ }
    }
  }

  async topScores(n = 10) {
    const { get, query, orderByChild, limitToFirst } = this.f;
    const snap = await get(query(this.ref('leaderboard'), orderByChild('time'), limitToFirst(n)));
    const out = [];
    snap.forEach((c) => { out.push(c.val()); });
    return out;
  }

  submitScore({ names, time, mode }) {
    const { push, serverTimestamp } = this.f;
    return push(this.ref('leaderboard'), { names: String(names).slice(0, 80), time: Math.round(time * 10) / 10, mode, t: serverTimestamp() });
  }
}
