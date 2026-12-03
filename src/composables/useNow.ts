import { onBeforeUnmount, onMounted, ref } from 'vue';

/** The current time as an ISO string, refreshed every minute. */
export function useNow() {
  const now = ref(new Date().toISOString());
  let timer: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    timer = setInterval(() => (now.value = new Date().toISOString()), 60_000);
  });
  onBeforeUnmount(() => clearInterval(timer));
  return now;
}
