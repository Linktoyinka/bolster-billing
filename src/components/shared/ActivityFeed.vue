<script setup lang="ts">
import { computed, ref } from 'vue';
import { dateTime } from '@/domain/dates';
import type { Actor } from '@/domain/types';
import { useJobStore } from '@/stores/job';

const props = defineProps<{ audience: 'contractor' | 'client' }>();
const store = useJobStore();
const expanded = ref(false);
const LIMIT = 6;

const WHO: Record<Actor, string> = {
  contractor: 'Contractor',
  client: 'Homeowner',
  crew: 'Crew',
  system: 'Bolster',
};

// The homeowner sees what concerns them, not every internal step.
const entries = computed(() =>
  store.job.activity.filter((a) => props.audience === 'contractor' || a.actor !== 'crew'),
);
const shown = computed(() => (expanded.value ? entries.value : entries.value.slice(0, LIMIT)));
</script>

<template>
  <section class="card" aria-labelledby="activity-title">
    <div class="card-head">
      <h2 id="activity-title">Activity</h2>
      <span class="muted small">Both sides see the same record</span>
    </div>
    <ol class="feed">
      <li v-for="a in shown" :key="a.id">
        <span class="who" :data-actor="a.actor">{{ WHO[a.actor] }}</span>
        <p>{{ a.text }}</p>
        <time class="muted small" :datetime="a.at">{{ dateTime(a.at) }}</time>
      </li>
    </ol>
    <div v-if="entries.length > LIMIT" class="more">
      <button
        type="button"
        class="btn-link small"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? 'Show less' : `Show all ${entries.length}` }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.feed {
  margin: 0;
  padding: 0 18px 12px;
  list-style: none;
}

.feed li {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 2px 10px;
  padding: 9px 0;
  border-top: 1px solid var(--line-soft);
}

.feed p {
  font-size: 14px;
}

.feed time {
  grid-column: 2;
}

.who {
  align-self: start;
  justify-self: start;
  padding: 0 7px;
  border-radius: 6px;
  background: #efefeb;
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
}

.who[data-actor='client'] {
  background: var(--blue-soft);
  color: var(--blue);
}

.who[data-actor='system'] {
  background: var(--black);
  color: var(--yellow);
}

.who[data-actor='crew'] {
  background: var(--amber-soft);
  color: var(--amber);
}

.more {
  padding: 0 18px 16px;
}

@media (max-width: 480px) {
  .feed li {
    grid-template-columns: minmax(0, 1fr);
  }

  .feed time {
    grid-column: 1;
  }
}
</style>
