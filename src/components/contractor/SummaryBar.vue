<script setup lang="ts">
import { computed } from 'vue';
import { formatMoney, formatPercent } from '@/domain/money';
import { useJobStore } from '@/stores/job';

const store = useJobStore();
const s = computed(() => store.summary);
const pct = (part: number) => (s.value.contract === 0 ? 0 : (part / s.value.contract) * 100);
</script>

<template>
  <section class="summary card" aria-labelledby="summary-title">
    <h2 id="summary-title" class="visually-hidden">Contract summary</h2>
    <dl class="figures">
      <div>
        <dt>Job total</dt>
        <dd>{{ formatMoney(s.contract) }}</dd>
        <dd v-if="s.changes !== 0" class="note">
          {{ formatMoney(s.original) }} signed + {{ formatMoney(s.changes) }} in changes
        </dd>
        <dd v-else class="note">As signed</dd>
      </div>
      <div>
        <dt>Billed so far</dt>
        <dd>{{ formatMoney(s.billed) }}</dd>
        <dd class="note">{{ formatMoney(s.leftToBill) }} left to bill</dd>
      </div>
      <div>
        <dt>Paid so far</dt>
        <dd>{{ formatMoney(s.paid) }}</dd>
        <dd class="note">Before tax</dd>
      </div>
      <div>
        <dt>Waiting to be paid</dt>
        <dd :class="{ due: s.outstanding > 0 }">{{ formatMoney(s.outstanding) }}</dd>
        <dd class="note">Including tax</dd>
      </div>
      <div>
        <dt>Work finished</dt>
        <dd>{{ formatPercent(s.workApproved) }}</dd>
        <dd class="note">Approved by you</dd>
      </div>
    </dl>
    <div
      class="bar"
      role="img"
      :aria-label="`Paid ${Math.round(pct(s.paid))}%, billed and unpaid ${Math.round(pct(s.billed - s.paid))}%, not billed ${Math.round(pct(s.leftToBill))}% of the contract`"
    >
      <span class="paid" :style="{ width: pct(s.paid) + '%' }" />
      <span class="billed" :style="{ width: pct(s.billed - s.paid) + '%' }" />
    </div>
    <ul class="legend small" aria-hidden="true">
      <li><i class="paid" />Paid</li>
      <li><i class="billed" />Billed, not paid</li>
      <li><i />Not billed yet</li>
    </ul>
  </section>
</template>

<style scoped>
.summary {
  padding: 16px 18px;
}

.figures {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
}

dt {
  color: var(--muted);
  font-size: 13px;
}

dd {
  margin: 2px 0 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

dd.due {
  color: var(--amber);
}

.note {
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 400;
  letter-spacing: 0;
}

.bar {
  display: flex;
  height: 10px;
  margin-top: 14px;
  overflow: hidden;
  border-radius: 999px;
  background: #e9e9e4;
}

.bar span {
  height: 100%;
  transition: width 0.4s ease;
}

.paid {
  background: var(--black);
}

.billed {
  background: var(--yellow);
  box-shadow: inset 0 0 0 1px #c9cc00;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  color: var(--muted);
}

.legend i {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 6px;
  border-radius: 3px;
  background: #e9e9e4;
  vertical-align: -1px;
}

.legend i.paid {
  background: var(--black);
}

.legend i.billed {
  background: var(--yellow);
  box-shadow: inset 0 0 0 1px #c9cc00;
}

@media (max-width: 900px) {
  .figures {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .figures > div:first-child {
    grid-column: 1 / -1;
  }
}
</style>
