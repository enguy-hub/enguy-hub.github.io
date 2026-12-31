import type { Page } from '@playwright/test';
import { checkOnBothScreens } from './accessibility';
import { expect, test } from './fixtures';

// A click during a zoom stops it halfway, which slow computers run into. Without motion, the map jumps to its place.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const DEMO = '/demos/munich-nye-fireworks/';
const popup = (page: Page) => page.locator('.maplibregl-popup-content');
const result = (page: Page) => page.locator('#place-result');

async function searchFor(page: Page, text: string) {
  await page.getByLabel('District or postcode in Munich').fill(text);
  await page.getByRole('button', { name: 'Search' }).click();
}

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
  // The mouse can only click what is on the screen.
  await page.locator('#map').scrollIntoViewIfNeeded();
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

test('a postcode shows its zones, and nothing typed is sent anywhere', async ({ page, baseURL }) => {
  await page.goto(DEMO);
  await expect(page.locator('#place-search')).toBeVisible();
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));

  await searchFor(page, '80331');
  await expect(result(page)).toContainText('80331 München');
  await expect(result(page)).toContainText('1 · Old town pedestrian zone (part of this area)');
  await expect(result(page)).toContainText('2 · Inside the Mittlerer RingBanned');
  // From a whole address, only the postcode is used.
  await searchFor(page, 'Teststraße 1, 80999 München');
  await expect(result(page)).toContainText('No part is in the three zones');
  await searchFor(page, '85748');
  await expect(result(page)).toContainText('85748 is not a postcode in the city of Munich');

  expect(sent.filter((request) => /80331|80999|85748|Teststra/i.test(request))).toEqual([]);
  // Only the background map comes from another site.
  const others = sent.filter((request) => !request.startsWith(baseURL!) && request.startsWith('http'));
  expect(others.filter((request) => !request.startsWith('https://tiles.openfreemap.org/'))).toEqual([]);
  expect(new URL(page.url()).search).toBe('');
});

test('a district is found by its name or a part of it', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByLabel('2 · Inside the Mittlerer Ring').uncheck();
  await searchFor(page, 'haidhausen');
  await expect(result(page)).toContainText('Au-Haidhausen');
  await expect(result(page)).toContainText('2 · Inside the Mittlerer Ring (part of this area)');
  await expect(result(page)).toContainText('Click your street on the map');
  // The zone is shown again when it applies.
  await expect(page.getByLabel('2 · Inside the Mittlerer Ring')).toBeChecked();

  // Other districts contain these names too, but this one has exactly this name.
  await searchFor(page, 'Sendling');
  await expect(result(page).locator('.place')).toHaveText('Sendling');
  await searchFor(page, 'Schwanthalerhoehe, Munich');
  await expect(result(page).locator('.place')).toHaveText('Schwanthalerhöhe');

  await searchFor(page, 'Schwabing');
  await expect(result(page).getByRole('button')).toHaveText(['Schwabing-Freimann', 'Schwabing-West']);
  await checkOnBothScreens(page);
  await result(page).getByRole('button', { name: 'Schwabing-West' }).click();
  await expect(result(page).locator('.place')).toHaveText('Schwabing-West');

  await searchFor(page, 'Leopoldstraße 50');
  await expect(result(page)).toContainText('Streets cannot be searched');
});

test('satellite images are only loaded when chosen', async ({ page }) => {
  const images: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname === 'server.arcgisonline.com') images.push(request.url());
  });
  await page.goto(DEMO);
  await expect(page.getByLabel('Landmarks')).toBeChecked();
  await page.getByRole('button', { name: 'Show on the map: zone 3' }).click();
  await expect(async () => {
    await page.locator('#map canvas').click();
    await expect(popup(page)).toContainText('3 · Around Hellabrunn Zoo', { timeout: 1000 });
  }).toPass();
  expect(images).toEqual([]);
  await page.getByRole('button', { name: 'Close popup' }).click();

  await page.getByLabel('Satellite').check();
  await expect.poll(() => images.length).toBeGreaterThan(0);
  await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('Esri');
  await checkOnBothScreens(page);
  await page.getByLabel('Landmarks').check();
  await expect(page.locator('.maplibregl-ctrl-attrib')).not.toContainText('Esri');
});

test('a spot just outside a zone gets a warning', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Show on the map: zone 3' }).click();
  const canvas = page.locator('#map canvas');
  // Step left from the middle of the zone until the map says that the zone has just ended.
  await expect(async () => {
    const { width, height } = (await canvas.boundingBox())!;
    const answers: string[] = [];
    for (let x = width / 2; x > 0 && !answers.at(-1)?.includes('Close to zone 3'); x -= 6) {
      await canvas.click({ position: { x, y: height / 2 } });
      answers.push((await popup(page).textContent()) ?? '');
    }
    expect(answers.at(-1)).toContain('Close to zone 3');
  }).toPass();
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
  await expect(page.locator('#place-search')).toBeHidden();
});
