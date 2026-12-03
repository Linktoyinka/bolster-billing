/** Money is always whole cents, so totals reconcile to the cent. */
export type Cents = number;

/** Percentages are basis points: 1000 = 10%. */
export type BasisPoints = number;

export type Actor = 'contractor' | 'client' | 'crew' | 'system';

export interface Phase {
  id: string;
  name: string;
}

export type TaskStatus = 'not_started' | 'in_progress' | 'done' | 'approved';

export interface LogEntry {
  at: string;
  by: string;
  note: string;
  photos: number;
}

export interface Task {
  id: string;
  phaseId: string;
  name: string;
  /** Pre-tax price of this line on the signed estimate. */
  amount: Cents;
  status: TaskStatus;
  log: LogEntry[];
  approvedAt?: string;
}

export type TermTrigger = { kind: 'signing' } | { kind: 'phase'; phaseId: string };

export interface Term {
  id: string;
  label: string;
  percent: BasisPoints;
  trigger: TermTrigger;
}

export interface ChangeLine {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  /** Negative for a credit. */
  unitPrice: Cents;
}

export type ChangeOrderStatus = 'sent' | 'approved' | 'declined';

export interface ChangeOrder {
  id: string;
  number: number;
  title: string;
  reason: string;
  phaseId: string;
  lines: ChangeLine[];
  /** Working days the change adds to the schedule. */
  days: number;
  status: ChangeOrderStatus;
  sentAt: string;
  signedBy?: string;
  decidedAt?: string;
  declineReason?: string;
  /** Payment request the approved amount was billed in. */
  billedIn?: string;
}

export type RequestLine =
  | { kind: 'term'; ref: string; label: string; amount: Cents }
  | { kind: 'change_order'; ref: string; label: string; amount: Cents };

export type PayMethod = 'bank' | 'card';

export interface PaymentRequest {
  id: string;
  number: string;
  lines: RequestLine[];
  subtotal: Cents;
  gst: Cents;
  total: Cents;
  sentAt: string;
  dueAt: string;
  viewedAt?: string;
  paidAt?: string;
  method?: PayMethod;
  /** Processing fee the contractor pays on this payment. */
  fee?: Cents;
  reminders: string[];
  syncedAt?: string;
}

export interface Activity {
  id: string;
  at: string;
  actor: Actor;
  text: string;
}

export interface Job {
  id: string;
  name: string;
  address: string;
  contractor: { company: string; person: string };
  client: { name: string; email: string };
  gstRate: BasisPoints;
  signedAt: string;
  startedAt: string;
  plannedFinish: string;
  phases: Phase[];
  tasks: Task[];
  terms: Term[];
  changeOrders: ChangeOrder[];
  requests: PaymentRequest[];
  activity: Activity[];
}
