import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { pointInRing } from '../s2/geo';
import { type Zone, type ZoneId, zones } from './rules';
import data from './zones.json';

type Point = [number, number];
type Places = FeatureCollection<Polygon | MultiPolygon, { name: string; zones: Partial<Record<ZoneId, 'all' | 'part'>> }>;

export const areas = data as FeatureCollection<Polygon, { id: ZoneId }>;

/** What applies at a spot or in an area. */
export interface Answer {
  /** The district or postcode, when the visitor searched for one. */
  title?: string;
  /** Outline of the district or postcode area. */
  outline?: Polygon | MultiPolygon;
  found: { zone: Zone; part: boolean }[];
  notes: string[];
}

/** A search that found nothing. The message is for the visitor. */
export class NoPlace extends Error {}

const METRES_PER_DEGREE = 111_320;

/** Distance in metres to the outline. Flat geometry is exact enough within one city. */
function distanceTo(ring: number[][], [lng, lat]: Point) {
  const scale = METRES_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
  const points = ring.map(([x, y]) => [(x - lng) * scale, (y - lat) * METRES_PER_DEGREE]);
  let nearest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [dx, dy] = [points[i][0] - ax, points[i][1] - ay];
    const along = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(ax + along * dx, ay + along * dy));
  }
  return nearest;
}

/** The outlines are not exact, so a spot just outside a zone gets a warning. */
export function rulesAt(point: Point, visible: (id: ZoneId) => boolean = () => true): Answer {
  const answer: Answer = { found: [], notes: [] };
  for (const zone of zones.filter(({ id }) => visible(id))) {
    const ring = areas.features.find(({ properties }) => properties.id === zone.id)!.geometry.coordinates[0];
    if (pointInRing(...point, ring)) answer.found.push({ zone, part: false });
    else if (distanceTo(ring, point) < zone.margin) {
      answer.notes.push(
        `Close to zone ${zone.number}, ${zone.name}. This map is not exact enough to decide here, so follow the rules of that zone too.`
      );
    }
  }
  return answer;
}

/** Upper case, accents and spellings such as "ue" for "ü" make no difference. */
const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/([aou])e/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Districts have double names, so "Haidhausen" also finds Au-Haidhausen. The closest kind of match wins. */
function matchDistricts(text: string, names: string[]) {
  const wanted = plain(text);
  const matches = [
    (name: string) => plain(name) === wanted,
    (name: string) => name.split('-').some((part) => plain(part) === wanted),
    (name: string) => wanted.length > 2 && plain(name).includes(wanted)
  ];
  return matches.map((match) => names.filter(match)).find((found) => found.length) ?? [];
}

/**
 * Looks up a postcode or district in a file that comes with the site, so nothing is sent anywhere.
 * Gives a list of names when several districts match.
 */
export async function search(text: string): Promise<Answer | string[]> {
  const { default: file } = await import('./places.json');
  const places = (file as unknown as Places).features;
  const postcode = text.match(/\b\d{5}\b/)?.[0];
  const names = places.map(({ properties }) => properties.name).filter((name) => /^\D/.test(name));
  const matches = postcode ? [postcode] : matchDistricts(text.replace(/,?\s*(münchen|muenchen|munich)\s*$/i, ''), names);
  if (matches.length > 1) return matches;

  const area = places.find(({ properties }) => properties.name === matches[0]);
  if (!area) {
    throw new NoPlace(
      postcode
        ? `${postcode} is not a postcode in the city of Munich. Other towns have their own rules, so check with yours.`
        : 'No district of Munich has this name. Try your postcode, or click your street on the map. Streets cannot be searched.'
    );
  }
  const found = zones
    .filter(({ id }) => area.properties.zones[id])
    .map((zone) => ({ zone, part: area.properties.zones[zone.id] === 'part' }));
  const notes = found.some(({ part }) => part) ? ['Click your street on the map to see which rules apply there.'] : [];
  return { title: postcode ? `${postcode} München` : area.properties.name, outline: area.geometry, found, notes };
}
