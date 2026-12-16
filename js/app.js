import { LEVELS, SETS, REST, dayStart, validateReading, assessReading, restStatus, canLevelUp, weeklyAverages } from './rules.js';
import { SessionTimer } from './timer.js';
import { load, save, exportJSON, importJSON } from './store.js';
import { chartSVG, bindChart } from './chart.js';
import { FIGURES } from './figure.js';

const $ = s => document.querySelector(s);
const view = $('#view');
let state = load(localStorage);
let tab = 'today';
let run = null; // sesión en curso

const persist = () => {
  try { save(localStorage, state); } catch { alert('No se pudo guardar en el iPhone. Haz una copia de seguridad desde Plan.'); }
};
const date = (t, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(t).toLocaleDateString('es', o);
const stamp = t => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const secs = s => [s >= 60 && `${Math.floor(s / 60)} min`, s % 60 && `${s % 60} s`].filter(Boolean).join(' ');
const bp = r => `${r.sys}/${r.dia}${r.pulse ? ` · pulso ${r.pulse}` : ''}`;
const NAMES = { wall: 'Sentadilla en la pared', chair: 'Extensión de rodillas, sentado' };
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;

const URGENT = `<p><b>Llama ya a emergencias</b> si tienes dolor u opresión en el pecho, falta de aire, desmayo, dolor de cabeza muy intenso, visión alterada, debilidad en un lado del cuerpo o dificultad para hablar.</p>`;
const HOWTO = {
  wall: `<ol class="steps"><li><span>Con calzado que no resbale, apoya la espalda en una pared firme.</span></li><li><span>Adelanta los pies unos 40 cm, separados al ancho de la cadera.</span></li><li><span>Baja poco: al empezar, con las rodillas a unos 125°, como en la figura. Nunca por debajo de la altura de una silla.</span></li><li><span>Mantén las rodillas en la dirección de los pies y las manos sueltas, sin apoyarlas en los muslos.</span></li><li><span>Respira y habla con normalidad. Si tienes que aguantar el aire, sube un poco.</span></li></ol><p class="muted">Cuanto más bajes, más esfuerzo. Busca un esfuerzo de 5 o 6 sobre 10. Ten una silla estable al lado.</p>`,
  chair: `<ol class="steps"><li><span>Siéntate en una silla firme con la espalda apoyada.</span></li><li><span>Extiende las rodillas hasta levantar los pies, sin bloquearlas.</span></li><li><span>Mantén la posición con los muslos activos y las manos sueltas.</span></li><li><span>Respira y habla con normalidad. Si cuesta demasiado, baja un poco los pies.</span></li></ol><p class="muted">Es una alternativa más suave para las rodillas, con menos evidencia que la sentadilla en la pared.</p>`,
};

const readingFields = `<div class="row"><label>Sistólica<input name="sys" inputmode="numeric" maxlength="3" autocomplete="off" required></label><label>Diastólica<input name="dia" inputmode="numeric" maxlength="3" autocomplete="off" required></label><label>Pulso<input name="pulse" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="opc."></label></div>`;
const stage = (title, body = '', over = '', cls = '') => `<header class="stage ${cls}">${over ? `<p class="over">${over}</p>` : ''}<h1>${title}</h1>${body}</header>`;
function readForm(form) {
  const n = k => { const v = form.elements[k].value.trim(); return /^\d+$/.test(v) ? Number(v) : v === '' && k === 'pulse' ? null : NaN; };
  return { sys: n('sys'), dia: n('dia'), pulse: n('pulse') };
}
const on = (sel, fn, ev = 'click') => $(sel)?.addEventListener(ev, fn);
function paint(html) { view.innerHTML = html; scrollTo(0, 0); view.focus({ preventScroll: true }); }

function render() {
  document.body.classList.remove('session');
  delete view.dataset.phase;
  for (const b of document.querySelectorAll('#tabs button')) b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  ({ today, pressure, plan })[tab]();
}

/* ---------- Hoy ---------- */
function today() {
  const install = standalone() ? '' : `<section><div class="note warn"><h2>Primero, instálala</h2><p>En Safari, toca Compartir y luego «Añadir a pantalla de inicio». Ábrela siempre desde el icono: lo que anotes aquí en Safari no pasa a la app instalada.</p></div></section>`;
  if (!state.cleared) {
    paint(`${stage('Fuerza en quietud', FIGURES.wall(), 'Isométricos de piernas')}${install}<section><h2>Antes de empezar</h2><p>Esta app te guía en ejercicios isométricos de piernas. Complementa tu tratamiento, no lo reemplaza.</p><p><b>No cambies ni suspendas tu medicación</b> por los resultados que veas aquí.</p><p>La presión sube mientras sostienes la postura. Por eso necesitas la autorización de tu médico.</p></section>
<section><label class="check"><input type="checkbox" id="ok"><span>Mi médico sabe que haré este ejercicio y me lo autorizó.</span></label><button id="go" disabled>Continuar</button></section>`);
    on('#ok', e => { $('#go').disabled = !e.target.checked; }, 'change');
    on('#go', () => { state.cleared = true; persist(); navigator.storage?.persist?.(); render(); });
    return;
  }
  if (state.symptomHold) {
    paint(`${stage('Ejercicio en pausa', '', '', 'blood')}<section><p>Paraste la última sesión porque te sentiste mal. Habla con tu médico antes de volver a entrenar.</p><div class="note stop">${URGENT}</div><button class="ghost" id="clear">Ya lo consulté y puedo volver</button></section>`);
    on('#clear', () => { if (confirm('¿Tu médico te dijo que puedes volver a hacer este ejercicio?')) { state.symptomHold = false; persist(); render(); } });
    return;
  }
  const now = Date.now(), rest = restStatus(state.sessions, now);
  const up = canLevelUp(state.sessions, state.level) ? `<section><h2>Puedes subir de nivel</h2><p>Completaste 3 sesiones seguidas con esfuerzo moderado. El siguiente nivel es ${SETS} × ${secs(LEVELS[state.level + 1])}.</p><button id="up">Subir al nivel ${state.level + 2}</button><p class="muted">Si prefieres seguir igual, no hagas nada.</p></section>` : '';
  const monday = dayStart(now, -((new Date(now).getDay() + 6) % 7)), done = new Set(state.sessions.filter(s => s.completedSets > 0).map(s => dayStart(s.at)));
  const week = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l, i) => { const d = dayStart(monday, i), did = done.has(d); return `<div class="${d === dayStart(now) ? 'now' : ''} ${did ? 'done' : ''}">${l}<i${did ? ` aria-label="${new Date(d).getDate()}, sesión hecha"` : ''}>${new Date(d).getDate()}</i></div>`; }).join('');
  paint(`${stage(rest.ready ? 'Hoy toca sesión' : 'Hoy, descanso', `${FIGURES[state.exercise]()}<p>${NAMES[state.exercise]}</p><div class="dose"><div><b>${SETS}</b><span>series</span></div><div><b>${secs(LEVELS[state.level])}</b><span>cada una</span></div><div><b>${secs(REST)}</b><span>de descanso</span></div></div>${rest.ready ? '<button id="check">Medir y empezar</button>' : `<p>Próxima sesión: <b>${date(rest.nextDate)}</b></p>`}`, date(now))}
${install}${up}<section><h2>Esta semana</h2><div class="week">${week}</div></section>
<section><h2>Cómo hacerlo</h2>${HOWTO[state.exercise]}</section>`);
  on('#check', precheck);
  on('#up', () => { state.level++; persist(); render(); });
}

function precheck() {
  paint(`${stage('¿Cómo estás hoy?', '', 'Antes de la sesión')}<section><p>Siéntate 5 minutos en silencio, con la espalda apoyada y el brazo a la altura del corazón. Luego mide.</p>
<form id="f" novalidate>${readingFields}<label class="check"><input type="checkbox" name="sym"><span>Tengo mareo, dolor de pecho, falta de aire, dolor de cabeza fuerte, o me siento mal.</span></label><p class="error" role="alert"></p><button>Comprobar</button></form><button class="ghost" id="back">Volver</button></section>`);
  on('#back', render);
  on('#f', e => {
    e.preventDefault();
    const f = e.target, r = readForm(f), err = validateReading(r), sym = f.elements.sym.checked;
    if (!err) { state.readings.push({ at: Date.now(), ...r }); persist(); }
    if (sym) return verdict('symptom', r);
    if (err) { f.querySelector('.error').textContent = err; return; }
    const a = assessReading(r);
    a === 'ok' ? startSession() : verdict(a, r);
  }, 'submit');
}

function verdict(kind, r) {
  const T = {
    symptom: ['stop', 'Hoy no entrenes', `${URGENT}<p>Si es algo más leve, descansa, vuelve a medir la presión y consulta con tu médico si no mejora.</p>`],
    'stop-high': ['stop', 'Presión demasiado alta', `<p>Hoy no hagas el ejercicio.</p><p>Siéntate, descansa 5 minutos y mide otra vez. Si sigue igual, contacta hoy a tu médico.</p>${URGENT}`],
    'stop-low': ['stop', 'Presión baja', `<p>Hoy no hagas el ejercicio.</p><p>Siéntate o acuéstate y mide de nuevo. Si se repite o te mareas, contacta a tu médico. No cambies la medicación por tu cuenta.</p>`],
    consult: ['warn', 'Consulta antes de entrenar', `<p>Con estos valores, lo prudente es no entrenar hasta hablar con tu médico.</p><p>Puedes descansar 5 minutos y repetir la medición.</p>`],
  };
  const [cls, title, body] = T[kind];
  paint(`${stage(title, r && !validateReading(r) ? `<p class="reading">${r.sys}<i>/</i>${r.dia}</p>` : '', '', cls === 'stop' ? 'blood' : '')}<section><div class="note ${cls}">${body}</div><div class="actions">${kind === 'symptom' ? '' : '<button id="again">Repetir la medición</button>'}${kind === 'consult' ? '<button class="ghost" id="auth">Mi médico ya me autorizó con estos valores</button>' : ''}<button class="ghost" id="home">Volver al inicio</button></div></section>`);
  on('#again', precheck); on('#auth', startSession); on('#home', render);
}

/* ---------- Sesión ---------- */
let audio;
function beep(freq, ms = 180) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = freq; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000);
}
async function keepAwake() { try { if (run) run.lock = await navigator.wakeLock?.request('screen'); } catch { /* sin bloqueo de pantalla, la sesión se pausa sola */ } }

function startSession() {
  try { // Debe crearse dentro del toque para que el iPhone permita el sonido.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio ??= new AudioContext(); audio.resume();
  } catch { audio = null; }
  const timer = new SessionTimer(LEVELS[state.level], { sets: SETS, rest: REST, prep: 15 });
  run = { timer, at: Date.now(), level: state.level, exercise: state.exercise, seen: '' };
  timer.start(performance.now());
  document.body.classList.add('session');
  paint(`<div><p class="phase" aria-live="polite"></p><p class="sets"></p><div class="pips" aria-hidden="true">${'<i></i>'.repeat(SETS)}</div></div><div class="dial"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96"/><circle class="arc" cx="100" cy="100" r="96" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg><div class="breath"></div><p class="clock"></p></div><p class="cue"></p><div class="foot"><button class="light" id="pause">Pausar</button><button class="big-stop" id="stop">PARAR</button></div>`);
  on('#pause', () => { const t = run.timer; if (t.paused) { audio?.resume(); t.resume(performance.now()); keepAwake(); } else t.pause(); drawSession(); });
  on('#stop', stopSession);
  keepAwake();
  run.interval = setInterval(step, 200);
  drawSession();
}
function step() {
  const t = run.timer;
  t.tick(performance.now());
  const key = t.phase + t.set, sec = t.remaining;
  if (key !== run.seen) {
    if (run.seen) t.phase === 'hold' ? beep(880, 500) : beep(t.phase === 'done' ? 660 : 440, 700);
    run.seen = key; run.sec = sec;
  } else if (sec !== run.sec) { run.sec = sec; if (sec <= 3 && sec > 0 && !t.paused) beep(600, 110); }
  if (t.phase === 'done') return finish();
  drawSession();
}
function drawSession() {
  const t = run.timer;
  const cues = ['Respira. No aguantes el aire.', 'Sigue el círculo o respira a tu ritmo.', 'Afloja manos, hombros y mandíbula.', '¿Puedes hablar? Si no, afloja un poco.'];
  const set = (s, v) => { const e = $(s); if (e.textContent !== v) e.textContent = v; };
  view.dataset.phase = t.paused ? 'paused' : t.phase;
  set('.phase', t.paused ? 'En pausa' : { prep: 'Colócate', hold: 'Mantén', rest: 'Descansa' }[t.phase]);
  set('.clock', clock(t.remaining));
  set('.sets', `Serie ${t.set} de ${t.sets}`);
  set('.cue', t.paused ? 'Sal de la postura. Retoma cuando estés listo.' : t.phase === 'hold' ? cues[Math.floor(t.remaining / 8) % cues.length] : t.phase === 'rest' ? (t.remaining <= 10 ? 'Vuelve a la postura.' : 'Ponte de pie o siéntate y respira con calma.') : 'Busca la postura sin prisa.');
  // El círculo sugiere un ritmo suave: 3 s para inhalar y 4 s para exhalar.
  $('.breath').classList.toggle('in', !t.paused && t.phase !== 'prep' && (t.dur[t.phase] - t.left / 1000) % 7 < 3);
  $('.arc').setAttribute('stroke-dashoffset', (100 - t.left / (t.dur[t.phase] * 10)).toFixed(2));
  document.querySelectorAll('.pips i').forEach((e, i) => { e.className = i < t.completedSets ? 'full' : i === t.set - 1 ? 'on' : ''; });
  set('#pause', t.paused ? 'Continuar' : 'Pausar');
}
function endRun() {
  clearInterval(run.interval); run.lock?.release?.().catch(() => {});
  const { at, level, exercise, timer } = run; run = null;
  document.body.classList.remove('session'); delete view.dataset.phase;
  return { at, level, exercise, completedSets: timer.completedSets, rpe: null };
}
function stopSession() {
  const s = endRun();
  // Se guarda de inmediato para no perderla si se cierra la app.
  state.sessions.push(s); persist();
  paint(`${stage('Sesión detenida', '', '', 'blood')}<section><div class="note stop">${URGENT}</div><h2>¿Por qué paraste?</h2><div class="actions"><button class="danger" id="bad">Me sentí mal</button><button class="ghost" id="tired">Cansancio u otro motivo</button></div></section>`);
  on('#bad', () => { state.symptomHold = true; persist(); tab = 'today'; render(); });
  on('#tired', () => askEffort(s, `Completaste ${s.completedSets} de ${SETS} series.`));
}
function finish() { const s = endRun(); state.sessions.push(s); persist(); askEffort(s, '¡Sesión completa!'); }
function askEffort(s, title) {
  paint(`${stage(title, `<div class="dose"><div><b>${s.completedSets}</b><span>series</span></div><div><b>${secs(LEVELS[s.level])}</b><span>cada una</span></div><div><b>${s.completedSets ? secs(s.completedSets * LEVELS[s.level]) : '0 s'}</b><span>en total</span></div></div>`, date(s.at))}<section><h2>¿Cuánto esfuerzo hiciste?</h2><div class="scale">${Array.from({ length: 10 }, (_, i) => `<button data-rpe="${i + 1}">${i + 1}</button>`).join('')}</div><div class="ends muted"><span>Muy fácil</span><span>Lo máximo que podrías</span></div></section><section><p>Quédate unos minutos sentado y levántate despacio: la presión puede bajar después del ejercicio.</p><button class="danger" id="bad">Me siento mal</button></section>`);
  view.querySelectorAll('[data-rpe]').forEach(b => b.style.setProperty('--k', b.dataset.rpe));
  for (const b of view.querySelectorAll('[data-rpe]')) b.addEventListener('click', () => { s.rpe = Number(b.dataset.rpe); persist(); tab = 'today'; render(); });
  on('#bad', () => { state.symptomHold = true; persist(); tab = 'today'; render(); });
}
document.addEventListener('visibilitychange', () => {
  if (run && document.hidden) { run.timer.pause(); drawSession(); }
});

/* ---------- Presión ---------- */
function pressure() {
  const rs = [...state.readings].sort((a, b) => b.at - a.at);
  const recent = rs.filter(r => r.at > Date.now() - 90 * 864e5), weeks = weeklyAverages(state.readings).reverse();
  const c = recent.length > 1 ? chartSVG(recent) : null;
  const local = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  const last = rs[0], diff = weeks[1] ? weeks[0].sys - weeks[1].sys : null;
  paint(`${stage('Presión', last ? `<p class="reading" aria-label="Última medición: ${last.sys}/${last.dia}">${last.sys}<i>/</i>${last.dia}<small>mmHg</small></p><p class="muted">${stamp(last.at)}${last.pulse ? ` · pulso ${last.pulse}` : ''}</p><div class="dose"><div><b>${weeks[0].sys}/${weeks[0].dia}</b><span>última semana con datos</span></div><div><b>${diff === null ? '–' : diff > 0 ? `+${diff}` : diff < 0 ? `−${-diff}` : '0'}</b><span>sistólica frente a la anterior</span></div></div>` : '<p class="reading">–<i>/</i>–</p><p class="dose">Aún no hay mediciones. Anota aquí las que ya tienes, con su fecha.</p>', last ? 'Última medición' : '')}
<section><button id="add">Anotar medición</button></section>
${c ? `<section id="chart"><h2>Últimos 90 días</h2><div class="legend"><span><i class="key"></i>Sistólica</span><span><i class="key dia"></i>Diastólica</span></div><div class="note">${c.svg}<p class="tip" aria-live="polite"></p></div></section>` : ''}
${weeks.length ? `<section><h2>Promedio por semana</h2><table><thead><tr><th>Semana del</th><th>Promedio</th><th>Mediciones</th></tr></thead><tbody>${weeks.slice(0, 12).map(w => `<tr><td>${date(w.week, { day: 'numeric', month: 'short' })}</td><td><b>${w.sys}/${w.dia}</b></td><td>${w.n}</td></tr>`).join('')}</tbody></table></section><section><h2>Mediciones</h2><ul class="list">${rs.map(r => `<li><span><span class="bpv">${r.sys}/${r.dia}</span><br><span class="muted">${stamp(r.at)}${r.pulse ? ` · pulso ${r.pulse}` : ''}</span></span><button class="danger" data-del="${state.readings.indexOf(r)}" aria-label="Borrar la medición ${r.sys}/${r.dia}">Borrar</button></li>`).join('')}</ul></section>` : ''}
<dialog id="sheet" aria-labelledby="st"><h2 id="st">Anotar medición</h2><form id="f" novalidate>${readingFields}<label>Fecha y hora<input type="datetime-local" name="at" value="${local}" max="${local}"></label><p class="error" role="alert"></p><button>Guardar</button><button type="button" class="ghost" id="cancel">Cancelar</button></form></dialog>`);
  on('#add', () => $('#sheet').showModal());
  on('#cancel', () => $('#sheet').close());
  if (c) bindChart($('#chart'), c, r => `${stamp(r.at)}: ${bp(r)}`);
  on('#f', e => {
    e.preventDefault();
    const f = e.target, r = readForm(f), at = new Date(f.elements.at.value).getTime();
    const err = validateReading(r) ?? (!Number.isFinite(at) || at > Date.now() + 6e4 ? 'Revisa la fecha: no puede ser futura.' : null);
    if (err) { f.querySelector('.error').textContent = err; return; }
    state.readings.push({ at, ...r }); persist();
    const a = assessReading(r);
    if (a !== 'ok' && Date.now() - at < 36e5) savedAlert(a, r); else render();
  }, 'submit');
  for (const b of view.querySelectorAll('[data-del]')) b.addEventListener('click', () => {
    if (confirm('¿Borrar esta medición?')) { state.readings.splice(Number(b.dataset.del), 1); persist(); render(); }
  });
}
function savedAlert(a, r) {
  const text = a === 'stop-low' ? 'Es una presión baja. Siéntate o acuéstate y mide otra vez. Si se repite o te mareas, contacta a tu médico.' : a === 'stop-high' ? 'Es una presión muy alta. Descansa 5 minutos y mide otra vez. Si sigue igual, contacta hoy a tu médico.' : 'Está alta. Descansa 5 minutos y mide otra vez. Si se repite, coméntalo con tu médico.';
  paint(`${stage('Medición guardada', `<p class="reading">${r.sys}<i>/</i>${r.dia}</p>`, '', a === 'consult' ? '' : 'blood')}<section><div class="note ${a === 'consult' ? 'warn' : 'stop'}"><p>${text}</p>${URGENT}</div><button id="ok">Entendido</button></section>`);
  on('#ok', render);
}

/* ---------- Plan ---------- */
function plan() {
  const ss = [...state.sessions].sort((a, b) => b.at - a.at), other = state.exercise === 'wall' ? 'chair' : 'wall';
  const levels = LEVELS.map((l, i) => `<div class="${i === state.level ? 'cur' : i < state.level ? 'past' : ''}"><svg viewBox="0 0 10 120" preserveAspectRatio="none" aria-hidden="true"><rect y="${120 - l}" width="10" height="${l}"/></svg>${secs(l)}</div>`).join('');
  paint(`${stage(`Nivel ${state.level + 1} de ${LEVELS.length}`, `<div class="levels">${levels}</div>`, 'Tu plan')}
<section><h2>${SETS} series de ${secs(LEVELS[state.level])}</h2><p>3 días por semana, con al menos un día libre entre sesiones.</p><p class="muted">La app te propondrá subir tras 3 sesiones completas con esfuerzo de 6 o menos.</p>${state.level ? '<button class="ghost" id="down">Bajar un nivel</button>' : ''}</section>
<section><h2>Ejercicio</h2><p>${NAMES[state.exercise]}</p><button class="ghost" id="swap">Cambiar a: ${NAMES[other]}</button></section>
<section><h2>Sesiones</h2>${ss.length ? `<ul class="list">${ss.slice(0, 30).map(s => `<li><span><b>${date(s.at, { weekday: 'short', day: 'numeric', month: 'short' })}</b><br><span class="muted">${NAMES[s.exercise]}</span></span><span>${s.completedSets} × ${secs(LEVELS[s.level])}${s.rpe ? `<br><span class="muted">Esfuerzo ${s.rpe}</span>` : ''}</span></li>`).join('')}</ul>` : '<p class="muted">Aquí aparecerán tus sesiones.</p>'}</section>
<section><h2>Límites de seguridad</h2><ul class="list"><li><span class="bpv">180/110</span><span>o más: no se entrena</span></li><li><span class="bpv">160/100</span><span>o más: consulta antes</span></li><li><span class="bpv">100</span><span>sistólica menor: no se entrena</span></li></ul><p class="muted">Son límites prudentes, no una indicación médica personal. Pregunta a tu médico si los tuyos deben ser otros.</p></section>
<section><h2>Copia de seguridad</h2><p>Tus datos están solo en este iPhone. Si borras la app, se pierden. Guarda una copia de vez en cuando.</p><div class="actions"><button id="export">Guardar copia</button><label class="file ghost">Recuperar una copia<input type="file" id="import" accept="application/json,.json"></label></div></section>`);
  on('#down', () => { state.level--; persist(); render(); });
  on('#swap', () => { state.exercise = other; persist(); render(); });
  on('#export', async () => {
    const file = new File([exportJSON(state)], `isometricos-${new Date().toLocaleDateString('sv')}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  });
  on('#import', async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const next = importJSON(await file.text());
      if (confirm(`La copia tiene ${next.readings.length} mediciones y ${next.sessions.length} sesiones. Reemplazará lo que hay ahora. ¿Continuar?`)) { state = next; persist(); render(); }
    } catch { alert('Ese archivo no es una copia válida. Tus datos no cambiaron.'); }
    e.target.value = '';
  }, 'change');
}

for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => { tab = b.dataset.tab; render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
