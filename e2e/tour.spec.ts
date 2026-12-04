import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// A first-time visitor: nothing saved, so the welcome screen opens.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('started')) {
      localStorage.clear();
      sessionStorage.setItem('started', '1');
    }
  });
});

const bar = (page: Page) => page.getByRole('region', { name: 'Guided tour' });

async function expectStep(page: Page, n: number, title: string | RegExp) {
  await expect(bar(page).getByText(`Step ${n} of 6`)).toBeVisible();
  await expect(bar(page).getByRole('heading')).toHaveText(title);
}

/** The highlighted element is the one the step talks about. */
async function clickHighlighted(page: Page) {
  const target = page.locator('.tour-target');
  await expect(target).toHaveCount(1);
  await target.click();
}

test('a first-time visitor is walked through the whole loop', async ({ page }) => {
  await page.goto('/');
  const welcome = page.getByRole('dialog', { name: 'Getting paid as the work gets done' });
  await expect(welcome).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await welcome.getByRole('button', { name: /Show me how it works/ }).click();

  await expectStep(page, 1, 'Approve the finished countertops');
  await expect(page.locator('.tour-target')).toHaveAccessibleName(
    'Approve Quartz countertops, 68 sq ft',
  );
  await clickHighlighted(page);

  await expectStep(page, 2, /finish the sink/);
  await clickHighlighted(page);

  await expectStep(page, 3, /watch the bill go out/);
  await clickHighlighted(page);

  await expectStep(page, 4, 'Done. The bill went to Dana by itself.');
  await expect(page.locator('.tour-target')).toContainText('INV-1004');
  await bar(page).getByRole('button', { name: "Switch to Dana's view" }).click();

  await expectStep(page, 4, /Review it and sign/);
  await clickHighlighted(page);
  const change = page.getByRole('dialog', { name: /Change order #2/ });
  await change.getByLabel('Type your full name to sign').fill('Dana Reid');
  await change.getByRole('checkbox').check();
  await change.getByRole('button', { name: 'Sign change order' }).click();

  await expectStep(page, 5, 'Pay the bill');
  await clickHighlighted(page);
  await page.getByRole('dialog').getByRole('button', { name: /^Pay / }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();

  await expectStep(page, 6, 'Paid. Now back to Sam.');
  await bar(page).getByRole('button', { name: "Switch to Sam's view" }).click();
  await expectStep(page, 6, 'Paid. Sam sees the money come in.');
  await expect(page.locator('.tour-target')).toContainText('Added to your QuickBooks');
  await bar(page).getByRole('button', { name: 'Finish the tour' }).click();

  await expect(bar(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Take the tour' })).toBeVisible();
});

test('the tour picks up where you are after a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Show me how it works/ }).click();
  await clickHighlighted(page);
  await page.reload();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expectStep(page, 2, /finish the sink/);
});

test('looking around alone skips the tour, and it can be started later', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Look around on my own' }).click();
  await expect(bar(page)).toBeHidden();
  await page.getByRole('button', { name: 'Take the tour' }).click();
  await expectStep(page, 1, 'Approve the finished countertops');
});
