import { number } from './format';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WIDTH = 800;
const HEIGHT = 190;
const LEFT = 42;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 28;

/** Draw average kWh per calendar month as bars. */
export function drawYieldChart(svg: Element, monthlyPerKwp: number[], capacity: number) {
  const plotWidth = WIDTH - LEFT - RIGHT;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const step = plotWidth / 12;
  const values = monthlyPerKwp.map((value) => value * capacity);
  const max = Math.max(1, ...values) * 1.15;
  const y = (value: number) => TOP + plotHeight - (value / max) * plotHeight;

  const grid = [0, 0.5, 1].map((fraction) => {
    const line = TOP + plotHeight * fraction;
    return (
      `<line x1="${LEFT}" y1="${line}" x2="${WIDTH - RIGHT}" y2="${line}" style="stroke: var(--line)"/>` +
      `<text x="${LEFT - 7}" y="${line + 3}" style="fill: var(--muted)" font-size="9" text-anchor="end">${number(max * (1 - fraction))}</text>`
    );
  });
  const bars = values.map(
    (value, month) =>
      `<rect x="${(LEFT + (month + 0.24) * step).toFixed(1)}" y="${y(value).toFixed(1)}" width="${(step * 0.52).toFixed(1)}" ` +
      `height="${(TOP + plotHeight - y(value)).toFixed(1)}" style="fill: var(--modeled)">` +
      `<title>${MONTHS[month]}: ${number(value)} kWh</title></rect>`
  );
  const labels = MONTHS.map(
    (month, index) =>
      `<text x="${(LEFT + (index + 0.5) * step).toFixed(1)}" y="${HEIGHT - 7}" style="fill: var(--muted)" font-size="9" text-anchor="middle">${month}</text>`
  );
  svg.innerHTML = [...grid, ...bars, ...labels].join('');
  svg.setAttribute('aria-label', `Average monthly modeled PV energy for a ${number(capacity)} kilowatt-peak scenario`);
}
