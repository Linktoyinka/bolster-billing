<script setup lang="ts">
import AppDialog from '@/components/ui/AppDialog.vue';
import { useTourStore } from '@/stores/tour';

const tour = useTourStore();
</script>

<template>
  <AppDialog
    :open="!tour.welcomed"
    title="Getting paid as the work gets done"
    wide
    @close="tour.skip()"
  >
    <p class="lead">
      On a renovation, the homeowner pays in stages as the work is finished. This app does the
      paperwork in between, so nobody chases invoices.
    </p>

    <ol class="story">
      <li>
        <span class="num" aria-hidden="true">1</span>
        <strong>The crew finishes a job</strong>
        <span class="muted">For example, the countertops are in.</span>
      </li>
      <li>
        <span class="num" aria-hidden="true">2</span>
        <strong>The contractor approves it</strong>
        <span class="muted">When a whole stage is approved, the bill goes out by itself.</span>
      </li>
      <li>
        <span class="num" aria-hidden="true">3</span>
        <strong>The homeowner checks and pays</strong>
        <span class="muted">She sees what she is paying for, and pays online.</span>
      </li>
    </ol>

    <div class="people">
      <p class="who-title">You will play both sides of one kitchen remodel:</p>
      <ul>
        <li>
          <span class="avatar sam" aria-hidden="true">S</span>
          <span><strong>Sam</strong>, the contractor</span>
        </li>
        <li>
          <span class="avatar dana" aria-hidden="true">D</span>
          <span><strong>Dana</strong>, the homeowner</span>
        </li>
      </ul>
    </div>

    <p class="small muted">
      Everything here is sample data. No real money moves. This is a concept and is not affiliated
      with Bolster.
    </p>

    <template #footer>
      <button type="button" class="btn" @click="tour.skip()">Look around on my own</button>
      <button type="button" class="btn btn-accent" autofocus @click="tour.start()">
        Show me how it works (2 minutes)
      </button>
    </template>
  </AppDialog>
</template>

<style scoped>
.lead {
  font-size: 16px;
}

.story {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 16px 0;
  padding: 0;
  list-style: none;
}

.story li {
  display: grid;
  align-content: start;
  gap: 4px;
  padding: 12px;
  border-radius: 10px;
  background: var(--surface);
  font-size: 14px;
}

.num {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-bottom: 4px;
  border-radius: 50%;
  background: var(--yellow);
  font-weight: 700;
}

.people {
  margin-bottom: 12px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
}

.who-title {
  font-weight: 500;
}

.people ul {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.people li {
  display: flex;
  align-items: center;
  gap: 8px;
}

@media (max-width: 640px) {
  .lead {
    font-size: 15px;
  }

  .story {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    margin: 12px 0;
  }

  .story li {
    grid-template-columns: 28px minmax(0, 1fr);
    column-gap: 10px;
    padding: 8px 10px;
  }

  .story .num {
    grid-row: span 2;
    margin: 0;
  }
}
</style>
