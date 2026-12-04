<script setup lang="ts">
import { computed } from 'vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import {
  approvedChanges,
  changeOrderTotal,
  contractTotal,
  requestFor,
  termAmount,
  termState,
} from '@/domain/billing';
import { formatMoney, formatPercent } from '@/domain/money';
import { termBadge } from '@/domain/present';
import { useJobStore } from '@/stores/job';

defineProps<{ title?: string }>();
const store = useJobStore();

const rows = computed(() => [
  ...store.job.terms.map((t) => {
    const state = termState(store.job, t.id);
    return {
      id: t.id,
      label: t.label,
      detail: formatPercent(t.percent),
      amount: termAmount(store.job, t.id),
      badge: termBadge(state),
      number: requestFor(store.job, t.id)?.number,
    };
  }),
  ...approvedChanges(store.job).map((co) => {
    const request = store.job.requests.find((r) => r.id === co.billedIn);
    return {
      id: co.id,
      label: `Change order #${co.number}: ${co.title}`,
      detail: 'Change',
      amount: changeOrderTotal(co),
      badge: termBadge(!request ? 'upcoming' : request.paidAt ? 'paid' : 'requested'),
      number: request?.number,
    };
  }),
]);
</script>

<template>
  <section class="card" aria-labelledby="schedule-title">
    <div class="card-head">
      <div>
        <h2 id="schedule-title">{{ title ?? 'Payment schedule' }}</h2>
        <p class="muted small">How the job total is split into payments, before tax</p>
      </div>
    </div>
    <ul class="rows">
      <li v-for="row in rows" :key="row.id" class="row">
        <div class="what">
          <span class="label">{{ row.label }}</span>
          <span class="muted small">
            {{ row.detail }}<template v-if="row.number"> · {{ row.number }}</template>
          </span>
        </div>
        <span class="amount">{{ formatMoney(row.amount) }}</span>
        <StatusBadge v-bind="row.badge" class="badge" />
      </li>
    </ul>
    <p class="total">
      <span>Contract total</span>
      <strong>{{ formatMoney(contractTotal(store.job)) }}</strong>
    </p>
  </section>
</template>

<style scoped>
.rows {
  margin: 0;
  padding: 0 18px;
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 96px;
  gap: 2px 12px;
  align-items: center;
  padding: 10px 0;
  border-top: 1px solid var(--line-soft);
}

.what {
  display: grid;
}

.label {
  font-weight: 500;
}

.amount {
  text-align: right;
  font-weight: 500;
}

.badge {
  justify-self: end;
}

@media (max-width: 480px) {
  .row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .what {
    grid-row: span 2;
  }

  .badge {
    grid-column: 2;
  }
}

.total {
  display: flex;
  justify-content: space-between;
  margin: 0 18px;
  padding: 12px 0 16px;
  border-top: 2px solid var(--ink);
}
</style>
