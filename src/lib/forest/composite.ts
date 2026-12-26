import type { Polygon } from 'geojson';
import { mapLimit } from '../s2/async';
import { samplePoints, type AoiGrid } from '../s2/geo';
import { openAsset } from '../s2/raster';
import { footprintHits, reflectanceOffset, sceneEpsg, sceneTile, searchScenes, type SceneItem } from '../s2/stac';
import { readAtPoints, type GridPoints } from './warp';

/** Scene classification (SCL) codes that show the ground: vegetation, bare soil, water and dark areas. */
const GROUND = new Set([2, 4, 5, 6]);
/** Cloud shadow, cloud and cirrus. Pixels next to these are dropped too, because the edges are often missed. */
const OBSCURED = new Set([3, 8, 9, 10]);
const EDGE_METRES = 60;

/** Fine enough to notice slivers that only a neighbouring tile covers. */
const SAMPLES_PER_SIDE = 64;
const MAX_DAYS_CHECKED = 16;
const MAX_DAYS_USED = 8;
/** Clear views wanted per pixel; more dates add little to a median. */
const TARGET_VIEWS = 5;
const MIN_GAIN = 0.01;
const CONCURRENCY = 8;

export type Season = { label: string; firstMonth: number; lastMonth: number };

export type Composite = {
  year: number;
  /** Median normalised burn ratio; NaN without a clear view. */
  nbr: Float32Array;
  /** Median true colour, three values per pixel. */
  colour: Uint8ClampedArray;
  /** Number of clear dates per pixel. */
  views: Uint8Array;
  /** Dates used, oldest first. */
  dates: string[];
  failed: number;
};

/** A few archived images lack their projection and cannot be read. Skip them, so another date is chosen. */
async function isReadable(scene: SceneItem): Promise<boolean> {
  const file = await openAsset(scene, 'SCL');
  try {
    return Boolean(file.crs);
  } catch {
    return false;
  }
}

/** Images from one day, which together may cover an area across several tiles. */
type Day = {
  date: string;
  scenes: SceneItem[];
  /** Chance of a clear view at each sample point, 0 to 1. */
  expected: Float32Array;
};

type CheckedDay = Day & {
  /** 1 + index of the scene a clear pixel comes from; 0 where the ground is hidden. */
  source: Uint8Array;
  clear: number;
};

export function groupDays(scenes: SceneItem[], aoi: Polygon): Day[] {
  const points = samplePoints(aoi.coordinates[0], SAMPLES_PER_SIDE);
  // The archive can hold the same image twice after reprocessing: keep the newest.
  const newest = new Map<string, SceneItem>();
  for (const scene of scenes) {
    const key = `${scene.properties.datetime.slice(0, 10)} ${sceneTile(scene)}`;
    const known = newest.get(key);
    if (!known || scene.id > known.id) newest.set(key, scene);
  }
  const byDate = new Map<string, SceneItem[]>();
  for (const scene of newest.values()) {
    const date = scene.properties.datetime.slice(0, 10);
    byDate.set(date, [...(byDate.get(date) ?? []), scene]);
  }

  return [...byDate].map(([date, candidates]) => {
    // Neighbouring tiles overlap, so only take the ones that add coverage.
    const covered = new Set<number>();
    const picked: SceneItem[] = [];
    const expected = new Float32Array(points.length);
    const ranked = candidates
      .map((scene) => ({ scene, hits: footprintHits(points, scene.geometry) }))
      .sort((a, b) => b.hits.length - a.hits.length);
    for (const { scene, hits } of ranked) {
      const added = hits.filter((hit) => !covered.has(hit));
      if (!added.length) continue;
      for (const hit of added) {
        covered.add(hit);
        expected[hit] = 1 - (scene.properties['eo:cloud_cover'] ?? 100) / 100;
      }
      picked.push(scene);
    }
    return { date, scenes: picked, expected };
  });
}

/**
 * Days worth checking for cloud. Satellite passes cover different strips, so each pick favours the places
 * that the earlier picks are least likely to show.
 */
export function shortlist(days: Day[]): Day[] {
  const left = new Set(days);
  const picked: Day[] = [];
  const views = new Float32Array(days[0]?.expected.length ?? 0);
  while (left.size && picked.length < MAX_DAYS_CHECKED) {
    let best: Day | null = null;
    let bestGain = 0;
    for (const day of left) {
      const gain = day.expected.reduce((sum, chance, i) => sum + chance / (1 + views[i]) ** 2, 0);
      if (gain > bestGain) [best, bestGain] = [day, gain];
    }
    if (!best) break;
    for (let i = 0; i < views.length; i++) views[i] += best.expected[i];
    picked.push(best);
    left.delete(best);
  }
  return picked;
}

/** 1 where the ground is visible, away from cloud and shadow edges; 0 elsewhere. */
export function clearMask(scl: Uint16Array, cols: number, rows: number, edge: number): Uint8Array {
  const near = new Uint8Array(scl.length);
  for (let i = 0; i < scl.length; i++) if (OBSCURED.has(scl[i])) near[i] = 1;
  // Grow along rows, then along columns.
  for (const [step, count, lineStep, lines] of [[1, cols, cols, rows], [cols, rows, 1, cols]]) {
    const line = new Uint8Array(count);
    for (let start = 0; start < lines; start++) {
      const offset = start * lineStep;
      for (let i = 0; i < count; i++) line[i] = near[offset + i * step];
      for (let i = 0; i < count; i++) {
        if (!line[i]) continue;
        for (let j = Math.max(0, i - edge); j <= Math.min(count - 1, i + edge); j++) near[offset + j * step] = 1;
      }
    }
  }
  const clear = new Uint8Array(scl.length);
  for (let i = 0; i < scl.length; i++) clear[i] = GROUND.has(scl[i]) && !near[i] ? 1 : 0;
  return clear;
}

/** Take the days that add the most clear pixels until most pixels have enough views. */
export function pickDays(days: CheckedDay[], insideCount: number): CheckedDay[] {
  const left = new Set(days);
  const picked: CheckedDay[] = [];
  const views = days.length ? new Uint8Array(days[0].source.length) : new Uint8Array();
  while (left.size && picked.length < MAX_DAYS_USED) {
    let best: CheckedDay | null = null;
    let bestGain = 0;
    for (const day of left) {
      let gain = 0;
      // Pixels with few views count for more, so gaps are filled first.
      for (let i = 0; i < views.length; i++) if (day.source[i]) gain += Math.max(0, TARGET_VIEWS - views[i]) ** 2;
      if (gain > bestGain) [best, bestGain] = [day, gain];
    }
    if (!best || bestGain < insideCount * MIN_GAIN) break;
    for (let i = 0; i < views.length; i++) if (best.source[i]) views[i]++;
    picked.push(best);
    left.delete(best);
  }
  return picked.sort((a, b) => a.date.localeCompare(b.date));
}

/** Median of the first `count` values, sorting them in place. */
export function medianOf(values: Float32Array, count: number): number {
  for (let i = 1; i < count; i++) {
    const value = values[i];
    let j = i - 1;
    for (; j >= 0 && values[j] > value; j--) values[j + 1] = values[j];
    values[j + 1] = value;
  }
  const middle = count >> 1;
  return count % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

export async function buildComposite(
  aoi: Polygon,
  grid: AoiGrid,
  pointsIn: (epsg: number) => GridPoints,
  year: number,
  season: Season,
  signal: AbortSignal,
  onProgress: (share: number) => void
): Promise<Composite> {
  const start = new Date(Date.UTC(year, season.firstMonth - 1, 1));
  const end = new Date(Date.UTC(year, season.lastMonth, 1) - 1);
  const days = shortlist(groupDays(await searchScenes(aoi, start, end, signal), aoi));
  const size = grid.cols * grid.rows;
  let failed = 0;
  let firstError: unknown = null;
  const noteFailure = (error: unknown) => {
    signal.throwIfAborted();
    console.warn('Image not read:', error);
    failed++;
    firstError ??= error;
    return null;
  };
  const read = async (scene: SceneItem, asset: string) =>
    readAtPoints(await openAsset(scene, asset), grid, pointsIn(sceneEpsg(scene)), signal);

  // 1. See where each day is clear, using the small classification layer only.
  const checks = days.flatMap((day) => day.scenes.map((scene) => ({ day, scene })));
  let checked = 0;
  const edge = Math.round(EDGE_METRES / grid.resolution);
  const masks = await mapLimit(checks, CONCURRENCY, async ({ scene }) => {
    signal.throwIfAborted();
    const [scl] =
      (await isReadable(scene)
        .then((readable) => (readable ? read(scene, 'SCL') : null))
        .catch(noteFailure)) ?? [];
    onProgress((0.35 * ++checked) / checks.length);
    return scl ? clearMask(scl, grid.cols, grid.rows, edge) : null;
  });
  const checkedDays = days.map((day): CheckedDay => {
    const source = new Uint8Array(size);
    let clear = 0;
    day.scenes.forEach((scene, position) => {
      const mask = masks[checks.findIndex((check) => check.scene === scene)];
      if (!mask) return;
      for (let i = 0; i < size; i++) {
        if (!source[i] && mask[i] && grid.inside[i]) {
          source[i] = position + 1;
          clear++;
        }
      }
    });
    return { ...day, source, clear };
  });
  const used = pickDays(checkedDays, grid.insideCount);
  if (!used.length && firstError) throw firstError;

  // 2. Read the bands of the chosen days.
  const reads = used.flatMap((day, layer) =>
    day.scenes
      .map((scene, position) => ({ scene, layer, code: position + 1 }))
      .filter(({ code }) => day.source.includes(code))
  );
  const nbr = used.map(() => new Float32Array(size).fill(NaN));
  const colour = used.map(() => new Uint8Array(size * 3));
  let loaded = 0;
  await mapLimit(reads, Math.ceil(CONCURRENCY / 3), async ({ scene, layer, code }) => {
    signal.throwIfAborted();
    try {
      const [[nir], [swir], visual] = await Promise.all([read(scene, 'B8A'), read(scene, 'B12'), read(scene, 'visual')]);
      const offset = reflectanceOffset(scene);
      const { source } = used[layer];
      for (let i = 0; i < size; i++) {
        if (source[i] !== code || !nir[i] || !swir[i]) continue;
        const near = Math.max(nir[i] + offset, 1);
        const short = Math.max(swir[i] + offset, 1);
        nbr[layer][i] = (near - short) / (near + short);
        for (let band = 0; band < 3; band++) colour[layer][i * 3 + band] = visual[band][i];
      }
    } catch (error) {
      noteFailure(error);
    }
    onProgress(0.35 + (0.65 * ++loaded) / reads.length);
  });
  if (reads.length && failed && nbr.every((layer) => layer.every(Number.isNaN))) throw firstError;

  // 3. Median per pixel.
  const result: Composite = {
    year,
    nbr: new Float32Array(size).fill(NaN),
    colour: new Uint8ClampedArray(size * 3),
    views: new Uint8Array(size),
    dates: used.filter((_, layer) => nbr[layer].some((value) => !Number.isNaN(value))).map((day) => day.date),
    failed
  };
  const values = new Float32Array(used.length);
  for (let i = 0; i < size; i++) {
    let count = 0;
    for (const layer of nbr) if (!Number.isNaN(layer[i])) values[count++] = layer[i];
    if (!count) continue;
    result.views[i] = count;
    result.nbr[i] = medianOf(values, count);
    for (let band = 0; band < 3; band++) {
      count = 0;
      for (let layer = 0; layer < used.length; layer++) {
        if (!Number.isNaN(nbr[layer][i])) values[count++] = colour[layer][i * 3 + band];
      }
      result.colour[i * 3 + band] = medianOf(values, count);
    }
  }
  return result;
}
