import { Chart, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js';
import type { IndexStats } from './analysis';

Chart.register(Filler, LinearScale, LineController, LineElement, PointElement, Tooltip);

// Dark surface tokens; the series blue is validated against the #0e171f panel.
const SERIES = '#338ced';
const BAND = 'rgb(51 140 237 / 20%)';
const SURFACE = '#0e171f';
const INK = '#ecf0f3';
const MUTED = '#adb5bd';
const GRID = '#27313a';

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

export const formatDay = (date: string) => longDate.format(Date.parse(date));
export const formatShortDay = (date: string) => shortDate.format(Date.parse(date));

export class TimeSeriesChart {
  private chart: Chart<'line'>;
  private stats: IndexStats[] = [];
  private selected: string | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const isSelected = (index: number) => this.stats[index]?.sceneId === this.selected;
    const hidden = { pointRadius: 0, pointHoverRadius: 0, pointHitRadius: 0, borderWidth: 0 };
    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [
          { label: '90th percentile', data: [], ...hidden, fill: '+1', backgroundColor: BAND },
          { label: '10th percentile', data: [], ...hidden, fill: false },
          {
            label: 'Mean',
            data: [],
            borderColor: SERIES,
            borderWidth: 2,
            pointRadius: (context) => (isSelected(context.dataIndex) ? 6 : 3),
            pointHoverRadius: 6,
            pointBackgroundColor: (context) => (isSelected(context.dataIndex) ? INK : SERIES),
            pointBorderColor: (context) => (isSelected(context.dataIndex) ? SERIES : SURFACE),
            pointBorderWidth: (context) => (isSelected(context.dataIndex) ? 3 : 1)
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: {
            type: 'linear',
            bounds: 'data',
            // Evenly spaced from the first date to the last; automatic ticks crowd the end.
            afterBuildTicks: (axis) => {
              axis.ticks = [0, 1, 2, 3].map((step) => ({ value: axis.min + ((axis.max - axis.min) * step) / 3 }));
            },
            grid: { display: false },
            border: { color: GRID },
            ticks: {
              color: MUTED,
              maxRotation: 0,
              autoSkipPadding: 12,
              callback: (value) => monthYear.format(Number(value))
            }
          },
          y: {
            grid: { color: GRID },
            border: { display: false },
            ticks: { color: MUTED, maxTicksLimit: 6, callback: (value) => Number(value).toFixed(2) }
          }
        },
        plugins: {
          tooltip: {
            displayColors: false,
            backgroundColor: '#070e14',
            titleColor: INK,
            bodyColor: INK,
            filter: (item) => item.datasetIndex === 2,
            callbacks: {
              title: (items) => (items[0] ? formatDay(this.stats[items[0].dataIndex].date) : ''),
              label: (item) => {
                const stats = this.stats[item.dataIndex];
                return [
                  `Mean ${stats.mean.toFixed(3)}`,
                  `10th to 90th percentile ${stats.p10.toFixed(2)} to ${stats.p90.toFixed(2)}`,
                  `Clear pixels ${Math.round(stats.clearShare * 100)}% of area`
                ];
              }
            }
          }
        }
      }
    });
  }

  setStats(stats: IndexStats[]) {
    this.stats = stats;
    this.chart.canvas.style.visibility = stats.length ? 'visible' : 'hidden';
    const points = (pick: (entry: IndexStats) => number) =>
      stats.map((entry) => ({ x: Date.parse(entry.date), y: pick(entry) }));
    const [upper, lower, mean] = this.chart.data.datasets;
    upper.data = points((entry) => entry.p90);
    lower.data = points((entry) => entry.p10);
    mean.data = points((entry) => entry.mean);
    this.chart.update();
  }

  setSelected(sceneId: string | null) {
    this.selected = sceneId;
    this.chart.update();
  }
}
