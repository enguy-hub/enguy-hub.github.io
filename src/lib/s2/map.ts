import type { Polygon } from 'geojson';
import {
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  type RasterSourceSpecification,
  setWorkerUrl,
  type StyleSpecification
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { ringBounds } from './geo';

setWorkerUrl(maplibreWorkerUrl);

/** Satellite and aerial images from Esri, as a background. */
export const satelliteBackground: RasterSourceSpecification = {
  type: 'raster',
  tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
  tileSize: 256,
  maxzoom: 19,
  attribution:
    '© Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community · <a href="https://goto.arcgisonline.com/maps/World_Imagery" target="_blank" rel="noreferrer">Terms of use</a>'
};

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
