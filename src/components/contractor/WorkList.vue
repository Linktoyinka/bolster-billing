<script setup lang="ts">
import { computed } from 'vue';
import StatusBadge from '@/components/ui/StatusBadge.vue';
import { phaseTasks, requestFor, termAmount } from '@/domain/billing';
import { shortDate } from '@/domain/dates';
import { formatMoney, formatPercent } from '@/domain/money';
import { plural, taskBadge } from '@/domain/present';
import type { Task } from '@/domain/types';
import { useJobStore } from '@/stores/job';
import { useTourStore } from '@/stores/tour';

const store = useJobStore();
const tour = useTourStore();

const phases = computed(() =>
  store.job.phases.map((phase) => {
    const tasks = phaseTasks(store.job, phase.id);
    const term = store.job.terms.find(
      (t) => t.trigger.kind === 'phase' && t.trigger.phaseId === phase.id,
    );
    const request = term ? requestFor(store.job, term.id) : undefined;
    return {
      phase,
      tasks,
      approved: tasks.filter((t) => t.status === 'approved').length,
      term,
      termAmount: term ? termAmount(store.job, term.id) : 0,
      request,
    };
  }),
);

const lastLog = (task: Task) => task.log[task.log.length - 1];

function markDone(task: Task) {
  store.markDone(task.id, 'Marked done from the field app.', 2);
}
</script>

<template>
  <section class="card" aria-labelledby="work-title">
    <div class="card-head">
      <h2 id="work-title">The work, stage by stage</h2>
      <p class="muted small">
        The crew marks jobs done. You approve them. When a whole stage is approved, the homeowner is
        billed for it automatically.
      </p>
    </div>
    <ol class="phases">
      <li v-for="p in phases" :key="p.phase.id" class="phase">
        <div class="phase-head">
          <h3>{{ p.phase.name }}</h3>
          <span class="muted small"
            >{{ p.approved }} of {{ plural(p.tasks.length, 'task') }} approved</span
          >
          <span v-if="p.term" class="bills small">
            <template v-if="p.request"> Billed on {{ p.request.number }} </template>
            <template v-else>
              When finished, bills {{ formatMoney(p.termAmount) }} ({{
                formatPercent(p.term.percent)
              }})
            </template>
          </span>
        </div>
        <ul class="tasks">
          <li v-for="task in p.tasks" :key="task.id" class="task" :data-status="task.status">
            <div class="task-main">
              <span class="name">{{ task.name }}</span>
              <span class="amount">{{ formatMoney(task.amount) }}</span>
            </div>
            <div class="task-meta">
              <StatusBadge v-bind="taskBadge(task.status)" />
              <span v-if="lastLog(task)" class="log small muted">
                {{ lastLog(task)!.by }}, {{ shortDate(lastLog(task)!.at) }}:
                {{ lastLog(task)!.note }}
                <template v-if="lastLog(task)!.photos">
                  · {{ plural(lastLog(task)!.photos, 'photo') }}
                </template>
              </span>
            </div>
            <div class="task-actions">
              <button
                v-if="task.status === 'done'"
                type="button"
                class="btn btn-accent btn-small"
                :aria-label="`Approve ${task.name}`"
                :data-tour="`approve-${task.id}`"
                :class="{ 'tour-target': tour.target === `approve-${task.id}` }"
                @click="store.approve(task.id)"
              >
                Approve
              </button>
              <button
                v-else-if="task.status === 'in_progress' || task.status === 'not_started'"
                type="button"
                class="btn btn-small"
                :aria-label="`Mark done (as the crew): ${task.name}`"
                :data-tour="`done-${task.id}`"
                :class="{ 'tour-target': tour.target === `done-${task.id}` }"
                @click="markDone(task)"
              >
                Mark done (as the crew)
              </button>
            </div>
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.phases {
  margin: 0;
  padding: 0 18px 8px;
  list-style: none;
}

.phase + .phase {
  border-top: 1px solid var(--line-soft);
}

.phase-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  padding: 14px 0 8px;
}

.phase-head h3 {
  font-size: 15px;
}

.bills {
  margin-left: auto;
  color: var(--ink-2);
  font-weight: 500;
}

.tasks {
  display: grid;
  gap: 6px;
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
}

.task {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 12px;
  padding: 10px 12px;
  border: 1px solid var(--line-soft);
  border-radius: 8px;
  background: var(--bg);
}

.task[data-status='done'] {
  border-color: #dfe33a;
  background: #fefff0;
}

.task-main {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  align-items: baseline;
}

.name {
  font-weight: 500;
}

.amount {
  color: var(--muted);
  font-size: 13.5px;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  grid-column: 1;
}

.task-actions {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
}

@media (max-width: 560px) {
  .task {
    grid-template-columns: minmax(0, 1fr);
  }

  .task-actions {
    grid-column: 1;
    grid-row: auto;
  }

  .task-actions .btn {
    width: 100%;
  }

  .bills {
    margin-left: 0;
    width: 100%;
  }
}
</style>
