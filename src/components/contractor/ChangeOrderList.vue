<script setup lang="ts">
import { computed, ref } from 'vue';
import ChangeOrderForm from './ChangeOrderForm.vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { changeOrderTotal } from '@/domain/billing';
import { shortDate } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { changeBadge } from '@/domain/present';
import { useJobStore } from '@/stores/job';

const store = useJobStore();
const creating = ref(false);
const orders = computed(() => [...store.job.changeOrders].reverse());
const billedNumber = (id?: string) => store.job.requests.find((r) => r.id === id)?.number;
</script>

<template>
  <section class="card" aria-labelledby="changes-title">
    <div class="card-head">
      <div>
        <h2 id="changes-title">Extras and changes</h2>
        <p class="muted small">Price changes the homeowner signs before the work is done</p>
      </div>
      <button type="button" class="btn btn-small btn-primary" @click="creating = true">
        New change order
      </button>
    </div>
    <p v-if="orders.length === 0" class="empty muted">No changes to the signed estimate yet.</p>
    <ul v-else class="list">
      <li v-for="co in orders" :key="co.id" class="co">
        <div class="top">
          <span class="title">#{{ co.number }} {{ co.title }}</span>
          <strong>{{ formatMoney(changeOrderTotal(co)) }}</strong>
        </div>
        <div class="meta small muted">
          <StatusBadge v-bind="changeBadge(co.status)" />
          <span v-if="co.status === 'approved'">
            Signed by {{ co.signedBy }}, {{ shortDate(co.decidedAt!) }}
            <template v-if="billedNumber(co.billedIn)">
              · billed on {{ billedNumber(co.billedIn) }}</template
            >
            <template v-else> · goes on the next payment request</template>
          </span>
          <span v-else-if="co.status === 'declined'">"{{ co.declineReason }}"</span>
          <span v-else>Sent {{ shortDate(co.sentAt) }}</span>
          <span v-if="co.days">+{{ co.days }} working day{{ co.days === 1 ? '' : 's' }}</span>
        </div>
      </li>
    </ul>
    <ChangeOrderForm :open="creating" @close="creating = false" />
  </section>
</template>

<style scoped>
.empty {
  padding: 0 18px 16px;
}

.list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0 18px 18px;
  list-style: none;
}

.co {
  padding: 10px 12px;
  border: 1px solid var(--line-soft);
  border-radius: 8px;
}

.top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.title {
  font-weight: 500;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin-top: 4px;
}
</style>
