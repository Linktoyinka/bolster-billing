import { expect, test, type Page } from '@playwright/test';

/**
 * Layout checks across real device widths. These set their own viewports, so they
 * run once, in the desktop project.
 */
const SIZES = [
  { name: 'small phone 320', width: 320, height: 568, touch: true },
  { name: 'phone 360', width: 360, height: 740, touch: true },
  { name: 'iPhone 390', width: 390, height: 844, touch: true },
  { name: 'large phone 430', width: 430, height: 932, touch: true },
  { name: 'tablet 768', width: 768, height: 1024, touch: true },
  { name: 'tablet landscape 1024', width: 1024, height: 768, touch: true },
  { name: 'laptop 1280', width: 1280, height: 800, touch: false },
];

async function noSidewaysScroll(page: Page, where: string) {
  const result = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.right > width + 1;
      })
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
    return { overflow: document.documentElement.scrollWidth - width, wide };
  });
  expect(result, `sideways scroll on ${where}`).toEqual({ overflow: 0, wide: [] });
}

/** Every visible button and link can be tapped with a finger. */
async function tapTargetsBigEnough(page: Page, where: string) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, summary')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        if (el.matches('input[type="checkbox"], input[type="radio"]')) return false; // label is the target
        if (el.closest('p, li > span, .skip')) return false; // links inside running text
        return r.height < 32;
      })
      .map((el) => `${el.textContent?.trim().slice(0, 30) || el.getAttribute('aria-label')}`),
  );
  expect(small, `small tap targets on ${where}`).toEqual([]);
}

/** The thing the tour points at is on screen and not hidden under the sticky header. */
async function highlightOnScreen(page: Page) {
  const target = page.locator('.tour-target');
  await expect(target).toHaveCount(1);
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const el = document.querySelector('.tour-target')!.getBoundingClientRect();
          const covered = Math.max(
            0,
            ...[...document.querySelectorAll('header.top, .tour')].map(
              (bar) => bar.getBoundingClientRect().bottom,
            ),
          );
          return el.top >= covered - 1 && el.bottom <= window.innerHeight + 1;
        }),
      { message: 'highlighted element is in view, below the header' },
    )
    .toBe(true);
}

async function dialogFits(page: Page, where: string) {
  const dialog = page.getByRole('dialog');
  const box = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x, `${where} dialog left edge`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${where} dialog right edge`).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.height, `${where} dialog height`).toBeLessThanOrEqual(viewport.height + 1);
  // The footer buttons stay reachable without scrolling the page.
  const footer = dialog.locator('footer');
  if (await footer.count()) await expect(footer).toBeInViewport();
  await noSidewaysScroll(page, `${where} dialog`);
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      hasTouch: size.touch,
      isMobile: size.touch && size.width < 768,
    });

    test.beforeEach(async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own viewport');
      await page.addInitScript(() => {
        if (!sessionStorage.getItem('started')) {
          localStorage.clear();
          sessionStorage.setItem('started', '1');
        }
      });
    });

    test('every screen fits, and the tour always points at something visible', async ({ page }) => {
      await page.goto('/');
      await dialogFits(page, 'welcome');
      await page.getByRole('button', { name: /Show me how it works/ }).click();

      // Contractor side.
      await noSidewaysScroll(page, 'contractor view');
      if (size.touch) await tapTargetsBigEnough(page, 'contractor view');
      for (let step = 1; step <= 3; step++) {
        await highlightOnScreen(page);
        await page.locator('.tour-target').click();
      }
      await highlightOnScreen(page); // the new bill, step 4

      await page.getByRole('button', { name: 'New change order' }).click();
      await dialogFits(page, 'change order form');
      await page.keyboard.press('Escape');

      // Homeowner side.
      await page.getByRole('button', { name: "Switch to Dana's view" }).click();
      await expect(page.getByRole('heading', { name: 'Hi Dana' })).toBeVisible();
      await noSidewaysScroll(page, 'homeowner portal');
      if (size.touch) await tapTargetsBigEnough(page, 'homeowner portal');

      await highlightOnScreen(page);
      await page.locator('.tour-target').click();
      await dialogFits(page, 'change order review');
      await page.getByLabel('Type your full name to sign').fill('Dana Reid');
      await page.getByRole('dialog').getByRole('checkbox').check();
      await page.getByRole('button', { name: 'Sign change order' }).click();

      await highlightOnScreen(page);
      await page.locator('.tour-target').click();
      const pay = page.getByRole('dialog');
      await pay.getByText('Work this covers').click();
      await dialogFits(page, 'payment request');
      await pay.getByRole('button', { name: /^Pay / }).click();
      await dialogFits(page, 'receipt');
      await pay.getByRole('button', { name: 'Done' }).click();

      await page.getByRole('button', { name: "Switch to Sam's view" }).click();
      await highlightOnScreen(page);
      await noSidewaysScroll(page, 'contractor view after payment');
    });
  });
}
