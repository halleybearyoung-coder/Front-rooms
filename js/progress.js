// Which levels you may start. Level 1 is open; finishing a level opens the one after it, and nothing else does. The first room again (9.5) comes
// between Level 9 and Level 10, except in co-op, which goes straight on. In a friend's room you can play whatever the host has reached, but it only
// opens the next level for you if you had got that far yourself.
const KEY = 'fr_open', ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 9.5, 10];

export const progress = {
  reached: 1, all: false,
  // all: test runs (?debug) can start anywhere, and never write anything down
  start({ all = false, save = null, home = false } = {}) {
    this.all = all; if (all) return this; let had = null; try { had = localStorage.getItem(KEY); } catch { /* a private window */ }
    this.reached = ORDER.includes(+had) ? +had : 1;
    // somebody who was already playing before levels had to be opened keeps the place they had got to
    if (had === null && save && !save.dev && ORDER.includes(save.level)) this.reached = save.level;
    if (home) this.reached = Math.max(this.reached, 9.5); if (had === null || +had !== this.reached) this.keep(); return this;
  },
  keep() { if (!this.all) try { localStorage.setItem(KEY, this.reached); } catch { /* play on without it */ } },
  open(no) { return this.all || no <= this.reached; },
  before(no) { return ORDER[ORDER.indexOf(no) - 1]; },
  // you finished this one. Returns the level that has just opened, or null
  done(no, together = false) {
    const i = ORDER.indexOf(no); if (i < 0 || no > this.reached || i === ORDER.length - 1) return null; let next = ORDER[i + 1]; if (together && next === 9.5) next = 10;
    if (next <= this.reached) return null; this.reached = next; this.keep(); return next;
  },
};
