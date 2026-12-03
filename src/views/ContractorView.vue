<script setup lang="ts">
import { computed } from 'vue';
import ChangeOrderList from '@/components/contractor/ChangeOrderList.vue';
import RequestList from '@/components/contractor/RequestList.vue';
import SummaryBar from '@/components/contractor/SummaryBar.vue';
import WorkList from '@/components/contractor/WorkList.vue';
import ActivityFeed from '@/components/shared/ActivityFeed.vue';
import GuideCard from '@/components/shared/GuideCard.vue';
import TermSchedule from '@/components/shared/TermSchedule.vue';
import { plannedFinish } from '@/domain/billing';
import { longDate } from '@/domain/dates';
import { useJobStore } from '@/stores/job';

const store = useJobStore();
const waiting = computed(() => store.job.tasks.filter((t) => t.status === 'done').length);
</script>

<template>
  <div class="page">
    <header class="job-head">
      <div>
        <p class="eyebrow">{{ store.job.contractor.company }}</p>
        <h1>{{ store.job.name }}</h1>
        <p class="muted">
          {{ store.job.client.name }} · {{ store.job.address }} · finish
          {{ longDate(plannedFinish(store.job)) }}
        </p>
      </div>
      <p v-if="waiting" class="waiting">
        <strong>{{ waiting }}</strong> task{{ waiting === 1 ? '' : 's' }} waiting for your approval
      </p>
    </header>

    <GuideCard audience="contractor" />
    <SummaryBar />

    <div class="grid">
      <div class="col">
        <WorkList />
        <ChangeOrderList />
      </div>
      <div class="col">
        <RequestList />
        <TermSchedule />
        <ActivityFeed audience="contractor" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: grid;
  gap: 16px;
}

.job-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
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

.waiting {
  padding: 6px 12px;
  border: 1px solid var(--black);
  border-radius: 999px;
  background: var(--yellow);
  font-size: 14px;
}

.grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.col {
  display: grid;
  gap: 16px;
}

@media (max-width: 980px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
