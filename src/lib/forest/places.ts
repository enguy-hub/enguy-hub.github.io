import type { Polygon } from 'geojson';
import { box } from '../s2/geo';

/** A place is always compared from 2020 to `lastYear` first, because its description depends on it. */
export type Preset = { id: string; label: string; note: string; area: Polygon; lastYear: number };

/**
 * Plots near Pleiku in Vietnam's Central Highlands, checked with the explorer in December 2026. They follow no property
 * lines. OpenStreetMap maps the crop of the rubber and tea estates. For the coffee area, only the region is known.
 */
export const EUDR_EXAMPLES: Preset[] = [
  {
    id: 'eudr-coffee',
    label: 'Coffee area in Ia Grai, no loss found',
    note: 'Small farms west of Pleiku that kept their tree cover. The crop on this plot is not confirmed',
    area: box(107.8815, 13.9914, 107.8859, 13.9958),
    lastYear: 2026
  },
  {
    id: 'eudr-rubber-cut',
    label: 'Rubber estate, partly cut',
    note: 'More than half of the trees were gone by 2026. A buyer would ask when and why',
    area: box(107.9987, 13.7782, 108.0047, 13.7842),
    lastYear: 2026
  },
  {
    id: 'eudr-tea',
    label: 'Biển Hồ tea estate, large loss',
    note: 'Mostly bare by 2026, with a new road. Tea is not covered by the EUDR',
    area: box(107.9939, 14.0682, 108.0019, 14.0762),
    lastYear: 2026
  }
];

/**
 * Places in Huế with much possible loss from 2020 to 2026, each of a different kind, checked in December 2026. Khe Tre
 * follows the river, so that harvests nearby are not counted.
 */
export const PRESETS: Preset[] = [
  {
    id: 'phu-bai',
    label: 'Phú Bài',
    note: 'Large bare site beside the industrial zone, where trees stood in 2020',
    area: box(107.678, 16.345, 107.712, 16.378),
    lastYear: 2026
  },
  {
    id: 'binh-dien',
    label: 'Bình Điền',
    note: 'Plantation hills by the Hương Điền reservoir',
    area: box(107.43, 16.33, 107.53, 16.42),
    lastYear: 2026
  },
  {
    id: 'river-khe-tre',
    label: 'Khe Tre',
    note: 'Where a side river joins the Tả Trạch, a wide gravel bed has replaced trees',
    // prettier-ignore
    area: { type: 'Polygon', coordinates: [[[107.7059, 16.1753], [107.7118, 16.175], [107.7133, 16.1734], [107.7145, 16.1743], [107.7155, 16.1795], [107.7177, 16.1795], [107.7169, 16.1757], [107.7155, 16.1725], [107.715, 16.1665], [107.7125, 16.1665], [107.7123, 16.1706], [107.7108, 16.1727], [107.7059, 16.1725], [107.7059, 16.1753]]] },
    lastYear: 2026
  }
];

/** In the order of their numbers in the list and on the map. */
export const EXAMPLES: Preset[] = [...EUDR_EXAMPLES, ...PRESETS];
