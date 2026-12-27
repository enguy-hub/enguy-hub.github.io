import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** The WCAG 2.2 rules for levels A and AA, as far as they can be checked automatically. */
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
export const PHONE = { width: 360, height: 740 };
const COMPUTER = { width: 1280, height: 900 };

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  const problems = violations.flatMap(({ id, help, nodes }) =>
    nodes.map(({ target, failureSummary }) => `${id}: ${help}\n  ${target.join(' ')}\n  ${failureSummary}`)
  );
  expect.soft(problems.join('\n\n'), 'accessibility problems').toBe('');
}

/**
 * The page hides what sticks out sideways, so visitors would not see it. Wide tables, code and maps are fine, because
 * they scroll or are cropped in a box that fits.
 */
async function expectFits(page: Page) {
  const cutOff = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const inOwnBox = (element: Element) => {
      for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
        if (getComputedStyle(box).overflowX !== 'visible') return true;
      }
      return false;
    };
    return [...document.body.querySelectorAll('*')]
      .filter((element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      .filter((element) => element.getBoundingClientRect().right > width + 1 && !inOwnBox(element))
      .map((element) => `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}: ${element.textContent?.trim().slice(0, 40)}`);
  });
  expect.soft(cutOff, 'cut off at the right edge').toEqual([]);
}

/** Check the page as it is now for accessibility problems and cut-off content, on a phone and a computer screen. */
export async function checkOnBothScreens(page: Page) {
  for (const viewport of [PHONE, COMPUTER]) {
    await test.step(`${viewport.width} pixels wide`, async () => {
      await page.setViewportSize(viewport);
      await expectFits(page);
      await expectAccessible(page);
    });
  }
}
