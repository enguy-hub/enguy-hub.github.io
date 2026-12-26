import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { DATES_PER_SEARCH, TRUE_COLOUR } from './satellite';

/** Colour in the middle of the map, as it appears on screen. */
async function colourAtCentre(page: Page): Promise<number[]> {
  const screenshot = (await page.locator('#map').screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    return [...context.getImageData(bitmap.width / 2, bitmap.height / 2, 1, 1).data].slice(0, 3);
  }, screenshot);
}

test('Sentinel-2 Explorer analyses the sample area', async ({ page }) => {
  await page.goto('/demos/s2-explorer/');
  await page.getByRole('button', { name: 'Try a sample area' }).click();

  // The cloudy date is left out, and six of the others are offered.
  await expect(page.locator('#strip-note')).toHaveText(`6 of ${DATES_PER_SEARCH - 1} usable dates`);
  await expect(page.locator('#frames').getByRole('radio')).toHaveCount(6);
  await expect(page.locator('#status')).toHaveText(/^True colour, \d+ \w+ \d{4}$/);
  await expect
    .poll(async () => Math.max(...(await colourAtCentre(page)).map((v, band) => Math.abs(v - TRUE_COLOUR[band]))))
    .toBeLessThan(6);

  await expect(page.locator('#series-title')).toHaveText('NDVI over time');
  await expect(page.locator('#series-table tr')).toHaveCount(DATES_PER_SEARCH - 1);
  await expect(page.locator('#series-table tr').first().locator('td').nth(1)).toHaveText('0.500');

  await page.getByRole('button', { name: 'NDVI', exact: true }).click();
  await expect(page.locator('#status')).toHaveText(/^NDVI, \d+ \w+ \d{4}$/);
  await expect(page.locator('#error')).toBeHidden();
});

test('Sentinel-2 Explorer analyses a drawn rectangle', async ({ page }) => {
  await page.goto('/demos/s2-explorer/');
  const draw = page.getByRole('button', { name: 'Draw rectangle' });
  await draw.click();
  await expect(draw).toHaveAttribute('aria-pressed', 'true');
  const map = (await page.locator('#map').boundingBox())!;
  const [x, y] = [map.x + map.width / 2, map.y + map.height / 2];
  for (const offset of [-30, 30]) {
    await page.mouse.move(x + offset, y + offset);
    await page.mouse.click(x + offset, y + offset, { delay: 50 });
  }
  await expect(page.locator('#strip-note')).toHaveText(/usable dates/);
  await expect(draw).toHaveAttribute('aria-pressed', 'false');
});

test('Forest Change Explorer measures tree loss', async ({ page }) => {
  await page.goto('/demos/forest-change/');
  await page.getByRole('button', { name: /Nam Đông/ }).click();
  await expect(page.locator('#loss-area')).toHaveText('100 ha');
  await expect(page.locator('#loss-share')).toHaveText(/ in 1 patch$/);
  await expect(page.locator('#status')).toHaveText(/^Nam Đông: 2020 and \d{4}$/);
  await expect(page.locator('#error')).toBeHidden();
});
