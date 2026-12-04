<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { useNow } from '@/composables/useNow';
import { phaseTasks } from '@/domain/billing';
import { longDate, shortDate } from '@/domain/dates';
import { formatMoney, formatPercent } from '@/domain/money';
import { paidLine, plural, requestBadge } from '@/domain/present';
import type { PayMethod } from '@/domain/types';
import { useJobStore } from '@/stores/job';

const props = defineProps<{ requestId: string | null }>();
const emit = defineEmits<{ close: [] }>();
const store = useJobStore();
const now = useNow();
const method = ref<PayMethod>('bank');

const request = computed(() => store.job.requests.find((r) => r.id === props.requestId));

// Opening an unpaid request is what tells the contractor it was seen.
watch(
  () => props.requestId,
  (id) => {
    method.value = 'bank';
    if (id && request.value && !request.value.paidAt) store.view(id);
  },
);

/** Each line, with the approved work behind it so the homeowner can check before paying. */
const lines = computed(() =>
  (request.value?.lines ?? []).map((line) => {
    if (line.kind === 'change_order') {
      const co = store.job.changeOrders.find((c) => c.id === line.ref);
      return {
        ...line,
        detail: co ? `Signed by ${co.signedBy}, ${shortDate(co.decidedAt!)}` : '',
        work: [],
      };
    }
    const term = store.job.terms.find((t) => t.id === line.ref);
    const phaseId = term?.trigger.kind === 'phase' ? term.trigger.phaseId : null;
    const phase = store.job.phases.find((p) => p.id === phaseId);
    return {
      ...line,
      detail: term
        ? `${formatPercent(term.percent)} of the contract` +
          (phase ? `, due when ${phase.name.toLowerCase()} is approved` : ', due on signing')
        : '',
      work: phaseId
        ? phaseTasks(store.job, phaseId).map((t) => ({
            id: t.id,
            name: t.name,
            approvedAt: t.approvedAt,
            last: t.log[t.log.length - 1],
          }))
        : [],
    };
  }),
);

function pay() {
  if (request.value) store.pay(request.value.id, method.value);
}
</script>

<template>
  <AppDialog
    :open="!!request"
    :title="
      request?.paidAt ? `Receipt for ${request.number}` : `Payment request ${request?.number}`
    "
    wide
    @close="emit('close')"
  >
    <template v-if="request">
      <div class="top">
        <StatusBadge v-bind="requestBadge(request, now)" />
        <span class="muted small">
          From {{ store.job.contractor.company }} · sent {{ shortDate(request.sentAt) }}
          <template v-if="!request.paidAt"> · due {{ longDate(request.dueAt) }}</template>
        </span>
      </div>

      <ul class="lines">
        <li v-for="line in lines" :key="line.ref" class="line">
          <div class="line-row">
            <div>
              <p class="label">{{ line.label }}</p>
              <p class="muted small">{{ line.detail }}</p>
            </div>
            <span class="amount">{{ formatMoney(line.amount) }}</span>
          </div>
          <details v-if="line.work.length" class="work">
            <summary>
              Work this covers ({{ plural(line.work.length, 'task') }}, all approved)
            </summary>
            <ul>
              <li v-for="t in line.work" :key="t.id">
                <span class="task">{{ t.name }}</span>
                <span v-if="t.last" class="muted small">
                  {{ t.last.by }}, {{ shortDate(t.last.at) }}: {{ t.last.note }}
                  <template v-if="t.last.photos"> · {{ plural(t.last.photos, 'photo') }}</template>
                </span>
                <span v-if="t.approvedAt" class="ok small"
                  >Approved {{ shortDate(t.approvedAt) }}</span
                >
              </li>
            </ul>
          </details>
        </li>
      </ul>

      <dl class="totals">
        <div>
          <dt>Subtotal</dt>
          <dd>{{ formatMoney(request.subtotal) }}</dd>
        </div>
        <div>
          <dt>Tax (GST {{ formatPercent(store.job.gstRate) }})</dt>
          <dd>{{ formatMoney(request.gst) }}</dd>
        </div>
        <div class="grand">
          <dt>{{ request.paidAt ? 'Paid' : 'Total due' }}</dt>
          <dd>{{ formatMoney(request.total) }}</dd>
        </div>
      </dl>

      <p v-if="request.paidAt" class="receipt" role="status">
        {{ paidLine(request) }}. {{ store.job.contractor.company }} has been told, and their books
        are up to date.
      </p>

      <fieldset v-else class="methods">
        <legend>How would you like to pay?</legend>
        <label class="method" :class="{ on: method === 'bank' }">
          <input v-model="method" type="radio" name="method" value="bank" />
          <span>
            <strong>Bank transfer</strong>
            <span class="muted small">From your Canadian bank account, usually 1 to 2 days</span>
          </span>
        </label>
        <label class="method" :class="{ on: method === 'card' }">
          <input v-model="method" type="radio" name="method" value="card" />
          <span>
            <strong>Credit or debit card</strong>
            <span class="muted small">Clears right away</span>
          </span>
        </label>
        <p class="muted small">There is no extra charge to you either way.</p>
      </fieldset>
    </template>

    <template #footer>
      <template v-if="request && !request.paidAt">
        <button type="button" class="btn" @click="emit('close')">Not now</button>
        <button type="button" class="btn btn-accent" @click="pay">
          Pay {{ formatMoney(request.total) }}
        </button>
      </template>
      <button v-else type="button" class="btn btn-primary" @click="emit('close')">Done</button>
    </template>
  </AppDialog>
</template>

<style scoped>
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin-bottom: 12px;
}

.lines {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.line {
  padding: 12px 0;
  border-top: 1px solid var(--line-soft);
}

.line-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.label {
  font-weight: 500;
}

.amount {
  font-weight: 500;
  white-space: nowrap;
}

.work {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--surface);
}

.work summary {
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.work ul {
  display: grid;
  gap: 8px;
  margin: 8px 0 2px;
  padding: 0;
  list-style: none;
}

.work li {
  display: grid;
}

.task {
  font-size: 14px;
}

.ok {
  color: var(--green);
}

.totals {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 12px 0 0;
  border-top: 2px solid var(--ink);
}

.totals div {
  display: flex;
  justify-content: space-between;
}

.totals dd {
  margin: 0;
}

.grand {
  font-size: 18px;
  font-weight: 600;
}

.receipt {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--green-soft);
  color: var(--green);
}

.methods {
  display: grid;
  gap: 8px;
  margin: 16px 0 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

.methods legend {
  margin-bottom: 6px;
  padding: 0;
  font-weight: 500;
}

.method {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid #c9c9c3;
  border-radius: 8px;
  cursor: pointer;
}

.method.on {
  border-color: var(--black);
  box-shadow: inset 0 0 0 1px var(--black);
}

.method input {
  margin-top: 4px;
  accent-color: var(--black);
}

.method > span {
  display: grid;
}
</style>
