import type { Layer } from '@deck.gl/core';
import { MaskExtension } from '@deck.gl/extensions';
import { GeoJsonLayer } from '@deck.gl/layers';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { COGLayer, COGSource, MultiCOGLayer, MultiCOGSource } from '@developmentseed/deck.gl-geotiff';
import type { Feature, Polygon } from 'geojson';
import {
  drawThumbnail,
  MAX_STRIP_CLOUD,
  selectScenes,
  timeSeries,
  type CheckedScene,
  type IndexStats,
  type SceneSelection
} from './analysis';
import { errorMessage, mapLimit } from './async';
import { formatDay, TimeSeriesChart } from './chart';
import { downloadAoi, downloadSeries } from './download';
import { bandsOf, INDICES, indexShader, type SpectralIndex } from './indices';
import { setUpDrawing } from './drawing';
import { createBaseMap, fitMap, foldCredits } from './map';
import { clearError, element, setStatus, showError } from './messages';
import { clearOpenedAssets, getSas, openAsset, RENEW_MARGIN_MS } from './raster';
import { bestScenePerDay, reflectanceOffset, sceneTile, sceneUrl, searchScenes, sunElevation } from './stac';

const SEARCH_DAYS = 365;
const THUMBNAILS_AT_ONCE = 6;
const MAX_AREA_KM2 = 250;
const START_HINT = 'Draw a rectangle or polygon to begin.';
const SAMPLE_AOI: Polygon = {
  type: 'Polygon',
  coordinates: [[[4.79, 43.46], [4.87, 43.46], [4.87, 43.51], [4.79, 43.51], [4.79, 43.46]]]
};

type View = 'true-colour' | SpectralIndex;

const ui = {
  root: element('explorer'),
  sample: element<HTMLButtonElement>('sample-area'),
  clear: element<HTMLButtonElement>('clear-aoi'),
  views: element('views'),
  viewHint: element('view-hint'),
  retry: element<HTMLButtonElement>('retry'),
  legend: element('legend'),
  filmstrip: element('filmstrip'),
  frames: element('frames'),
  stripNote: element('strip-note'),
  sceneInfo: element('scene-info'),
  seriesTitle: element('series-title'),
  seriesNote: element('series-note'),
  seriesFigure: element('series-figure'),
  seriesTable: element('series-table'),
  exportAoi: element<HTMLButtonElement>('export-aoi'),
  exportCsv: element<HTMLButtonElement>('export-csv')
};

let aoi: Polygon | null = null;
let selection: SceneSelection | null = null;
let current: CheckedScene | null = null;
let view: View = 'true-colour';
/** The chart keeps the last index while true colour is shown. */
let seriesIndex: SpectralIndex = INDICES[0];
let series: { indexId: string; stats: IndexStats[] } | null = null;
const seriesCache = new Map<string, { stats: IndexStats[]; failed: number }>();

/** Aborted whenever the AOI changes. */
let aoiWork = new AbortController();
/** Aborted whenever another index is charted. */
let seriesWork = new AbortController();
let displayRequest = 0;
let renewTimer: ReturnType<typeof setTimeout> | undefined;

const percent = (share: number) =>
  share > 0 && share < 0.0005 ? '<0.1%' : `${(share * 100).toFixed(share > 0 && share < 0.1 ? 1 : 0)}%`;
const chart = new TimeSeriesChart(element<HTMLCanvasElement>('series-chart'));

// ---------------------------------------------------------------- map

const map = createBaseMap(
  [4.82, 43.48],
  10,
  'Contains modified Copernicus Sentinel data, via Microsoft Planetary Computer'
);
const overlay = new MapLibreOverlay({
  interleaved: false,
  layers: [],
  onError: (error) => showError(`The imagery could not be drawn: ${error.message}`)
});
map.addControl(overlay);

const stopDrawing = setUpDrawing(map, {
  maxKm2: MAX_AREA_KM2,
  startHint: START_HINT,
  onReady: () => {
    ui.sample.disabled = false;
  },
  onStart: () => {
    resetAoi();
    ui.clear.disabled = false;
  },
  onArea: useAoi
});

// ---------------------------------------------------------------- AOI workflow

function resetAoi() {
  aoiWork.abort();
  seriesWork.abort();
  aoiWork = new AbortController();
  displayRequest++;
  clearTimeout(renewTimer);
  clearOpenedAssets();
  seriesCache.clear();
  aoi = null;
  selection = null;
  current = null;
  series = null;
  stopDrawing();
  clearError();
  overlay.setProps({ layers: [] });
  chart.setStats([]);
  ui.frames.replaceChildren();
  ui.root.dataset.stage = 'start';
  ui.clear.disabled = true;
  ui.exportCsv.disabled = true;
  updateLegend();
}

function useAoi(polygon: Polygon) {
  resetAoi();
  aoi = polygon;
  ui.clear.disabled = false;
  overlay.setProps({ layers: [outlineLayer(polygon)] });
  foldCredits(map);
  fitMap(map, polygon);
  void findScenes(polygon);
}

async function findScenes(polygon: Polygon) {
  const { signal } = aoiWork;
  const end = new Date();
  const start = new Date(end.getTime() - SEARCH_DAYS * 86_400_000);
  clearError();
  setStatus('Searching the last year…', true);
  try {
    const found = await searchScenes(polygon, start, end, signal);
    const result = await selectScenes(bestScenePerDay(found, polygon), polygon, start, end, signal, (done, total) =>
      setStatus(`Checking cloud over your area: ${done} of ${total} dates…`, true)
    );
    signal.throwIfAborted();
    if (!result.strip.length) {
      setStatus('No Sentinel-2 images found here in the last year. Try another area.');
      return;
    }
    selection = result;
    ui.root.dataset.stage = 'ready';
    renderFilmstrip(polygon, signal);
    // The filmstrip has just taken space from the map.
    map.resize();
    fitMap(map, polygon);
    selectScene(result.strip[result.strip.length - 1]);
    void loadSeries();
  } catch (error) {
    if (signal.aborted) return;
    showError(`The scene search failed. ${errorMessage(error)}`, () => void findScenes(polygon));
    setStatus('No imagery loaded.');
  }
}

// ---------------------------------------------------------------- filmstrip

function stripMessage(result: SceneSelection): string {
  const count = result.strip.length;
  const limit = `with at most ${percent(MAX_STRIP_CLOUD).replace('.0', '')} cloud`;
  const notes = result.withinLimit
    ? [count === 1 ? `1 date ${limit} that covers the whole area` : `${count} dates ${limit} that cover the whole area`]
    : [`No date ${limit} covers the whole area. Showing ${count} of ${result.usable.length} usable dates`];
  if (result.relaxed === 'cloud') notes.push('every date is over 20% cloud or shadow, so expect gaps');
  if (result.relaxed === 'coverage') notes.push('no single scene covers the whole area');
  if (result.failed) notes.push(`${result.failed} could not be checked`);
  return notes.join(' · ');
}

function renderFilmstrip(polygon: Polygon, signal: AbortSignal) {
  if (!selection) return;
  ui.stripNote.textContent = stripMessage(selection);
  const previews: (() => Promise<void>)[] = [];
  const frames = selection.strip.map((scene) => {
    const frame = document.createElement('button');
    frame.type = 'button';
    frame.className = 'frame';
    frame.dataset.sceneId = scene.scene.id;
    frame.setAttribute('role', 'radio');
    const clarity = selection?.withinLimit ? `${percent(scene.cloud)} cloud` : `${percent(1 - scene.obscured)} clear`;
    frame.setAttribute('aria-label', `${formatDay(scene.date)}, ${clarity}`);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const date = document.createElement('strong');
    date.textContent = formatDay(scene.date);
    const cloud = document.createElement('span');
    cloud.textContent = clarity;
    frame.append(canvas, date, cloud);
    frame.addEventListener('click', () => selectScene(scene));
    previews.push(async () => {
      if (signal.aborted) return;
      try {
        await drawThumbnail(scene, polygon, canvas, signal);
      } catch {
        if (!signal.aborted) frame.classList.add('no-preview');
      }
    });
    return frame;
  });
  ui.frames.replaceChildren(...frames);
  // Newest first: the strip opens at that end.
  void mapLimit(previews.reverse(), THUMBNAILS_AT_ONCE, (draw) => draw());
}

function selectScene(scene: CheckedScene, focus = false) {
  current = scene;
  for (const frame of ui.frames.querySelectorAll<HTMLButtonElement>('.frame')) {
    const active = frame.dataset.sceneId === scene.scene.id;
    frame.setAttribute('aria-checked', String(active));
    frame.tabIndex = active ? 0 : -1;
    if (active) {
      if (focus) frame.focus({ preventScroll: true });
      ui.frames.scrollTo({ left: frame.offsetLeft - (ui.frames.clientWidth - frame.offsetWidth) / 2 });
    }
  }
  renderSceneInfo(scene);
  chart.setSelected(scene.scene.id);
  void displayScene();
}

document.addEventListener('keydown', (event) => {
  if (!selection || !current || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  // Arrow keys belong to the map, the index buttons and the table while those have focus.
  const target = event.target as HTMLElement;
  const inStrip = ui.frames.contains(target);
  if (!inStrip && target !== document.body) return;
  const { strip } = selection;
  const position = strip.indexOf(current);
  const next = {
    ArrowLeft: position - 1,
    ArrowRight: position + 1,
    Home: 0,
    End: strip.length - 1
  }[event.key];
  if (next === undefined || (!inStrip && !event.key.startsWith('Arrow'))) return;
  event.preventDefault();
  if (strip[next] && next !== position) selectScene(strip[next], inStrip);
});

// ---------------------------------------------------------------- imagery

const outlineLayer = (polygon: Polygon) =>
  new GeoJsonLayer({
    id: 'aoi-outline',
    data: { type: 'Feature', properties: {}, geometry: polygon } as Feature<Polygon>,
    filled: false,
    stroked: true,
    getLineColor: [2, 132, 199, 255],
    getLineWidth: 2,
    lineWidthUnits: 'pixels'
  });

async function displayScene() {
  const scene = current;
  const polygon = aoi;
  if (!scene || !polygon) return;
  const request = ++displayRequest;
  const shown = view;
  const label = `${shown === 'true-colour' ? 'True colour' : shown.label}, ${formatDay(scene.date)}`;
  clearError();
  setStatus(`Loading ${label}…`, true);

  try {
    const maskId = 'aoi-mask';
    const shared = {
      id: `imagery-${request}`,
      extensions: [new MaskExtension()],
      maskId,
      maskByInstance: false,
      onViewportLoad: () => {
        if (request === displayRequest) setStatus(label);
      },
      onTileError: (error: unknown) => {
        if (request !== displayRequest) return;
        showError(`Some imagery did not load. ${errorMessage(error)}`, () => void displayScene());
        setStatus(`${label} (incomplete)`);
      }
    };

    let imagery: Layer;
    if (shown === 'true-colour') {
      const source = await COGSource.open(await openAsset(scene.scene, 'visual'));
      imagery = new COGLayer({ ...shared, source });
    } else {
      const bands = bandsOf(shown);
      const files = await Promise.all(bands.map(async (band) => [band, await openAsset(scene.scene, band)] as const));
      const source = await MultiCOGSource.open(Object.fromEntries(files));
      const [r, g, b, a] = bands;
      imagery = new MultiCOGLayer({
        ...shared,
        source,
        composite: { r, g, ...(b && { b }), ...(a && { a }) },
        renderPipeline: [{ module: indexShader(shown, reflectanceOffset(scene.scene)) }],
        resampling: 'nearest'
      });
    }
    if (request !== displayRequest) return;

    overlay.setProps({
      layers: [
        new GeoJsonLayer({
          id: maskId,
          operation: 'mask',
          data: { type: 'Feature', properties: {}, geometry: polygon } as Feature<Polygon>,
          getFillColor: [255, 255, 255, 255]
        }),
        imagery,
        outlineLayer(polygon)
      ]
    });
    await scheduleRenewal();
  } catch (error) {
    if (request !== displayRequest) return;
    showError(`This date could not be loaded. ${errorMessage(error)}`, () => void displayScene());
    setStatus('Imagery not loaded.');
  }
}

/** Reopen the visible scene with a fresh token before the current one expires. */
async function scheduleRenewal() {
  const { expires } = await getSas();
  clearTimeout(renewTimer);
  renewTimer = setTimeout(() => void displayScene(), Math.max(10_000, expires - RENEW_MARGIN_MS - Date.now() + 1_000));
}

// ---------------------------------------------------------------- views and legend

const viewButtons = (['true-colour', ...INDICES] as View[]).map((option) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = option === 'true-colour' ? 'True colour' : option.label;
  if (option !== 'true-colour') button.title = option.name;
  button.addEventListener('click', () => setView(option));
  ui.views.append(button);
  return { option, button };
});

function setView(next: View) {
  view = next;
  for (const { option, button } of viewButtons) button.setAttribute('aria-pressed', String(option === next));
  ui.viewHint.textContent = next === 'true-colour' ? 'Natural colours, as the eye would see them.' : next.hint;
  updateLegend();
  if (next !== 'true-colour' && next !== seriesIndex) {
    seriesIndex = next;
    void loadSeries();
  }
  void displayScene();
}

function updateLegend() {
  ui.legend.hidden = view === 'true-colour' || !aoi;
  if (view === 'true-colour') return;
  const [low, high] = view.domain;
  element('legend-title').textContent = view.label;
  element('legend-bar').style.background = `linear-gradient(90deg, ${view.ramp.join(', ')})`;
  element('legend-low').textContent = `≤ ${low} ${view.low}`;
  element('legend-high').textContent = `${view.high} ≥ ${high}`;
}

// ---------------------------------------------------------------- scene info

function renderSceneInfo(scene: CheckedScene) {
  const { properties, id } = scene.scene;
  const elevation = sunElevation(scene.scene);
  const rows: [string, string][] = [
    ['Acquired', `${formatDay(scene.date)}, ${properties.datetime.slice(11, 16)} UTC`],
    ['Satellite', properties.platform?.replace(/^sentinel-2(.)$/i, (_, unit) => `Sentinel-2${unit.toUpperCase()}`) ?? 'Unknown'],
    ['Area covered', percent(scene.coverage)],
    ['Cloud over area', percent(scene.cloud)],
    ['Shadow over area', percent(scene.shadow)],
    ['Cloud, whole scene', percent(scene.sceneCloud / 100)],
    ['Sun elevation', elevation === null ? 'Unknown' : `${elevation.toFixed(0)}°`],
    ['Tile / orbit', `${sceneTile(scene.scene)} / ${properties['sat:relative_orbit'] ?? '?'}`],
    ['Baseline', properties['s2:processing_baseline'] ?? 'Unknown']
  ];
  const list = document.createElement('dl');
  for (const [term, value] of rows) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = term;
    dd.textContent = value;
    list.append(dt, dd);
  }
  const link = document.createElement('a');
  link.href = sceneUrl(id);
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.className = 'scene-id';
  link.textContent = id;
  ui.sceneInfo.replaceChildren(list, link);
}

// ---------------------------------------------------------------- time series

async function loadSeries() {
  if (!selection) return;
  seriesWork.abort();
  seriesWork = new AbortController();
  const { signal } = seriesWork;
  const index = seriesIndex;
  const { usable } = selection;
  ui.seriesTitle.textContent = `${index.label} over time`;
  ui.exportCsv.disabled = true;
  ui.seriesFigure.classList.add('loading');
  ui.seriesNote.textContent = `Calculating ${index.label} for ${usable.length} dates…`;
  try {
    const result = seriesCache.get(index.id) ?? (await timeSeries(usable, index, signal));
    signal.throwIfAborted();
    if (!result.failed) seriesCache.set(index.id, result);
    series = { indexId: index.id, stats: result.stats };
    chart.setStats(result.stats);
    renderSeriesTable(result.stats);
    ui.exportCsv.disabled = result.stats.length === 0;
    ui.seriesNote.textContent = result.stats.length
      ? `Line: mean of clear pixels. Band: 10th to 90th percentile.${result.failed ? ` ${result.failed} dates could not be read.` : ''}`
      : 'No values could be calculated for this area.';
    ui.seriesFigure.classList.remove('loading');
  } catch (error) {
    if (signal.aborted) return;
    ui.seriesNote.textContent = `The time series failed. ${errorMessage(error)}`;
  }
}

function renderSeriesTable(stats: IndexStats[]) {
  ui.seriesTable.replaceChildren(
    ...stats.map((entry) => {
      const row = document.createElement('tr');
      const cells = [formatDay(entry.date), ...[entry.mean, entry.p10, entry.p90].map((value) => value.toFixed(3)), percent(entry.clearShare)];
      row.append(
        ...cells.map((text) => {
          const cell = document.createElement('td');
          cell.textContent = text;
          return cell;
        })
      );
      return row;
    })
  );
}

// ---------------------------------------------------------------- controls

ui.sample.addEventListener('click', () => useAoi(SAMPLE_AOI));
ui.clear.addEventListener('click', () => {
  resetAoi();
  setStatus(START_HINT);
});
ui.retry.addEventListener('click', () => {
  // Only complete series are cached.
  if (!seriesCache.has(seriesIndex.id)) void loadSeries();
});
ui.exportAoi.addEventListener('click', () => aoi && downloadAoi(aoi));
ui.exportCsv.addEventListener('click', () => series && downloadSeries(series.indexId, series.stats));

setView('true-colour');
