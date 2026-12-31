import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { type GeoJSONSource, LngLatBounds, type Map as MapLibreMap, Marker, Popup } from 'maplibre-gl';
import { createBaseMap, foldCredits } from '../s2/map';
import { type ZoneId, zones } from './rules';
import { type Answer, areas, rulesAt } from './search';

const NOTHING: FeatureCollection = { type: 'FeatureCollection', features: [] };
const CENTER: [number, number] = [11.568, 48.138];
const CREDITS =
  'Zones: <a href="https://stadt.muenchen.de/dam/jcr:12ecc44f-b2b0-4306-a1ff-f2d58367b9dc/Amtsblatt_34_online.pdf" target="_blank" rel="noreferrer">City of Munich, Amtsblatt 34/2026</a>, redrawn';

const fillId = (id: ZoneId) => `${id}-fill`;
const lineId = (id: ZoneId) => `${id}-line`;

function areaOf(id: ZoneId): Feature<Polygon> {
  const area = areas.features.find(({ properties }) => properties.id === id);
  if (!area) throw new Error(`No outline for ${id}.`);
  return area;
}

function boundsOf(outlines: (Polygon | MultiPolygon)[]) {
  const bounds = new LngLatBounds();
  for (const outline of outlines) {
    for (const [lng, lat] of outline.coordinates.flat(outline.type === 'Polygon' ? 1 : 2) as number[][]) bounds.extend([lng, lat]);
  }
  return bounds;
}

/** The rules as text, for a popup or a search. Zone 1 lies inside zone 2, so there can be two answers. */
export function describe({ title, outline, found, notes }: Answer) {
  const box = document.createElement('div');
  const add = (tag: 'strong' | 'p', text: string, className = '') => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    box.append(element);
  };
  if (title) add('p', title, 'place');
  for (const { zone, part } of found) {
    add('strong', `${zone.number} · ${zone.name}${part ? ' (part of this area)' : ''}`);
    add('p', `Banned: ${zone.banned}`);
    add('p', zone.when);
  }
  if (!found.length) {
    add('strong', outline ? 'No part is in the three zones' : 'Outside the three zones');
    add('p', 'The general rules still apply. Keep away from churches, hospitals, care homes and buildings that burn easily.');
  }
  for (const note of notes) add('p', note, 'note');
  return box;
}

export interface FireworksMap {
  /** Move to one zone, or to all of them. */
  show: (id?: ZoneId) => void;
  setVisible: (id: ZoneId, visible: boolean) => void;
  /** Outline a district or postcode area and move there, or remove the mark. */
  mark: (answer?: Answer) => void;
  /** Fit all zones again, after the size of the map has changed. */
  refit: () => void;
}

/** Calls back once the zones are drawn, so the controls only appear when they work. */
export function showMap(ready: (controls: FireworksMap) => void) {
  const map: MapLibreMap = createBaseMap(CENTER, 11, CREDITS);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pins = new Map<ZoneId, HTMLElement>();
  const everything = boundsOf(areas.features.map(({ geometry }) => geometry));
  const narrow = map.getContainer().clientWidth < 720;
  // On phones the list of zones covers the top of the map.
  const padding = narrow ? { top: 140, right: 24, bottom: 24, left: 24 } : 40;

  const show = (id?: ZoneId) =>
    map.fitBounds(id ? boundsOf([areaOf(id).geometry]) : everything, { padding, maxZoom: 16, duration: calm ? 0 : 700 });

  const refit = () => {
    map.resize();
    map.fitBounds(everything, { padding, duration: 0 });
  };

  refit();
  // On phones the credits and the legend need the same corner.
  if (narrow) map.once('load', () => foldCredits(map));

  map.once('style.load', () => {
    map.addSource('zones', { type: 'geojson', data: areas });
    // The large zone goes first, so the small one inside it stays visible.
    for (const { id, color } of [...zones].sort((a, b) => Number(b.id === 'ring') - Number(a.id === 'ring'))) {
      const shared = { source: 'zones', filter: ['==', ['get', 'id'], id] as ['==', ['get', string], string] };
      const opacity = id === 'ring' ? 0.14 : 0.35;
      map.addLayer({ ...shared, id: fillId(id), type: 'fill', paint: { 'fill-color': color, 'fill-opacity': opacity } });
      map.addLayer({ ...shared, id: lineId(id), type: 'line', paint: { 'line-color': color, 'line-width': 2.5 } });
    }

    for (const zone of zones) {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'zone-number zone-pin';
      pin.dataset.zone = zone.id;
      pin.textContent = String(zone.number);
      pin.addEventListener('click', (event) => {
        event.stopPropagation();
        show(zone.id);
      });
      new Marker({ element: pin }).setLngLat(zone.pin).addTo(map);
      pin.setAttribute('aria-label', `Zoom to zone ${zone.number}, ${zone.name}`);
      pins.set(zone.id, pin);
    }

    map.addSource('place', { type: 'geojson', data: NOTHING });
    map.addLayer({
      id: 'place-line',
      source: 'place',
      type: 'line',
      paint: { 'line-color': '#111418', 'line-width': 2, 'line-dasharray': [2, 1.5] }
    });

    const isVisible = (id: ZoneId) => map.getLayoutProperty(fillId(id), 'visibility') !== 'none';
    const place = map.getSource<GeoJSONSource>('place')!;

    map.on('click', ({ lngLat }) => {
      new Popup({ maxWidth: '290px' })
        .setLngLat(lngLat)
        .setDOMContent(describe(rulesAt([lngLat.lng, lngLat.lat], isVisible)))
        .addTo(map);
    });

    const mark = (answer?: Answer) => {
      place.setData(answer?.outline ? { type: 'Feature', properties: {}, geometry: answer.outline } : NOTHING);
      // The answer above the map may have changed its size.
      map.resize();
      if (answer?.outline) map.fitBounds(boundsOf([answer.outline]), { padding, maxZoom: 15, duration: calm ? 0 : 700 });
    };
    map.getCanvas().style.cursor = 'pointer';

    ready({
      show,
      mark,
      refit,
      setVisible(id, visible) {
        const visibility = visible ? 'visible' : 'none';
        map.setLayoutProperty(fillId(id), 'visibility', visibility);
        map.setLayoutProperty(lineId(id), 'visibility', visibility);
        const pin = pins.get(id);
        if (pin) pin.hidden = !visible;
      }
    });
  });
}
