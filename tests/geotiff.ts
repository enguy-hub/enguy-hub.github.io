export type Raster = {
  /** Width and height in pixels, a multiple of the tile size. */
  size: number;
  bands: 1 | 3;
  /** The archive packs some bands into 15 bits, which `patches/` adds support for. */
  bits: 8 | 15 | 16;
  epsg: number;
  west: number;
  north: number;
  pixelSize: number;
  value: (col: number, row: number, band: number) => number;
};

const TILE = 256;
const BYTES = { 3: 2, 4: 4, 12: 8 } as const;
type Tag = [tag: number, type: keyof typeof BYTES, values: number[]];

/** An uncompressed, tiled GeoTIFF. Like the real ones, it can be read in parts. */
export function makeGeoTiff({ size, bands, bits, epsg, west, north, pixelSize, value }: Raster): Buffer {
  const perSide = size / TILE;
  const tileBytes = (TILE * TILE * bands * bits) / 8;
  const tiles = Array.from({ length: perSide ** 2 }, (_, tile) => {
    const data = Buffer.alloc(tileBytes);
    let sample = 0;
    let next = 0;
    let waiting = 0;
    let waitingBits = 0;
    for (let row = 0; row < TILE; row++) {
      for (let col = 0; col < TILE; col++) {
        for (let band = 0; band < bands; band++, sample++) {
          const v = value((tile % perSide) * TILE + col, Math.floor(tile / perSide) * TILE + row, band);
          if (bits === 8) data[sample] = v;
          else if (bits === 16) data.writeUInt16LE(v, sample * 2);
          else {
            // Packed without gaps, highest bit first.
            waiting = (waiting << 15) | v;
            for (waitingBits += 15; waitingBits >= 8; ) {
              waitingBits -= 8;
              data[next++] = waiting >> waitingBits;
            }
            waiting &= (1 << waitingBits) - 1;
          }
        }
      }
    }
    return data;
  });

  const geographic = epsg === 4326;
  const tags: Tag[] = [
    [256, 4, [size]],
    [257, 4, [size]],
    [258, 3, Array(bands).fill(bits)],
    [259, 3, [1]], // no compression
    [262, 3, [bands === 3 ? 2 : 1]], // RGB or greyscale
    [277, 3, [bands]],
    [284, 3, [1]], // bands stored together
    [322, 4, [TILE]],
    [323, 4, [TILE]],
    [324, 4, tiles.map(() => 0)], // tile positions, set below
    [325, 4, tiles.map(() => tileBytes)],
    [339, 3, Array(bands).fill(1)], // unsigned integers
    [33550, 12, [pixelSize, pixelSize, 0]],
    [33922, 12, [0, 0, 0, west, north, 0]],
    [34735, 3, [1, 1, 0, 3, 1024, 0, 1, geographic ? 2 : 1, 1025, 0, 1, 1, geographic ? 2048 : 3072, 0, 1, epsg]]
  ];
  let end = 8 + 2 + tags.length * 12 + 4;
  const positions = tags.map(([, type, values]) => {
    const bytes = BYTES[type] * values.length;
    if (bytes <= 4) return 0;
    const position = end;
    end += bytes;
    return position;
  });
  tags.find(([tag]) => tag === 324)![2] = tiles.map((_, tile) => end + tile * tileBytes);

  const header = Buffer.alloc(end);
  header.write('II');
  header.writeUInt16LE(42, 2);
  header.writeUInt32LE(8, 4);
  header.writeUInt16LE(tags.length, 8);
  tags.forEach(([tag, type, values], i) => {
    const entry = 10 + i * 12;
    header.writeUInt16LE(tag, entry);
    header.writeUInt16LE(type, entry + 2);
    header.writeUInt32LE(values.length, entry + 4);
    if (positions[i]) header.writeUInt32LE(positions[i], entry + 8);
    values.forEach((v, k) => {
      const at = (positions[i] || entry + 8) + k * BYTES[type];
      if (type === 12) header.writeDoubleLE(v, at);
      else if (type === 4) header.writeUInt32LE(v, at);
      else header.writeUInt16LE(v, at);
    });
  });
  return Buffer.concat([header, ...tiles]);
}
