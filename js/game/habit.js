// They learn. Every time one of them loses you it remembers where you were. Hide in the same place twice, and the next time it loses
// you it doesn't look round: it goes there first. After that it forgets, for a while.
export class Habit {
  constructor() { this.spots = []; }
  // it has just lost you, and this is where you were. The place to try first, or null
  lost(x, z) {
    const best = this.spots.filter((s) => s.n >= 2).sort((a, b) => b.n - a.n)[0] || null, s = this.spots.find((q) => Math.hypot(q.x - x, q.z - z) < 2.4); if (s) { s.n++; s.x += (x - s.x) * 0.5; s.z += (z - s.z) * 0.5; } else { this.spots.push({ x, z, n: 1 }); if (this.spots.length > 8) this.spots.shift(); }
    if (best) best.n = 0; this.went = best; return best;
  }
  // of everybody it could have been after, the nearest
  from(list, p) { const q = list.map((o) => [Math.hypot(o.x - p.x, o.z - p.z), o]).sort((a, b) => a[0] - b[0])[0]; return q ? this.lost(q[1].x, q[1].z) : null; }
}
