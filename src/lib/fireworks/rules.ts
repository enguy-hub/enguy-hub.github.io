export type ZoneId = 'old-town' | 'ring' | 'zoo';

export interface Zone {
  id: ZoneId;
  /** The number on the map and in the list. */
  number: number;
  name: string;
  /** Used on the map and in the list, so it is a hex value that MapLibre can read. */
  color: string;
  banned: string;
  when: string;
  allowed: string;
  fine: string;
  /** Where the number stands on the map. */
  pin: [number, number];
}

/** From the three orders in the city's Amtsblatt 34/2026 of 10 December 2026. */
export const zones: Zone[] = [
  {
    id: 'old-town',
    number: 1,
    name: 'Old town pedestrian zone',
    color: '#a3126f',
    banned: 'Carrying or lighting fireworks: rockets, bangers, batteries, fountains and anything stronger.',
    when: '31 December, 21:00, to 1 January, 02:00',
    allowed: 'Sparklers and other category F1 items. Residents may carry fireworks to or from their home.',
    fine: 'Up to €1,000',
    pin: [11.5755, 48.1373]
  },
  {
    id: 'ring',
    number: 2,
    name: 'Inside the Mittlerer Ring',
    color: '#1f5fa8',
    banned: 'Lighting bangers: category F2 fireworks that only make a bang.',
    when: '31 December and 1 January, all day',
    allowed: 'Rockets, batteries and fountains, except in zone 1.',
    fine: 'Up to €50,000',
    pin: [11.548, 48.158]
  },
  {
    id: 'zoo',
    number: 3,
    name: 'Around Hellabrunn Zoo',
    color: '#8f4a00',
    banned: 'Lighting any category F2 fireworks, rockets and batteries included.',
    when: '31 December and 1 January, all day',
    allowed: 'Sparklers and other category F1 items are not part of this ban.',
    fine: 'Up to €50,000',
    pin: [11.5548, 48.0965]
  }
];
