import { defaultDecoderPool, type GeoTIFF } from '@developmentseed/geotiff';
import proj4 from 'proj4';
import type { AoiGrid } from '../s2/geo';

const METRES_PER_DEGREE = 111_320;

/** Centre of every grid pixel in another coordinate system. */
export type GridPoints = { x: Float64Array; y: Float64Array; resolution: number };

/** Images of one area can come in several UTM zones, so each zone gets its own set of points, made once. */
export function gridPointsIn(grid: AoiGrid): (epsg: number) => GridPoints {
  const known = new Map<number, GridPoints>();
  return (epsg) => {
    const cached = known.get(epsg);
    if (cached) return cached;
    const size = grid.cols * grid.rows;
    const points: GridPoints = {
      x: new Float64Array(size),
      y: new Float64Array(size),
      resolution: epsg === 4326 ? grid.resolution / METRES_PER_DEGREE : grid.resolution
    };
    const project = epsg === grid.epsg ? null : proj4(`EPSG:${grid.epsg}`, `EPSG:${epsg}`);
    for (let i = 0; i < size; i++) {
      if (!grid.inside[i]) continue;
      const x = grid.west + ((i % grid.cols) + 0.5) * grid.resolution;
      const y = grid.north - (Math.floor(i / grid.cols) + 0.5) * grid.resolution;
      [points.x[i], points.y[i]] = project ? project.forward([x, y]) : [x, y];
    }
    known.set(epsg, points);
    return points;
  };
}

/** Nearest-neighbour read of every band at the grid pixels, from the coarsest adequate overview. 0 means no data. */
export async function readAtPoints(
  file: GeoTIFF,
  grid: AoiGrid,
  points: GridPoints,
  signal: AbortSignal
): Promise<Uint16Array[]> {
  const level =
    [...file.overviews].reverse().find((overview) => overview.transform[0] <= points.resolution * 1.01) ?? file;
  const [pixelWidth, , left, , pixelHeight, top] = level.transform;
  const size = grid.cols * grid.rows;
  const cols = new Int32Array(size).fill(-1);
  const rows = new Int32Array(size);
  let colStart = Infinity;
  let colEnd = -1;
  let rowStart = Infinity;
  let rowEnd = -1;
  for (let i = 0; i < size; i++) {
    if (!grid.inside[i]) continue;
    const col = Math.floor((points.x[i] - left) / pixelWidth);
    const row = Math.floor((points.y[i] - top) / pixelHeight);
    if (col < 0 || row < 0 || col >= level.width || row >= level.height) continue;
    cols[i] = col;
    rows[i] = row;
    if (col < colStart) colStart = col;
    if (col > colEnd) colEnd = col;
    if (row < rowStart) rowStart = row;
    if (row > rowEnd) rowEnd = row;
  }

  const bands = Array.from({ length: file.count }, () => new Uint16Array(size));
  if (colEnd < 0) return bands;
  const width = colEnd - colStart + 1;
  const raster = await level.read({
    window: { colOff: colStart, rowOff: rowStart, width, height: rowEnd - rowStart + 1 },
    pool: defaultDecoderPool(),
    signal
  });
  for (let i = 0; i < size; i++) {
    if (cols[i] < 0) continue;
    const source = (rows[i] - rowStart) * width + cols[i] - colStart;
    for (let band = 0; band < bands.length; band++) {
      bands[band][i] =
        raster.layout === 'pixel-interleaved'
          ? raster.data[source * bands.length + band]
          : raster.bands[band][source];
    }
  }
  return bands;
}
