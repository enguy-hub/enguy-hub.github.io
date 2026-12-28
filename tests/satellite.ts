import type { Polygon } from 'geojson';
import proj4 from 'proj4';
import { makeGeoTiff } from './geotiff';

/**
 * A stand-in for Microsoft Planetary Computer. Every image shows the same healthy forest, except:
 * - one date in each search is completely cloudy;
 * - after 2020, a square of exactly 100 hectares in the middle has lost its trees.
 */
export const IMAGE_HOST = 'sentinel2l2a01.blob.core.windows.net';
export const DATES_PER_SEARCH = 8;
export const TRUE_COLOUR = [60, 120, 40];

const SIZE = 512;
const PIXEL = 40;
/** 25 pixels of 40 m are 1 km. */
const LOSS_PIXELS = 25;
const CLOUDY_DATE = 3;

type Search = { collections: string[]; intersects: Polygon; datetime: string };

export function search({ collections, intersects, datetime }: Search) {
  const ring = intersects.coordinates[0];
  const middle = (axis: number) => {
    const values = ring.map((point) => point[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const [lon, lat] = [middle(0), middle(1)];
  const [start, end] = datetime.split('/').map((date) => Date.parse(date));
  const geometry: Polygon = {
    type: 'Polygon',
    coordinates: [[[lon - 1, lat - 1], [lon + 1, lat - 1], [lon + 1, lat + 1], [lon - 1, lat + 1], [lon - 1, lat - 1]]]
  };

  if (collections[0] === 'esa-worldcover') {
    const year = new Date(start).getUTCFullYear();
    const href = `https://${IMAGE_HOST}/4326/${lon},${lat}/trees/map.tif`;
    const properties = { datetime: new Date(start).toISOString() };
    return { features: [{ id: `ESA_WorldCover_${year}_test`, collection: collections[0], geometry, properties, assets: { map: { href } } }] };
  }

  const epsg = 32600 + Math.floor((lon + 180) / 6) + 1;
  const features = Array.from({ length: DATES_PER_SEARCH }, (_, i) => {
    const date = new Date(start + ((i + 0.5) / DATES_PER_SEARCH) * (end - start));
    const kind = i === CLOUDY_DATE ? 'cloudy' : date.getUTCFullYear() > 2020 ? 'after' : 'before';
    const names = ['SCL', 'visual', 'B02', 'B03', 'B04', 'B05', 'B08', 'B8A', 'B11', 'B12'];
    return {
      id: `S2A_TEST_${date.toISOString().slice(0, 10)}`,
      collection: collections[0],
      geometry,
      properties: {
        datetime: date.toISOString(),
        platform: 'sentinel-2a',
        'eo:cloud_cover': 5,
        'proj:epsg': epsg,
        's2:mgrs_tile': 'TEST',
        's2:processing_baseline': '05.11',
        's2:mean_solar_zenith': 40
      },
      assets: Object.fromEntries(
        names.map((name) => [name, { href: `https://${IMAGE_HOST}/${epsg}/${lon},${lat}/${kind}/${name}.tif` }])
      )
    };
  });
  return { features };
}

/** Stored values include the archive's offset of 1000. NDVI is 0.5, and NBR falls from 0.67 to -0.14. */
const HEALTHY: Record<string, number> = { B04: 2000, B08: 4000, B8A: 4000, B12: 1600 };
const CLEARED: Record<string, number> = { ...HEALTHY, B8A: 2500, B12: 3000 };

const images = new Map<string, Buffer>();

export function image(path: string): Buffer {
  const known = images.get(path);
  if (known) return known;
  const [, epsgText, place, kind, file] = path.split('/');
  const epsg = Number(epsgText);
  const centre = place.split(',').map(Number) as [number, number];
  const asset = file.replace('.tif', '');
  let raster: Buffer;
  if (epsg === 4326) {
    const pixelSize = 0.001;
    const half = (SIZE / 2) * pixelSize;
    raster = makeGeoTiff({ size: SIZE, bands: 1, bits: 8, epsg, west: centre[0] - half, north: centre[1] + half, pixelSize, value: () => 10 });
  } else {
    const [x, y] = proj4('EPSG:4326', `EPSG:${epsg}`).forward(centre).map((v) => Math.round(v / PIXEL) * PIXEL);
    const half = (SIZE / 2) * PIXEL;
    const from = Math.floor((SIZE - LOSS_PIXELS) / 2);
    const inLoss = (v: number) => v >= from && v < from + LOSS_PIXELS;
    raster = makeGeoTiff({
      size: SIZE,
      bands: asset === 'visual' ? 3 : 1,
      bits: asset === 'visual' || asset === 'SCL' ? 8 : 15,
      epsg,
      west: x - half,
      north: y + half,
      pixelSize: PIXEL,
      value: (col, row, band) => {
        if (asset === 'SCL') {
          // In the sample area, the small cloud hides about 0.2% and the large one about 7%.
          const reach = kind === 'small-cloud' ? 4 : kind === 'large-cloud' ? 20 : 0;
          const inCloud = Math.abs(col - SIZE / 2) < reach && Math.abs(row - SIZE / 2) < reach;
          return kind === 'cloudy' || inCloud ? 9 : 4;
        }
        if (asset === 'visual') return TRUE_COLOUR[band];
        return (kind === 'after' && inLoss(col) && inLoss(row) ? CLEARED : HEALTHY)[asset] ?? 3000;
      }
    });
  }
  images.set(path, raster);
  return raster;
}
