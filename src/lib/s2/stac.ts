import type { MultiPolygon, Polygon } from 'geojson';
import { fetchJson } from './async';
import { pointInRing, samplePoints } from './geo';

export const COLLECTION = 'sentinel-2-l2a';
const STAC_URL = 'https://planetarycomputer.microsoft.com/api/stac/v1';
const PAGE_SIZE = 200;
const MAX_PAGES = 4;

export type SceneItem = {
  id: string;
  collection?: string;
  geometry: Polygon | MultiPolygon;
  assets: Record<string, { href: string }>;
  properties: {
    datetime: string;
    platform?: string;
    'eo:cloud_cover'?: number;
    'proj:epsg'?: number;
    'proj:code'?: string;
    's2:mgrs_tile'?: string;
    's2:processing_baseline'?: string;
    's2:mean_solar_zenith'?: number;
    // Scenes catalogued since late 2026 use these names instead.
    'grid:code'?: string;
    'view:sun_elevation'?: number;
    'sat:relative_orbit'?: number;
  };
};

type SearchPage = {
  features: SceneItem[];
  links?: { rel: string; href: string; method?: string; body?: Record<string, unknown>; merge?: boolean }[];
};

export type Candidate = {
  scene: SceneItem;
  date: string;
  /** Share of the AOI inside the scene footprint, 0 to 1. */
  footprint: number;
  sceneCloud: number;
};

export const sceneUrl = (id: string) => `${STAC_URL}/collections/${COLLECTION}/items/${encodeURIComponent(id)}`;

export function sceneEpsg(scene: SceneItem): number {
  const epsg = scene.properties['proj:epsg'] ?? Number(scene.properties['proj:code']?.split(':')[1]);
  if (!Number.isFinite(epsg)) throw new Error(`Scene ${scene.id} has no projection code.`);
  return epsg;
}

export function sceneTile({ properties }: SceneItem): string {
  return properties['s2:mgrs_tile'] ?? properties['grid:code']?.replace('MGRS-', '') ?? 'Unknown';
}

export function sunElevation({ properties }: SceneItem): number | null {
  const zenith = properties['s2:mean_solar_zenith'];
  return properties['view:sun_elevation'] ?? (zenith === undefined ? null : 90 - zenith);
}

/** From processing baseline 04.00 on, digital numbers carry a -1000 offset. */
export function reflectanceOffset(scene: SceneItem): number {
  return Number(scene.properties['s2:processing_baseline'] ?? 0) >= 4 ? -1000 : 0;
}

export async function searchScenes(
  aoi: Polygon,
  start: Date,
  end: Date,
  signal: AbortSignal,
  collection = COLLECTION
): Promise<SceneItem[]> {
  const url = `${STAC_URL}/search`;
  let body: Record<string, unknown> = {
    collections: [collection],
    intersects: aoi,
    datetime: `${start.toISOString()}/${end.toISOString()}`,
    sortby: [{ field: 'datetime', direction: 'desc' }],
    limit: PAGE_SIZE
  };
  const scenes: SceneItem[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const result: SearchPage = await fetchJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal
    });
    scenes.push(...result.features);
    const next = result.links?.find((link) => link.rel === 'next');
    if (!next?.body || result.features.length === 0) break;
    body = next.merge ? { ...body, ...next.body } : next.body;
  }
  return scenes;
}

/** Positions of the points that fall inside a scene's footprint. */
export function footprintHits(points: number[][], geometry: Polygon | MultiPolygon): number[] {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return points.flatMap(([x, y], i) => (polygons.some((rings) => pointInRing(x, y, rings[0])) ? [i] : []));
}

/** Keep one scene per acquisition day: the best AOI overlap, then the least cloud, then the newest processing. */
export function bestScenePerDay(scenes: SceneItem[], aoi: Polygon): Candidate[] {
  const points = samplePoints(aoi.coordinates[0]);
  const byDay = new Map<string, Candidate>();
  for (const scene of scenes) {
    const candidate: Candidate = {
      scene,
      date: scene.properties.datetime.slice(0, 10),
      footprint: footprintHits(points, scene.geometry).length / points.length,
      sceneCloud: scene.properties['eo:cloud_cover'] ?? 100
    };
    const current = byDay.get(candidate.date);
    if (!current || isBetter(candidate, current)) byDay.set(candidate.date, candidate);
  }
  return [...byDay.values()].filter((candidate) => candidate.footprint > 0);
}

function isBetter(a: Candidate, b: Candidate): boolean {
  if (Math.abs(a.footprint - b.footprint) > 0.01) return a.footprint > b.footprint;
  if (a.sceneCloud !== b.sceneCloud) return a.sceneCloud < b.sceneCloud;
  return a.scene.id > b.scene.id;
}
