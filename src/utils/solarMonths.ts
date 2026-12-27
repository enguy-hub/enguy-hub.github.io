import { readFile } from 'node:fs/promises';

const solar = JSON.parse(await readFile('public/demos/factory-56-solar-yield/data/demo-data.json', 'utf8'));

/** kWh per kWp and month, in the scenario the solar demo opens with: panels tilted 20 degrees, facing south. */
export const months: number[] = solar.scenarios['20:0'].monthly_kwh_per_kwp;
