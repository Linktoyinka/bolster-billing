import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { router } from '@/router';
import { useJobStore } from './job';

export const TOUR_KEY = 'bolster-billing-tour-v1';

export type View = 'contractor' | 'portal';

export interface TourStep {
  /** 1-based position, for "Step 2 of 6". */
  n: number;
  view: View;
  title: string;
  body: string;
  /** data-tour value of the element to point at. */
  target?: string;
  /** Something worth pointing at on the other view, before switching. */
  alsoHere?: string;
  /** A button in the guide bar instead of (or as well as) a target. */
  action?: { label: string; run: () => void };
}

export const TOUR_LENGTH = 6;

export const PEOPLE = {
  contractor: { name: 'Sam', role: 'the contractor' },
  portal: { name: 'Dana', role: 'the homeowner' },
} as const;

interface Saved {
  welcomed: boolean;
  active: boolean;
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(TOUR_KEY);
    if (raw) return { welcomed: false, active: false, ...(JSON.parse(raw) as Partial<Saved>) };
  } catch {
    // Start fresh.
  }
  return { welcomed: false, active: false };
}

/**
 * The guided tour. The current step is worked out from the job itself, so the
 * guide never gets out of step: do things in any order, reload, or reset, and it
 * still points at the right next thing.
 */
export const useTourStore = defineStore('tour', () => {
  const job = useJobStore();
  const saved = load();
  const welcomed = ref(saved.welcomed);
  const active = ref(saved.active);
  const route = computed(() => router.currentRoute.value);

  watch([welcomed, active], () =>
    localStorage.setItem(
      TOUR_KEY,
      JSON.stringify({ welcomed: welcomed.value, active: active.value }),
    ),
  );

  const view = computed<View>(() => (route.value.name === 'portal' ? 'portal' : 'contractor'));
  const go = (to: View) => router.push(to === 'portal' ? '/portal' : '/');

  const step = computed<TourStep | null>(() => {
    if (!active.value) return null;
    const j = job.job;
    const quartz = j.tasks.find((t) => t.id === 't-quartz');
    const sink = j.tasks.find((t) => t.id === 't-sink');
    const extra = j.changeOrders.find((c) => c.number === 2);
    const bill = j.requests.find((r) => r.number === 'INV-1004');

    if (quartz && quartz.status !== 'approved')
      return {
        n: 1,
        view: 'contractor',
        title: 'Approve the finished countertops',
        body: 'You are Sam, the contractor. The crew says the countertops are finished. Check their note, then approve the work.',
        target: 'approve-t-quartz',
      };

    if (!bill && sink?.status !== 'done')
      return {
        n: 2,
        view: 'contractor',
        title: 'Pretend to be the crew: finish the sink',
        body: 'On a real job the crew taps this on site. The sink is the last job in the Cabinets and counters stage.',
        target: 'done-t-sink',
      };

    if (!bill)
      return {
        n: 3,
        view: 'contractor',
        title: 'Approve the sink, and watch the bill go out by itself',
        body: 'This is the last job in the stage. Approving it sends Dana the bill for the stage. Nobody has to write an invoice.',
        target: 'approve-t-sink',
      };

    if (extra?.status === 'sent')
      return {
        n: 4,
        view: 'portal',
        title:
          view.value === 'portal'
            ? 'Dana asked for an extra. Review it and sign.'
            : 'Done. The bill went to Dana by itself.',
        body:
          view.value === 'portal'
            ? 'You are now Dana, the homeowner. Before extra work starts, she sees the new price and finish date, and signs with her name.'
            : 'There it is, highlighted below. Nobody wrote an invoice. Now switch sides and see what Dana, the homeowner, gets.',
        target: `review-${extra.id}`,
        alsoHere: `request-${bill.id}`,
      };

    if (!bill.paidAt)
      return {
        n: 5,
        view: 'portal',
        title: 'Pay the bill',
        body: 'Dana can open the bill, see exactly which finished work she is paying for, and pay by bank or card.',
        target: `pay-${bill.id}`,
      };

    return {
      n: 6,
      view: 'contractor',
      title:
        view.value === 'contractor'
          ? 'Paid. Sam sees the money come in.'
          : 'Paid. Now back to Sam.',
      body:
        view.value === 'contractor'
          ? 'Sam sees the payment, what he keeps after the payment fee, and that his accounts are updated. That is the whole loop.'
          : 'See what the contractor sees once the homeowner pays.',
      target: `request-${bill.id}`,
      action: view.value === 'contractor' ? { label: 'Finish the tour', run: finish } : undefined,
    };
  });

  /** The element to highlight, only when it is on the page being shown. */
  const target = computed(() =>
    !step.value
      ? undefined
      : step.value.view === view.value
        ? step.value.target
        : step.value.alsoHere,
  );

  function start() {
    welcomed.value = true;
    active.value = true;
    job.reset(true);
    go('contractor');
  }

  function skip() {
    welcomed.value = true;
    active.value = false;
  }

  function finish() {
    active.value = false;
  }

  return { welcomed, active, view, step, target, go, start, skip, finish };
});
