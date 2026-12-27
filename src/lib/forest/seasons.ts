import type { Season } from './composite';

/** The page lists these, and the explorer finds them by position. */
export const SEASONS: Season[] = [
  { label: 'February to August (Huế dry season)', firstMonth: 2, lastMonth: 8 },
  { label: 'January to April', firstMonth: 1, lastMonth: 4 },
  { label: 'May to September', firstMonth: 5, lastMonth: 9 },
  { label: 'All year', firstMonth: 1, lastMonth: 12 }
];
