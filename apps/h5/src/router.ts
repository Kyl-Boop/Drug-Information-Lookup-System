import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';
import SearchView from './views/SearchView.vue';
import DrugDetailView from './views/DrugDetailView.vue';
import ScanView from './views/ScanView.vue';
import CatalogView from './views/CatalogView.vue';
import AboutView from './views/AboutView.vue';

const TITLES: Record<string, string> = {
  home: '药明白 · 药品信息查询',
  search: '搜索结果 · 药明白',
  drug: '药品详情 · 药明白',
  scan: '扫码识药 · 药明白',
  catalog: '基药目录 · 药明白',
  about: '关于与免责 · 药明白'
};

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/search', name: 'search', component: SearchView },
    { path: '/drug/:approvalNo', name: 'drug', component: DrugDetailView },
    { path: '/scan', name: 'scan', component: ScanView },
    { path: '/catalog', name: 'catalog', component: CatalogView },
    { path: '/about', name: 'about', component: AboutView },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ],
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    return { top: 0 };
  }
});

router.afterEach((to) => {
  const name = typeof to.name === 'string' ? to.name : 'home';
  document.title = TITLES[name] ?? TITLES.home;
});