import type { Page } from '@playwright/test';
import { checkOnBothScreens, PHONE } from './accessibility';
import { expect, test } from './fixtures';
import { pages } from './pages';

// Pages load on the phone screen. Diagrams check only once, while they are drawn, whether they need to scroll.
test.use({ viewport: PHONE });

/** Some parts are drawn by scripts after the page has loaded. */
async function waitUntilDrawn(page: Page, path: string) {
  if (path.startsWith('/architecture/')) await expect(page.locator('code.language-mermaid')).toHaveCount(0);
  if (path === '/demos/factory-56-solar-yield/') await expect(page.locator('#layer-switch')).toBeVisible();
  if (path === '/demos/munich-nye-fireworks/') await expect(page.locator('#zone-switch')).toBeVisible();
}

for (const { path } of pages) {
  test(`${path} is accessible and fits`, async ({ page }) => {
    await page.goto(path);
    await waitUntilDrawn(page, path);
    await checkOnBothScreens(page);
  });
}
