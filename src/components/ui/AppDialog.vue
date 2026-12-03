<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ open: boolean; title: string; wide?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement | null>(null);
let opener: HTMLElement | null = null;

async function sync(open: boolean) {
  const el = dialog.value;
  if (!el) return;
  if (open && !el.open) {
    opener = document.activeElement as HTMLElement | null;
    el.showModal();
    await nextTick();
    el.querySelector<HTMLElement>('[autofocus], input, textarea, select, .body button')?.focus();
  } else if (!open && el.open) {
    el.close();
    opener?.focus();
  }
}

watch(() => props.open, sync, { flush: 'post' });
onMounted(() => sync(props.open));
onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close();
});

function onCancel(event: Event) {
  event.preventDefault();
  emit('close');
}

function onClick(event: MouseEvent) {
  // A click on the backdrop lands on the dialog element itself.
  if (event.target === dialog.value) emit('close');
}
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    :class="{ wide }"
    :aria-label="title"
    @cancel="onCancel"
    @click="onClick"
  >
    <div class="sheet">
      <header class="head">
        <h2>{{ title }}</h2>
        <button type="button" class="close" aria-label="Close" @click="emit('close')">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" fill="none" />
          </svg>
        </button>
      </header>
      <div class="body">
        <slot />
      </div>
      <footer v-if="$slots.footer" class="foot">
        <slot name="footer" />
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(560px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: var(--bg);
  color: var(--ink);
  box-shadow: 0 20px 60px rgb(0 0 0 / 0.25);
}

.dialog.wide {
  width: min(720px, calc(100vw - 24px));
}

.dialog::backdrop {
  background: rgb(0 0 0 / 0.45);
}

.sheet {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 24px);
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 14px 12px 20px;
  border-bottom: 1px solid var(--line-soft);
}

.head h2 {
  font-size: 18px;
}

.close {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 8px;
  background: none;
}

.close:hover {
  background: var(--surface);
}

.body {
  padding: 18px 20px;
  overflow-y: auto;
}

.foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--line-soft);
}

@media (max-width: 640px) {
  .dialog,
  .dialog.wide {
    width: 100vw;
    max-width: 100vw;
    max-height: 92dvh;
    margin: auto 0 0;
    border-radius: 16px 16px 0 0;
  }

  .sheet {
    max-height: 92dvh;
  }

  .foot :deep(.btn) {
    flex: 1;
  }
}
</style>
