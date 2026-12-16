const MAX_GAP = 3000; // Un salto mayor indica que el iPhone suspendió la app.

export class SessionTimer {
  constructor(holdSec, { sets = 4, rest = 120, prep = 10 } = {}) {
    this.dur = { prep, hold: holdSec, rest };
    this.sets = sets; this.set = 1; this.completedSets = 0;
    this.phase = 'idle'; this.paused = false; this.left = 0;
  }
  get remaining() { return Math.ceil(this.left / 1000); }
  #enter(phase) { this.phase = phase; this.left += (this.dur[phase] ?? 0) * 1000; }
  start(now) { this.last = now; this.#enter('prep'); }
  pause() { this.paused = true; }
  resume(now) { this.paused = false; this.last = now; }
  tick(now) {
    if (this.paused || this.phase === 'idle' || this.phase === 'done') return;
    const gap = now - this.last;
    this.last = now;
    if (gap > MAX_GAP) return this.pause();
    this.left -= gap;
    while (this.left <= 0 && this.phase !== 'done') {
      if (this.phase === 'hold') {
        this.completedSets++;
        if (this.completedSets >= this.sets) { this.left = 0; this.phase = 'done'; } else this.#enter('rest');
      } else {
        if (this.phase === 'rest') this.set++;
        this.#enter('hold');
      }
    }
  }
}
