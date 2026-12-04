import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem(
      'bolster-billing-tour-v1',
      JSON.stringify({ welcomed: true, active: false }),
    );
  });
});

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test('contractor view', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Kitchen remodel for Dana Reid' })).toBeVisible();
  await expectNoViolations(page);
  await expectNoSidewaysScroll(page);
});

test('change order form, empty and with errors', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'New change order' }).click();
  const form = page.getByRole('dialog', { name: 'New change order' });
  await expect(form).toBeVisible();
  await expectNoViolations(page);
  await form.getByRole('button', { name: 'Send to Dana Reid' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expectNoViolations(page);
  await expectNoSidewaysScroll(page);
});

test('homeowner portal', async ({ page }) => {
  await page.goto('/#/portal');
  await expect(page.getByRole('heading', { name: 'Hi Dana' })).toBeVisible();
  await expectNoViolations(page);
  await expectNoSidewaysScroll(page);
});

test('payment request and change order dialogs', async ({ page }) => {
  await page.goto('/#/portal');
  await page.getByRole('button', { name: /Review and pay INV-1003/ }).click();
  const pay = page.getByRole('dialog', { name: 'Payment request INV-1003' });
  await pay.getByText('Work this covers').click();
  await expectNoViolations(page);
  await expectNoSidewaysScroll(page);
  await pay.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: /Review change order 2/ }).click();
  const change = page.getByRole('dialog', { name: /Change order #2/ });
  await change.getByRole('button', { name: 'Sign change order' }).click();
  await expect(change.getByText('Type your first and last name.')).toBeVisible();
  await expectNoViolations(page);
  await expectNoSidewaysScroll(page);
});

test('the dialog traps Escape and hands focus back', async ({ page }) => {
  await page.goto('/#/portal');
  const open = page.getByRole('button', { name: /Review change order 2/ });
  await open.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(open).toBeFocused();
});
