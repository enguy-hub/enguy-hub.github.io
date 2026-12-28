import type { Polygon } from 'geojson';
import { areaProblem } from '../s2/drawing';

export type Plot = { name: string; polygon: Polygon };

export const MAX_FILE_BYTES = 5_000_000;
const MAX_PLOTS = 100;
const MAX_CORNERS = 20_000;
const MAX_NAME = 60;
/** The UTM zones used for the pixel grid end near these latitudes. */
const MAX_LATITUDE = 80;

/** A file is untrusted, so nothing about its structure is assumed. */
type Unknown = Record<string, unknown>;
const isObject = (value: unknown): value is Unknown => typeof value === 'object' && value !== null;
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** A closed ring of longitudes and latitudes without heights, or null if it is not one. */
function readRing(value: unknown): number[][] | null {
  const ring: number[][] = [];
  for (const point of listOf(value)) {
    const [lon, lat] = listOf(point);
    if (typeof lon !== 'number' || typeof lat !== 'number') return null;
    if (Math.abs(lon) > 180 || Math.abs(lat) > 90) {
      throw new Error('The coordinates are not longitude and latitude in degrees. Export the file as WGS 84 (EPSG:4326).');
    }
    if (Math.abs(lat) > MAX_LATITUDE) return null;
    ring.push([lon, lat]);
  }
  if (ring.length < 3) return null;
  const [first, last] = [ring[0], ring[ring.length - 1]];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push([...first]);
  return ring.length < 4 ? null : ring;
}

function readPolygon(value: unknown): Polygon | null {
  const rings = listOf(value).map(readRing);
  const coordinates = rings.filter((ring) => ring !== null);
  if (!rings.length || coordinates.length < rings.length) return null;
  return { type: 'Polygon', coordinates };
}

function nameOf(feature: Unknown): string | null {
  const properties = isObject(feature.properties) ? feature.properties : {};
  // ProductionPlace is the name that the EU's own system uses.
  for (const value of [properties.ProductionPlace, properties.name, properties.Name, feature.id]) {
    if ((typeof value === 'string' && value.trim()) || typeof value === 'number') {
      return String(value).trim().slice(0, MAX_NAME);
    }
  }
  return null;
}

/** The plots in a GeoJSON file, and how many shapes were left out for each reason. */
export function readPlots(text: string, maxHa: number): { plots: Plot[]; skipped: Map<string, number> } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This is not a GeoJSON file.');
  }
  if (!isObject(data)) throw new Error('This is not a GeoJSON file.');
  const crs = isObject(data.crs) && isObject(data.crs.properties) ? data.crs.properties.name : null;
  if (typeof crs === 'string' && !/CRS84|4326/i.test(crs)) {
    throw new Error('The file uses another coordinate system. Export it as WGS 84 (EPSG:4326).');
  }

  const plots: Plot[] = [];
  const skipped = new Map<string, number>();
  const skip = (reason: string) => skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
  const features = data.type === 'FeatureCollection' ? listOf(data.features) : [data];
  features.forEach((entry, position) => {
    const feature = isObject(entry) ? entry : {};
    const geometry = isObject(feature.geometry) ? feature.geometry : feature;
    if (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon') {
      skip('not a polygon');
      return;
    }
    const parts = geometry.type === 'Polygon' ? [geometry.coordinates] : listOf(geometry.coordinates);
    const name = nameOf(feature) ?? `Plot ${position + 1}`;
    parts.forEach((part, i) => {
      const polygon = readPolygon(part);
      const corners = polygon?.coordinates.reduce((sum, ring) => sum + ring.length, 0) ?? 0;
      const problem = polygon && areaProblem(polygon, maxHa);
      if (!polygon) skip('not a valid outline');
      else if (corners > MAX_CORNERS) skip('outline too detailed');
      else if (problem) skip(problem === 'small' ? 'smaller than 1 ha' : `larger than ${maxHa.toLocaleString('en-GB')} ha or too long`);
      else if (plots.length === MAX_PLOTS) skip(`beyond the first ${MAX_PLOTS} plots`);
      else plots.push({ name: parts.length > 1 ? `${name}, part ${i + 1}` : name, polygon });
    });
  });
  return { plots, skipped };
}

export const describeSkipped = (skipped: Map<string, number>) =>
  [...skipped].map(([reason, count]) => `${count} ${reason}`).join(', ');
