<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api, ApiError } from '../api/client.ts';
import type { CatalogEdition, CatalogEntry } from '../api/types.ts';
import AppHeader from '../components/AppHeader.vue';
import AppModal from '../components/AppModal.vue';
import EmptyState from '../components/EmptyState.vue';
import SearchBar from '../components/SearchBar.vue';

const PAGE_SIZE = 30;

const query = ref('');
const appliedQuery = ref('');
const part = ref(0);
const items = ref<CatalogEntry[]>([]);
const total = ref(0);
const page = ref(1);
const hasMore = ref(false);
const loading = ref(true);
const error = ref('');
const active = ref<CatalogEntry | null>(null);
const stats = ref({ all: 0, chemical: 0, patent: 0, pieces: 0 });
const edition = ref<CatalogEdition | null>(null);

async function load(reset: boolean): Promise<void> {
  if (reset) {
    page.value = 1;
    items.value = [];
  }
  loading.value = true;
  error.value = '';
  try {
    const result = await api.catalog({
      part: part.value || undefined,
      q: appliedQuery.value || undefined,
      page: page.value,
      size: PAGE_SIZE
    });
    stats.value = result.stats;
    edition.value = result.edition;
    total.value = result.total;
    hasMore.value = result.hasMore;
    items.value = reset ? result.items : items.value.concat(result.items);
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : '目录加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function setPart(next: number): void {
  if (part.value === next) return;
  part.value = next;
  void load(true);
}

function applySearch(): void {
  appliedQuery.value = query.value.trim();
  void load(true);
}

function loadMore(): void {
  if (!hasMore.value || loading.value) return;
  page.value += 1;
  void load(false);
}

onMounted(() => {
  void load(true);
});
</script>

<template>
  <AppHeader back title="基药目录" />

  <main class="page">
    <section class="catalog-hero">
      <span class="hero-tag">2026 年版 · 9 月 1 日施行</span>
      <h1 class="hero-title">国家基本药物目录</h1>
      <p class="hero-sub">
        共 {{ stats.chemical + stats.patent }} 种 · 化学药 {{ stats.chemical }} · 中成药 {{ stats.patent }}
      </p>
      <p class="hero-note">另含中药饮片说明 1 条</p>
      <a
        v-if="edition"
        class="hero-link"
        :href="edition.sourceUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        查看官方原文 ↗
      </a>
    </section>

    <div class="search-wrap">
      <SearchBar v-model="query" compact placeholder="搜索药品名、功能或分类" @submit="applySearch" />
    </div>

    <div class="chip-row part-row">
      <button class="chip" :class="{ 'chip--active': part === 0 }" type="button" @click="setPart(0)">
        全部 {{ stats.all }}
      </button>
      <button class="chip" :class="{ 'chip--active': part === 1 }" type="button" @click="setPart(1)">
        化学药 {{ stats.chemical }}
      </button>
      <button class="chip" :class="{ 'chip--active': part === 2 }" type="button" @click="setPart(2)">
        中成药 {{ stats.patent }}
      </button>
      <button class="chip" :class="{ 'chip--active': part === 3 }" type="button" @click="setPart(3)">
        中药饮片
      </button>
    </div>

    <p v-if="!loading && !error" class="result-line">共 {{ total }} 条</p>

    <div v-if="loading && items.length === 0" class="loading-list">
      <div v-for="n in 4" :key="n" class="skeleton-card">
        <div class="skeleton" style="width: 55%; height: 1rem" />
        <div class="skeleton" style="width: 35%; height: 0.7rem; margin-top: 0.5rem" />
        <div class="skeleton" style="width: 100%; height: 0.7rem; margin-top: 0.7rem" />
      </div>
    </div>

    <EmptyState v-else-if="error" icon="alert" title="目录加载失败" :text="error">
      <button class="btn btn--ghost mt-2" type="button" @click="load(true)">重试</button>
    </EmptyState>

    <EmptyState
      v-else-if="items.length === 0"
      title="没有找到相关条目"
      text="换个药名、功能或分类试试，例如“感冒”“辛温解表”“抗微生物药”。"
    />

    <div v-else class="catalog-list">
      <button
        v-for="item in items"
        :key="item.id"
        class="catalog-card"
        type="button"
        @click="active = item"
      >
        <div class="catalog-top">
          <span v-if="item.itemNo" class="catalog-no">{{ item.itemNo }}</span>
          <span v-else class="catalog-no catalog-no--text">说明</span>
          <span class="grow">
            <span class="catalog-name">{{ item.nameCn }}</span>
            <span v-if="item.nameEn" class="catalog-en">{{ item.nameEn }}</span>
          </span>
          <span v-if="item.remark" class="tag tag--muted">{{ item.remark }}</span>
        </div>

        <div class="catalog-meta">
          <span v-if="item.functionName" class="tag tag--soft">{{ item.functionName }}</span>
          <span class="catalog-category">{{ item.category }}</span>
        </div>

        <p v-if="item.dosage" class="catalog-dosage clamp-2">{{ item.dosage }}</p>
        <p v-else class="catalog-dosage muted">该条目未列具体剂型规格，详见备注。</p>
      </button>

      <button v-if="hasMore" class="btn btn--ghost btn--block mt-2" type="button" :disabled="loading" @click="loadMore">
        {{ loading ? '加载中…' : '加载更多' }}
      </button>
    </div>

    <p v-if="edition" class="foot-note">
      数据来源：{{ edition.name }}（{{ edition.documentNo }}），{{ edition.effectiveDate }} 起施行。
      目录为品种级清单，不含生产厂家与批准文号。
    </p>

    <AppModal v-if="active" :title="active.nameCn" @close="active = null">
      <div class="detail">
        <p v-if="active.nameEn" class="detail-en">{{ active.nameEn }}</p>
        <p class="detail-category">{{ active.category }}</p>
        <div v-if="active.functionName" class="detail-row">
          <span class="detail-key">功能</span>
          <span>{{ active.functionName }}</span>
        </div>
        <div class="detail-block">
          <p class="detail-key">剂型与规格</p>
          <p class="detail-dosage">{{ active.dosage || '该条目未列具体剂型规格。' }}</p>
        </div>
        <div v-if="active.remark" class="detail-block">
          <p class="detail-key">备注</p>
          <p class="detail-dosage">{{ active.remark }}</p>
        </div>
        <div class="detail-actions">
          <router-link class="btn" :to="{ name: 'search', query: { q: active.nameCn } }" @click="active = null">
            在药品库中搜索
          </router-link>
        </div>
        <p class="detail-note">
          目录条目为品种级信息，具体厂家、批准文号与说明书请在药品库中查询。
        </p>
      </div>
    </AppModal>
  </main>
</template>

<style scoped>
.catalog-hero {
  position: relative;
  margin: 0.4rem 0 0.9rem;
  padding: 1.1rem 1.1rem 1.2rem;
  border-radius: var(--radius-lg);
  background: linear-gradient(145deg, #12907f 0%, #0f766e 50%, #0a4f4a 100%);
  color: #fff;
  overflow: hidden;
  box-shadow: 0 18px 40px -24px rgba(8, 75, 71, 0.9);
}

.catalog-hero::after {
  content: '';
  position: absolute;
  width: 12rem;
  height: 12rem;
  right: -5rem;
  top: -6rem;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
}

.hero-tag {
  display: inline-block;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.15);
  font-size: 0.7rem;
}

.hero-title { font-size: 1.35rem; font-weight: 800; margin: 0.55rem 0 0.25rem; }
.hero-sub { font-size: 0.82rem; color: rgba(255, 255, 255, 0.82); }
.hero-note { margin-top: 0.2rem; font-size: 0.7rem; color: rgba(255, 255, 255, 0.65); }

.hero-link {
  display: inline-block;
  margin-top: 0.7rem;
  font-size: 0.78rem;
  color: #fff;
  border-bottom: 1px solid rgba(255, 255, 255, 0.45);
}

.search-wrap { margin-bottom: 0.6rem; }
.part-row { margin-bottom: 0.4rem; flex-wrap: wrap; overflow: visible; }
.result-line { margin: 0.7rem 0.15rem 0.5rem; font-size: 0.76rem; color: var(--muted); }

.loading-list { margin-top: 0.6rem; }

.skeleton-card {
  padding: 1rem;
  margin-bottom: 0.6rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.catalog-card {
  display: block;
  width: 100%;
  text-align: left;
  padding: 0.85rem 0.95rem;
  margin-bottom: 0.6rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow-sm);
}

.catalog-top { display: flex; align-items: flex-start; gap: 0.55rem; }

.catalog-no {
  flex: 0 0 auto;
  min-width: 1.55rem;
  height: 1.55rem;
  padding: 0 0.25rem;
  border-radius: 8px;
  background: var(--brand-soft);
  color: var(--brand-strong);
  font-size: 0.72rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.catalog-no--text { font-size: 0.62rem; font-weight: 600; }

.catalog-name { display: block; font-size: 0.98rem; font-weight: 800; line-height: 1.35; }
.catalog-en { display: block; margin-top: 0.1rem; font-size: 0.7rem; color: var(--muted); }

.catalog-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin-top: 0.45rem; }
.catalog-category { font-size: 0.7rem; color: var(--muted); }

.catalog-dosage { margin-top: 0.35rem; font-size: 0.8rem; line-height: 1.55; color: var(--ink-2); }

.detail-en { font-size: 0.78rem; color: var(--muted); }
.detail-category { margin-top: 0.35rem; font-size: 0.74rem; color: var(--muted); }

.detail-row { display: flex; gap: 0.6rem; margin-top: 0.8rem; font-size: 0.88rem; }

.detail-key { flex: 0 0 auto; font-size: 0.72rem; font-weight: 700; color: var(--muted); }

.detail-block { margin-top: 1rem; }
.detail-block .detail-key { display: block; margin-bottom: 0.3rem; }
.detail-dosage { font-size: 0.86rem; line-height: 1.75; color: var(--ink-2); white-space: pre-line; }

.detail-actions { margin-top: 1.1rem; }
.detail-actions .btn { width: 100%; }

.detail-note { margin-top: 0.9rem; font-size: 0.7rem; line-height: 1.55; color: var(--muted); }
</style>
