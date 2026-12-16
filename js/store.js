import { validateReading, LEVELS, SETS } from './rules.js';
const KEY = 'isometricos';
export const emptyState = () => ({ cleared: false, symptomHold: false, level: 0, exercise: 'wall', readings: [], sessions: [] });

const time = t => Number.isFinite(t) && t > 0 && t < 8e15;
const level = l => Number.isInteger(l) && l >= 0 && l < LEVELS.length;
const exercise = e => e === 'wall' || e === 'chair';

// Reconstruye el estado campo por campo: nada desconocido llega a la interfaz.
function clean(d) {
  if (!d || !Array.isArray(d.readings) || !Array.isArray(d.sessions) || !level(d.level) || !exercise(d.exercise)) throw new Error('Formato no válido');
  return {
    cleared: d.cleared === true, symptomHold: d.symptomHold === true, level: d.level, exercise: d.exercise,
    readings: d.readings.map(({ at, sys, dia, pulse = null }) => {
      if (!time(at) || validateReading({ sys, dia, pulse })) throw new Error('Lectura no válida');
      return { at, sys, dia, pulse };
    }),
    sessions: d.sessions.map(({ at, level: l, exercise: e, completedSets, rpe = null }) => {
      const ok = time(at) && level(l) && exercise(e) && Number.isInteger(completedSets) && completedSets >= 0 && completedSets <= SETS
        && (rpe === null || (Number.isInteger(rpe) && rpe >= 1 && rpe <= 10));
      if (!ok) throw new Error('Sesión no válida');
      return { at, level: l, exercise: e, completedSets, rpe };
    }),
  };
}
export function load(storage) {
  const raw = storage.getItem(KEY);
  if (!raw) return emptyState();
  try { return clean(JSON.parse(raw)); } catch { storage.setItem(KEY + '-dañado', raw); return emptyState(); }
}
export const save = (storage, state) => storage.setItem(KEY, JSON.stringify(state));
export const exportJSON = state => JSON.stringify({ app: KEY, version: 1, ...state }, null, 2);
export function importJSON(text) {
  const d = JSON.parse(text);
  if (d?.app !== KEY) throw new Error('Este archivo no es una copia de la app');
  return clean(d);
}
