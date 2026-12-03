<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import {
  changeOrderTotal,
  contractTotal,
  lineTotal,
  plannedFinish,
  requestFor,
} from '@/domain/billing';
import { addWorkingDays, longDate, shortDate } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { plural } from '@/domain/present';
import { useJobStore } from '@/stores/job';

const props = defineProps<{ changeId: string | null }>();
const emit = defineEmits<{ close: [] }>();
const store = useJobStore();

const co = computed(() => store.job.changeOrders.find((c) => c.id === props.changeId));
const phase = computed(() => store.job.phases.find((p) => p.id === co.value?.phaseId));
const mode = ref<'sign' | 'decline'>('sign');
const form = reactive({ name: '', agree: false, reason: '' });
const tried = ref(false);

watch(
  () => props.changeId,
  () => {
    mode.value = 'sign';
    Object.assign(form, { name: '', agree: false, reason: '' });
    tried.value = false;
  },
);

const total = computed(() => (co.value ? changeOrderTotal(co.value) : 0));
const before = computed(() => contractTotal(store.job));
const finishBefore = computed(() => plannedFinish(store.job));
const allBilled = computed(() => store.job.terms.every((t) => requestFor(store.job, t.id)));

const nameError = computed(() =>
  form.name.trim().split(/\s+/).filter(Boolean).length < 2 ? 'Type your first and last name.' : '',
);
const agreeError = computed(() => (form.agree ? '' : 'Tick the box to agree.'));
const reasonError = computed(() =>
  form.reason.trim() ? '' : 'Tell your contractor why, so they can revise it.',
);

/** Move focus to the first field that needs fixing, or the first field after a switch. */
async function focusField(selector: string) {
  await nextTick();
  document.querySelector<HTMLElement>(`#decide-form ${selector}`)?.focus();
}

function sign() {
  tried.value = true;
  if (!co.value) return;
  if (nameError.value || agreeError.value) return focusField('[aria-invalid="true"]');
  if (store.sign(co.value.id, form.name)) emit('close');
}

function decline() {
  tried.value = true;
  if (!co.value) return;
  if (reasonError.value) return focusField('[aria-invalid="true"]');
  if (store.decline(co.value.id, form.reason)) emit('close');
}

function switchMode(next: 'sign' | 'decline') {
  mode.value = next;
  tried.value = false;
  focusField(next === 'sign' ? '#sign-name' : '#decline-reason');
}
</script>

<template>
  <AppDialog
    :open="!!co"
    :title="co ? `Change order #${co.number}: ${co.title}` : ''"
    wide
    @close="emit('close')"
  >
    <template v-if="co">
      <p class="muted small">
        From {{ store.job.contractor.person }}, {{ store.job.contractor.company }} · sent
        {{ shortDate(co.sentAt) }} · {{ phase?.name }}
      </p>
      <p class="reason">{{ co.reason }}</p>

      <table class="table">
        <caption class="visually-hidden">
          What changes
        </caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" class="num">Qty</th>
            <th scope="col" class="num">Price</th>
            <th scope="col" class="num">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="line in co.lines" :key="line.id">
            <td>{{ line.description }}</td>
            <td class="num">{{ line.quantity }} {{ line.unit }}</td>
            <td class="num">{{ formatMoney(line.unitPrice) }}</td>
            <td class="num" :class="{ credit: line.unitPrice < 0 }">
              {{ formatMoney(lineTotal(line)) }}
            </td>
          </tr>
        </tbody>
      </table>

      <dl class="impact">
        <div>
          <dt>This change</dt>
          <dd>{{ formatMoney(total) }} <span class="muted small">+ GST</span></dd>
        </div>
        <div>
          <dt>Your contract</dt>
          <dd>
            {{ formatMoney(before) }} <span aria-hidden="true">to</span
            ><span class="visually-hidden">becomes</span> {{ formatMoney(before + total) }}
          </dd>
        </div>
        <div>
          <dt>Finish date</dt>
          <dd v-if="co.days > 0">
            {{ longDate(finishBefore) }} to {{ longDate(addWorkingDays(finishBefore, co.days)) }}
            <span class="muted small">({{ plural(co.days, 'working day') }} later)</span>
          </dd>
          <dd v-else>No change, {{ longDate(finishBefore) }}</dd>
        </div>
        <div>
          <dt>When you pay it</dt>
          <dd>{{ allBilled ? 'On its own payment request' : 'On your next payment request' }}</dd>
        </div>
      </dl>

      <div v-if="co.status !== 'sent'" class="decided" role="status">
        <template v-if="co.status === 'approved'">
          You signed this as {{ co.signedBy }} on {{ shortDate(co.decidedAt!) }}.
        </template>
        <template v-else>
          You declined this on {{ shortDate(co.decidedAt!) }}: "{{ co.declineReason }}"
        </template>
      </div>

      <form
        v-else-if="mode === 'sign'"
        id="decide-form"
        class="decide"
        novalidate
        @submit.prevent="sign"
      >
        <div class="field">
          <label for="sign-name">Type your full name to sign</label>
          <input
            id="sign-name"
            v-model="form.name"
            class="input signature"
            autocomplete="name"
            :aria-invalid="tried && !!nameError"
            aria-describedby="sign-name-error"
          />
          <p v-if="tried && nameError" id="sign-name-error" class="error-text">{{ nameError }}</p>
        </div>
        <label class="agree">
          <input
            v-model="form.agree"
            type="checkbox"
            :aria-invalid="tried && !!agreeError"
            aria-describedby="agree-error"
          />
          <span
            >I agree to change my contract by {{ formatMoney(total) }} plus GST<template
              v-if="co.days > 0"
            >
              and to move the finish date</template
            >.</span
          >
        </label>
        <p v-if="tried && agreeError" id="agree-error" class="error-text">{{ agreeError }}</p>
      </form>

      <form v-else id="decide-form" class="decide" novalidate @submit.prevent="decline">
        <div class="field">
          <label for="decline-reason">Why are you declining?</label>
          <textarea
            id="decline-reason"
            v-model="form.reason"
            class="input"
            rows="3"
            placeholder="For example: Please price a plain edge instead."
            :aria-invalid="tried && !!reasonError"
            aria-describedby="decline-error"
          />
          <p v-if="tried && reasonError" id="decline-error" class="error-text">
            {{ reasonError }}
          </p>
        </div>
      </form>
    </template>

    <template #footer>
      <template v-if="co?.status === 'sent' && mode === 'sign'">
        <button type="button" class="btn btn-link decline-link" @click="switchMode('decline')">
          Decline instead
        </button>
        <button type="submit" form="decide-form" class="btn btn-accent">Sign change order</button>
      </template>
      <template v-else-if="co?.status === 'sent'">
        <button type="button" class="btn" @click="switchMode('sign')">Back</button>
        <button type="submit" form="decide-form" class="btn btn-primary">
          Decline change order
        </button>
      </template>
      <button v-else type="button" class="btn btn-primary" @click="emit('close')">Done</button>
    </template>
  </AppDialog>
</template>

<style scoped>
.reason {
  margin: 10px 0 14px;
  padding: 10px 12px;
  border-left: 3px solid var(--black);
  background: var(--surface);
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.table th {
  padding: 6px 0;
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
}

.table td {
  padding: 8px 0;
  border-top: 1px solid var(--line-soft);
  vertical-align: top;
}

.table .num {
  padding-left: 12px;
  text-align: right;
  white-space: nowrap;
}

.credit {
  color: var(--green);
}

.impact {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 14px 0 0;
  padding: 12px;
  border-radius: 8px;
  background: var(--yellow-soft);
}

.impact dt {
  color: var(--muted);
  font-size: 13px;
}

.impact dd {
  margin: 0;
  font-weight: 600;
}

.decide {
  display: grid;
  gap: 10px;
  margin-top: 16px;
}

.signature {
  font-size: 18px;
}

.agree {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 14px;
}

.agree input {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  accent-color: var(--black);
}

.decided {
  margin-top: 16px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--surface);
}

.decline-link {
  margin-right: auto;
}

@media (max-width: 640px) {
  .impact {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
