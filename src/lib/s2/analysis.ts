import type { Polygon } from 'geojson';
import { mapLimit } from './async';
import { makeGrid, type AoiGrid } from './geo';
import { bandsOf, indexValue, type SpectralIndex } from './indices';
import { openAsset, readOnGrid } from './raster';
import { reflectanceOffset, sceneEpsg, type Candidate } from './stac';

/** Scene classification (SCL) codes that hide the ground. */
const SHADOW = 3;
const CLOUD = new Set([8, 9, 10]);
/** No data and saturated or defective pixels. */
const INVALID = new Set([0, 1]);

export const MIN_COVERAGE = 0.95;
export const MAX_OBSCURED = 0.2;
export const STRIP_SIZE = 6;
const MAX_CHECKED = 36;
const CONCURRENCY = 6;

export type CheckedScene = Candidate & {
  grid: AoiGrid;
  /** Shares of the AOI, 0 to 1. Cloud and shadow are shares of the covered part. */
  coverage: number;
  cloud: number;
  shadow: number;
  obscured: number;
  /** 1 where the ground is visible inside the AOI. */
  clear: Uint8Array;
};

export type IndexStats = {
  date: string;
  sceneId: string;
  clearShare: number;
  pixels: number;
  mean: number;
  p10: number;
  median: number;
  p90: number;
};

export type SceneSelection = {
  /** Every date that passed the coverage and cloud limits, oldest first. */
  usable: CheckedScene[];
  /** Up to six of them for the filmstrip, oldest first. */
  strip: CheckedScene[];
  checked: number;
  failed: number;
  /** Set when the limits had to be relaxed to show anything. */
  relaxed: 'coverage' | 'cloud' | null;
};

async function checkScene(candidate: Candidate, grid: AoiGrid, signal: AbortSignal): Promise<CheckedScene> {
  const [scl] = await readOnGrid(await openAsset(candidate.scene, 'SCL'), grid, signal);
  const clear = new Uint8Array(scl.length);
  let covered = 0;
  let cloud = 0;
  let shadow = 0;
  for (let i = 0; i < scl.length; i++) {
    if (!grid.inside[i] || scl[i] === 0) continue;
    covered++;
    if (CLOUD.has(scl[i])) cloud++;
    else if (scl[i] === SHADOW) shadow++;
    else if (!INVALID.has(scl[i])) clear[i] = 1;
  }
  const share = (count: number) => (covered ? count / covered : 0);
  return {
    ...candidate,
    grid,
    clear,
    coverage: grid.insideCount ? covered / grid.insideCount : 0,
    cloud: share(cloud),
    shadow: share(shadow),
    obscured: covered ? share(cloud + shadow) : 1
  };
}

/** Split candidates into equal time slices so the picks show change through the whole period. */
function timeSlices<T extends { date: string }>(items: T[], start: Date, end: Date): T[][] {
  const slices: T[][] = Array.from({ length: STRIP_SIZE }, () => []);
  const span = end.getTime() - start.getTime();
  for (const item of items) {
    const position = (Date.parse(item.date) - start.getTime()) / span;
    slices[Math.min(STRIP_SIZE - 1, Math.max(0, Math.floor(position * STRIP_SIZE)))].push(item);
  }
  return slices;
}

/**
 * Six evenly spaced target days, first to last, each taking the nearest free date.
 * Obscured pixels count as extra distance: 1% weighs the same as one day.
 */
export function pickStrip(usable: CheckedScene[], start: Date, end: Date): CheckedScene[] {
  const picked = new Set<CheckedScene>();
  // Newest target first, so the latest clear date is always offered.
  for (let step = STRIP_SIZE - 1; step >= 0; step--) {
    const target = start.getTime() + (step / (STRIP_SIZE - 1)) * (end.getTime() - start.getTime());
    const cost = (scene: CheckedScene) =>
      Math.abs(Date.parse(scene.date) - target) / 86_400_000 + scene.obscured * 100;
    const [best] = usable.filter((scene) => !picked.has(scene)).sort((a, b) => cost(a) - cost(b));
    if (best) picked.add(best);
  }
  return [...picked].sort((a, b) => a.date.localeCompare(b.date));
}

export async function selectScenes(
  candidates: Candidate[],
  aoi: Polygon,
  start: Date,
  end: Date,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void
): Promise<SceneSelection> {
  // Drop footprints that cannot cover the AOI before reading any pixels.
  const bestFootprint = Math.max(0, ...candidates.map((candidate) => candidate.footprint));
  const requiredFootprint = Math.min(MIN_COVERAGE, bestFootprint - 0.02);
  const covering = candidates.filter((candidate) => candidate.footprint >= requiredFootprint);

  // Check the least cloudy scenes of each time slice first.
  const perSlice = MAX_CHECKED / STRIP_SIZE;
  const toCheck = timeSlices(covering, start, end).flatMap((slice) =>
    slice.sort((a, b) => a.sceneCloud - b.sceneCloud).slice(0, perSlice)
  );

  const grids = new Map<number, AoiGrid>();
  const gridFor = (epsg: number) => {
    const grid = grids.get(epsg) ?? makeGrid(aoi, epsg, 20, 256);
    grids.set(epsg, grid);
    return grid;
  };

  let done = 0;
  let firstError: unknown = null;
  onProgress(0, toCheck.length);
  const results = await mapLimit(toCheck, CONCURRENCY, async (candidate) => {
    signal.throwIfAborted();
    try {
      return await checkScene(candidate, gridFor(sceneEpsg(candidate.scene)), signal);
    } catch (error) {
      signal.throwIfAborted();
      firstError ??= error;
      return null;
    } finally {
      if (!signal.aborted) onProgress(++done, toCheck.length);
    }
  });
  const checked = results.filter((scene): scene is CheckedScene => scene !== null && scene.coverage > 0);
  if (toCheck.length && !checked.length && firstError) throw firstError;

  const bestCoverage = Math.max(0, ...checked.map((scene) => scene.coverage));
  const requiredCoverage = Math.min(MIN_COVERAGE, bestCoverage - 0.02);
  const covered = checked.filter((scene) => scene.coverage >= requiredCoverage);
  const clear = covered.filter((scene) => scene.obscured <= MAX_OBSCURED);
  const usable = (clear.length ? clear : covered).sort((a, b) => a.date.localeCompare(b.date));
  return {
    usable,
    strip: pickStrip(usable, start, end),
    checked: checked.length,
    failed: toCheck.length - results.filter(Boolean).length,
    relaxed: !clear.length ? 'cloud' : bestCoverage < MIN_COVERAGE ? 'coverage' : null
  };
}

const quantile = (sorted: Float32Array, q: number): number => {
  const position = (sorted.length - 1) * q;
  const below = Math.floor(position);
  const above = Math.min(below + 1, sorted.length - 1);
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
};

async function sceneStats(scene: CheckedScene, index: SpectralIndex, signal: AbortSignal): Promise<IndexStats | null> {
  const names = bandsOf(index);
  const bands = await Promise.all(
    names.map(async (name) => (await readOnGrid(await openAsset(scene.scene, name), scene.grid, signal))[0])
  );
  const offset = reflectanceOffset(scene.scene);
  const values = new Float32Array(scene.grid.insideCount);
  let count = 0;
  let sum = 0;
  for (let i = 0; i < scene.clear.length; i++) {
    if (!scene.clear[i]) continue;
    const value = indexValue(index, bands.map((band) => band[i]), offset);
    if (Number.isNaN(value)) continue;
    values[count++] = value;
    sum += value;
  }
  if (!count) return null;
  const sorted = values.subarray(0, count).sort();
  return {
    date: scene.date,
    sceneId: scene.scene.id,
    clearShare: count / scene.grid.insideCount,
    pixels: count,
    mean: sum / count,
    p10: quantile(sorted, 0.1),
    median: quantile(sorted, 0.5),
    p90: quantile(sorted, 0.9)
  };
}

export async function timeSeries(
  scenes: CheckedScene[],
  index: SpectralIndex,
  signal: AbortSignal
): Promise<{ stats: IndexStats[]; failed: number }> {
  let failed = 0;
  const results = await mapLimit(scenes, CONCURRENCY, async (scene) => {
    signal.throwIfAborted();
    try {
      return await sceneStats(scene, index, signal);
    } catch {
      signal.throwIfAborted();
      failed++;
      return null;
    }
  });
  return { stats: results.filter((stats): stats is IndexStats => stats !== null), failed };
}

/** True-colour preview of the AOI, transparent outside it. */
export async function drawThumbnail(scene: CheckedScene, aoi: Polygon, canvas: HTMLCanvasElement, signal: AbortSignal) {
  const grid = makeGrid(aoi, scene.grid.epsg, 10, 220);
  const [red, green, blue] = await readOnGrid(await openAsset(scene.scene, 'visual'), grid, signal);
  const image = new ImageData(grid.cols, grid.rows);
  for (let i = 0; i < grid.inside.length; i++) {
    if (!grid.inside[i] || (!red[i] && !green[i] && !blue[i])) continue;
    image.data.set([red[i], green[i], blue[i], 255], i * 4);
  }
  canvas.width = grid.cols;
  canvas.height = grid.rows;
  canvas.getContext('2d')?.putImageData(image, 0, 0);
}
