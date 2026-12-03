<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router';
import NoticeBar from '@/components/ui/NoticeBar.vue';
import { useJobStore } from '@/stores/job';

const store = useJobStore();
</script>

<template>
  <a class="skip" href="#main">Skip to content</a>
  <header class="top">
    <div class="bar">
      <div class="brand">
        <span class="mark" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path d="M4 20V9l8-5 8 5v11h-5v-6H9v6z" fill="currentColor" />
          </svg>
        </span>
        <span class="name">Progress billing</span>
        <span class="tag">Concept · not affiliated with Bolster</span>
      </div>
      <nav class="switch" aria-label="Choose a view">
        <RouterLink to="/" class="tab" exact-active-class="on">Contractor</RouterLink>
        <RouterLink to="/portal" class="tab" exact-active-class="on">Homeowner portal</RouterLink>
      </nav>
      <button type="button" class="reset" @click="store.reset()">Reset demo</button>
    </div>
  </header>
  <main id="main" class="main" tabindex="-1">
    <RouterView />
  </main>
  <footer class="foot small muted">
    Sample data only. Payments, QuickBooks and email are simulated in your browser.
  </footer>
  <NoticeBar />
</template>

<style scoped>
.skip {
  position: absolute;
  left: 8px;
  top: -60px;
  z-index: 100;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--yellow);
  color: var(--black);
  font-weight: 600;
}

.skip:focus {
  top: 8px;
}

.top {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--black);
  color: #fff;
}

.bar {
  display: flex;
  align-items: center;
  gap: 16px;
  max-width: 1280px;
  min-height: 60px;
  margin: 0 auto;
  padding: 8px 20px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 7px;
  background: var(--yellow);
  color: var(--black);
}

.name {
  font-weight: 600;
  white-space: nowrap;
}

.tag {
  color: #bdbdbd;
  font-size: 12.5px;
  white-space: nowrap;
}

.switch {
  display: flex;
  gap: 4px;
  margin-left: auto;
  padding: 3px;
  border-radius: 10px;
  background: #222;
}

.tab {
  display: inline-flex;
  align-items: center;
  min-height: 34px;
  padding: 0 12px;
  border-radius: 7px;
  color: #e6e6e6;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.tab:hover {
  color: #fff;
}

.tab.on {
  background: var(--yellow);
  color: var(--black);
}

.tab:focus-visible,
.reset:focus-visible {
  box-shadow:
    0 0 0 2px var(--black),
    0 0 0 4px #fff;
}

.reset {
  min-height: 34px;
  padding: 0 10px;
  border: 1px solid #555;
  border-radius: 8px;
  background: none;
  color: #e6e6e6;
  font-size: 13.5px;
  white-space: nowrap;
}

.reset:hover {
  border-color: #888;
  color: #fff;
}

.main {
  max-width: 1280px;
  margin: 0 auto;
  padding: 20px 20px 40px;
  outline: none;
}

.foot {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 20px 90px;
}

@media (max-width: 760px) {
  .bar {
    flex-wrap: wrap;
    gap: 8px 12px;
    padding: 8px 12px;
  }

  .tag {
    display: none;
  }

  .switch {
    order: 3;
    width: 100%;
    margin-left: 0;
  }

  .tab {
    flex: 1;
    justify-content: center;
  }

  .reset {
    margin-left: auto;
  }

  .main {
    padding: 14px 12px 32px;
  }

  .foot {
    padding: 0 12px 90px;
  }
}

@media (pointer: coarse) {
  .tab,
  .reset {
    min-height: 44px;
  }
}
</style>
