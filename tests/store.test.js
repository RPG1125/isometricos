import test from 'node:test';
import assert from 'node:assert/strict';
import { load, save, exportJSON, importJSON, emptyState } from '../js/store.js';
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const sample = () => ({ ...emptyState(), cleared: true, level: 1, readings: [{ at: 1000, sys: 128, dia: 82, pulse: 70 }], sessions: [{ at: 2000, level: 1, exercise: 'wall', completedSets: 4, rpe: 5 }] });

test('guardar y cargar', () => { const m = mem(); save(m, sample()); assert.deepEqual(load(m), sample()); });
test('sin datos o dañados: conserva el original dañado', () => {
  const m = mem(); assert.deepEqual(load(m), emptyState());
  m.setItem('isometricos', '{roto'); assert.deepEqual(load(m), emptyState());
  assert.equal(m.getItem('isometricos-dañado'), '{roto');
});
test('copia: ida y vuelta', () => assert.deepEqual(importJSON(exportJSON(sample())), sample()));
test('rechaza copias inválidas', () => {
  for (const t of ['x', '{}', 'null', '[]', '{"app":"otra"}']) assert.throws(() => importJSON(t));
  const bad = JSON.parse(exportJSON(sample())); bad.readings[0].sys = '<img>';
  assert.throws(() => importJSON(JSON.stringify(bad)));
});
test('descarta campos inesperados', () => {
  const d = JSON.parse(exportJSON(sample())); d.extra = 1; d.readings[0].html = '<b>';
  assert.deepEqual(importJSON(JSON.stringify(d)), sample());
});
