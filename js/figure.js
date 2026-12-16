// Figuras calculadas a partir de articulaciones: cada segmento es la envolvente de dos círculos.
const f = n => n.toFixed(1);
function limb([x1, y1], r1, [x2, y2], r2) {
  const d = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1), b = Math.acos((r1 - r2) / d);
  const p = (x, y, r, t) => `${f(x + r * Math.cos(t))} ${f(y + r * Math.sin(t))}`;
  return `M${p(x1, y1, r1, a + b)}A${r1} ${r1} 0 ${b < Math.PI / 2 ? 1 : 0} 1 ${p(x1, y1, r1, a - b)}L${p(x2, y2, r2, a - b)}A${r2} ${r2} 0 ${b > Math.PI / 2 ? 1 : 0} 1 ${p(x2, y2, r2, a + b)}Z`;
}
// Un trazado por pieza: así los solapes siempre se suman y no dejan huecos.
const path = (cls, ...ds) => ds.map(d => `<path class="${cls}" d="${d}"/>`).join('');
const foot = ([x, y]) => `M${f(x - 7)} ${f(y - 4)}C${f(x - 11)} ${f(y + 12)} ${f(x - 8)} ${f(y + 14)} ${f(x - 4)} ${f(y + 14)}H${f(x + 29)}C${f(x + 34)} ${f(y + 14)} ${f(x + 32)} ${f(y + 7)} ${f(x + 24)} ${f(y + 5)}C${f(x + 14)} ${f(y + 2)} ${f(x + 9)} ${f(y - 3)} ${f(x + 7)} ${f(y - 6)}Z`;

function upper([hx, hy]) {
  const s = [hx + 1, hy - 68], e = [hx - 1, hy - 34], w = [hx + 2, hy - 3];
  const torso = `M${hx - 11} ${hy - 66}C${hx - 12} ${hy - 84} ${hx + 12} ${hy - 86} ${hx + 15} ${hy - 68}C${hx + 18} ${hy - 50} ${hx + 13} ${hy - 36} ${hx + 12} ${hy - 22}C${hx + 12} ${hy - 12} ${hx + 15} ${hy - 4} ${hx + 12} ${hy + 8}L${hx - 12} ${hy + 8}C${hx - 15} ${hy - 4} ${hx - 9} ${hy - 22} ${hx - 9} ${hy - 34}C${hx - 9} ${hy - 46} ${hx - 11} ${hy - 54} ${hx - 11} ${hy - 66}Z`;
  const head = `M${hx - 8} ${hy - 110}C${hx - 8} ${hy - 124} ${hx + 16} ${hy - 126} ${hx + 18} ${hy - 110}C${hx + 18} ${hy - 107} ${hx + 21} ${hy - 104} ${hx + 20} ${hy - 102}C${hx + 18} ${hy - 101} ${hx + 19} ${hy - 96} ${hx + 16} ${hy - 93}C${hx + 13} ${hy - 91} ${hx + 9} ${hy - 92} ${hx + 8} ${hy - 90}L${hx + 9} ${hy - 76}H${hx - 5}L${hx - 4} ${hy - 94}C${hx - 8} ${hy - 99} ${hx - 8} ${hy - 104} ${hx - 8} ${hy - 110}Z`;
  return { torso, head, arm: `<g class="f-arm">${path('f-outline', limb(s, 8, e, 5.6), limb(e, 5.6, w, 3.8))}${path('f-fill', limb(s, 8, e, 5.6), limb(e, 5.6, w, 3.8), limb(w, 4, [w[0] + 2, w[1] + 10], 2.8))}</g>` };
}
function leg(hip, knee, ankle) {
  const at = t => [knee[0] + (ankle[0] - knee[0]) * t, knee[1] + (ankle[1] - knee[1]) * t];
  const d = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]), nx = -(ankle[1] - knee[1]) / d, ny = (ankle[0] - knee[0]) / d;
  const c = (t, o) => [at(t)[0] + nx * o, at(t)[1] + ny * o];
  return [limb(hip, 15, knee, 9), limb(knee, 9, ankle, 5.2), limb(c(.2, 2.5), 8, c(.62, 1), 6)];
}
// Vientre del cuádriceps: una lente a lo largo de la cara anterior del muslo.
function quad([hx, hy], [kx, ky]) {
  const d = Math.hypot(kx - hx, ky - hy), ux = (kx - hx) / d, uy = (ky - hy) / d, nx = uy, ny = -ux;
  const p = (t, o) => `${f(hx + ux * d * t + nx * o)} ${f(hy + uy * d * t + ny * o)}`;
  const fiber = o => `M${p(.24, o)}C${p(.42, o + 3)} ${p(.65, o + 2)} ${p(.86, o * .6)}`;
  return `<path class="f-quad" d="M${p(.12, 8)}C${p(.3, 17.5)} ${p(.68, 14.5)} ${p(.98, 6.5)}C${p(.8, -1)} ${p(.4, -3)} ${p(.12, 8)}Z"/><path class="f-fiber" d="${fiber(9)}${fiber(4.5)}"/>`;
}
const svg = (label, body) => `<svg class="figure" viewBox="0 0 280 250" role="img" aria-label="${label}"><defs>
<linearGradient id="g-body" gradientUnits="userSpaceOnUse" x1="70" y1="20" x2="215" y2="240"><stop offset="0" stop-color="#f1f7f8"/><stop offset="1" stop-color="#8fb0ba"/></linearGradient>
<linearGradient id="g-quad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9c82"/><stop offset="1" stop-color="#c9412d"/></linearGradient>
<linearGradient id="g-wall" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#9fd0dc" stop-opacity=".28"/><stop offset="1" stop-color="#9fd0dc" stop-opacity="0"/></linearGradient>
<radialGradient id="g-floor"><stop offset="0" stop-color="#031016" stop-opacity=".8"/><stop offset="1" stop-color="#031016" stop-opacity="0"/></radialGradient></defs>${body}</svg>`;

export function wallFigure(angle = 125) {
  const t = angle * Math.PI / 180, ankle = [168, 226], knee = [168, 166];
  const hip = [Math.round(knee[0] - 62 * Math.sin(t)), Math.round(knee[1] + 62 * Math.cos(t))];
  const off = ([x, y]) => [x + 11, y - 1], wall = hip[0] - 14, u = upper(hip), R = 27;
  return svg(`Persona con la espalda en la pared y las rodillas a unos ${angle} grados; se resalta el cuádriceps`,
    `<rect y="-160" width="${wall}" height="400" fill="url(#g-wall)"/><path class="f-line" d="M${wall} -160V240H280"/><ellipse cx="165" cy="240" rx="88" ry="7" fill="url(#g-floor)"/>
${path('f-far', ...leg(off(hip), off(knee), off(ankle)), foot(off(ankle)))}${path('f-body', u.torso, u.head, ...leg(hip, knee, ankle), foot(ankle))}${quad(hip, knee)}${u.arm}
<path class="f-angle" d="M${knee[0]} ${knee[1] + R}A${R} ${R} 0 0 1 ${f(knee[0] - R * Math.sin(t))} ${f(knee[1] + R * Math.cos(t))}"/><text class="f-text" x="${knee[0] - 32}" y="${knee[1] + 30}" text-anchor="end">${angle}°</text>`);
}
export function chairFigure() {
  const hip = [92, 154], knee = [154, 152], ankle = [211, 168], off = ([x, y]) => [x + 5, y - 8], u = upper(hip), far = off(ankle);
  const up = (cls, p) => `<g transform="rotate(-70 ${p[0]} ${p[1]})">${path(cls, foot(p))}</g>`;
  return svg('Persona sentada con las piernas extendidas al frente; se resalta el cuádriceps',
    `<path class="f-line" d="M20 240H270"/><ellipse cx="108" cy="240" rx="76" ry="7" fill="url(#g-floor)"/><path class="f-chair" d="M72 76V240M72 172H138V240"/>
${up('f-far', far)}${path('f-far', ...leg(off(hip), off(knee), far))}${up('f-body', ankle)}${path('f-body', u.torso, u.head, ...leg(hip, knee, ankle))}${quad(hip, knee)}${u.arm}`);
}
export const FIGURES = { wall: wallFigure, chair: chairFigure };
