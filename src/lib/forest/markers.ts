import { Marker, type Map as MapLibreMap } from 'maplibre-gl';
import type { Preset } from './places';
import { ringBounds } from '../s2/geo';

/** Room for one number, in pixels. */
const GAP = 27;
const ROUNDS = 200;

/** Move points apart until all are at least `gap` from each other. Returns how far each one moved. */
export function spread(points: [number, number][], gap: number): [number, number][] {
  const moved = points.map(([x, y]): [number, number] => [x, y]);
  for (let round = 0; round < ROUNDS; round++) {
    let settled = true;
    for (let i = 0; i < moved.length; i++) {
      for (let j = i + 1; j < moved.length; j++) {
        const dx = moved[j][0] - moved[i][0];
        const dy = moved[j][1] - moved[i][1];
        const distance = Math.hypot(dx, dy);
        if (distance >= gap - 0.5) continue;
        settled = false;
        // Points in exactly the same place part sideways.
        const [ux, uy] = distance ? [dx / distance, dy / distance] : [1, 0];
        const push = (gap - distance) / 2;
        moved[i][0] -= ux * push;
        moved[i][1] -= uy * push;
        moved[j][0] += ux * push;
        moved[j][1] += uy * push;
      }
    }
    if (settled) break;
  }
  return moved.map(([x, y], i) => [x - points[i][0], y - points[i][1]]);
}

/**
 * Numbers on the map that match those in the list. Where places lie close together, their numbers move apart and a line
 * leads to each place. They only serve the pointer: with a keyboard or screen reader, the list does the same.
 */
export function addNumbers(map: MapLibreMap, places: Preset[], onOpen: (position: number) => void) {
  const markers = places.map(({ area, label }, i) => {
    const element = document.createElement('div');
    const line = document.createElement('i');
    const number = document.createElement('span');
    element.className = 'place-marker';
    element.title = label;
    number.textContent = String(i + 1);
    number.className = 'number';
    element.append(line, number);
    element.addEventListener('click', (event) => {
      event.stopPropagation();
      onOpen(i);
    });
    const [west, south, east, north] = ringBounds(area.coordinates[0]);
    const marker = new Marker({ element }).setLngLat([(west + east) / 2, (south + north) / 2]).addTo(map);
    // The map gives markers a name and a role, which hidden elements must not have.
    element.removeAttribute('aria-label');
    element.removeAttribute('role');
    element.setAttribute('aria-hidden', 'true');
    return { marker, element, line };
  });
  const place = () => {
    const points = markers.map(({ marker }): [number, number] => {
      const { x, y } = map.project(marker.getLngLat());
      return [x, y];
    });
    spread(points, GAP).forEach(([x, y], i) => {
      const { marker, line } = markers[i];
      marker.setOffset([x, y]);
      line.style.width = `${Math.hypot(x, y)}px`;
      line.style.rotate = `${Math.atan2(-y, -x)}rad`;
    });
  };
  place();
  map.on('zoom', place);
  map.on('resize', place);
  return (visible: boolean) => {
    for (const { element } of markers) element.hidden = !visible;
  };
}
