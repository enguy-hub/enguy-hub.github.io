import type { Feature, Polygon } from 'geojson';
import { Marker, Popup, type StyleSpecification } from 'maplibre-gl';
import { createBaseMap, foldCredits } from '../s2/map';

/** Centre of the mapped works area, not a verified Factory 56 rooftop position. */
const SITE: [number, number] = [8.9893654, 48.6980728];
const OSM_CREDIT = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>';

const mapStyle = (boundary?: Feature<Polygon>): StyleSpecification => ({
  version: 8,
  sources: {
    satellite: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        '© Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community · <a href="https://goto.arcgisonline.com/maps/World_Imagery" target="_blank" rel="noreferrer">Terms of use</a>'
    },
    streets: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: OSM_CREDIT
    },
    outline: {
      type: 'geojson',
      data: boundary ?? { type: 'FeatureCollection', features: [] },
      attribution: OSM_CREDIT
    }
  },
  layers: [
    { id: 'satellite', type: 'raster', source: 'satellite' },
    { id: 'streets', type: 'raster', source: 'streets', layout: { visibility: 'none' } },
    { id: 'outline-fill', type: 'fill', source: 'outline', paint: { 'fill-color': '#f2b66d', 'fill-opacity': 0.06 } },
    { id: 'outline-line', type: 'line', source: 'outline', paint: { 'line-color': '#f2b66d', 'line-width': 3 } }
  ]
});

export function showMap(boundary?: Feature<Polygon>) {
  const map = createBaseMap(SITE, 12, undefined, mapStyle(boundary));

  const pin = document.createElement('div');
  pin.className = 'site-pin';
  new Marker({ element: pin })
    .setLngLat(SITE)
    .setPopup(
      new Popup({ offset: 12 }).setHTML(
        '<strong>Mercedes-Benz Werk Sindelfingen</strong><br>Factory 56 is within the mapped site; the exact rooftop coordinate is not verified.<br><a href="https://www.openstreetmap.org/way/431028336" target="_blank" rel="noreferrer">View mapped works feature</a>'
      )
    )
    .addTo(map);

  map.on('click', 'outline-fill', (event) => {
    // The pin sits inside the outline and has its own popup.
    if (pin.contains(event.originalEvent.target as Node)) return;
    new Popup()
      .setLngLat(event.lngLat)
      .setHTML(
        '<strong>Mercedes-Benz Werk Sindelfingen</strong><br>Community-mapped OpenStreetMap outline (way 431028336), not an official surveyed property boundary.'
      )
      .addTo(map);
  });
  map.on('mouseenter', 'outline-fill', () => (map.getCanvas().style.cursor = 'pointer'));
  map.on('mouseleave', 'outline-fill', () => (map.getCanvas().style.cursor = ''));

  const layers = document.getElementById('layer-switch') as HTMLFieldSetElement;
  const show = (id: string, visible: boolean) => map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
  const applyLayers = () => {
    const background = layers.querySelector<HTMLInputElement>('[name="background"]:checked')?.value;
    const outline = layers.querySelector<HTMLInputElement>('[name="outline"]')?.checked ?? true;
    show('satellite', background !== 'streets');
    show('streets', background === 'streets');
    show('outline-fill', outline);
    show('outline-line', outline);
  };
  // On phones the credits and the legend need the same corner.
  if (map.getContainer().clientWidth < 720) map.once('load', () => foldCredits(map));
  map.once('style.load', () => {
    layers.addEventListener('change', applyLayers);
    applyLayers();
    layers.hidden = false;
  });
}
