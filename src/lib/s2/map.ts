import type { Polygon } from 'geojson';
import {
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type StyleSpecification
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { ringBounds } from './geo';

setWorkerUrl(maplibreWorkerUrl);

export function createBaseMap(
  center: [number, number],
  zoom: number,
  credits?: string,
  style: string | StyleSpecification = 'https://tiles.openfreemap.org/styles/positron'
): MapLibreMap {
  const map = new MapLibreMap({
    container: 'map',
    style,
    center,
    zoom,
    attributionControl: false
  });
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new AttributionControl({ compact: true, customAttribution: credits }), 'bottom-right');
  map.on('error', (event) => console.warn('Basemap:', event.error?.message));
  return map;
}

export function fitMap(map: MapLibreMap, polygon: Polygon) {
  const [west, south, east, north] = ringBounds(polygon.coordinates[0]);
  map.fitBounds([west, south, east, north], { padding: 48, maxZoom: 15, duration: 600 });
}

/** Fold the credits behind the (i) button so they never cover the legend. */
export function foldCredits(map: MapLibreMap) {
  map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
}
