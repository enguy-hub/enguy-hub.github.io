import type { AoiGrid } from '../s2/geo';

/** A minimal single-band GeoTIFF: 32-bit floats, uncompressed, NaN for no data. */
export function writeGeoTiff(values: Float32Array, grid: AoiGrid): ArrayBuffer {
  const { cols, rows, resolution, west, north, epsg } = grid;
  const SHORT = 3;
  const LONG = 4;
  const DOUBLE = 12;
  const ASCII = 2;
  const bytesOf: Record<number, number> = { [ASCII]: 1, [SHORT]: 2, [LONG]: 4, [DOUBLE]: 8 };
  const tags: [tag: number, type: number, values: number[]][] = [
    [256, LONG, [cols]],
    [257, LONG, [rows]],
    [258, SHORT, [32]],
    [259, SHORT, [1]], // no compression
    [262, SHORT, [1]], // greyscale
    [273, LONG, [0]], // data position, set below
    [277, SHORT, [1]],
    [278, LONG, [rows]],
    [279, LONG, [values.length * 4]],
    [339, SHORT, [3]], // floating point
    [33550, DOUBLE, [resolution, resolution, 0]],
    [33922, DOUBLE, [0, 0, 0, west, north, 0]],
    // Projected coordinates, pixels are areas, and the EPSG code.
    [34735, SHORT, [1, 1, 0, 3, 1024, 0, 1, 1, 1025, 0, 1, 1, 3072, 0, 1, epsg]],
    [42113, ASCII, [...'nan\0'].map((letter) => letter.charCodeAt(0))]
  ];
  const directorySize = 2 + tags.length * 12 + 4;
  let extra = 8 + directorySize;
  const positions = tags.map(([, type, list]) => {
    const size = bytesOf[type] * list.length;
    if (size <= 4) return 0;
    const position = extra;
    extra += size + (size % 2);
    return position;
  });
  const dataStart = Math.ceil(extra / 4) * 4;
  tags.find(([tag]) => tag === 273)![2][0] = dataStart;

  const buffer = new ArrayBuffer(dataStart + values.length * 4);
  const view = new DataView(buffer);
  view.setUint16(0, 0x4949); // little-endian
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);
  view.setUint16(8, tags.length, true);
  tags.forEach(([tag, type, list], i) => {
    const entry = 10 + i * 12;
    view.setUint16(entry, tag, true);
    view.setUint16(entry + 2, type, true);
    view.setUint32(entry + 4, list.length, true);
    if (positions[i]) view.setUint32(entry + 8, positions[i], true);
    list.forEach((value, k) => {
      const at = (positions[i] || entry + 8) + k * bytesOf[type];
      if (type === DOUBLE) view.setFloat64(at, value, true);
      else if (type === LONG) view.setUint32(at, value, true);
      else if (type === SHORT) view.setUint16(at, value, true);
      else view.setUint8(at, value);
    });
  });
  for (let i = 0; i < values.length; i++) view.setFloat32(dataStart + i * 4, values[i], true);
  return buffer;
}
