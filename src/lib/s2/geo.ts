import proj4 from 'proj4';
import type { Polygon } from 'geojson';

export type Ring = number[][];

/** Even-odd test; the ring may be open or closed. */
export function pointInRing(x: number, y: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function ringBounds(ring: Ring): [number, number, number, number] {
  const xs = ring.map((point) => point[0]);
  const ys = ring.map((point) => point[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export const box = (west: number, south: number, east: number, north: number): Polygon => ({
  type: 'Polygon',
  coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]]
});

/** Regular sample points inside a ring, for quick overlap estimates. */
export function samplePoints(ring: Ring, perSide = 24): number[][] {
  const [west, south, east, north] = ringBounds(ring);
  const points: number[][] = [];
  for (let row = 0; row < perSide; row++) {
    for (let col = 0; col < perSide; col++) {
      const x = west + ((col + 0.5) / perSide) * (east - west);
      const y = south + ((row + 0.5) / perSide) * (north - south);
      if (pointInRing(x, y, ring)) points.push([x, y]);
    }
  }
  return points.length ? points : ring.slice(0, -1);
}

/** A north-up pixel grid in a scene's UTM zone, covering the AOI. */
export type AoiGrid = {
  epsg: number;
  resolution: number;
  west: number;
  north: number;
  cols: number;
  rows: number;
  /** 1 where the pixel centre falls inside the AOI. */
  inside: Uint8Array;
  insideCount: number;
};

/** Pixel sizes that Sentinel-2 COG overviews provide. */
const RESOLUTIONS = [10, 20, 40, 80, 160];

export function makeGrid(aoi: Polygon, epsg: number, minResolution: number, maxPixels: number): AoiGrid {
  const project = proj4('EPSG:4326', `EPSG:${epsg}`);
  const rings = aoi.coordinates.map((ring) => ring.map((point) => project.forward([point[0], point[1]])));
  const [west, south, east, north] = ringBounds(rings[0]);
  const extent = Math.max(east - west, north - south);
  const resolution =
    RESOLUTIONS.find((size) => size >= minResolution && extent / size <= maxPixels) ??
    RESOLUTIONS[RESOLUTIONS.length - 1];

  const gridWest = Math.floor(west / resolution) * resolution;
  const gridNorth = Math.ceil(north / resolution) * resolution;
  const cols = Math.max(1, Math.ceil((east - gridWest) / resolution));
  const rows = Math.max(1, Math.ceil((gridNorth - south) / resolution));
  const inside = new Uint8Array(cols * rows);
  let insideCount = 0;
  for (let row = 0; row < rows; row++) {
    // Find where the outline and any holes cross this row once, instead of testing every pixel against every corner.
    const y = gridNorth - (row + 0.5) * resolution;
    const crossings: number[] = [];
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y) crossings.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
      }
    }
    crossings.sort((a, b) => a - b);
    for (let col = 0, passed = 0; col < cols; col++) {
      const x = gridWest + (col + 0.5) * resolution;
      while (passed < crossings.length && crossings[passed] <= x) passed++;
      if (passed % 2) {
        inside[row * cols + col] = 1;
        insideCount++;
      }
    }
  }
  return { epsg, resolution, west: gridWest, north: gridNorth, cols, rows, inside, insideCount };
}
