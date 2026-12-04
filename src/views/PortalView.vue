<script setup lang="ts">
import { computed, ref } from 'vue';
import ChangeDialog from '@/components/portal/ChangeDialog.vue';
import RequestDialog from '@/components/portal/RequestDialog.vue';
import ActivityFeed from '@/components/shared/ActivityFeed.vue';
import TermSchedule from '@/components/shared/TermSchedule.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { useNow } from '@/composables/useNow';
import { changeOrderTotal, phaseTasks, plannedFinish } from '@/domain/billing';
import { longDate, shortDate } from '@/domain/dates';
import { formatMoney, formatPercent } from '@/domain/money';
import { changeBadge, paidLine, plural, requestBadge } from '@/domain/present';
import { useJobStore } from '@/stores/job';
import { useTourStore } from '@/stores/tour';

const store = useJobStore();
const tour = useTourStore();
const now = useNow();
const openRequest = ref<string | null>(null);
const openChange = ref<string | null>(null);

const firstName = computed(() => store.job.client.name.split(' ')[0]);
const unpaid = computed(() => store.job.requests.filter((r) => !r.paidAt));
const paid = computed(() => [...store.job.requests.filter((r) => r.paidAt)].reverse());
const toSign = computed(() => store.job.changeOrders.filter((c) => c.status === 'sent'));
const decided = computed(() =>
  [...store.job.changeOrders.filter((c) => c.status !== 'sent')].reverse(),
);
const dueTotal = computed(() => unpaid.value.reduce((a, r) => a + r.total, 0));
const paidTotal = computed(() => paid.value.reduce((a, r) => a + r.total, 0));

const STATE_LABEL = { done: 'Done', now: 'Under way', later: 'Not started' } as const;
const phases = computed(() =>
  store.job.phases.map((p) => {
    const tasks = phaseTasks(store.job, p.id);
    const approved = tasks.filter((t) => t.status === 'approved').length;
    const started = tasks.some((t) => t.status !== 'not_started');
    const state: keyof typeof STATE_LABEL =
      approved === tasks.length ? 'done' : started ? 'now' : 'later';
    return { ...p, approved, count: tasks.length, state };
  }),
);
</script>

<template>
  <div class="page">
    <header class="job-head">
      <span class="avatar dana" aria-hidden="true">D</span>
      <div>
        <p class="eyebrow">
          You are <strong>{{ store.job.client.name }}</strong>, the homeowner. This is what
          {{ store.job.contractor.company }} shares with you.
        </p>
        <h1>Hi {{ firstName }}</h1>
        <p class="muted">
          Your {{ store.job.name.toLowerCase() }} · {{ store.job.address }} · planned finish
          {{ longDate(plannedFinish(store.job)) }}
        </p>
      </div>
    </header>

    <div class="grid">
      <div class="col">
        <section class="card due" aria-labelledby="due-title">
          <div class="card-head">
            <h2 id="due-title">{{ unpaid.length ? 'Amount due' : 'You are all paid up' }}</h2>
            <span class="muted small">{{ formatMoney(paidTotal) }} paid so far, with tax</span>
          </div>
          <div v-if="unpaid.length" class="due-body">
            <p class="big">{{ formatMoney(dueTotal) }}</p>
            <ul class="due-list">
              <li v-for="r in unpaid" :key="r.id" class="due-item">
                <div>
                  <p class="label">
                    {{ r.number }}
                    <StatusBadge v-bind="requestBadge(r, now)" />
                  </p>
                  <p class="muted small">{{ r.lines.map((l) => l.label).join(', ') }}</p>
                </div>
                <div class="due-pay">
                  <strong>{{ formatMoney(r.total) }}</strong>
                  <button
                    type="button"
                    class="btn btn-accent"
                    :aria-label="`Review and pay ${r.number}, ${formatMoney(r.total)}`"
                    :data-tour="`pay-${r.id}`"
                    :class="{ 'tour-target': tour.target === `pay-${r.id}` }"
                    @click="openRequest = r.id"
                  >
                    Review and pay
                  </button>
                </div>
              </li>
            </ul>
          </div>
          <p v-else class="due-body muted">
            Nothing is waiting for payment. The next request arrives when your contractor approves
            the next stage of work.
          </p>
        </section>

        <section class="card" aria-labelledby="changes-title">
          <div class="card-head">
            <div>
              <h2 id="changes-title">Extras and changes</h2>
              <p class="muted small">Nothing extra is charged until you sign it</p>
            </div>
            <span v-if="toSign.length" class="pill">{{ toSign.length }} to review</span>
          </div>
          <ul class="list">
            <li v-for="co in toSign" :key="co.id" class="item attention">
              <div>
                <p class="label">#{{ co.number }} {{ co.title }}</p>
                <p class="muted small">
                  {{ formatMoney(changeOrderTotal(co)) }} + tax
                  <template v-if="co.days > 0">
                    · {{ plural(co.days, 'working day') }} added</template
                  >
                  · sent {{ shortDate(co.sentAt) }}
                </p>
              </div>
              <button
                type="button"
                class="btn btn-primary"
                :aria-label="`Review change order ${co.number}, ${co.title}`"
                :data-tour="`review-${co.id}`"
                :class="{ 'tour-target': tour.target === `review-${co.id}` }"
                @click="openChange = co.id"
              >
                Review
              </button>
            </li>
            <li v-for="co in decided" :key="co.id" class="item">
              <div>
                <p class="label">#{{ co.number }} {{ co.title }}</p>
                <p class="muted small">{{ formatMoney(changeOrderTotal(co)) }} + tax</p>
              </div>
              <div class="end">
                <StatusBadge v-bind="changeBadge(co.status)" />
                <button
                  type="button"
                  class="btn btn-small"
                  :aria-label="`View change order ${co.number}`"
                  @click="openChange = co.id"
                >
                  View
                </button>
              </div>
            </li>
            <li v-if="!toSign.length && !decided.length" class="item muted">No changes yet.</li>
          </ul>
        </section>

        <section class="card" aria-labelledby="progress-title">
          <div class="card-head">
            <h2 id="progress-title">Project progress</h2>
            <span class="muted small"
              >{{ formatPercent(store.summary.workApproved) }} of the work approved</span
            >
          </div>
          <ol class="phases">
            <li v-for="p in phases" :key="p.id" class="phase">
              <span class="dot" :class="p.state" aria-hidden="true" />
              <span class="label">{{ p.name }}</span>
              <span class="muted small"
                >{{ STATE_LABEL[p.state] }} · {{ p.approved }} of {{ p.count }} approved</span
              >
            </li>
          </ol>
        </section>
      </div>

      <div class="col">
        <TermSchedule title="Your payment schedule" />

        <section class="card" aria-labelledby="receipts-title">
          <div class="card-head">
            <h2 id="receipts-title">Receipts</h2>
          </div>
          <ul class="list">
            <li v-for="r in paid" :key="r.id" class="item">
              <div>
                <p class="label">{{ r.number }} · {{ formatMoney(r.total) }}</p>
                <p class="muted small">{{ paidLine(r) }}</p>
              </div>
              <button
                type="button"
                class="btn btn-small"
                :aria-label="`View receipt for ${r.number}`"
                @click="openRequest = r.id"
              >
                View
              </button>
            </li>
            <li v-if="!paid.length" class="item muted">No payments yet.</li>
          </ul>
        </section>

        <ActivityFeed audience="client" />
      </div>
    </div>

    <RequestDialog :request-id="openRequest" @close="openRequest = null" />
    <ChangeDialog :change-id="openChange" @close="openChange = null" />
  </div>
</template>

<style scoped>
.page {
  display: grid;
  gap: 16px;
}

.job-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.job-head .avatar {
  width: 44px;
  height: 44px;
  font-size: 18px;
}

.eyebrow {
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
}

h1 {
  font-size: 28px;
  letter-spacing: -0.01em;
}

.grid {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.col {
  display: grid;
  gap: 16px;
}

.due {
  border-color: var(--black);
}

.due-body {
  padding: 0 18px 18px;
}

.big {
  font-size: 34px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.due-list {
  display: grid;
  gap: 10px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.due-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 12px;
  border: 1px solid #e7c97a;
  border-radius: 8px;
  background: #fffdf6;
}

.due-pay {
  display: flex;
  align-items: center;
  gap: 12px;
}

.label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-weight: 500;
}

.pill {
  padding: 2px 10px;
  border: 1px solid var(--black);
  border-radius: 999px;
  background: var(--yellow);
  font-size: 13px;
  font-weight: 500;
}

.list {
  margin: 0;
  padding: 0 18px 8px;
  list-style: none;
}

.item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 12px 0;
  border-top: 1px solid var(--line-soft);
}

.item.attention .label::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--amber);
}

.end {
  display: flex;
  align-items: center;
  gap: 12px;
}

.phases {
  margin: 0;
  padding: 0 18px 12px;
  list-style: none;
}

.phase {
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 9px 0;
  border-top: 1px solid var(--line-soft);
}

.dot {
  width: 12px;
  height: 12px;
  border: 2px solid #b9b9b3;
  border-radius: 50%;
}

.dot.now {
  border-color: var(--black);
  background: var(--yellow);
}

.dot.done {
  border-color: var(--green);
  background: var(--green);
}

@media (max-width: 980px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 480px) {
  .due-pay {
    width: 100%;
    justify-content: space-between;
  }

  .phase {
    grid-template-columns: 14px minmax(0, 1fr);
  }

  .phase > .small {
    grid-column: 2;
  }
}
</style>
