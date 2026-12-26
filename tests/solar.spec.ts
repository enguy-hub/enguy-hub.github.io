import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const { scenarios } = JSON.parse(readFileSync('public/demos/factory-56-solar-yield/data/demo-data.json', 'utf8'));

async function estimate(page: Page, capacity: number, tilt: number) {
  await page.locator('#capacity').fill(String(capacity));
  await page.locator('#tilt').fill(String(tilt));
  await page.getByRole('button', { name: 'Update estimate' }).click();
  const mwh = (scenarios[`${tilt}:0`].annual_kwh_per_kwp * capacity) / 1000;
  const text = mwh.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  await expect(page.locator('#scenario-output')).toHaveText(`${text} MWh/year`);
}

test('Factory 56 shows its map and updates the estimate', async ({ page }) => {
  await page.goto('/demos/factory-56-solar-yield/');
  await estimate(page, 5000, 35);
  await expect(page.locator('#yield-chart rect')).toHaveCount(12);
  await expect(page.locator('#layer-switch')).toBeVisible();
  await page.getByLabel('OpenStreetMap', { exact: true }).check();
  await expect(page.locator('.site-pin')).toBeVisible();
});

test('Factory 56 still estimates when the map cannot start', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  await page.goto('/demos/factory-56-solar-yield/');
  await expect(page.locator('#site-boundary-status')).toContainText('The map could not be shown');
  await estimate(page, 2000, 10);
});
