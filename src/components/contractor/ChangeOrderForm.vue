<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import { contractTotal, draftErrors, type ChangeDraft } from '@/domain/billing';
import { formatMoney, parseMoney } from '@/domain/money';
import { useJobStore } from '@/stores/job';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();
const store = useJobStore();

interface LineInput {
  key: number;
  description: string;
  quantity: string;
  unit: string;
  price: string;
}

let key = 0;
const blankLine = (): LineInput => ({
  key: ++key,
  description: '',
  quantity: '1',
  unit: 'each',
  price: '',
});

const form = reactive({
  title: '',
  reason: '',
  phaseId: '',
  days: '0',
  lines: [blankLine()] as LineInput[],
});
const tried = ref(false);

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    Object.assign(form, {
      title: '',
      reason: '',
      phaseId:
        store.job.phases.find((p) =>
          store.job.tasks.some((t) => t.phaseId === p.id && t.status !== 'approved'),
        )?.id ?? '',
      days: '0',
      lines: [blankLine()],
    });
    tried.value = false;
  },
);

const draft = computed<ChangeDraft>(() => ({
  title: form.title,
  reason: form.reason,
  phaseId: form.phaseId,
  days: Number(form.days),
  lines: form.lines.map((l) => ({
    description: l.description,
    quantity: Number(l.quantity),
    unit: l.unit,
    unitPrice: parseMoney(l.price) ?? 0,
  })),
}));

const errors = computed(() => draftErrors(store.job, draft.value));
const lineTotal = (l: LineInput) =>
  Math.round(Number(l.quantity) * (parseMoney(l.price) ?? 0)) || 0;
const total = computed(() => form.lines.reduce((a, l) => a + lineTotal(l), 0));
const lineInvalid = (i: number, field = '') =>
  tried.value && errors.value.some((e) => e.startsWith(`Line ${i + 1} needs a ${field}`));

function removeLine(i: number) {
  form.lines.splice(i, 1);
}

async function submit() {
  tried.value = true;
  if (errors.value.length > 0) {
    await nextTick();
    document.querySelector<HTMLElement>('#change-form [aria-invalid="true"]')?.focus();
    return;
  }
  if (store.sendChange(draft.value)) emit('close');
}
</script>

<template>
  <AppDialog :open="open" title="New change order" wide @close="emit('close')">
    <form id="change-form" class="form" novalidate @submit.prevent="submit">
      <div class="row two">
        <div class="field">
          <label for="co-title">Title</label>
          <input
            id="co-title"
            v-model="form.title"
            class="input"
            autocomplete="off"
            placeholder="For example: Upgrade to a farmhouse sink"
            :aria-invalid="tried && !form.title.trim()"
          />
        </div>
        <div class="field">
          <label for="co-phase">Phase</label>
          <select id="co-phase" v-model="form.phaseId" class="input">
            <option v-for="p in store.job.phases" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label for="co-reason">Why the scope is changing</label>
        <textarea
          id="co-reason"
          v-model="form.reason"
          class="input"
          rows="2"
          placeholder="The homeowner sees this before signing."
        />
      </div>

      <fieldset class="lines">
        <legend>Lines</legend>
        <div class="line-head small muted" aria-hidden="true">
          <span>Description</span><span>Qty</span><span>Unit</span><span>Unit price</span
          ><span>Total</span><span />
        </div>
        <div
          v-for="(line, i) in form.lines"
          :key="line.key"
          class="line"
          :class="{ bad: lineInvalid(i) }"
        >
          <input
            v-model="line.description"
            class="input"
            :aria-label="`Line ${i + 1} description`"
            :aria-invalid="lineInvalid(i, 'description')"
          />
          <input
            v-model="line.quantity"
            class="input"
            inputmode="decimal"
            :aria-label="`Line ${i + 1} quantity`"
            :aria-invalid="lineInvalid(i, 'quantity')"
          />
          <select v-model="line.unit" class="input" :aria-label="`Line ${i + 1} unit`">
            <option>each</option>
            <option>sq ft</option>
            <option>linear ft</option>
            <option>hr</option>
          </select>
          <input
            v-model="line.price"
            class="input"
            inputmode="decimal"
            placeholder="0.00"
            :aria-label="`Line ${i + 1} unit price, negative for a credit`"
            :aria-invalid="lineInvalid(i, 'price')"
          />
          <span class="line-total">{{ formatMoney(lineTotal(line)) }}</span>
          <button
            type="button"
            class="remove"
            :disabled="form.lines.length === 1"
            :aria-label="`Remove line ${i + 1}`"
            @click="removeLine(i)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" fill="none" />
            </svg>
          </button>
        </div>
        <button type="button" class="btn btn-small add" @click="form.lines.push(blankLine())">
          Add line
        </button>
        <p class="small muted">
          Enter a negative price for a credit, such as an item no longer needed.
        </p>
      </fieldset>

      <div class="row two">
        <div class="field">
          <label for="co-days">Adds working days</label>
          <input id="co-days" v-model="form.days" class="input" inputmode="numeric" />
        </div>
        <dl class="impact">
          <div>
            <dt>This change</dt>
            <dd>{{ formatMoney(total) }}</dd>
          </div>
          <div>
            <dt>Contract after signing</dt>
            <dd>{{ formatMoney(contractTotal(store.job) + total) }}</dd>
          </div>
        </dl>
      </div>

      <div role="alert">
        <ul v-if="tried && errors.length" class="errors">
          <li v-for="e in errors" :key="e">{{ e }}</li>
        </ul>
      </div>
    </form>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">Cancel</button>
      <button type="submit" form="change-form" class="btn btn-primary">
        Send to {{ store.job.client.name }}
      </button>
    </template>
  </AppDialog>
</template>

<style scoped>
.form {
  display: grid;
  gap: 16px;
}

.row.two {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 12px;
  align-items: end;
}

textarea.input {
  resize: vertical;
}

.lines {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

.lines legend {
  margin-bottom: 6px;
  padding: 0;
  font-weight: 500;
}

.line-head,
.line {
  display: grid;
  grid-template-columns: minmax(0, 2.6fr) 64px 104px minmax(0, 1fr) 92px 36px;
  gap: 6px;
  align-items: center;
}

.line-total {
  text-align: right;
  font-size: 14px;
}

.remove {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 8px;
  background: none;
}

.remove:hover:not(:disabled) {
  background: var(--surface);
}

.remove:disabled {
  opacity: 0.3;
  cursor: default;
}

.add {
  justify-self: start;
}

.impact {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 0;
}

.impact dt {
  color: var(--muted);
  font-size: 13px;
}

.impact dd {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.errors {
  margin: 0;
  padding: 10px 12px 10px 28px;
  border-radius: 8px;
  background: var(--red-soft);
  color: var(--red);
  font-size: 14px;
}

@media (max-width: 640px) {
  .row.two {
    grid-template-columns: minmax(0, 1fr);
  }

  .line-head {
    display: none;
  }

  .line {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 36px;
    padding: 10px;
    border: 1px solid var(--line-soft);
    border-radius: 8px;
  }

  .line > :first-child {
    grid-column: 1 / -1;
  }

  .line-total {
    text-align: left;
  }
}
</style>
