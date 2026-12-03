import { createRouter, createWebHashHistory } from 'vue-router';
import ContractorView from '@/views/ContractorView.vue';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'contractor', component: ContractorView, meta: { title: 'Contractor' } },
    {
      path: '/portal',
      name: 'portal',
      component: () => import('@/views/PortalView.vue'),
      meta: { title: 'Homeowner portal' },
    },
    { path: '/:rest(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.afterEach((to) => {
  document.title = `${String(to.meta.title ?? '')} · Progress billing concept`;
});
