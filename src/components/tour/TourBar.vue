<script setup lang="ts">
import { nextTick, watch } from 'vue';
import { PEOPLE, TOUR_LENGTH, useTourStore } from '@/stores/tour';

const tour = useTourStore();

/** Whatever is pinned to the top of the screen: the header and/or this bar. */
function coveredTop(): number {
  const pinned = [...document.querySelectorAll<HTMLElement>('header.top, .tour')].map(
    (el) => el.getBoundingClientRect().bottom,
  );
  return Math.max(0, ...pinned);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function targetElement() {
  return tour.target ? document.querySelector<HTMLElement>(`[data-tour="${tour.target}"]`) : null;
}

/** True when the element sits fully in the space below the pinned bars. */
function inView(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return rect.top >= coveredTop() && rect.bottom <= window.innerHeight;
}

/** Scroll the next thing to do into the middle of the space left below the pinned bars. */
function showTarget(smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const el = targetElement();
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const top = coveredTop();
  const room = window.innerHeight - top;
  const y = window.scrollY + rect.top - top - Math.max(12, (room - rect.height) / 2);
  window.scrollTo({ top: Math.max(0, y), behavior: smooth ? 'smooth' : 'auto' });
}

// Bring the next thing to do into view whenever the step or the page changes.
// The homeowner page loads on demand and the router resets the scroll after it
// renders, so wait for the element, scroll, then check once more and correct.
let attempt = 0;
watch(
  () => [tour.target, tour.view],
  async () => {
    const mine = ++attempt;
    await nextTick();
    for (let i = 0; i < 20 && !targetElement(); i++) await wait(100);
    if (mine !== attempt) return;
    await wait(120);
    showTarget();
    await wait(700);
    const el = targetElement();
    if (mine === attempt && el && !inView(el)) showTarget(false);
  },
  { immediate: true },
);
</script>

<template>
  <section v-if="tour.step" class="tour" aria-label="Guided tour" aria-live="polite">
    <div class="inner">
      <div class="progress" aria-hidden="true">
        <span
          v-for="i in TOUR_LENGTH"
          :key="i"
          class="pip"
          :class="{ done: i < tour.step.n, now: i === tour.step.n }"
        />
      </div>
      <div class="text">
        <p class="count">Step {{ tour.step.n }} of {{ TOUR_LENGTH }}</p>
        <h2 class="title">{{ tour.step.title }}</h2>
        <p class="body">{{ tour.step.body }}</p>
      </div>
      <div class="buttons">
        <button
          v-if="tour.step.view !== tour.view"
          type="button"
          class="btn btn-accent"
          @click="tour.go(tour.step.view)"
        >
          Switch to {{ PEOPLE[tour.step.view].name }}'s view
        </button>
        <button
          v-else-if="tour.step.action"
          type="button"
          class="btn btn-accent"
          @click="tour.step.action.run"
        >
          {{ tour.step.action.label }}
        </button>
        <button
          v-else-if="tour.target"
          type="button"
          class="btn btn-small show"
          @click="showTarget()"
        >
          Show me where
        </button>
        <button v-if="!tour.step.action" type="button" class="end" @click="tour.finish()">
          End tour
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tour {
  position: sticky;
  top: 60px;
  z-index: 19;
  border-top: 1px solid #2a2a2a;
  box-shadow: 0 6px 16px rgb(0 0 0 / 0.12);
  background: var(--yellow);
  color: var(--black);
}

.inner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 6px 18px;
  align-items: center;
  max-width: 1280px;
  margin: 0 auto;
  padding: 10px 20px;
}

.progress {
  display: flex;
  gap: 4px;
}

.pip {
  width: 18px;
  height: 6px;
  border-radius: 3px;
  background: rgb(0 0 0 / 0.18);
}

.pip.done {
  background: rgb(0 0 0 / 0.55);
}

.pip.now {
  background: var(--black);
}

.count {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.title {
  font-size: 17px;
}

.body {
  font-size: 14px;
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px 14px;
}

.buttons .btn-accent {
  border-color: var(--black);
  background: var(--black);
  color: #fff;
}

.buttons .btn-accent:hover {
  background: #2b2b2b;
}

.show {
  border-color: var(--black);
  background: transparent;
}

.show:hover {
  background: rgb(0 0 0 / 0.06);
}

.end {
  min-height: 32px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--black);
  font-size: 13.5px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

@media (max-width: 760px) {
  .tour {
    top: 0;
  }

  .inner {
    grid-template-columns: minmax(0, 1fr);
    padding: 8px 12px 10px;
  }

  .title {
    font-size: 15.5px;
  }

  .body {
    font-size: 13px;
  }

  .buttons {
    justify-content: space-between;
  }
}
</style>
