import test from 'node:test';
import assert from 'node:assert/strict';
import { SessionTimer } from '../js/timer.js';
const run = (t, from, secs) => { for (let i = 1; i <= secs; i++) t.tick(from + i * 1000); return from + secs * 1000; };

test('secuencia completa sin descanso final', () => {
  const t = new SessionTimer(30, { sets: 2, rest: 20, prep: 10 });
  t.start(0);
  assert.deepEqual([t.phase, t.set, t.remaining], ['prep', 1, 10]);
  let n = run(t, 0, 10); assert.equal(t.phase, 'hold'); assert.equal(t.remaining, 30);
  n = run(t, n, 30); assert.equal(t.phase, 'rest'); assert.equal(t.completedSets, 1);
  n = run(t, n, 20); assert.deepEqual([t.phase, t.set], ['hold', 2]);
  run(t, n, 30); assert.equal(t.phase, 'done'); assert.equal(t.completedSets, 2);
});
test('en pausa no avanza', () => {
  const t = new SessionTimer(30, { sets: 1, rest: 0, prep: 10 });
  t.start(0); run(t, 0, 4); t.pause(); t.tick(90000);
  assert.equal(t.remaining, 6);
  t.resume(100000); t.tick(101000); assert.equal(t.remaining, 5);
});
test('un salto largo (iPhone bloqueado) pausa y no cuenta', () => {
  const t = new SessionTimer(30, { sets: 1, rest: 0, prep: 10 });
  t.start(0); let n = run(t, 0, 15); t.tick(n + 60000);
  assert.equal(t.paused, true); assert.equal(t.phase, 'hold');
  assert.equal(t.remaining, 25); assert.equal(t.completedSets, 0);
});
