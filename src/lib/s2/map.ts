import type { Polygon } from 'geojson';
import { AttributionControl, Map as MapLibreMap, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawRectangleMode,
  TerraDrawRenderMode,
  ValidateMaxAreaSquareMeters,
  ValidateMinAreaSquareMeters
} from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import { ringBounds } from './geo';
import { clearError, element, setStatus, showError } from './messages';

const MIN_AREA = 10_000;

setWorkerUrl(maplibreWorkerUrl);

export function createBaseMap(center: [number, number], zoom: number, credits: string): MapLibreMap {
  const map = new MapLibreMap({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/positron',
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

type AreaDrawing = {
  maxKm2: number;
  startHint: string;
  onReady: () => void;
  /** Runs before each new drawing. */
  onStart: () => void;
  onArea: (polygon: Polygon) => void;
};

/** Connect the "Draw rectangle" and "Draw polygon" buttons. Returns a function that cancels a drawing. */
export function setUpDrawing(map: MapLibreMap, options: AreaDrawing): () => void {
  const buttons = {
    rectangle: element<HTMLButtonElement>('draw-rectangle'),
    polygon: element<HTMLButtonElement>('draw-polygon')
  };
  const styles = { fillColor: '#38bdf8', fillOpacity: 0.12, outlineColor: '#0284c7', outlineWidth: 2 } as const;
  const draw = new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map }),
    modes: [
      new TerraDrawRectangleMode({ modeName: 'rectangle', styles }),
      new TerraDrawPolygonMode({ modeName: 'polygon', styles }),
      new TerraDrawRenderMode({ modeName: 'static', styles: {} })
    ]
  });

  const stop = () => {
    if (!draw.enabled) return;
    draw.clear();
    draw.setMode('static');
    buttons.rectangle.setAttribute('aria-pressed', 'false');
    buttons.polygon.setAttribute('aria-pressed', 'false');
  };
  const start = (mode: 'rectangle' | 'polygon') => {
    options.onStart();
    draw.setMode(mode);
    buttons[mode].setAttribute('aria-pressed', 'true');
    setStatus(
      mode === 'rectangle'
        ? 'Click or tap two opposite corners.'
        : 'Click or tap each corner, then the first one again to finish.'
    );
  };
  const reject = (message: string) => {
    showError(message);
    setStatus(options.startHint);
  };

  map.once('load', () => {
    draw.start();
    draw.setMode('static');
    buttons.rectangle.disabled = false;
    buttons.polygon.disabled = false;
    setStatus(options.startHint);
    options.onReady();
  });
  draw.on('finish', (id) => {
    const feature = draw.getSnapshotFeature(id);
    // Terra Draw is still handling the event, so change its mode afterwards.
    setTimeout(() => {
      stop();
      if (feature?.geometry.type !== 'Polygon') return;
      if (!ValidateMaxAreaSquareMeters(feature, options.maxKm2 * 1_000_000).valid) {
        reject(`That area is larger than ${options.maxKm2} km². Draw a smaller one.`);
      } else if (!ValidateMinAreaSquareMeters(feature, MIN_AREA).valid) {
        reject('That area is smaller than 1 hectare. Draw a larger one.');
      } else {
        clearError();
        options.onArea(feature.geometry as Polygon);
      }
    }, 0);
  });
  buttons.rectangle.addEventListener('click', () => start('rectangle'));
  buttons.polygon.addEventListener('click', () => start('polygon'));
  return stop;
}
