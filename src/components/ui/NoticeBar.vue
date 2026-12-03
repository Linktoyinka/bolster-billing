<script setup lang="ts">
import { watch } from 'vue';
import { useJobStore } from '@/stores/job';

const store = useJobStore();
let timer: ReturnType<typeof setTimeout> | undefined;

watch(
  () => store.notice?.id,
  () => {
    clearTimeout(timer);
    if (store.notice?.tone === 'success') timer = setTimeout(() => store.dismiss(), 7000);
  },
);
</script>

<template>
  <div class="region" role="status" aria-live="polite">
    <div v-if="store.notice" :key="store.notice.id" class="notice" :data-tone="store.notice.tone">
      <span>{{ store.notice.text }}</span>
      <button type="button" class="x" aria-label="Dismiss message" @click="store.dismiss()">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" fill="none" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.region {
  position: fixed;
  z-index: 50;
  inset-inline: 0;
  bottom: 16px;
  display: flex;
  justify-content: center;
  padding: 0 12px;
  pointer-events: none;
}

.notice {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 640px;
  padding: 10px 10px 10px 16px;
  border-radius: 10px;
  background: var(--black);
  color: #fff;
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.25);
  pointer-events: auto;
  animation: rise 0.2s ease-out;
}

.notice[data-tone='error'] {
  background: var(--red);
}

.x {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: inherit;
}

.x:hover {
  background: rgb(255 255 255 / 0.14);
}

@keyframes rise {
  from {
    transform: translateY(8px);
    opacity: 0;
  }
}
</style>
