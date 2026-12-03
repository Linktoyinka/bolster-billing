import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { STORE_KEY, useJobStore } from './job';

describe('job store', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it('starts from the sample and keeps changes after a reload', async () => {
    const store = useJobStore();
    expect(store.job.requests).toHaveLength(3);
    expect(store.approve('t-quartz')).toBe(true);
    await nextTick();
    setActivePinia(createPinia());
    const reloaded = useJobStore();
    expect(reloaded.job.tasks.find((t) => t.id === 't-quartz')?.status).toBe('approved');
  });

  it('reports a refused action without changing the job', () => {
    const store = useJobStore();
    const before = JSON.stringify(store.job);
    expect(store.approve('t-sink')).toBe(false);
    expect(store.notice?.tone).toBe('error');
    expect(JSON.stringify(store.job)).toBe(before);
  });

  it('falls back to the sample when saved data is broken, and resets', () => {
    localStorage.setItem(STORE_KEY, '{not json');
    const store = useJobStore();
    expect(store.job.name).toBe('Kitchen remodel');
    store.sign(store.job.changeOrders[1]!.id, 'Dana Reid');
    store.reset();
    expect(store.job.changeOrders[1]!.status).toBe('sent');
  });
});
