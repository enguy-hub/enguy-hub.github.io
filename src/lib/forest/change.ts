import type { Polygon } from 'geojson';
import type { AoiGrid } from '../s2/geo';
import { openAsset } from '../s2/raster';
import { searchScenes } from '../s2/stac';
import type { Composite } from './composite';
import { readAtPoints, type GridPoints } from './warp';

/** ESA WorldCover classes: tree cover and mangroves. */
const TREES = new Set([10, 95]);
/** Smaller patches are mostly noise. Half a hectare is also the smallest area the FAO counts as forest. */
export const MIN_PATCH_HA = 0.5;

/** The WorldCover edition closest to the first year; there are only two. */
export const treeMapYear = (before: number): 2020 | 2021 => (before <= 2020 ? 2020 : 2021);

/** 1 where ESA WorldCover maps trees. */
export async function readTrees(
  aoi: Polygon,
  grid: AoiGrid,
  pointsIn: (epsg: number) => GridPoints,
  year: 2020 | 2021,
  signal: AbortSignal
): Promise<Uint8Array> {
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31));
  const tiles = (await searchScenes(aoi, start, end, signal, 'esa-worldcover')).filter(({ id }) =>
    id.includes(`_${year}_`)
  );
  if (!tiles.length) throw new Error('No tree-cover map was found for this area.');
  const trees = new Uint8Array(grid.cols * grid.rows);
  const points = pointsIn(4326);
  for (const tile of tiles) {
    const [classes] = await readAtPoints(await openAsset(tile, 'map'), grid, points, signal);
    for (let i = 0; i < trees.length; i++) if (TREES.has(classes[i])) trees[i] = 1;
  }
  return trees;
}

export type Change = {
  /** Fall in NBR from the first to the second year, on mapped trees seen in both; NaN elsewhere. */
  drop: Float32Array;
  treeHa: number;
  /** Mapped trees that were hidden by cloud in one of the years. */
  hiddenHa: number;
};

export function compare(before: Composite, after: Composite, trees: Uint8Array, grid: AoiGrid): Change {
  const drop = new Float32Array(trees.length).fill(NaN);
  let compared = 0;
  let hidden = 0;
  for (let i = 0; i < trees.length; i++) {
    if (!trees[i] || !grid.inside[i]) continue;
    drop[i] = before.nbr[i] - after.nbr[i];
    if (Number.isNaN(drop[i])) hidden++;
    else compared++;
  }
  const pixelHa = grid.resolution ** 2 / 10_000;
  return { drop, treeHa: compared * pixelHa, hiddenHa: hidden * pixelHa };
}

/** Pixels whose NBR fell by at least `threshold`, in connected patches of at least `MIN_PATCH_HA`. */
export function findLoss(drop: Float32Array, grid: AoiGrid, threshold: number) {
  const { cols, rows, resolution } = grid;
  const pixelHa = resolution ** 2 / 10_000;
  const minPixels = Math.ceil(MIN_PATCH_HA / pixelHa);
  const loss = new Uint8Array(drop.length);
  const seen = new Uint8Array(drop.length);
  let pixels = 0;
  let patches = 0;
  for (let first = 0; first < drop.length; first++) {
    if (seen[first] || !(drop[first] >= threshold)) continue;
    seen[first] = 1;
    const patch = [first];
    for (let next = 0; next < patch.length; next++) {
      const col = patch[next] % cols;
      const row = Math.floor(patch[next] / cols);
      for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
        for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
          const neighbour = r * cols + c;
          if (seen[neighbour] || !(drop[neighbour] >= threshold)) continue;
          seen[neighbour] = 1;
          patch.push(neighbour);
        }
      }
    }
    if (patch.length < minPixels) continue;
    for (const pixel of patch) loss[pixel] = 1;
    pixels += patch.length;
    patches++;
  }
  return { loss, lossHa: pixels * pixelHa, patches };
}
