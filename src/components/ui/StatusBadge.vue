<script setup lang="ts">
import type { Tone } from '@/domain/present';

defineProps<{ tone: Tone; label: string }>();
</script>

<template>
  <span class="badge" :data-tone="tone">{{ label }}</span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
}

.badge::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

[data-tone='green'] {
  background: var(--green-soft);
  color: var(--green);
}

[data-tone='amber'] {
  background: var(--amber-soft);
  color: var(--amber);
}

[data-tone='red'] {
  background: var(--red-soft);
  color: var(--red);
}

[data-tone='blue'] {
  background: var(--blue-soft);
  color: var(--blue);
}

[data-tone='grey'] {
  background: #efefeb;
  color: #4f4f4f;
}

[data-tone='yellow'] {
  background: var(--yellow-soft);
  color: #4d4d00;
}
</style>
