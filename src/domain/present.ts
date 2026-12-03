export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'grey' | 'yellow';

import { requestState, type TermState } from './billing';
import { daysBetween, relativeDay, shortDate } from './dates';
import type { ChangeOrderStatus, PaymentRequest, TaskStatus } from './types';

export interface Badge {
  tone: Tone;
  label: string;
}

export function taskBadge(status: TaskStatus): Badge {
  switch (status) {
    case 'approved':
      return { tone: 'green', label: 'Approved' };
    case 'done':
      return { tone: 'yellow', label: 'Ready for approval' };
    case 'in_progress':
      return { tone: 'blue', label: 'In progress' };
    default:
      return { tone: 'grey', label: 'Not started' };
  }
}

export function termBadge(state: TermState): Badge {
  switch (state) {
    case 'paid':
      return { tone: 'green', label: 'Paid' };
    case 'requested':
      return { tone: 'amber', label: 'Requested' };
    default:
      return { tone: 'grey', label: 'Upcoming' };
  }
}

export function requestBadge(request: PaymentRequest, now: string): Badge {
  const state = requestState(request, now);
  if (state === 'paid') return { tone: 'green', label: 'Paid' };
  if (state === 'overdue') {
    const late = daysBetween(request.dueAt, now);
    return { tone: 'red', label: `Overdue ${late} day${late === 1 ? '' : 's'}` };
  }
  return { tone: 'amber', label: `Due ${relativeDay(request.dueAt, now)}` };
}

export function changeBadge(status: ChangeOrderStatus): Badge {
  switch (status) {
    case 'approved':
      return { tone: 'green', label: 'Signed' };
    case 'declined':
      return { tone: 'red', label: 'Declined' };
    default:
      return { tone: 'amber', label: 'Awaiting signature' };
  }
}

export function paidLine(request: PaymentRequest): string {
  if (!request.paidAt) return '';
  const how = request.method === 'card' ? 'card' : 'bank transfer';
  return `Paid ${shortDate(request.paidAt)} by ${how}`;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
