const W = 340, H = 210, L = 32, R = 38, T = 12, B = 26;
const day = t => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' });

export function chartSVG(readings) {
  const rs = [...readings].sort((a, b) => a.at - b.at);
  const lo = Math.floor((Math.min(...rs.map(r => r.dia)) - 5) / 20) * 20;
  const hi = Math.ceil((Math.max(...rs.map(r => r.sys)) + 5) / 20) * 20;
  const t0 = rs[0].at, span = rs.at(-1).at - t0 || 1;
  const x = t => L + (t - t0) / span * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const step = hi - lo > 120 ? 40 : 20;
  let grid = '';
  for (let v = lo; v <= hi; v += step) grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const line = k => rs.map((r, i) => `${i ? 'L' : 'M'}${x(r.at).toFixed(1)} ${y(r[k]).toFixed(1)}`).join('');
  const end = rs.at(-1);
  const svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución de la presión; los valores están en la lista de mediciones">
${grid}<text x="${L}" y="${H - 6}">${day(t0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${day(end.at)}</text>
<path class="band" d="${line('sys')}${[...rs].reverse().map(r => `L${x(r.at).toFixed(1)} ${y(r.dia).toFixed(1)}`).join('')}Z"/><path class="l1" d="${line('sys')}"/><path class="l2" d="${line('dia')}"/><g class="marks"></g>
<text class="val" x="${W - R + 9}" y="${y(end.sys) + 4}">${end.sys}</text><text class="val" x="${W - R + 9}" y="${y(end.dia) + 4}">${end.dia}</text></svg>`;
  return { svg, rs, x, y };
}

export function bindChart(root, { rs, x, y }, describe) {
  const svg = root.querySelector('.chart'), marks = root.querySelector('.marks'), tip = root.querySelector('.tip');
  const show = r => {
    const cx = x(r.at);
    marks.innerHTML = `<line class="cross" x1="${cx}" x2="${cx}" y1="${T}" y2="${H - B}"/><circle class="d1" cx="${cx}" cy="${y(r.sys)}" r="5"/><circle class="d2" cx="${cx}" cy="${y(r.dia)}" r="5"/>`;
    tip.textContent = describe(r);
  };
  const move = e => {
    const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W;
    show(rs.reduce((a, r) => Math.abs(x(r.at) - px) < Math.abs(x(a.at) - px) ? r : a));
  };
  svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move);
  show(rs.at(-1));
}
