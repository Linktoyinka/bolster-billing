import { addDays, addWorkingDays, daysBetween } from './dates';
import { formatMoney, percentOf, sum } from './money';
import type {
  Actor,
  BasisPoints,
  Cents,
  ChangeLine,
  ChangeOrder,
  Job,
  PaymentRequest,
  PayMethod,
  RequestLine,
  Task,
  Term,
} from './types';

/** Payment requests are due this many days after they are sent. */
export const DUE_DAYS = 7;

/** Published rates: bank transfer 1% capped at $15 with a $2 minimum; cards from 2.99%. */
export const FEES = {
  bank: { rate: 100 as BasisPoints, min: 200 as Cents, max: 1500 as Cents },
  card: { rate: 299 as BasisPoints },
};

export type Result = { ok: true; job: Job; message: string } | { ok: false; error: string };

// ---------------------------------------------------------------- totals

export const lineTotal = (line: ChangeLine): Cents => Math.round(line.quantity * line.unitPrice);

export const changeOrderTotal = (co: Pick<ChangeOrder, 'lines'>): Cents =>
  sum(co.lines.map(lineTotal));

export const originalTotal = (job: Job): Cents => sum(job.tasks.map((t) => t.amount));

export const approvedChanges = (job: Job): ChangeOrder[] =>
  job.changeOrders.filter((co) => co.status === 'approved');

export const contractTotal = (job: Job): Cents =>
  originalTotal(job) + sum(approvedChanges(job).map(changeOrderTotal));

/**
 * What a term bills, on the original contract. The last term takes whatever
 * rounding left over, so the terms always add up to the contract exactly.
 */
export function termAmount(job: Job, termId: string): Cents {
  const base = originalTotal(job);
  const index = job.terms.findIndex((t) => t.id === termId);
  if (index === -1) return 0;
  if (index < job.terms.length - 1) return percentOf(base, job.terms[index]!.percent);
  const others = job.terms.slice(0, -1).map((t) => percentOf(base, t.percent));
  return base - sum(others);
}

export const gstOn = (job: Job, subtotal: Cents): Cents => percentOf(subtotal, job.gstRate);

export function processingFee(total: Cents, method: PayMethod): Cents {
  if (method === 'card') return percentOf(total, FEES.card.rate);
  const fee = percentOf(total, FEES.bank.rate);
  return Math.min(FEES.bank.max, Math.max(FEES.bank.min, fee));
}

// ---------------------------------------------------------------- status

export function phaseTasks(job: Job, phaseId: string): Task[] {
  return job.tasks.filter((t) => t.phaseId === phaseId);
}

export function phaseApproved(job: Job, phaseId: string): boolean {
  const tasks = phaseTasks(job, phaseId);
  return tasks.length > 0 && tasks.every((t) => t.status === 'approved');
}

export function triggerMet(job: Job, term: Term): boolean {
  return term.trigger.kind === 'signing' ? true : phaseApproved(job, term.trigger.phaseId);
}

export function requestFor(job: Job, termId: string): PaymentRequest | undefined {
  return job.requests.find((r) => r.lines.some((l) => l.kind === 'term' && l.ref === termId));
}

export type TermState = 'paid' | 'requested' | 'upcoming';

export function termState(job: Job, termId: string): TermState {
  const request = requestFor(job, termId);
  if (!request) return 'upcoming';
  return request.paidAt ? 'paid' : 'requested';
}

export type RequestState = 'paid' | 'overdue' | 'due';

export function requestState(request: PaymentRequest, now: string): RequestState {
  if (request.paidAt) return 'paid';
  return daysBetween(request.dueAt, now) > 0 ? 'overdue' : 'due';
}

export function plannedFinish(job: Job): string {
  const days = sum(approvedChanges(job).map((co) => co.days));
  return addWorkingDays(job.plannedFinish, days);
}

export interface Summary {
  contract: Cents;
  original: Cents;
  changes: Cents;
  /** Pre-tax amounts already requested. */
  billed: Cents;
  /** Pre-tax amounts paid. */
  paid: Cents;
  leftToBill: Cents;
  /** Tax-inclusive total of unpaid requests. */
  outstanding: Cents;
  /** Share of priced work the contractor has approved. */
  workApproved: BasisPoints;
}

export function summarize(job: Job): Summary {
  const contract = contractTotal(job);
  const original = originalTotal(job);
  const billed = sum(job.requests.map((r) => r.subtotal));
  const paid = sum(job.requests.filter((r) => r.paidAt).map((r) => r.subtotal));
  const outstanding = sum(job.requests.filter((r) => !r.paidAt).map((r) => r.total));
  const approved = sum(job.tasks.filter((t) => t.status === 'approved').map((t) => t.amount));
  return {
    contract,
    original,
    changes: contract - original,
    billed,
    paid,
    leftToBill: contract - billed,
    outstanding,
    workApproved: original === 0 ? 0 : Math.floor((approved * 10_000) / original),
  };
}

// ---------------------------------------------------------------- helpers

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
}

function log(job: Job, actor: Actor, text: string, at: string): Job {
  return { ...job, activity: [{ id: uid('act'), at, actor, text }, ...job.activity] };
}

function nextNumber(job: Job): string {
  const highest = Math.max(1000, ...job.requests.map((r) => Number(r.number.slice(4)) || 0));
  return `INV-${highest + 1}`;
}

/** Terms whose trigger is met but that have not been billed yet. */
export function dueTerms(job: Job): Term[] {
  return job.terms.filter((t) => triggerMet(job, t) && !requestFor(job, t.id));
}

/** Approved change orders not yet on a payment request. */
export function unbilledChanges(job: Job): ChangeOrder[] {
  return approvedChanges(job).filter((co) => !co.billedIn);
}

/**
 * Raises one payment request for every term that has come due, plus any
 * approved change orders not billed yet. Returns the job unchanged when
 * nothing is due.
 */
export function raiseRequest(job: Job, now: string, onlyChanges = false): Job {
  const terms = onlyChanges ? [] : dueTerms(job);
  const changes = unbilledChanges(job);
  if (terms.length === 0 && (!onlyChanges || changes.length === 0)) return job;

  const lines: RequestLine[] = [
    ...terms.map((t): RequestLine => ({
      kind: 'term',
      ref: t.id,
      label: t.label,
      amount: termAmount(job, t.id),
    })),
    ...changes.map((co): RequestLine => ({
      kind: 'change_order',
      ref: co.id,
      label: `Change order #${co.number}: ${co.title}`,
      amount: changeOrderTotal(co),
    })),
  ];
  const subtotal = sum(lines.map((l) => l.amount));
  const gst = gstOn(job, subtotal);
  const request: PaymentRequest = {
    id: uid('req'),
    number: nextNumber(job),
    lines,
    subtotal,
    gst,
    total: subtotal + gst,
    sentAt: now,
    dueAt: addDays(now, DUE_DAYS),
    reminders: [],
  };
  const billed = new Set(changes.map((c) => c.id));
  const next: Job = {
    ...job,
    requests: [...job.requests, request],
    changeOrders: job.changeOrders.map((co) =>
      billed.has(co.id) ? { ...co, billedIn: request.id } : co,
    ),
  };
  const what = lines.map((l) => l.label).join(', ');
  return log(
    next,
    'system',
    `Payment request ${request.number} for ${formatMoney(request.total)} sent to ${job.client.name} (${what}).`,
    now,
  );
}

// ---------------------------------------------------------------- actions

export function markDone(
  job: Job,
  taskId: string,
  note: string,
  photos: number,
  now: string,
): Result {
  const task = job.tasks.find((t) => t.id === taskId);
  if (!task) return { ok: false, error: 'That task no longer exists.' };
  if (task.status === 'done' || task.status === 'approved')
    return { ok: false, error: `${task.name} is already marked done.` };
  const entry = { at: now, by: 'Crew', note: note.trim() || 'Work complete.', photos };
  let next: Job = {
    ...job,
    tasks: job.tasks.map((t) =>
      t.id === taskId ? { ...t, status: 'done', log: [...t.log, entry] } : t,
    ),
  };
  next = log(next, 'crew', `${task.name} marked done, ready for approval.`, now);
  return {
    ok: true,
    job: next,
    message: `${task.name} is marked done and waiting for your approval.`,
  };
}

export function approveTask(job: Job, taskId: string, now: string): Result {
  const task = job.tasks.find((t) => t.id === taskId);
  if (!task) return { ok: false, error: 'That task no longer exists.' };
  if (task.status === 'approved') return { ok: false, error: `${task.name} is already approved.` };
  if (task.status !== 'done')
    return {
      ok: false,
      error: `${task.name} has to be marked done by the crew before you approve it.`,
    };

  let next: Job = {
    ...job,
    tasks: job.tasks.map((t) =>
      t.id === taskId ? { ...t, status: 'approved', approvedAt: now } : t,
    ),
  };
  next = log(next, 'contractor', `${job.contractor.person} approved ${task.name}.`, now);
  const before = next.requests.length;
  next = raiseRequest(next, now);
  const raised =
    next.requests.length > before ? next.requests[next.requests.length - 1] : undefined;
  const phase = job.phases.find((p) => p.id === task.phaseId)?.name ?? 'This phase';
  const message = raised
    ? `${task.name} approved. ${phase} is complete, so ${raised.number} for ${formatMoney(raised.total)} went to ${job.client.name}.`
    : `${task.name} approved.`;
  return { ok: true, job: next, message };
}

export interface ChangeDraft {
  title: string;
  reason: string;
  phaseId: string;
  days: number;
  lines: Omit<ChangeLine, 'id'>[];
}

export function draftErrors(job: Job, draft: ChangeDraft): string[] {
  const errors: string[] = [];
  if (!draft.title.trim()) errors.push('Give the change a title the homeowner will recognise.');
  if (!job.phases.some((p) => p.id === draft.phaseId))
    errors.push('Pick the phase this change belongs to.');
  if (!Number.isInteger(draft.days) || draft.days < 0 || draft.days > 60)
    errors.push('Schedule impact must be a whole number of days from 0 to 60.');
  if (draft.lines.length === 0) errors.push('Add at least one line.');
  draft.lines.forEach((line, i) => {
    const n = i + 1;
    if (!line.description.trim()) errors.push(`Line ${n} needs a description.`);
    if (!(line.quantity > 0)) errors.push(`Line ${n} needs a quantity above zero.`);
    if (!Number.isInteger(line.unitPrice) || line.unitPrice === 0)
      errors.push(`Line ${n} needs a price. Use a negative price for a credit.`);
  });
  if (
    errors.length === 0 &&
    changeOrderTotal({ lines: draft.lines.map((l) => ({ ...l, id: '' })) }) === 0
  )
    errors.push('The lines add up to $0.00, so there is nothing to approve.');
  return errors;
}

export function sendChangeOrder(job: Job, draft: ChangeDraft, now: string): Result {
  const errors = draftErrors(job, draft);
  if (errors.length > 0) return { ok: false, error: errors[0]! };
  const number = Math.max(0, ...job.changeOrders.map((c) => c.number)) + 1;
  const co: ChangeOrder = {
    id: uid('co'),
    number,
    title: draft.title.trim(),
    reason: draft.reason.trim(),
    phaseId: draft.phaseId,
    days: draft.days,
    lines: draft.lines.map((l) => ({ ...l, description: l.description.trim(), id: uid('line') })),
    status: 'sent',
    sentAt: now,
  };
  let next: Job = { ...job, changeOrders: [...job.changeOrders, co] };
  next = log(
    next,
    'contractor',
    `Change order #${number} "${co.title}" (${formatMoney(changeOrderTotal(co))}) sent to ${job.client.name} to sign.`,
    now,
  );
  return { ok: true, job: next, message: `Change order #${number} sent to ${job.client.name}.` };
}

export function signChangeOrder(job: Job, coId: string, signature: string, now: string): Result {
  const co = job.changeOrders.find((c) => c.id === coId);
  if (!co) return { ok: false, error: 'That change order no longer exists.' };
  if (co.status !== 'sent')
    return { ok: false, error: `Change order #${co.number} is already ${co.status}.` };
  const name = signature.trim().replace(/\s+/g, ' ');
  if (name.split(' ').length < 2) return { ok: false, error: 'Type your full name to sign.' };

  const contractBefore = contractTotal(job);
  let next: Job = {
    ...job,
    changeOrders: job.changeOrders.map((c) =>
      c.id === coId ? { ...c, status: 'approved', signedBy: name, decidedAt: now } : c,
    ),
  };
  next = log(
    next,
    'client',
    `${name} signed change order #${co.number}. Contract ${formatMoney(contractBefore)} to ${formatMoney(contractTotal(next))}` +
      (co.days > 0 ? `, finish moves ${co.days} working day${co.days === 1 ? '' : 's'}.` : '.'),
    now,
  );
  // If every term is already billed there is no "next invoice", so bill it on its own.
  const allBilled = next.terms.every((t) => requestFor(next, t.id));
  if (allBilled) next = raiseRequest(next, now, true);
  return {
    ok: true,
    job: next,
    message: allBilled
      ? `Signed. Change order #${co.number} has been billed on its own request.`
      : `Signed. Change order #${co.number} will be added to the next payment request.`,
  };
}

export function declineChangeOrder(job: Job, coId: string, reason: string, now: string): Result {
  const co = job.changeOrders.find((c) => c.id === coId);
  if (!co) return { ok: false, error: 'That change order no longer exists.' };
  if (co.status !== 'sent')
    return { ok: false, error: `Change order #${co.number} is already ${co.status}.` };
  if (!reason.trim())
    return { ok: false, error: 'Tell your contractor why, so they can revise it.' };
  let next: Job = {
    ...job,
    changeOrders: job.changeOrders.map((c) =>
      c.id === coId
        ? { ...c, status: 'declined', decidedAt: now, declineReason: reason.trim() }
        : c,
    ),
  };
  next = log(
    next,
    'client',
    `${job.client.name} declined change order #${co.number}: "${reason.trim()}"`,
    now,
  );
  return {
    ok: true,
    job: next,
    message: `Change order #${co.number} declined. Your contractor has been told why.`,
  };
}

export function viewRequest(job: Job, requestId: string, now: string): Job {
  const request = job.requests.find((r) => r.id === requestId);
  if (!request || request.viewedAt) return job;
  const next: Job = {
    ...job,
    requests: job.requests.map((r) => (r.id === requestId ? { ...r, viewedAt: now } : r)),
  };
  return log(next, 'client', `${job.client.name} opened ${request.number}.`, now);
}

export function payRequest(job: Job, requestId: string, method: PayMethod, now: string): Result {
  const request = job.requests.find((r) => r.id === requestId);
  if (!request) return { ok: false, error: 'That payment request no longer exists.' };
  if (request.paidAt) return { ok: false, error: `${request.number} is already paid.` };
  const fee = processingFee(request.total, method);
  const how = method === 'bank' ? 'bank transfer' : 'card';
  let next: Job = {
    ...job,
    requests: job.requests.map((r) =>
      r.id === requestId
        ? { ...r, paidAt: now, method, fee, viewedAt: r.viewedAt ?? now, syncedAt: now }
        : r,
    ),
  };
  next = log(
    next,
    'client',
    `${job.client.name} paid ${request.number}, ${formatMoney(request.total)} by ${how}.`,
    now,
  );
  next = log(next, 'system', `${request.number} marked paid in QuickBooks.`, now);
  return {
    ok: true,
    job: next,
    message: `Payment of ${formatMoney(request.total)} received. Thank you.`,
  };
}

export function remind(job: Job, requestId: string, now: string): Result {
  const request = job.requests.find((r) => r.id === requestId);
  if (!request) return { ok: false, error: 'That payment request no longer exists.' };
  if (request.paidAt) return { ok: false, error: `${request.number} is already paid.` };
  const last = request.reminders[request.reminders.length - 1];
  if (last && daysBetween(last, now) < 1)
    return { ok: false, error: `A reminder for ${request.number} already went out today.` };
  let next: Job = {
    ...job,
    requests: job.requests.map((r) =>
      r.id === requestId ? { ...r, reminders: [...r.reminders, now] } : r,
    ),
  };
  next = log(next, 'contractor', `Reminder sent to ${job.client.name} for ${request.number}.`, now);
  return {
    ok: true,
    job: next,
    message: `Reminder for ${request.number} sent to ${job.client.email}.`,
  };
}
