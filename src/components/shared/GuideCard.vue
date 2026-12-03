<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';

defineProps<{ audience: 'contractor' | 'client' }>();
const KEY = 'bolster-billing-guide-hidden';
const hidden = ref(localStorage.getItem(KEY) === '1');

function hide() {
  hidden.value = true;
  localStorage.setItem(KEY, '1');
}
</script>

<template>
  <aside v-if="!hidden" class="guide" aria-label="How to try this demo">
    <div>
      <p class="title">Try it</p>
      <ol v-if="audience === 'contractor'">
        <li>
          Approve <strong>Quartz countertops</strong>, then mark the sink done and approve it.
        </li>
        <li>That finishes Cabinets and counters, so the 35% payment request goes out by itself.</li>
        <li>
          Open the <RouterLink to="/portal">homeowner portal</RouterLink> to sign the waterfall
          change and pay.
        </li>
      </ol>
      <ol v-else>
        <li>Review the change order and sign it with your name, or decline it with a reason.</li>
        <li>
          Open the payment request, check the work it covers, and pay by bank transfer or card.
        </li>
        <li>
          Go back to the <RouterLink to="/">contractor view</RouterLink> to see it reconciled.
        </li>
      </ol>
    </div>
    <button type="button" class="btn btn-small" @click="hide">Hide tips</button>
  </aside>
</template>

<style scoped>
.guide {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--black);
  border-radius: var(--radius);
  background: var(--yellow-soft);
}

.title {
  font-weight: 600;
}

ol {
  margin: 4px 0 0;
  padding-left: 20px;
  font-size: 14px;
}

a {
  color: var(--ink);
  font-weight: 600;
}
</style>
