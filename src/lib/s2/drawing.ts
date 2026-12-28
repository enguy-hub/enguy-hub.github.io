import type { Polygon } from 'geojson';
import type { Map as MapLibreMap } from 'maplibre-gl';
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
/** A long, thin area needs a huge pixel grid, however small its surface. */
const MAX_SPAN_KM = 100;
const KM_PER_DEGREE = 111.32;

/** Why an area cannot be analysed, or null when it can. */
export function areaProblem(polygon: Polygon, maxHa: number): 'large' | 'small' | null {
  const feature = { type: 'Feature' as const, properties: {}, geometry: polygon };
  const [west, south, east, north] = ringBounds(polygon.coordinates[0]);
  const width = (east - west) * Math.cos((((south + north) / 2) * Math.PI) / 180);
  if (Math.max(width, north - south) * KM_PER_DEGREE > MAX_SPAN_KM) return 'large';
  if (!ValidateMaxAreaSquareMeters(feature, maxHa * 10_000).valid) return 'large';
  return ValidateMinAreaSquareMeters(feature, MIN_AREA).valid ? null : 'small';
}

type AreaDrawing = {
  maxHa: number;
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
      const polygon = feature.geometry as Polygon;
      const problem = areaProblem(polygon, options.maxHa);
      if (problem === 'large') {
        reject(`That area is larger than ${options.maxHa.toLocaleString('en-GB')} ha or longer than ${MAX_SPAN_KM} km. Draw a smaller one.`);
      } else if (problem === 'small') {
        reject('That area is smaller than 1 ha. Draw a larger one.');
      } else {
        clearError();
        options.onArea(polygon);
      }
    }, 0);
  });
  buttons.rectangle.addEventListener('click', () => start('rectangle'));
  buttons.polygon.addEventListener('click', () => start('polygon'));
  return stop;
}
