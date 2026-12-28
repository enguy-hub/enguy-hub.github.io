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
  await page.getByRole('button', { name: /Bình Điền/ }).click();
  await expect(page.locator('#loss-area')).toHaveText('100 ha');
  await expect(page.locator('#loss-share')).toHaveText(/ in 1 patch$/);
  await expect(page.locator('#status')).toHaveText(/^5\. Bình Điền: 2020 and \d{4}$/);
  await expect(page.locator('#tree-map-note')).toBeHidden();

  // The tree map is newer than the first years on offer.
  await page.locator('#before').selectOption('2016');
  await page.getByRole('button', { name: 'Compare' }).click();
  await expect(page.locator('#status')).toHaveText(/^5\. Bình Điền: 2016 and \d{4}$/);
  await expect(page.locator('#tree-map-note')).toBeVisible();
  await expect(page.locator('#error')).toBeHidden();
  await checkOnBothScreens(page);
});

test('Forest Change Explorer shows an EUDR example with loss', async ({ page }) => {
  await page.goto('/demos/forest-change/');
  // The example brings its own settings.
  await page.locator('#before').selectOption('2018');
  await page.getByRole('button', { name: /partly cut/ }).click();
  await expect(page.locator('#status')).toHaveText('2. Rubber estate: 2020 and 2026');
  await expect(page.locator('#eudr-title')).toHaveText('Needs a closer look');
  await checkOnBothScreens(page);
});

test('Forest Change Explorer opens a place with its own years', async ({ page }) => {
  await page.goto('/demos/forest-change/');
  await page.locator('#before').selectOption('2018');
  await page.getByRole('button', { name: /^6\s*Khe Tre/ }).click();
  await expect(page.locator('#status')).toHaveText('6. Khe Tre: 2020 and 2026');
  await expect(page.locator('#loss-title')).toHaveText('Possible tree loss, 2020 to 2026');
});

test('Forest Change Explorer opens an example by its number on the map', async ({ page }) => {
  await page.goto('/demos/forest-change/');
  await expect(page.getByRole('button', { name: 'Open GeoJSON' })).toBeEnabled();
  const numbers = page.locator('.place-marker');
  await expect(numbers).toHaveCount(6);
  // Close together, but none covers another.
  const boxes = await Promise.all((await numbers.locator('.number').all()).map(async (number) => (await number.boundingBox())!));
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.width);
  }
  await numbers.nth(1).locator('.number').click();
  await expect(page.locator('#status')).toHaveText('2. Rubber estate: 2020 and 2026');
  await expect(numbers.first()).toBeHidden();
  await page.getByRole('button', { name: 'Clear area' }).click();
  await expect(numbers.first()).toBeVisible();
});

/** A square around a point, `size` degrees wide. */
const square = (lon: number, lat: number, size: number) => {
  const half = size / 2;
  return [[lon - half, lat - half], [lon + half, lat - half], [lon + half, lat + half], [lon - half, lat + half], [lon - half, lat - half]];
};
const geoJson = (content: unknown) => ({
  name: 'plots.geojson',
  mimeType: 'application/geo+json',
  buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content))
});
const plot = (name: string, type: string, coordinates: unknown) => ({ type: 'Feature', properties: { name }, geometry: { type, coordinates } });

test('Forest Change Explorer checks plots from a GeoJSON file', async ({ page }) => {
  const searched: number[][][] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/search')) searched.push(request.postDataJSON().intersects.coordinates[0]);
  });
  await page.goto('/demos/forest-change/');
  await expect(page.getByRole('button', { name: 'Open GeoJSON' })).toBeEnabled();
  await page.locator('#file').setInputFiles(
    geoJson({
      type: 'FeatureCollection',
      features: [
        // The trees are lost in the middle, which is a hole in this plot.
        plot('<b>Ring</b>', 'Polygon', [square(107.6, 16.2, 0.03), square(107.6, 16.2, 0.014)]),
        plot('Triangle', 'Polygon', [[[107.6, 16.2], [107.61, 16.2], [107.6, 16.21], [107.6, 16.2]]]),
        plot('Point', 'Point', [107.6, 16.2]),
        plot('Garden', 'Polygon', [square(107.6, 16.2, 0.0001)])
      ]
    })
  );
  await expect(page.locator('#status')).toHaveText('2 plots found. Choose one to check.');
  await expect(page.locator('#plots-skipped')).toHaveText('Left out: 1 not a polygon, 1 smaller than 1 ha.');

  // Names are shown as text, never as HTML.
  const ring = page.locator('#plots').getByRole('button', { name: '<b>Ring</b>' });
  await ring.click();
  await expect(page.locator('#eudr-title')).toHaveText('No tree loss found');
  await expect(page.locator('#loss-area')).toHaveText('0 ha');
  await expect(ring).toHaveAttribute('aria-pressed', 'true');
  await expect(ring).toContainText(/^<b>Ring<\/b>0 ha of possible loss, 2020 to \d{4}$/);
  await checkOnBothScreens(page);

  // The image search gets the box around a plot, not its outline.
  searched.length = 0;
  await page.locator('#plots').getByRole('button', { name: 'Triangle' }).click();
  await expect(page.locator('#eudr-title')).toHaveText('Needs a closer look');
  expect(searched.length).toBeGreaterThan(0);
  for (const outline of searched) expect(outline).toHaveLength(5);

  // Another first year says nothing about the cut-off date.
  await page.locator('#before').selectOption('2018');
  await page.getByRole('button', { name: 'Compare' }).click();
  await expect(page.locator('#eudr-title')).toHaveText('Not checked against the EUDR');
});

test('Forest Change Explorer explains why it cannot use a file', async ({ page }) => {
  await page.goto('/demos/forest-change/');
  await expect(page.getByRole('button', { name: 'Open GeoJSON' })).toBeEnabled();
  const cases: [content: unknown, message: string | RegExp][] = [
    ['PK not json', 'This is not a GeoJSON file.'],
    [{ type: 'FeatureCollection', features: [] }, 'The file has no plots.'],
    [plot('Metres', 'Polygon', [square(780_000, 1_790_000, 500)]), /not longitude and latitude in degrees/],
    [{ ...plot('UTM', 'Polygon', []), crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::32648' } } }, /another coordinate system/],
    [plot('Country', 'Polygon', [square(107.6, 16.2, 2)]), /^No plot can be checked: 1 larger than 40,000 ha or too long\.$/],
    [{ type: 'Polygon', coordinates: 'wrong' }, 'No plot can be checked: 1 not a valid outline.'],
    [' '.repeat(5_000_001), 'The file is larger than 5 MB.']
  ];
  for (const [content, message] of cases) {
    await page.locator('#file').setInputFiles(geoJson(content));
    await expect(page.locator('#error-text')).toHaveText(message);
  }
});
