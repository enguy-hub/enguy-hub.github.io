import type { FeatureCollection, Polygon } from 'geojson';
import { Map as MapLibreMap, type GeoJSONSource, type ImageSource } from 'maplibre-gl';
import proj4 from 'proj4';
import { errorMessage } from '../s2/async';
import { formatShortDay } from '../s2/chart';
import { download, downloadAoi } from '../s2/download';
import { box, makeGrid, ringBounds, type AoiGrid } from '../s2/geo';
import { setUpDrawing } from '../s2/drawing';
import { createBaseMap, fitMap, foldCredits } from '../s2/map';
import { clearError, element, setStatus, showError } from '../s2/messages';
import { clearOpenedAssets } from '../s2/raster';
import { compare, findLoss, readTrees, treeMapYear, type Change } from './change';
import { buildComposite, type Composite, type Season } from './composite';
import { CUT_OFF_YEAR, eudrFinding } from './eudr';
import { writeGeoTiff } from './geotiff';
import { addNumbers } from './markers';
import { EXAMPLES } from './places';
import { describeSkipped, MAX_FILE_BYTES, readPlots, type Plot } from './plots';
import { SEASONS } from './seasons';
import { gridPointsIn, type GridPoints } from './warp';

const MAX_AREA_HA = 40_000;
/** Areas wider than this many 20 m pixels use coarser ones. */
const MAX_PIXELS = 640;
/** The archive's first full year. Images begin in June 2015, but only a few exist for that year. */
const FIRST_YEAR = 2016;
/** The visitor's own areas and the examples have different colours, on the map and in the panel. */
const OWN_COLOUR = '#0284c7';
const EXAMPLE_COLOUR = '#be185d';
const START_HINT = 'Pick a number, draw an area or open a GeoJSON file.';
/** Colours for a small to a large fall in NBR. */
const RAMP = [[255, 225, 77], [255, 128, 26], [214, 20, 60]];
const RAMP_END = 0.8;

const ui = {
  root: element('explorer'),
  clear: element<HTMLButtonElement>('clear-aoi'),
  openFile: element<HTMLButtonElement>('open-file'),
  file: element<HTMLInputElement>('file'),
  plots: element('plots'),
  before: element<HTMLSelectElement>('before'),
  after: element<HTMLSelectElement>('after'),
  season: element<HTMLSelectElement>('season'),
  run: element<HTMLButtonElement>('run'),
  highlight: element<HTMLInputElement>('highlight'),
  threshold: element<HTMLInputElement>('threshold'),
  thresholdValue: element('threshold-value'),
  swipe: element<HTMLInputElement>('swipe'),
  exportMap: element<HTMLButtonElement>('export-map'),
  exportAoi: element<HTMLButtonElement>('export-aoi')
};

/** `search` is the shape sent to the image search. */
type Area = { polygon: Polygon; search: Polygon; name: string; note?: HTMLElement; grid: AoiGrid; pointsIn: (epsg: number) => GridPoints };
type Result = { before: Composite; after: Composite; change: Change; season: Season; treeYear: number };

let area: Area | null = null;
let result: Result | null = null;
/** Finished composites and tree maps of the current area, so changing one year only loads that year. */
const finished = new Map<string, Composite>();
const treeMaps = new Map<number, Uint8Array>();
let work = new AbortController();

// ---------------------------------------------------------------- maps

const beforeMap = createBaseMap(
  [107.7, 14.3],
  6,
  'Contains modified Copernicus Sentinel data and ESA WorldCover, via Microsoft Planetary Computer'
);
/** Show all the examples, clear of the messages above and below them. */
function showStart(duration: number) {
  const bounds = ringBounds(EXAMPLES.flatMap(({ area }) => area.coordinates[0]));
  beforeMap.fitBounds(bounds, { padding: { top: 120, bottom: 80, left: 40, right: 40 }, maxZoom: 6, duration });
}
showStart(0);
/** Lies on top and shows the second year right of the divider. It has no basemap and follows the other map. */
const afterMap = new MapLibreMap({
  container: 'after-map',
  style: { version: 8, sources: {}, layers: [] },
  center: beforeMap.getCenter(),
  zoom: beforeMap.getZoom(),
  interactive: false,
  attributionControl: false
});
beforeMap.on('move', () =>
  afterMap.jumpTo({
    center: beforeMap.getCenter(),
    zoom: beforeMap.getZoom(),
    bearing: beforeMap.getBearing(),
    pitch: beforeMap.getPitch()
  })
);
const loaded = (map: MapLibreMap) => new Promise<void>((resolve) => void map.once('load', () => resolve()));
const mapsReady = Promise.all([loaded(beforeMap), loaded(afterMap)]);

const outline = (polygon: Polygon | null): FeatureCollection => ({
  type: 'FeatureCollection',
  features: polygon ? [{ type: 'Feature', properties: {}, geometry: polygon }] : []
});
void mapsReady.then(() => {
  // On a phone, the open credits would cover some of the numbers.
  if (beforeMap.getContainer().clientWidth < 640) foldCredits(beforeMap);
  for (const map of [beforeMap, afterMap]) {
    map.addSource('outline', { type: 'geojson', data: outline(null) });
    map.addLayer({
      id: 'outline',
      type: 'line',
      source: 'outline',
      paint: { 'line-color': OWN_COLOUR, 'line-width': 2 }
    });
  }
});

const exampleButtons = [...document.querySelectorAll<HTMLButtonElement>('.examples .presets button')];
let examplesShown = true;
const showNumbers = addNumbers(beforeMap, EXAMPLES, (i) => exampleButtons[i].click());

void mapsReady.then(() => {
  const features = EXAMPLES.map(({ area }, example): FeatureCollection['features'][number] => ({
    type: 'Feature',
    properties: { example },
    geometry: area
  }));
  beforeMap.addSource('examples', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  beforeMap.addLayer({
    id: 'examples',
    type: 'fill',
    source: 'examples',
    paint: { 'fill-color': EXAMPLE_COLOUR, 'fill-opacity': 0.15 }
  });
  beforeMap.addLayer({
    id: 'examples-line',
    type: 'line',
    source: 'examples',
    paint: { 'line-color': EXAMPLE_COLOUR, 'line-width': 2 }
  });
  showExamples(examplesShown);
  beforeMap.on('click', 'examples', ({ features: found }) => {
    if (found?.length) exampleButtons[Number(found[0].properties.example)].click();
  });
});

/** The examples are only marked while no area is open or being drawn. */
function showExamples(visible: boolean) {
  examplesShown = visible;
  showNumbers(visible);
  for (const layer of ['examples', 'examples-line']) {
    if (beforeMap.getLayer(layer)) beforeMap.setLayoutProperty(layer, 'visibility', visible ? 'visible' : 'none');
  }
}

function setOutline(polygon: Polygon | null, colour = OWN_COLOUR) {
  showExamples(!polygon);
  for (const map of [beforeMap, afterMap]) {
    map.getSource<GeoJSONSource>('outline')?.setData(outline(polygon));
    if (map.getLayer('outline')) map.setPaintProperty('outline', 'line-color', colour);
  }
}

type Corners = [[number, number], [number, number], [number, number], [number, number]];

function cornersOf({ epsg, west, north, cols, rows, resolution }: AoiGrid): Corners {
  const project = proj4(`EPSG:${epsg}`, 'EPSG:4326');
  const east = west + cols * resolution;
  const south = north - rows * resolution;
  return [[west, north], [east, north], [east, south], [west, south]].map(([x, y]) =>
    project.forward([x, y])
  ) as Corners;
}

/** Show an image over the area's grid. `pixel` returns red, green, blue and alpha, or null for transparent. */
function showImage(map: MapLibreMap, id: string, grid: AoiGrid, pixel: (i: number) => ArrayLike<number> | null) {
  const canvas = document.createElement('canvas');
  canvas.width = grid.cols;
  canvas.height = grid.rows;
  const image = new ImageData(grid.cols, grid.rows);
  for (let i = 0; i < grid.inside.length; i++) {
    const colour = grid.inside[i] ? pixel(i) : null;
    if (colour) image.data.set(colour, i * 4);
  }
  canvas.getContext('2d')?.putImageData(image, 0, 0);
  const url = canvas.toDataURL();
  const source = map.getSource<ImageSource>(id);
  if (source) {
    source.updateImage({ url, coordinates: cornersOf(grid) });
    return;
  }
  map.addSource(id, { type: 'image', url, coordinates: cornersOf(grid) });
  map.addLayer(
    { id, type: 'raster', source: id, paint: { 'raster-resampling': 'nearest', 'raster-fade-duration': 0 } },
    id === 'photo' && map.getLayer('loss') ? 'loss' : 'outline'
  );
}

function removeImages() {
  for (const map of [beforeMap, afterMap]) {
    for (const id of ['photo', 'loss']) {
      if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(id)) map.removeSource(id);
    }
  }
}

// ---------------------------------------------------------------- area

const stopDrawing = setUpDrawing(beforeMap, {
  maxHa: MAX_AREA_HA,
  startHint: START_HINT,
  onReady: () => {
    for (const button of document.querySelectorAll<HTMLButtonElement>('.presets button')) button.disabled = false;
    ui.openFile.disabled = false;
  },
  onStart: () => {
    reset();
    showExamples(false);
    ui.clear.disabled = false;
  },
  onArea: (polygon) => void openArea(polygon, 'Drawn area')
});

function reset() {
  work.abort();
  work = new AbortController();
  area = null;
  result = null;
  finished.clear();
  treeMaps.clear();
  clearOpenedAssets();
  stopDrawing();
  clearError();
  removeImages();
  setOutline(null);
  ui.root.dataset.stage = 'start';
  for (const button of ui.plots.children) button.setAttribute('aria-pressed', 'false');
  ui.clear.disabled = true;
  ui.run.disabled = true;
}

type AreaOptions = { search?: Polygon; note?: HTMLElement; colour?: string };

async function openArea(polygon: Polygon, name: string, { search = polygon, note, colour }: AreaOptions = {}) {
  reset();
  const { signal } = work;
  ui.clear.disabled = false;
  await mapsReady;
  if (signal.aborted) return;
  const [west, south, east, north] = ringBounds(polygon.coordinates[0]);
  const zone = Math.min(60, Math.floor(((west + east) / 2 + 180) / 6) + 1);
  const epsg = ((south + north) / 2 >= 0 ? 32600 : 32700) + zone;
  const grid = makeGrid(polygon, epsg, 20, MAX_PIXELS);
  area = { polygon, search, name, note, grid, pointsIn: gridPointsIn(grid) };
  setOutline(polygon, colour);
  foldCredits(beforeMap);
  fitMap(beforeMap, polygon);
  void run();
}

/** Open a plot from a file. Only the box around it is sent to the image search, not its outline. */
function openPlot({ polygon, name }: Plot, button: HTMLButtonElement, note: HTMLElement) {
  void openArea(polygon, name, { search: box(...ringBounds(polygon.coordinates[0])), note });
  button.setAttribute('aria-pressed', 'true');
}

async function openFile(file: File) {
  clearError();
  try {
    if (file.size > MAX_FILE_BYTES) throw new Error(`The file is larger than ${MAX_FILE_BYTES / 1_000_000} MB.`);
    const { plots, skipped } = readPlots(await file.text(), MAX_AREA_HA);
    if (!plots.length) {
      throw new Error(skipped.size ? `No plot can be checked: ${describeSkipped(skipped)}.` : 'The file has no plots.');
    }
    reset();
    const buttons = plots.map((plot) => {
      const button = document.createElement('button');
      const name = document.createElement('strong');
      const note = document.createElement('span');
      button.type = 'button';
      name.textContent = plot.name;
      note.textContent = 'Not checked yet';
      button.append(name, note);
      button.addEventListener('click', () => openPlot(plot, button, note));
      return button;
    });
    ui.plots.replaceChildren(...buttons);
    element('plots-skipped').textContent = skipped.size ? `Left out: ${describeSkipped(skipped)}.` : '';
    element('plots-section').hidden = false;
    if (buttons.length === 1) buttons[0].click();
    else {
      setStatus(`${plots.length} plots found. Choose one to check.`);
      buttons[0].focus();
    }
  } catch (error) {
    showError(errorMessage(error));
  }
}

// ---------------------------------------------------------------- comparison

async function run() {
  if (!area) return;
  const { search, grid, pointsIn } = area;
  const years = [Number(ui.before.value), Number(ui.after.value)];
  const season = SEASONS[Number(ui.season.value)];
  work.abort();
  work = new AbortController();
  const { signal } = work;
  clearError();
  ui.run.disabled = true;
  setStatus('Searching for images…', true);

  const progress = [0, 0];
  const composite = async (position: number) => {
    const year = years[position];
    const key = `${year} ${season.label}`;
    const known = finished.get(key);
    const built =
      known ??
      (await buildComposite(search, grid, pointsIn, year, season, signal, (share) => {
        progress[position] = share;
        const total = Math.floor(((progress[0] + progress[1]) / 2) * 100);
        if (!signal.aborted) setStatus(`Building cloud-free images: ${total}%`, true);
      }));
    progress[position] = 1;
    // An incomplete one is shown but loaded again next time.
    if (!built.failed) finished.set(key, built);
    return built;
  };

  try {
    const treeYear = treeMapYear(years[0]);
    const [before, after, trees] = await Promise.all([
      composite(0),
      composite(1),
      treeMaps.get(treeYear) ?? readTrees(search, grid, pointsIn, treeYear, signal)
    ]);
    signal.throwIfAborted();
    treeMaps.set(treeYear, trees);
    const empty = [before, after].filter(({ dates }) => !dates.length).map(({ year }) => year);
    if (empty.length) {
      setStatus('No comparison possible.');
      showError(`No clear images were found for ${empty.join(' and ')}. Try another year or season.`);
      ui.run.disabled = false;
      return;
    }
    result = { before, after, change: compare(before, after, trees, grid), season, treeYear };
    showResult();
    const failed = before.failed + after.failed;
    if (failed) showError(`${failed} ${failed === 1 ? 'image' : 'images'} could not be read, so the result may have gaps.`, () => void run());
  } catch (error) {
    if (signal.aborted) return;
    work.abort();
    showError(`The comparison failed. ${errorMessage(error)}`, () => void run());
    setStatus(result ? 'Showing the previous comparison.' : 'No comparison loaded.');
    ui.run.disabled = false;
  }
}

/** Grey marks pixels that were never clear. */
const photo = ({ colour, views }: Composite) => (i: number) =>
  views[i] ? [colour[i * 3], colour[i * 3 + 1], colour[i * 3 + 2], 255] : [150, 150, 150, 255];

function showResult() {
  if (!area || !result) return;
  const { before, after } = result;
  showImage(beforeMap, 'photo', area.grid, photo(before));
  showImage(afterMap, 'photo', area.grid, photo(after));
  element('before-tag').textContent = String(before.year);
  element('after-tag').textContent = String(after.year);
  const firstTime = ui.root.dataset.stage === 'start';
  ui.root.dataset.stage = 'ready';
  updateLoss();
  renderDetails();
  setStatus(`${area.name}: ${before.year} and ${after.year}`);
  if (firstTime) {
    beforeMap.resize();
    afterMap.resize();
    fitMap(beforeMap, area.polygon);
  }
}

const hectares = (value: number) =>
  `${value.toLocaleString('en-GB', { maximumFractionDigits: value < 10 ? 1 : 0 })} ha`;
const percent = (share: number) => `${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%`;

function lossColour(drop: number, threshold: number): number[] {
  const position = Math.min(1, (drop - threshold) / (RAMP_END - threshold)) * (RAMP.length - 1);
  const step = Math.min(RAMP.length - 2, Math.floor(position));
  return [...RAMP[step].map((from, band) => from + (RAMP[step + 1][band] - from) * (position - step)), 235];
}

function updateLoss() {
  const threshold = Number(ui.threshold.value);
  ui.thresholdValue.textContent = threshold.toFixed(2);
  if (!area || !result) return;
  const { grid } = area;
  const { change, before, after } = result;
  const { loss, lossHa, patches } = findLoss(change.drop, grid, threshold);
  for (const map of [beforeMap, afterMap]) {
    showImage(map, 'loss', grid, (i) => (loss[i] ? lossColour(change.drop[i], threshold) : null));
  }
  updateHighlight();
  element('loss-area').textContent = hectares(lossHa);
  element('loss-share').textContent = change.treeHa
    ? `${percent(lossHa / change.treeHa)} of the ${hectares(change.treeHa)} of trees compared, in ${patches.toLocaleString('en-GB')} ${patches === 1 ? 'patch' : 'patches'}`
    : 'The tree-cover map shows no trees here.';
  element('loss-title').textContent = `Possible tree loss, ${before.year} to ${after.year}`;
  if (area.note) area.note.textContent = `${hectares(lossHa)} of possible loss, ${before.year} to ${after.year}`;
  const finding = eudrFinding(change, lossHa, before.year, grid.resolution, threshold);
  element('eudr-finding').dataset.kind = finding.kind;
  element('eudr-title').textContent = finding.title;
  element('eudr-text').textContent = finding.text;
  element('legend-low').textContent = `NBR fell by ${threshold.toFixed(2)}`;
  element('legend-high').textContent = `${RAMP_END.toFixed(2)} or more`;
}

function updateHighlight() {
  for (const map of [beforeMap, afterMap]) {
    if (map.getLayer('loss')) map.setLayoutProperty('loss', 'visibility', ui.highlight.checked ? 'visible' : 'none');
  }
  element('legend').hidden = !ui.highlight.checked;
}

function renderDetails() {
  if (!area || !result) return;
  const { grid } = area;
  const { before, after, change, treeYear } = result;
  const typicalViews = ({ views }: Composite) => {
    const seen = views.filter((_, i) => grid.inside[i]).sort();
    return seen[seen.length >> 1];
  };
  const rows: [string, string][] = [
    ['Pixel size', `${grid.resolution} m`],
    ['Tree-cover map', `ESA WorldCover ${treeYear}`],
    ['Trees hidden by cloud', hectares(change.hiddenHa)],
    ...[before, after].flatMap((composite): [string, string][] => [
      [`Clear views, ${composite.year}`, `${typicalViews(composite)} per pixel (median)`],
      [`Dates, ${composite.year}`, composite.dates.map(formatShortDay).join(', ')]
    ])
  ];
  element('details').replaceChildren(
    ...rows.flatMap(([term, value]) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = term;
      dd.textContent = value;
      return [dt, dd];
    })
  );
  element('coarse-note').hidden = grid.resolution <= 40;
  element('tree-map-note').hidden = before.year >= treeYear;
}

// ---------------------------------------------------------------- controls

for (const [i, button] of exampleButtons.entries()) {
  const { area: polygon, label, lastYear } = EXAMPLES[i];
  button.addEventListener('click', () => {
    ui.season.value = '0';
    ui.before.value = String(CUT_OFF_YEAR);
    fillYears();
    ui.after.value = String(lastYear);
    ui.threshold.value = ui.threshold.defaultValue;
    void openArea(polygon, `${i + 1}. ${label.split(',')[0]}`, { colour: EXAMPLE_COLOUR });
  });
}
ui.openFile.addEventListener('click', () => ui.file.click());
ui.file.addEventListener('change', () => {
  const file = ui.file.files?.[0];
  // Empty the field, so the same file can be opened again after a correction.
  if (file) void openFile(file).finally(() => (ui.file.value = ''));
});

function fillYears() {
  // The current year only counts once the chosen season is over.
  const { lastMonth } = SEASONS[Number(ui.season.value)];
  const today = new Date();
  const lastYear = today.getUTCFullYear() - (today.getUTCMonth() + 1 > lastMonth ? 0 : 1);
  const fill = (select: HTMLSelectElement, first: number, last: number, preferred: number) => {
    const wanted = Number(select.value) || preferred;
    const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    select.replaceChildren(...years.map((year) => new Option(String(year))));
    select.value = String(Math.min(last, Math.max(first, wanted)));
  };
  fill(ui.before, FIRST_YEAR, lastYear - 1, 2020);
  fill(ui.after, Number(ui.before.value) + 1, lastYear, lastYear);
}

function settingsChanged() {
  fillYears();
  ui.run.disabled = !area;
}

fillYears();
for (const select of [ui.season, ui.before, ui.after]) select.addEventListener('change', settingsChanged);
ui.run.addEventListener('click', () => void run());
ui.clear.addEventListener('click', () => {
  reset();
  setStatus(START_HINT);
  showStart(600);
});
ui.highlight.addEventListener('change', updateHighlight);
ui.threshold.addEventListener('input', updateLoss);
const moveDivider = () => {
  const share = `${ui.swipe.value}%`;
  ui.root.style.setProperty('--divider', share);
  ui.swipe.setAttribute('aria-valuetext', `First year on the left ${share} of the map`);
};
ui.swipe.addEventListener('input', moveDivider);
moveDivider();
ui.exportAoi.addEventListener('click', () => area && downloadAoi(area.polygon));
ui.exportMap.addEventListener('click', () => {
  if (!area || !result) return;
  const name = `nbr_drop_${result.before.year}_${result.after.year}.tif`;
  download(name, 'image/tiff', writeGeoTiff(result.change.drop, area.grid));
});
element('legend-bar').style.background = `linear-gradient(90deg, ${RAMP.map((colour) => `rgb(${colour.join(' ')})`).join(', ')})`;
