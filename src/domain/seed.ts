import {
  approveTask,
  markDone,
  payRequest,
  raiseRequest,
  sendChangeOrder,
  signChangeOrder,
  viewRequest,
  type ChangeDraft,
  type Result,
} from './billing';
import { addDays } from './dates';
import type { Job, Phase, Task, Term } from './types';

const PHASES: Phase[] = [
  { id: 'demo', name: 'Demolition' },
  { id: 'rough', name: 'Rough-in' },
  { id: 'cabinets', name: 'Cabinets and counters' },
  { id: 'floor', name: 'Tile and flooring' },
  { id: 'finish', name: 'Finishing' },
];

const TASKS: [string, string, string, number][] = [
  ['t-cab-out', 'demo', 'Cabinet and countertop removal', 1_450_00],
  ['t-floor-out', 'demo', 'Flooring removal', 1_180_00],
  ['t-dumpster', 'demo', 'Dumpster and haul-away', 1_370_00],
  ['t-plumb', 'rough', 'Plumbing rough-in', 3_200_00],
  ['t-elec', 'rough', 'Electrical rough-in and pot lights', 3_850_00],
  ['t-drywall', 'rough', 'Drywall patch and prime', 1_950_00],
  ['t-cabinets', 'cabinets', 'Cabinet install, 30 linear ft', 16_400_00],
  ['t-quartz', 'cabinets', 'Quartz countertops, 68 sq ft', 5_600_00],
  ['t-sink', 'cabinets', 'Sink and faucet install', 1_500_00],
  ['t-backsplash', 'floor', 'Backsplash tile, 90 sq ft', 1_250_00],
  ['t-hardwood', 'floor', 'Engineered hardwood, 300 sq ft', 5_700_00],
  ['t-paint', 'finish', 'Paint walls, ceiling and trim', 1_800_00],
  ['t-appliances', 'finish', 'Appliance hook-up', 900_00],
  ['t-clean', 'finish', 'Final clean and walkthrough', 600_00],
];

const TERMS: Term[] = [
  { id: 'term-deposit', label: 'Deposit on signing', percent: 1000, trigger: { kind: 'signing' } },
  {
    id: 'term-demo',
    label: 'Demolition complete',
    percent: 1000,
    trigger: { kind: 'phase', phaseId: 'demo' },
  },
  {
    id: 'term-rough',
    label: 'Rough-in complete',
    percent: 2000,
    trigger: { kind: 'phase', phaseId: 'rough' },
  },
  {
    id: 'term-cabinets',
    label: 'Cabinets and counters installed',
    percent: 3500,
    trigger: { kind: 'phase', phaseId: 'cabinets' },
  },
  {
    id: 'term-floor',
    label: 'Tile and flooring complete',
    percent: 1500,
    trigger: { kind: 'phase', phaseId: 'floor' },
  },
  {
    id: 'term-final',
    label: 'Final walkthrough',
    percent: 1000,
    trigger: { kind: 'phase', phaseId: 'finish' },
  },
];

export const POT_LIGHTS: ChangeDraft = {
  title: 'Two extra pot lights over the sink',
  reason: 'Requested at the rough-in walkthrough so the sink area is brighter.',
  phaseId: 'rough',
  days: 0,
  lines: [
    {
      description: 'LED pot light, supplied and installed',
      quantity: 2,
      unit: 'each',
      unitPrice: 165_00,
    },
  ],
};

export const WATERFALL: ChangeDraft = {
  title: 'Waterfall end on the island',
  reason:
    'You asked for the quartz to run down the open end of the island. This replaces the painted end panel in the signed estimate.',
  phaseId: 'cabinets',
  days: 1,
  lines: [
    {
      description: 'Quartz waterfall panel, Atlantic Salt, 36 in',
      quantity: 1,
      unit: 'each',
      unitPrice: 1_850_00,
    },
    {
      description: 'Mitred edge fabrication and install',
      quantity: 1,
      unit: 'each',
      unitPrice: 420_00,
    },
    {
      description: 'Credit: painted end panel no longer needed',
      quantity: 1,
      unit: 'each',
      unitPrice: -260_00,
    },
  ],
};

function baseJob(now: string): Job {
  const tasks: Task[] = TASKS.map(([id, phaseId, name, amount]) => ({
    id,
    phaseId,
    name,
    amount,
    status: 'not_started',
    log: [],
  }));
  return {
    id: 'job-reid-kitchen',
    name: 'Kitchen remodel',
    address: 'Reid residence, Calgary, AB',
    contractor: { company: 'Northline Renovations', person: 'Sam Okafor' },
    client: { name: 'Dana Reid', email: 'dana.reid@example.com' },
    gstRate: 500,
    signedAt: addDays(now, -20),
    startedAt: addDays(now, -18),
    plannedFinish: addDays(now, 18),
    phases: PHASES,
    tasks,
    terms: TERMS,
    changeOrders: [],
    requests: [],
    activity: [],
  };
}

function must(result: Result): Job {
  if (!result.ok) throw new Error(`Seed step failed: ${result.error}`);
  return result.job;
}

const at = (now: string, days: number, hour = 0) => addDays(now, days + hour / 24);

/**
 * Builds the sample job by running the same actions the app uses, so the
 * sample always follows the billing rules.
 */
export function seedJob(now: string = new Date().toISOString()): Job {
  let job = baseJob(now);
  job = {
    ...job,
    activity: [
      {
        id: 'act-signed',
        at: job.signedAt,
        actor: 'client',
        text: 'Dana Reid signed the estimate for $46,750.00.',
      },
    ],
  };

  // Deposit on signing, paid the next day.
  job = raiseRequest(job, at(now, -20, 1));
  job = must(payRequest(job, job.requests[0]!.id, 'bank', at(now, -19, 3)));

  // Demolition.
  for (const id of ['t-cab-out', 't-floor-out', 't-dumpster'])
    job = must(markDone(job, id, 'Removed and loaded out. Subfloor is sound.', 2, at(now, -16)));
  for (const id of ['t-cab-out', 't-floor-out', 't-dumpster'])
    job = must(approveTask(job, id, at(now, -15)));
  job = must(payRequest(job, job.requests[1]!.id, 'card', at(now, -13, 2)));

  // A small change at the rough-in walkthrough.
  job = must(sendChangeOrder(job, POT_LIGHTS, at(now, -12)));
  job = must(signChangeOrder(job, job.changeOrders[0]!.id, 'Dana Reid', at(now, -11)));

  // Rough-in: approved, billed with the pot lights, opened but not paid yet.
  job = must(
    markDone(
      job,
      't-plumb',
      'Supply and drain lines moved for the new sink position. Pressure tested.',
      3,
      at(now, -7),
    ),
  );
  job = must(
    markDone(
      job,
      't-elec',
      'Eight pot lights and two extra over the sink. Passed inspection.',
      4,
      at(now, -7),
    ),
  );
  job = must(
    markDone(job, 't-drywall', 'Patched around the new boxes and primed.', 2, at(now, -7)),
  );
  for (const id of ['t-plumb', 't-elec', 't-drywall'])
    job = must(approveTask(job, id, at(now, -6)));
  job = viewRequest(job, job.requests[2]!.id, at(now, -5));

  // Cabinets: one task approved, one waiting for approval, one under way.
  job = must(
    markDone(
      job,
      't-cabinets',
      'Uppers and lowers set, levelled and scribed to the wall.',
      5,
      at(now, -2),
    ),
  );
  job = must(approveTask(job, 't-cabinets', at(now, -1)));
  job = must(
    markDone(
      job,
      't-quartz',
      'Counters templated, set and sealed. Seams are tight.',
      4,
      at(now, -1, 3),
    ),
  );
  job = {
    ...job,
    tasks: job.tasks.map((t) => (t.id === 't-sink' ? { ...t, status: 'in_progress' } : t)),
  };

  // A change waiting for the homeowner's signature.
  job = must(sendChangeOrder(job, WATERFALL, at(now, -2, 5)));
  return job;
}
