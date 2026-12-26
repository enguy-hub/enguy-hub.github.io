/**
 * Every index here is a normalised difference, (sum(plus) - sum(minus)) / (sum(plus) + sum(minus)),
 * so one definition drives the GPU layer, the statistics and the legend.
 */
export type IndexId = 'ndvi' | 'ndre' | 'ndmi' | 'ndwi' | 'bsi';

export type SpectralIndex = {
  id: IndexId;
  label: string;
  name: string;
  hint: string;
  plus: string[];
  minus: string[];
  /** Values mapped to the two ends of the ramp; anything beyond is clamped. */
  domain: [number, number];
  /** Evenly spaced ramp colours. */
  ramp: string[];
  low: string;
  high: string;
};

const GREENS = ['#fff8d5', '#d5e8a0', '#91c96f', '#3f9b4f', '#0a5a32'];

export const INDICES: SpectralIndex[] = [
  {
    id: 'ndvi',
    label: 'NDVI',
    name: 'Normalised difference vegetation index',
    hint: 'Green vegetation cover and vigour.',
    plus: ['B08'],
    minus: ['B04'],
    domain: [0, 0.9],
    ramp: GREENS,
    low: 'Bare or water',
    high: 'Dense vegetation'
  },
  {
    id: 'ndre',
    label: 'NDRE',
    name: 'Normalised difference red edge',
    hint: 'Chlorophyll in dense canopies, where NDVI saturates.',
    plus: ['B8A'],
    minus: ['B05'],
    domain: [0, 0.7],
    ramp: GREENS,
    low: 'Low chlorophyll',
    high: 'High chlorophyll'
  },
  {
    id: 'ndmi',
    label: 'NDMI',
    name: 'Normalised difference moisture index',
    hint: 'Water content of vegetation.',
    plus: ['B8A'],
    minus: ['B11'],
    domain: [-0.5, 0.5],
    ramp: ['#a4581a', '#dbab70', '#efefef', '#84b9f3', '#1757ac'],
    low: 'Dry',
    high: 'Moist'
  },
  {
    id: 'ndwi',
    label: 'NDWI',
    name: 'Normalised difference water index (McFeeters)',
    hint: 'Open water; positive values usually mean water.',
    plus: ['B03'],
    minus: ['B08'],
    domain: [-0.8, 0.8],
    ramp: ['#a4581a', '#dbab70', '#efefef', '#84b9f3', '#1757ac'],
    low: 'Land',
    high: 'Water'
  },
  {
    id: 'bsi',
    label: 'BSI',
    name: 'Bare soil index',
    hint: 'Exposed soil compared with vegetation.',
    plus: ['B11', 'B04'],
    minus: ['B08', 'B02'],
    domain: [-0.5, 0.5],
    ramp: ['#1757ac', '#84b9f3', '#efefef', '#dbab70', '#a4581a'],
    low: 'Vegetated',
    high: 'Bare soil'
  }
];

export const bandsOf = (index: SpectralIndex): string[] => [...index.plus, ...index.minus];

/** Reflectance floor: atmospheric correction can push dark pixels to zero or below. */
const MIN_REFLECTANCE = 0.0001;
const REFLECTANCE_SCALE = 10_000;

/** `samples` holds raw digital numbers in `bandsOf(index)` order. NaN means no data. */
export function indexValue(index: SpectralIndex, samples: number[], offset: number): number {
  let plus = 0;
  let minus = 0;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] === 0) return NaN;
    const reflectance = Math.max((samples[i] + offset) / REFLECTANCE_SCALE, MIN_REFLECTANCE);
    if (i < index.plus.length) plus += reflectance;
    else minus += reflectance;
  }
  return (plus - minus) / (plus + minus);
}

const glslFloat = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

function glslColour(hex: string): string {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  return `vec3(${channels.map((channel) => channel.toFixed(4)).join(', ')})`;
}

/** Shader module that turns composited bands (r, g, b, a in `bandsOf` order) into ramp colours. */
export function indexShader(index: SpectralIndex, offset: number) {
  const channels = ['color.r', 'color.g', 'color.b', 'color.a'].slice(0, bandsOf(index).length);
  const reflectance = (channel: string) =>
    `max((${channel} * 65535.0 + ${glslFloat(offset)}) / ${glslFloat(REFLECTANCE_SCALE)}, ${MIN_REFLECTANCE})`;
  const plus = channels.slice(0, index.plus.length).map(reflectance).join(' + ');
  const minus = channels.slice(index.plus.length).map(reflectance).join(' + ');
  const [low, high] = index.domain;
  const segments = index.ramp.length - 1;
  const mixes = index.ramp
    .slice(1)
    .map((hex, i) => `rampColour = mix(rampColour, ${glslColour(hex)}, clamp(position - ${glslFloat(i)}, 0.0, 1.0));`)
    .join('\n        ');

  return {
    // The name identifies the compiled shader, so it must change with the generated source.
    name: `s2_${index.id}_${Math.abs(offset)}`,
    inject: {
      'fs:DECKGL_FILTER_COLOR': `
        if (${channels.map((channel) => `${channel} == 0.0`).join(' || ')}) {
          discard;
        }
        float plusSum = ${plus};
        float minusSum = ${minus};
        float indexValue = (plusSum - minusSum) / (plusSum + minusSum);
        float position = clamp((indexValue - ${glslFloat(low)}) / ${glslFloat(high - low)}, 0.0, 1.0) * ${glslFloat(segments)};
        vec3 rampColour = ${glslColour(index.ramp[0])};
        ${mixes}
        color = vec4(rampColour, 1.0);
      `
    }
  };
}
