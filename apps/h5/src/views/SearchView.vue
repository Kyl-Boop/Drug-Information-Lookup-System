<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, ApiError } from '../api/client.ts';
import type { SearchHit } from '../api/types.ts';
import AppHeader from '../components/AppHeader.vue';
import SearchBar from '../components/SearchBar.vue';
import DrugCard from '../components/DrugCard.vue';
import EmptyState from '../components/EmptyState.vue';

type Filter = 'all' | 'otc' | 'rx';

const route = useRoute();
const router = useRouter();

const q = ref('');
const type = ref<Filter>('all');
const items = ref<SearchHit[]>([]);
const total = ref(0);
const loading = ref(false);
const error = ref('');
const hasSearched = ref(false);

const SUGGESTIONS = ['感冒', '发烧', '咳嗽', '胃痛', '过敏', '高血压'];

async function run(): Promise<void> {
  const keyword = q.value.trim();
  if (!keyword) {
    items.value = [];
    total.value = 0;
    hasSearched.value = false;
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const res = await api.search(keyword, type.value, 30);
    items.value = res.items;
    total.value = res.total;
    hasSearched.value = true;
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : '搜索失败，请稍后重试';
    items.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function submit(value: string): void {
  const keyword = value.trim();
  if (!keyword) return;
  q.value = keyword;
  if (String(route.query.q ?? '') !== keyword) {
    router.replace({ name: 'search', query: { q: keyword } });
  }
  void run();
}

function useSuggestion(keyword: string): void {
  submit(keyword);
}

watch(
  () => route.query.q,
  (value) => {
    const next = String(value ?? '');
    if (next === q.value) return;
    q.value = next;
    if (next) void run();
  },
  { immediate: true }
);

watch(type, () => {
  if (q.value.trim()) void run();
});
</script>

<template>
  <AppHeader back title="搜索药品" />

  <main class="page">
    <div class="search-wrap">
      <SearchBar v-model="q" compact placeholder="药名、症状或拼音" @submit="submit" />
    </div>

    <div class="chip-row filter-row">
      <button class="chip" :class="{ 'chip--active': type === 'all' }" type="button" @click="type = 'all'">全部</button>
      <button class="chip" :class="{ 'chip--active': type === 'otc' }" type="button" @click="type = 'otc'">非处方药</button>
      <button class="chip" :class="{ 'chip--active': type === 'rx' }" type="button" @click="type = 'rx'">处方药</button>
    </div>

    <p v-if="hasSearched && !loading && !error" class="result-count">
      共 <strong>{{ total }}</strong> 条结果
    </p>

    <div v-if="loading" class="loading-list">
      <div v-for="n in 3" :key="n" class="skeleton-card">
        <div class="skeleton" style="width: 55%; height: 1.05rem" />
        <div class="skeleton" style="width: 35%; height: 0.7rem; margin-top: 0.5rem" />
        <div class="skeleton" style="width: 100%; height: 0.7rem; margin-top: 0.7rem" />
        <div class="skeleton" style="width: 70%; height: 0.7rem; margin-top: 0.4rem" />
      </div>
    </div>

    <EmptyState
      v-else-if="error"
      icon="alert"
      title="查询出了点问题"
      :text="error"
    >
      <button class="btn btn--ghost mt-2" type="button" @click="run">重试</button>
    </EmptyState>

    <div v-else-if="items.length" class="result-list">
      <DrugCard
        v-for="item in items"
        :key="item.approvalNo"
        :drug="item"
        :matched-on="item.matchedOn"
      />
    </div>

    <EmptyState
      v-else-if="hasSearched"
      title="没有找到相关药品"
      text="试试换一个关键词，比如药名、症状，或者拼音。演示数据只收录了少量虚构药品。"
    >
      <div class="suggest-row">
        <button
          v-for="keyword in SUGGESTIONS"
          :key="keyword"
          class="chip"
          type="button"
          @click="useSuggestion(keyword)"
        >
          {{ keyword }}
        </button>
      </div>
    </EmptyState>

    <div v-else class="initial-hint">
      <p class="initial-title">试试这些关键词</p>
      <div class="suggest-row">
        <button
          v-for="keyword in SUGGESTIONS"
          :key="keyword"
          class="chip"
          type="button"
          @click="useSuggestion(keyword)"
        >
          {{ keyword }}
        </button>
      </div>
    </div>
  </main>
</template>

<style scoped>
.search-wrap { padding-top: 0.6rem; }
.filter-row { margin-top: 0.55rem; }

.result-count { margin: 0.9rem 0 0.6rem; font-size: 0.8rem; color: var(--muted); }
.result-count strong { color: var(--ink); font-size: 0.95rem; }

.loading-list { margin-top: 0.8rem; }

.skeleton-card {
  padding: 1rem;
  margin-bottom: 0.65rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.suggest-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.45rem; margin-top: 1rem; }

.initial-hint { margin-top: 2rem; text-align: center; }
.initial-title { font-size: 0.82rem; color: var(--muted); }
</style>
