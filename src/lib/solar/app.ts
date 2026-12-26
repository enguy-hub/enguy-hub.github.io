import { drawYieldChart } from './chart';
import { loadData, type Scenario, type SiteYear, type SolarData } from './data';
import { number, oneDecimal } from './format';

const MAX_CAPACITY = 100_000;
const MAX_TILT = 60;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}.`);
  return found as T;
}

const capacityInput = element<HTMLInputElement>('capacity');
const tiltInput = element<HTMLInputElement>('tilt');
const aspectInput = element<HTMLSelectElement>('aspect');
const updateButton = element<HTMLButtonElement>('run-estimate');
const boundaryStatus = element('site-boundary-status');

let shown: Scenario | null = null;

const text = (id: string, value: string) => (element(id).textContent = value);
const html = (id: string, value: string) => (element(id).innerHTML = value);
const withUnit = (value: string, unit: string) => `${value} <span class="metric-unit">${unit}</span>`;
const isCapacity = (value: number) => Number.isFinite(value) && value >= 1 && value <= MAX_CAPACITY;
const isTilt = (value: number) => Number.isInteger(value) && value >= 0 && value <= MAX_TILT;

function setStatus(message: string, isError = false) {
  text('status', message);
  element('status').classList.toggle('error', isError);
}

function setBoundaryStatus(message: string, isError = false) {
  boundaryStatus.textContent = message;
  boundaryStatus.classList.toggle('error', isError);
}

function renderReport(year: SiteYear) {
  const energy = (value: number) => withUnit(number(value), 'MWh/year');
  html('site-energy', energy(year.total_energy_input_mwh));
  html('site-energy-adjusted', energy(year.energy_after_heat_supply_mwh));
  html('site-import', energy(year.external_electricity_mwh));
  html('site-pv', energy(year.pv_generation_mwh));
  text(
    'site-pv-share',
    `Equals ${oneDecimal(year.pv_pct_total_energy)}% of total site energy input and ${oneDecimal(year.pv_pct_external_electricity)}% of external electricity totals · scale ratios only, not self-consumption shares`
  );
}

function renderEstimate(data: SolarData, scenario: Scenario) {
  shown = scenario;
  const capacity = Number(capacityInput.value);
  const annualMwh = (scenario.annual_kwh_per_kwp * capacity) / 1000;
  const specificYield = number(scenario.annual_kwh_per_kwp);
  const range = scenario.annual_yield_range_kwh_per_kwp;
  const { weather } = data;

  html('specific-yield', withUnit(specificYield, 'kWh/kWp/year'));
  text(
    'specific-yield-explanation',
    `On average, each 1 kWp of PV capacity is modeled to generate ${specificYield} kWh/year with these panel settings (2014–2023). Multiply by the system’s kWp to estimate total annual energy.`
  );
  html('yield-range', withUnit(`${number(range.min)}–${number(range.max)}`, 'kWh/kWp/year'));
  html('scenario-output', withUnit(oneDecimal(annualMwh), 'MWh/year'));
  text('scenario-capacity-label', `At assumed PV peak power: ${number(capacity)} kWp`);
  html(
    'calculation-example',
    `Example: <strong class="example-yield">${specificYield} kWh/kWp/year</strong> × <strong class="example-capacity">${number(capacity)} kWp</strong> ÷ 1,000 = <strong class="example-output">${oneDecimal(annualMwh)} MWh/year</strong>.`
  );
  drawYieldChart(element('yield-chart'), scenario.monthly_kwh_per_kwp, capacity);
  renderComparison(data.site_report.latest, capacity, annualMwh);
  text(
    'model-note',
    `ERA5 + pvlib · weather years ${weather.valid_years.join(', ')} · ` +
      `grid ${weather.grid_latitude.toFixed(3)}, ${weather.grid_longitude.toFixed(3)}. ` +
      `Bundle generated ${data.generated_at_utc}. No live weather or PVGIS request was made.`
  );
}

function renderComparison(site: SiteYear, capacity: number, annualMwh: number) {
  const value = (kind: string, content: string) => `<strong class="compare-value compare-${kind}">${content}</strong>`;
  const shareOfPv = oneDecimal((annualMwh / site.pv_generation_mwh) * 100);
  const shareOfEnergy = oneDecimal((annualMwh / site.total_energy_input_mwh) * 100);
  html(
    'scenario-comparison',
    `At the selected PV peak power of ${value('capacity', `${number(capacity)} kWp`)}, the modeled Factory 56 estimate is ${value('output', `${oneDecimal(annualMwh)} MWh/year`)}—${value('pv-share', `${shareOfPv}%`)} of Mercedes-Benz Werk Sindelfingen’s reported 2024 PV generation and ${value('energy-share', `${shareOfEnergy}%`)} of its site energy input.`
  );
}

function updateEstimate(data: SolarData) {
  const tilt = Number(tiltInput.value);
  if (!isCapacity(Number(capacityInput.value)) || !isTilt(tilt)) {
    setStatus('Enter a capacity from 1 to 100,000 kWp and a whole-number tilt from 0 to 60 degrees.', true);
    return;
  }
  const scenario = data.scenarios[`${tilt}:${aspectInput.value}`];
  if (!scenario) {
    setStatus('No precomputed result exists for these panel settings.', true);
    return;
  }
  renderEstimate(data, scenario);
  setStatus(
    `Static estimate ready · ${data.weather.start_year}–${data.weather.end_year} historical weather · capacity scaled in your browser.`
  );
}

function rescale(data: SolarData) {
  if (!shown) return;
  if (!isCapacity(Number(capacityInput.value))) {
    setStatus('Enter a capacity from 1 to 100,000 kWp.', true);
    return;
  }
  renderEstimate(data, shown);
}

async function start() {
  let data: SolarData | undefined;
  try {
    const loaded = await loadData();
    data = loaded;
    renderReport(loaded.site_report.latest);
    setBoundaryStatus(
      'Mapped works-area outline loaded from the bundled OpenStreetMap data; not a surveyed property boundary. '
    );
    updateButton.addEventListener('click', () => updateEstimate(loaded));
    capacityInput.addEventListener('input', () => rescale(loaded));
    updateButton.disabled = false;
    updateEstimate(loaded);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    setBoundaryStatus(`Could not load bundled site data: ${reason}. `, true);
    setStatus(`Could not load the static demo data: ${reason}`, true);
  }

  // Loaded separately, so the estimates still work if the map cannot start.
  try {
    const { showMap } = await import('./map');
    showMap(data?.boundary);
  } catch (error) {
    console.warn('Map:', error);
    setBoundaryStatus('The map could not be shown in this browser. The estimates still work. ', true);
  }
}

void start();
