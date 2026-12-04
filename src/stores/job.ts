import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import {
  approveTask,
  declineChangeOrder,
  markDone,
  payRequest,
  remind,
  sendChangeOrder,
  signChangeOrder,
  summarize,
  viewRequest,
  type ChangeDraft,
  type Result,
} from '@/domain/billing';
import { seedJob } from '@/domain/seed';
import type { Job, PayMethod } from '@/domain/types';

export const STORE_KEY = 'bolster-billing-concept-v1';

export interface Notice {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

function load(): Job {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const job = JSON.parse(raw) as Job;
      if (Array.isArray(job.tasks) && Array.isArray(job.requests)) return job;
    }
  } catch {
    // Unreadable saved state: start again from the sample.
  }
  return seedJob();
}

export const useJobStore = defineStore('job', () => {
  const job = ref<Job>(load());
  const notice = ref<Notice | null>(null);
  const summary = computed(() => summarize(job.value));
  let noticeId = 0;

  watch(job, (value) => localStorage.setItem(STORE_KEY, JSON.stringify(value)), { deep: true });

  const now = () => new Date().toISOString();

  function say(tone: Notice['tone'], text: string) {
    noticeId += 1;
    notice.value = { id: noticeId, tone, text };
  }

  function apply(result: Result): boolean {
    if (result.ok) {
      job.value = result.job;
      say('success', result.message);
      return true;
    }
    say('error', result.error);
    return false;
  }

  return {
    job,
    notice,
    summary,
    dismiss: () => (notice.value = null),
    markDone: (taskId: string, note: string, photos: number) =>
      apply(markDone(job.value, taskId, note, photos, now())),
    approve: (taskId: string) => apply(approveTask(job.value, taskId, now())),
    sendChange: (draft: ChangeDraft) => apply(sendChangeOrder(job.value, draft, now())),
    sign: (coId: string, name: string) => apply(signChangeOrder(job.value, coId, name, now())),
    decline: (coId: string, reason: string) =>
      apply(declineChangeOrder(job.value, coId, reason, now())),
    pay: (requestId: string, method: PayMethod) =>
      apply(payRequest(job.value, requestId, method, now())),
    remind: (requestId: string) => apply(remind(job.value, requestId, now())),
    view: (requestId: string) => {
      job.value = viewRequest(job.value, requestId, now());
    },
    reset(quiet = false) {
      job.value = seedJob();
      if (quiet) notice.value = null;
      else say('success', 'The sample job is back to where it started.');
    },
  };
});
