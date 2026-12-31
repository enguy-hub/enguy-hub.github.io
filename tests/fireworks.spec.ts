import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// A click during a zoom stops it halfway, which slow computers run into. Without motion, the map jumps to its place.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const DEMO = '/demos/munich-nye-fireworks/';
const popup = (page: Page) => page.locator('.maplibregl-popup-content');

test('the fireworks map shows, hides and explains its zones', async ({ page }) => {
  await page.goto(DEMO);
  await expect(page.locator('#zone-switch')).toBeVisible();
  await expect(page.locator('#zone-switch legend')).toHaveText('New Year’s Eve 2026–2027');
  await expect(page.locator('.zone-pin')).toHaveCount(3);

  await page.getByLabel('3 · Around Hellabrunn Zoo').uncheck();
  await expect(page.locator('.zone-pin[data-zone="zoo"]')).toBeHidden();
  // Asking for a hidden zone brings it back.
  await page.getByRole('button', { name: 'Show on the map: zone 3' }).click();
  await expect(page.getByLabel('3 · Around Hellabrunn Zoo')).toBeChecked();

  // The middle of the map is now inside the zoo zone. Try again until the map has moved there.
  await expect(async () => {
    await page.locator('#map canvas').click();
    await expect(popup(page)).toContainText('3 · Around Hellabrunn Zoo', { timeout: 1000 });
  }).toPass();
  await expect(popup(page)).not.toContainText('2 · Inside the Mittlerer Ring');
});

test('the old town has the rules of two zones, and the edge of the map has none', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Zoom to zone 1' }).click();
  const pin = page.locator('.zone-pin[data-zone="old-town"]');
  await expect(async () => {
    const box = (await pin.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height + 3);
    await expect(popup(page)).toContainText('1 · Old town pedestrian zone', { timeout: 1000 });
  }).toPass();
  await expect(popup(page)).toContainText('2 · Inside the Mittlerer Ring');

  await page.reload();
  await expect(page.locator('#zone-switch')).toBeVisible();
  const canvas = page.locator('#map canvas');
  const { height } = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: 20, y: height - 20 } });
  await expect(popup(page)).toContainText('Outside the three zones');
});

test('the fireworks rules stay readable when the map cannot start', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  await page.goto(DEMO);
  await expect(page.locator('#map-status')).toContainText('The map could not be shown');
  await expect(page.locator('.zones li')).toHaveCount(3);
});
