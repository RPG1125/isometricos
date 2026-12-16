// Reglas de seguridad y progresión. Los límites son una propuesta prudente: el médico puede cambiarlos.
export const LIMITS = { highSys: 180, highDia: 110, consultSys: 160, consultDia: 100, lowSys: 100 };
export const LEVELS = [30, 60, 90, 120];
export const SETS = 4;
export const REST = 120;

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export function validateReading({ sys, dia, pulse }) {
  if (!int(sys, 60, 260)) return 'Revisa la sistólica (el número alto): debe estar entre 60 y 260.';
  if (!int(dia, 30, 160)) return 'Revisa la diastólica (el número bajo): debe estar entre 30 y 160.';
  if (dia >= sys) return 'La sistólica debe ser mayor que la diastólica. ¿Están invertidas?';
  if (pulse != null && !int(pulse, 30, 220)) return 'Revisa el pulso: debe estar entre 30 y 220.';
  return null;
}

export function assessReading({ sys, dia }) {
  if (sys >= LIMITS.highSys || dia >= LIMITS.highDia) return 'stop-high';
  if (sys < LIMITS.lowSys) return 'stop-low';
  if (sys >= LIMITS.consultSys || dia >= LIMITS.consultDia) return 'consult';
  return 'ok';
}

// Sumar días con el calendario local evita errores en los cambios de hora.
export const dayStart = (t, plus = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus).getTime(); };

export function restStatus(sessions, now) {
  const days = [...new Set(sessions.filter(s => s.completedSets > 0).map(s => dayStart(s.at)))].sort((a, b) => a - b);
  let next = dayStart(now);
  if (days.length) next = Math.max(next, dayStart(days.at(-1), 2));
  if (days.length >= 3) next = Math.max(next, dayStart(days.at(-3), 7));
  return { ready: next <= now, nextDate: next };
}

export function canLevelUp(sessions, level) {
  const last = [...sessions].sort((a, b) => a.at - b.at).slice(-3);
  return level < LEVELS.length - 1 && last.length === 3 &&
    last.every(s => s.level === level && s.completedSets >= SETS && s.rpe != null && s.rpe <= 6);
}

export function weeklyAverages(readings) {
  const weeks = new Map();
  for (const r of readings) {
    const week = dayStart(r.at, -((new Date(r.at).getDay() + 6) % 7));
    const w = weeks.get(week) ?? { week, sys: 0, dia: 0, n: 0 };
    w.sys += r.sys; w.dia += r.dia; w.n++;
    weeks.set(week, w);
  }
  return [...weeks.values()].sort((a, b) => a.week - b.week)
    .map(w => ({ ...w, sys: Math.round(w.sys / w.n), dia: Math.round(w.dia / w.n) }));
}
