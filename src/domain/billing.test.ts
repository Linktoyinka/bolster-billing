import { describe, expect, it } from 'vitest';
import {
  approveTask,
  changeOrderTotal,
  contractTotal,
  declineChangeOrder,
  draftErrors,
  markDone,
  payRequest,
  plannedFinish,
  processingFee,
  remind,
  requestState,
  sendChangeOrder,
  signChangeOrder,
  summarize,
  termAmount,
  termState,
} from './billing';
import { addDays } from './dates';
import { formatMoney, parseMoney, percentOf, sum } from './money';
import { seedJob, WATERFALL } from './seed';
import type { Job } from './types';

const NOW = '2026-12-04T17:00:00.000Z';
const ok = (r: ReturnType<typeof approveTask>): Job => {
  if (!r.ok) throw new Error(r.error);
  return r.job;
};

/** Finishes every remaining task in a phase and approves it. */
function completePhase(job: Job, phaseId: string, at = NOW): Job {
  let next = job;
  for (const t of next.tasks.filter((x) => x.phaseId === phaseId)) {
    if (t.status === 'not_started' || t.status === 'in_progress')
      next = ok(markDone(next, t.id, '', 0, at));
  }
  for (const t of next.tasks.filter((x) => x.phaseId === phaseId && x.status !== 'approved'))
    next = ok(approveTask(next, t.id, at));
  return next;
}

describe('money', () => {
  it('rounds shares half away from zero to the cent', () => {
    expect(percentOf(1_000_01, 1000)).toBe(10_000);
    expect(percentOf(5, 1000)).toBe(1); // 0.5 cents rounds up
    expect(percentOf(-5, 1000)).toBe(-1);
  });

  it('parses typed amounts and rejects junk', () => {
    expect(parseMoney('$1,234.5')).toBe(1_234_50);
    expect(parseMoney('-260')).toBe(-260_00);
    expect(parseMoney('12.345')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
  });

  it('formats Canadian dollars', () => {
    expect(formatMoney(4_908_75)).toBe('$4,908.75');
  });
});

describe('payment terms', () => {
  it('always add up to the contract to the cent, whatever the total', () => {
    const job = seedJob(NOW);
    for (const extra of [0, 1, 3, 7, 99, 12_345]) {
      const odd: Job = {
        ...job,
        tasks: job.tasks.map((t, i) => (i === 0 ? { ...t, amount: t.amount + extra } : t)),
      };
      const terms = odd.terms.map((t) => termAmount(odd, t.id));
      expect(sum(terms)).toBe(sum(odd.tasks.map((t) => t.amount)));
    }
  });

  it('bill the published percentages of a $46,750 kitchen', () => {
    const job = seedJob(NOW);
    expect(job.terms.map((t) => formatMoney(termAmount(job, t.id)))).toEqual([
      '$4,675.00',
      '$4,675.00',
      '$9,350.00',
      '$16,362.50',
      '$7,012.50',
      '$4,675.00',
    ]);
  });
});

describe('the sample job', () => {
  it('is built by the real actions and reconciles', () => {
    const job = seedJob(NOW);
    const s = summarize(job);
    expect(s.original).toBe(46_750_00);
    expect(s.changes).toBe(330_00); // the signed pot lights; the waterfall is unsigned
    expect(s.contract).toBe(47_080_00);
    expect(s.billed).toBe(4_675_00 + 4_675_00 + 9_350_00 + 330_00);
    expect(s.paid).toBe(9_350_00);
    expect(job.requests.map((r) => r.number)).toEqual(['INV-1001', 'INV-1002', 'INV-1003']);
    expect(termState(job, 'term-rough')).toBe('requested');
  });

  it('puts GST on every request and bills the signed change with the next one', () => {
    const job = seedJob(NOW);
    const inv = job.requests[2]!;
    expect(inv.lines.map((l) => l.label)).toEqual([
      'Rough-in complete',
      'Change order #1: Two extra pot lights over the sink',
    ]);
    expect(inv.subtotal).toBe(9_680_00);
    expect(inv.gst).toBe(484_00);
    expect(inv.total).toBe(10_164_00);
    expect(requestState(inv, NOW)).toBe('due');
    expect(requestState(inv, addDays(NOW, 3))).toBe('overdue');
  });
});

describe('approving work', () => {
  it('only approves work the crew has marked done', () => {
    const job = seedJob(NOW);
    const r = approveTask(job, 't-sink', NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/marked done by the crew/);
  });

  it('raises the phase request when the last task is approved, not before', () => {
    let job = seedJob(NOW);
    job = ok(approveTask(job, 't-quartz', NOW));
    expect(job.requests).toHaveLength(3);
    job = ok(markDone(job, 't-sink', 'Faucet in, no leaks.', 1, NOW));
    const r = approveTask(job, 't-sink', NOW);
    expect(r.ok && r.message).toMatch(/INV-1004 for \$17,180\.63/);
    job = ok(r);
    const inv = job.requests[3]!;
    expect(inv.lines.map((l) => l.label)).toEqual(['Cabinets and counters installed']);
    expect(inv.total).toBe(16_362_50 + 818_13);
  });

  it('carries a change signed before the phase finishes into that request', () => {
    let job = seedJob(NOW);
    job = ok(signChangeOrder(job, job.changeOrders[1]!.id, 'Dana Reid', NOW));
    job = completePhase(job, 'cabinets');
    const inv = job.requests[3]!;
    expect(inv.lines.map((l) => l.kind)).toEqual(['term', 'change_order']);
    expect(inv.subtotal).toBe(16_362_50 + 2_010_00);
    expect(job.changeOrders[1]!.billedIn).toBe(inv.id);
  });

  it('bills the whole contract, changes included, once every phase is done', () => {
    let job = seedJob(NOW);
    job = ok(signChangeOrder(job, job.changeOrders[1]!.id, 'Dana Reid', NOW));
    for (const phase of ['cabinets', 'floor', 'finish']) job = completePhase(job, phase);
    const s = summarize(job);
    expect(s.leftToBill).toBe(0);
    expect(s.billed).toBe(s.contract);
    expect(s.workApproved).toBe(10_000);
  });
});

describe('change orders', () => {
  it('totals lines with credits', () => {
    expect(changeOrderTotal({ lines: WATERFALL.lines.map((l) => ({ ...l, id: 'x' })) })).toBe(
      2_010_00,
    );
  });

  it('needs a full-name signature and moves the contract and the finish date', () => {
    const job = seedJob(NOW);
    const co = job.changeOrders[1]!;
    expect(signChangeOrder(job, co.id, 'Dana', NOW).ok).toBe(false);
    const signed = ok(signChangeOrder(job, co.id, '  Dana   Reid ', NOW));
    expect(signed.changeOrders[1]!.signedBy).toBe('Dana Reid');
    expect(contractTotal(signed) - contractTotal(job)).toBe(2_010_00);
    expect(plannedFinish(signed) > plannedFinish(job)).toBe(true);
    expect(signChangeOrder(signed, co.id, 'Dana Reid', NOW).ok).toBe(false);
  });

  it('can be declined with a reason, and then is never billed', () => {
    const job = seedJob(NOW);
    const co = job.changeOrders[1]!;
    expect(declineChangeOrder(job, co.id, ' ', NOW).ok).toBe(false);
    const declined = ok(declineChangeOrder(job, co.id, 'Over budget this year.', NOW));
    expect(contractTotal(declined)).toBe(contractTotal(job));
    const done = completePhase(declined, 'cabinets');
    expect(done.requests[3]!.lines).toHaveLength(1);
  });

  it('is billed on its own once every term has been billed', () => {
    let job = seedJob(NOW);
    for (const phase of ['cabinets', 'floor', 'finish']) job = completePhase(job, phase);
    const before = job.requests.length;
    job = ok(signChangeOrder(job, job.changeOrders[1]!.id, 'Dana Reid', NOW));
    expect(job.requests).toHaveLength(before + 1);
    expect(job.requests[before]!.lines[0]!.kind).toBe('change_order');
    expect(summarize(job).leftToBill).toBe(0);
  });

  it('explains what is wrong with a draft', () => {
    const job = seedJob(NOW);
    expect(
      draftErrors(job, {
        title: ' ',
        reason: '',
        phaseId: 'nope',
        days: -1,
        lines: [{ description: '', quantity: 0, unit: 'each', unitPrice: 0 }],
      }),
    ).toEqual([
      'Give the change a title the homeowner will recognise.',
      'Pick the phase this change belongs to.',
      'Schedule impact must be a whole number of days from 0 to 60.',
      'Line 1 needs a description.',
      'Line 1 needs a quantity above zero.',
      'Line 1 needs a price. Use a negative price for a credit.',
    ]);
    const zero = {
      ...WATERFALL,
      lines: [WATERFALL.lines[0]!, { ...WATERFALL.lines[0]!, unitPrice: -1_850_00 }],
    };
    expect(draftErrors(job, zero)).toEqual([
      'The lines add up to $0.00, so there is nothing to approve.',
    ]);
    expect(sendChangeOrder(job, WATERFALL, NOW).ok).toBe(true);
  });
});

describe('payments', () => {
  it('charges the published processing fees', () => {
    expect(processingFee(100_00, 'bank')).toBe(2_00); // $2 minimum
    expect(processingFee(1_000_00, 'bank')).toBe(10_00);
    expect(processingFee(10_164_00, 'bank')).toBe(15_00); // capped at $15
    expect(processingFee(10_164_00, 'card')).toBe(303_90);
  });

  it('pays once, syncs, and stops reminders', () => {
    let job = seedJob(NOW);
    const id = job.requests[2]!.id;
    job = ok(remind(job, id, NOW));
    expect(remind(job, id, NOW).ok).toBe(false); // one a day
    job = ok(payRequest(job, id, 'bank', NOW));
    const paid = job.requests[2]!;
    expect(paid.fee).toBe(15_00);
    expect(paid.syncedAt).toBe(NOW);
    expect(payRequest(job, id, 'card', NOW).ok).toBe(false);
    expect(remind(job, id, NOW).ok).toBe(false);
    expect(summarize(job).outstanding).toBe(0);
  });
});
