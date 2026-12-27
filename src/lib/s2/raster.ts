import { GeoTIFF, defaultDecoderPool } from '@developmentseed/geotiff';
import { fetchJson } from './async';
import type { AoiGrid } from './geo';
import { COLLECTION, type SceneItem } from './stac';

const SAS_URL = 'https://planetarycomputer.microsoft.com/api/sas/v1/token';
/** Renew this long before expiry so in-flight tiles never carry a dead token. */
export const RENEW_MARGIN_MS = 5 * 60_000;

type Sas = { token: string; expires: number };
/** One token per STAC collection. */
const sasRequests = new Map<string, Promise<Sas>>();

async function requestSas(collection: string): Promise<Sas> {
  const response = await fetchJson<{ token: string; 'msft:expiry': string }>(`${SAS_URL}/${collection}`);
  const expires = Date.parse(response['msft:expiry']);
  if (!response.token || !(expires > Date.now())) {
    throw new Error('Planetary Computer returned an invalid access token.');
  }
  return { token: response.token, expires };
}

export async function getSas(collection = COLLECTION): Promise<Sas> {
  const known = sasRequests.get(collection);
  const current = await known?.catch(() => null);
  if (current && current.expires - RENEW_MARGIN_MS > Date.now()) return current;
  // Another caller may have asked for a new token while this one waited.
  const newer = sasRequests.get(collection);
  if (newer && newer !== known) return newer;
  const request = requestSas(collection);
  sasRequests.set(collection, request);
  request.catch(() => {
    if (sasRequests.get(collection) === request) sasRequests.delete(collection);
  });
  return request;
}

const opened = new Map<string, { token: string; file: Promise<GeoTIFF> }>();

/** Open one asset of a scene, reusing its header until the access token changes. */
export async function openAsset(scene: SceneItem, asset: string): Promise<GeoTIFF> {
  const href = scene.assets[asset]?.href;
  if (!href) throw new Error(`Scene ${scene.id} has no ${asset} asset.`);
  const { token } = await getSas(scene.collection);
  const cached = opened.get(href);
  if (cached?.token === token) return cached.file;
  // Reads answered from the browser's cache come without the ETag, so the library takes the file for a changed one.
  const file = GeoTIFF.fromUrl(`${href}?${token}`, { requestInit: { cache: 'no-store' } });
  opened.set(href, { token, file });
  file.catch(() => {
    if (opened.get(href)?.file === file) opened.delete(href);
  });
  return file;
}

export const clearOpenedAssets = () => opened.clear();

/** Nearest-neighbour read of every band onto the grid, from the coarsest adequate overview. 0 means no data. */
export async function readOnGrid(file: GeoTIFF, grid: AoiGrid, signal: AbortSignal): Promise<Uint16Array[]> {
  const level =
    [...file.overviews].reverse().find((overview) => overview.transform[0] <= grid.resolution * 1.01) ?? file;
  const [pixelWidth, , left, , pixelHeight, top] = level.transform;
  const colOf = (col: number) => Math.floor((grid.west + (col + 0.5) * grid.resolution - left) / pixelWidth);
  const rowOf = (row: number) => Math.floor((grid.north - (row + 0.5) * grid.resolution - top) / pixelHeight);

  const bands = Array.from({ length: file.count }, () => new Uint16Array(grid.cols * grid.rows));
  const colStart = Math.max(0, colOf(0));
  const colEnd = Math.min(level.width - 1, colOf(grid.cols - 1));
  const rowStart = Math.max(0, rowOf(0));
  const rowEnd = Math.min(level.height - 1, rowOf(grid.rows - 1));
  if (colStart > colEnd || rowStart > rowEnd) return bands;

  const width = colEnd - colStart + 1;
  const raster = await level.read({
    window: { colOff: colStart, rowOff: rowStart, width, height: rowEnd - rowStart + 1 },
    pool: defaultDecoderPool(),
    signal
  });
  for (let row = 0; row < grid.rows; row++) {
    const sourceRow = rowOf(row) - rowStart;
    if (sourceRow < 0 || sourceRow > rowEnd - rowStart) continue;
    for (let col = 0; col < grid.cols; col++) {
      const sourceCol = colOf(col) - colStart;
      if (sourceCol < 0 || sourceCol >= width) continue;
      const source = sourceRow * width + sourceCol;
      for (let band = 0; band < bands.length; band++) {
        bands[band][row * grid.cols + col] =
          raster.layout === 'pixel-interleaved'
            ? raster.data[source * bands.length + band]
            : raster.bands[band][source];
      }
    }
  }
  return bands;
}
