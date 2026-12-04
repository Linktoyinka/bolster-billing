<script setup lang="ts">
import { computed } from 'vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { useNow } from '@/composables/useNow';
import { dateTime, shortDate } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { paidLine, requestBadge } from '@/domain/present';
import { useJobStore } from '@/stores/job';
import { useTourStore } from '@/stores/tour';

const store = useJobStore();
const tour = useTourStore();
const now = useNow();
// Unpaid first, newest first; paid ones collapse to a single line.
const requests = computed(() =>
  [...store.job.requests].reverse().sort((a, b) => Number(!!a.paidAt) - Number(!!b.paidAt)),
);
</script>

<template>
  <section class="card" aria-labelledby="requests-title">
    <div class="card-head">
      <h2 id="requests-title">Bills sent to {{ store.job.client.name }}</h2>
      <span class="muted small">Sent by themselves when a stage is approved</span>
    </div>
    <ul class="list">
      <li
        v-for="r in requests"
        :key="r.id"
        class="request"
        :class="{ paid: r.paidAt, 'tour-target': tour.target === `request-${r.id}` }"
        :data-tour="`request-${r.id}`"
      >
        <div class="top">
          <span class="number">{{ r.number }}</span>
          <StatusBadge v-bind="requestBadge(r, now)" />
          <strong class="total">{{ formatMoney(r.total) }}</strong>
        </div>
        <p v-if="r.paidAt" class="small muted">
          {{ r.lines.map((l) => l.label).join(', ') }}
        </p>
        <ul v-else class="lines small">
          <li v-for="line in r.lines" :key="line.ref">
            <span>{{ line.label }}</span>
            <span>{{ formatMoney(line.amount) }}</span>
          </li>
          <li class="muted">
            <span>Tax (GST 5%)</span>
            <span>{{ formatMoney(r.gst) }}</span>
          </li>
        </ul>
        <p v-if="!r.paidAt" class="facts small muted">
          <span>Sent {{ shortDate(r.sentAt) }}</span>
          <span v-if="r.paidAt">{{ paidLine(r) }}</span>
          <span v-else-if="r.viewedAt">Opened {{ dateTime(r.viewedAt) }}</span>
          <span v-else>Not opened yet</span>
          <span v-if="r.reminders.length"
            >Reminded {{ shortDate(r.reminders[r.reminders.length - 1]!) }}</span
          >
        </p>
        <p v-if="r.paidAt" class="payout small">
          {{ paidLine(r) }}. You keep {{ formatMoney(r.total - (r.fee ?? 0)) }} after the
          {{ formatMoney(r.fee ?? 0) }} payment fee ·
          <span class="synced">Added to your QuickBooks</span>
        </p>
        <div v-else class="actions">
          <button
            type="button"
            class="btn btn-small"
            :aria-label="`Send reminder for ${r.number}`"
            @click="store.remind(r.id)"
          >
            Send reminder
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0 18px 18px;
  list-style: none;
}

.request {
  padding: 12px;
  border: 1px solid var(--line-soft);
  border-radius: 8px;
}

.request:not(.paid) {
  border-color: #e7c97a;
  background: #fffdf6;
}

.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}

.number {
  font-weight: 600;
}

.total {
  margin-left: auto;
}

.lines {
  display: grid;
  gap: 2px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.lines li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  margin-top: 8px;
}

.payout {
  margin-top: 6px;
  color: var(--ink-2);
}

.synced {
  color: var(--green);
  font-weight: 500;
}

.actions {
  margin-top: 8px;
}
</style>
