import { expect, test, type Page } from '@playwright/test';

// Each test starts from the sample job with the tips hidden.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('started')) {
      localStorage.clear();
      localStorage.setItem(
        'bolster-billing-tour-v1',
        JSON.stringify({ welcomed: true, active: false }),
      );
      sessionStorage.setItem('started', '1');
    }
  });
});

const notice = (page: Page) => page.getByRole('status').filter({ hasText: /\S/ }).first();

test('approving the last task in a phase sends the payment request by itself', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.getByText('1 finished job waiting for your approval')).toBeVisible();

  await page.getByRole('button', { name: 'Approve Quartz countertops, 68 sq ft' }).click();
  await expect(notice(page)).toContainText('Quartz countertops, 68 sq ft approved');

  await page
    .getByRole('button', { name: 'Mark done (as the crew): Sink and faucet install' })
    .click();
  await page.getByRole('button', { name: 'Approve Sink and faucet install' }).click();
  await expect(notice(page)).toContainText('INV-1004 for $17,180.63 went to Dana Reid');

  const requests = page.getByRole('region', { name: 'Bills sent to Dana Reid' });
  await expect(requests.getByText('INV-1004')).toBeVisible();
  await expect(requests.getByText('Cabinets and counters installed')).toBeVisible();
});

test('the homeowner signs a change, pays, and the contractor sees it reconciled', async ({
  page,
}) => {
  await page.goto('/#/portal');
  await expect(page.getByRole('heading', { name: 'Hi Dana' })).toBeVisible();
  const finish = page.getByText(/planned finish/);
  const finishBefore = await finish.textContent();

  // Sign the waterfall change.
  await page.getByRole('button', { name: /Review change order 2/ }).click();
  const change = page.getByRole('dialog', { name: /Change order #2/ });
  await expect(change.getByText(/\$47,080\.00.*\$49,090\.00/)).toBeVisible();
  await change.getByRole('button', { name: 'Sign change order' }).click();
  await expect(change.getByText('Type your first and last name.')).toBeVisible();
  await expect(change.getByLabel('Type your full name to sign')).toBeFocused();
  await change.getByLabel('Type your full name to sign').fill('Dana Reid');
  await change.getByRole('checkbox').check();
  await change.getByRole('button', { name: 'Sign change order' }).click();
  await expect(change).toBeHidden();
  await expect(notice(page)).toContainText('will be added to the next payment request');
  await expect(finish).not.toHaveText(finishBefore!);

  // Pay the open request by card.
  await page.getByRole('button', { name: /Review and pay INV-1003/ }).click();
  const pay = page.getByRole('dialog', { name: 'Payment request INV-1003' });
  await pay.getByText('Work this covers').click();
  await expect(pay.getByText('Plumbing rough-in')).toBeVisible();
  await pay.getByLabel(/Credit or debit card/).check();
  await pay.getByRole('button', { name: 'Pay $10,164.00' }).click();
  const receipt = page.getByRole('dialog', { name: 'Receipt for INV-1003' });
  await expect(receipt.getByText(/Paid .* by card/)).toBeVisible();
  await receipt.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { name: 'You are all paid up' })).toBeVisible();

  // The contractor side shows the payout, the fee and the sync.
  await page.getByRole('link', { name: 'Contractor' }).click();
  const requests = page.getByRole('region', { name: 'Bills sent to Dana Reid' });
  await expect(
    requests.getByText('You keep $9,860.10 after the $303.90 payment fee', { exact: false }),
  ).toBeVisible();
  await expect(requests.getByText('Added to your QuickBooks').first()).toBeVisible();

  // The signed change rides on the next request.
  await page.getByRole('button', { name: 'Approve Quartz countertops, 68 sq ft' }).click();
  await page
    .getByRole('button', { name: 'Mark done (as the crew): Sink and faucet install' })
    .click();
  await page.getByRole('button', { name: 'Approve Sink and faucet install' }).click();
  await expect(notice(page)).toContainText('INV-1004 for $19,291.13');
});

test('a declined change needs a reason and leaves the contract alone', async ({ page }) => {
  await page.goto('/#/portal');
  await page.getByRole('button', { name: /Review change order 2/ }).click();
  const change = page.getByRole('dialog', { name: /Change order #2/ });
  await change.getByRole('button', { name: 'Decline instead' }).click();
  await expect(change.getByLabel('Why are you declining?')).toBeFocused();
  await change.getByRole('button', { name: 'Decline change order' }).click();
  await expect(change.getByText('Tell your contractor why')).toBeVisible();
  await change.getByLabel('Why are you declining?').fill('Please price a plain edge instead.');
  await change.getByRole('button', { name: 'Decline change order' }).click();
  await expect(change).toBeHidden();

  const changes = page.getByRole('region', { name: 'Extras and changes' });
  await expect(changes.getByText('Declined')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Your payment schedule' }).getByText('$47,080.00'),
  ).toBeVisible();
});

test('the contractor sends a change order, with errors shown on the right fields', async ({
  page,
}) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'New change order' }).click();
  const form = page.getByRole('dialog', { name: 'New change order' });
  await form.getByRole('button', { name: 'Send to Dana Reid' }).click();
  await expect(form.getByRole('alert')).toContainText('Line 1 needs a description.');
  await expect(form.getByLabel('Title')).toBeFocused();

  await form.getByLabel('Title').fill('Under-cabinet LED strip');
  await form.getByLabel('Line 1 description').fill('LED strip with dimmer');
  await form.getByRole('button', { name: 'Send to Dana Reid' }).click();
  await expect(form.getByLabel(/Line 1 unit price/)).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByLabel('Line 1 description')).toHaveAttribute('aria-invalid', 'false');

  await form.getByLabel('Line 1 quantity').fill('12');
  await form.getByLabel(/Line 1 unit price/).fill('38.50');
  await expect(form.getByText('$47,542.00')).toBeVisible();
  await form.getByRole('button', { name: 'Send to Dana Reid' }).click();
  await expect(form).toBeHidden();
  await expect(notice(page)).toContainText('Change order #3 sent to Dana Reid.');
});

test('reminders are limited to one a day', async ({ page }) => {
  await page.goto('/#/');
  const remind = page.getByRole('button', { name: 'Send reminder for INV-1003' });
  await remind.click();
  await expect(notice(page)).toContainText('Reminder');
  await remind.click();
  await expect(notice(page)).toContainText('already went out today');
});

test('progress survives a reload and Reset demo starts again', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Approve Quartz countertops, 68 sq ft' }).click();
  await page.reload();
  await expect(page.getByText('waiting for your approval')).toBeHidden();
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(page.getByText('1 finished job waiting for your approval')).toBeVisible();
});
