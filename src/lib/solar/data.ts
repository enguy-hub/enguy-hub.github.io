import type { Feature, Polygon } from 'geojson';

const DATA_URL = '/demos/factory-56-solar-yield/data/demo-data.json';

/** Results per kWp of installed capacity. */
export type Scenario = {
  annual_kwh_per_kwp: number;
  annual_yield_range_kwh_per_kwp: { min: number; max: number };
  monthly_kwh_per_kwp: number[];
};

export type SiteYear = {
  total_energy_input_mwh: number;
  energy_after_heat_supply_mwh: number;
  external_electricity_mwh: number;
  pv_generation_mwh: number;
  pv_pct_total_energy: number;
  pv_pct_external_electricity: number;
};

export type SolarData = {
  schema_version: number;
  generated_at_utc: string;
  site_report: { latest: SiteYear };
  boundary: Feature<Polygon>;
  weather: {
    start_year: number;
    end_year: number;
    valid_years: number[];
    grid_latitude: number;
    grid_longitude: number;
  };
  /** Keyed by `tilt:direction`, where direction is -90 (east), 0 (south) or 90 (west). */
  scenarios: Record<string, Scenario | undefined>;
};

export async function loadData(): Promise<SolarData> {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`Static data file returned ${response.status}`);
  const data = (await response.json()) as Partial<SolarData>;
  if (
    data.schema_version !== 1 ||
    !data.site_report?.latest ||
    data.boundary?.type !== 'Feature' ||
    data.boundary.geometry?.type !== 'Polygon' ||
    !Array.isArray(data.weather?.valid_years) ||
    !data.scenarios?.['20:0']
  ) {
    throw new Error('The bundled data file has an invalid or unsupported format.');
  }
  return data as SolarData;
}
