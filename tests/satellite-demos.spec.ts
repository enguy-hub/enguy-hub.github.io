import type { Page } from '@playwright/test';
import { checkOnBothScreens } from './accessibility';
import { expect, test } from './fixtures';
import { DATES_PER_SEARCH, IMAGE_HOST, TRUE_COLOUR } from './satellite';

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

  // Every date is offered except the cloudy one.
  await expect(page.locator('#strip-note')).toHaveText(`${DATES_PER_SEARCH - 1} dates with at most 1% cloud that cover the whole area`);
  await expect(page.locator('#frames').getByRole('radio')).toHaveCount(DATES_PER_SEARCH - 1);
  // The dates span most of a year, so each one names its year.
  const days = await page.locator('#frames strong').allTextContents();
  expect(days.every((day) => /^\d+ \w+ \d{4}$/.test(day))).toBe(true);
  expect(Date.parse(days[days.length - 1]) - Date.parse(days[0])).toBeGreaterThan(300 * 86_400_000);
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

  // An index also shows its legend.
  await expect(page.locator('#legend')).toBeVisible();
  await page.getByText('Show values').click();
  await checkOnBothScreens(page);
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
  await expect(page.locator('#strip-note')).toHaveText(/dates? with at most 1% cloud that covers? the whole area/);
  await expect(draw).toHaveAttribute('aria-pressed', 'false');
});

/** Put a cloud in every image that has none. */
const addCloud = (page: Page, kind: 'small-cloud' | 'large-cloud') =>
  page.route((url) => url.hostname === IMAGE_HOST && url.pathname.endsWith('/SCL.tif'), (route) =>
    route.fallback({ url: route.request().url().replace(/before|after/, kind) })
  );

test('Sentinel-2 Explorer accepts dates with very little cloud', async ({ page }) => {
  await addCloud(page, 'small-cloud');
  await page.goto('/demos/s2-explorer/');
  await page.getByRole('button', { name: 'Try a sample area' }).click();
  await expect(page.locator('#strip-note')).toHaveText(`${DATES_PER_SEARCH - 1} dates with at most 1% cloud that cover the whole area`);
  await expect(page.locator('#frames .frame span').first()).toHaveText(/^0\.[1-9]% cloud$/);
});

test('Sentinel-2 Explorer shows the clearest dates when all have more cloud', async ({ page }) => {
  await addCloud(page, 'large-cloud');
  await page.goto('/demos/s2-explorer/');
  await page.getByRole('button', { name: 'Try a sample area' }).click();
  await expect(page.locator('#strip-note')).toHaveText(/^No date with at most 1% cloud covers the whole area\. Showing 6 of 7 usable dates$/);
  await expect(page.locator('#frames').getByRole('radio')).toHaveCount(6);
});

test('Forest Change Explorer measures tree loss', async ({ page }) => {
  await page.goto('/demos/forest-change/');
  await page.getByRole('button', { name: /Nam Đông/ }).click();
  await expect(page.locator('#loss-area')).toHaveText('100 ha');
  await expect(page.locator('#loss-share')).toHaveText(/ in 1 patch$/);
  await expect(page.locator('#status')).toHaveText(/^Nam Đông: 2020 and \d{4}$/);
  await expect(page.locator('#tree-map-note')).toBeHidden();

  // The tree map is newer than the first years on offer.
  await page.locator('#before').selectOption('2016');
  await page.getByRole('button', { name: 'Compare' }).click();
  await expect(page.locator('#status')).toHaveText(/^Nam Đông: 2016 and \d{4}$/);
  await expect(page.locator('#tree-map-note')).toBeVisible();
  await expect(page.locator('#error')).toBeHidden();
  await checkOnBothScreens(page);
});
