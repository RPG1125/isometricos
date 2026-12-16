import test from 'node:test';
import assert from 'node:assert/strict';
import { validateReading, assessReading, restStatus, canLevelUp, weeklyAverages } from '../js/rules.js';

test('límites de presión exactos', () => {
  const a = (sys, dia) => assessReading({ sys, dia });
  assert.equal(a(99, 60), 'stop-low');
  assert.equal(a(100, 60), 'ok');
  assert.equal(a(159, 99), 'ok');
  assert.equal(a(160, 80), 'consult');
  assert.equal(a(130, 100), 'consult');
  assert.equal(a(179, 109), 'consult');
  assert.equal(a(180, 80), 'stop-high');
  assert.equal(a(130, 110), 'stop-high');
});
test('rechaza lecturas imposibles o invertidas', () => {
  assert.equal(validateReading({ sys: 128, dia: 82, pulse: 70 }), null);
  assert.equal(validateReading({ sys: 128, dia: 82, pulse: null }), null);
  for (const r of [{ sys: 80, dia: 120 }, { sys: 1280, dia: 82 }, { sys: NaN, dia: 80 }, { sys: 128, dia: 8 }, { sys: 128, dia: 82, pulse: 700 }, { sys: 128.5, dia: 82 }])
    assert.equal(typeof validateReading(r), 'string', JSON.stringify(r));
});
const s = (d, h = 9, extra = {}) => ({ at: new Date(2026, 0, d, h).getTime(), level: 0, completedSets: 4, rpe: 5, ...extra });
const now = (d, h = 9) => new Date(2026, 0, d, h).getTime();
test('exige un día libre, en días locales', () => {
  assert.equal(restStatus([], now(5)).ready, true);
  assert.equal(restStatus([s(5)], now(5, 20)).ready, false);
  assert.equal(restStatus([s(5, 23)], now(6, 1)).ready, false);
  assert.equal(restStatus([s(5, 23)], now(7, 1)).ready, true);
});
test('máximo 3 sesiones en 7 días', () => {
  const w = [s(5), s(7), s(9)];
  const r = restStatus(w, now(11));
  assert.equal(r.ready, false);
  assert.equal(new Date(r.nextDate).getDate(), 12);
  assert.equal(restStatus(w, now(12)).ready, true);
});
test('una sesión sin series completas no obliga a descansar', () => {
  assert.equal(restStatus([s(5, 9, { completedSets: 0 })], now(5, 10)).ready, true);
});
test('subir de nivel: 3 seguidas, completas y con esfuerzo <= 6', () => {
  const ok = [s(5), s(7), s(9, 9, { rpe: 6 })];
  assert.equal(canLevelUp(ok, 0), true);
  assert.equal(canLevelUp(ok.slice(1), 0), false);
  assert.equal(canLevelUp([s(5), s(7), s(9, 9, { rpe: 7 })], 0), false);
  assert.equal(canLevelUp([s(5), s(7), s(9, 9, { completedSets: 3 })], 0), false);
  assert.equal(canLevelUp(ok, 1), false);
  assert.equal(canLevelUp(ok.map(x => ({ ...x, level: 3 })), 3), false);
});
test('promedio por semana, de lunes a domingo', () => {
  const r = (d, sys, dia) => ({ at: now(d), sys, dia });
  const w = weeklyAverages([r(12, 120, 80), r(5, 140, 90), r(11, 130, 80)]);
  assert.equal(w.length, 2);
  assert.deepEqual([w[0].sys, w[0].dia, w[0].n], [135, 85, 2]);
  assert.equal(new Date(w[0].week).getDate(), 5);
});
