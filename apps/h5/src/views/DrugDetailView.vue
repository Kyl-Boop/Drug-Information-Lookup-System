<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api, ApiError } from '../api/client.ts';
import type { DrugDetail, PopulationLevel, WarningLevel } from '../api/types.ts';
import AppHeader from '../components/AppHeader.vue';
import AppIcon from '../components/AppIcon.vue';
import EmptyState from '../components/EmptyState.vue';
import InteractionChecker from '../components/InteractionChecker.vue';
import TagPill from '../components/TagPill.vue';

const route = useRoute();
const approvalNo = computed(() => String(route.params.approvalNo ?? ''));

const drug = ref<DrugDetail | null>(null);
const loading = ref(true);
const error = ref('');

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  drug.value = null;
  try {
    drug.value = await api.getDrug(approvalNo.value);
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : '药品信息加载失败';
  } finally {
    loading.value = false;
  }
}

watch(approvalNo, load, { immediate: true });

function warningClass(level: WarningLevel): string {
  if (level === 'danger') return 'alert--danger';
  if (level === 'warning') return 'alert--warning';
  return 'alert--info';
}

function populationClass(level: PopulationLevel): string {
  if (level === '禁用') return 'lv-danger';
  if (level === '慎用') return 'lv-warn';
  if (level === '遵医嘱') return 'lv-info';
  return 'lv-ok';
}
</script>

<template>
  <AppHeader back title="药品详情" />

  <main class="page page--flush">
    <div v-if="loading" class="detail-skeleton">
      <div class="skeleton" style="width: 42%; height: 0.8rem" />
      <div class="skeleton" style="width: 72%; height: 1.5rem; margin-top: 0.8rem" />
      <div class="skeleton" style="width: 55%; height: 0.8rem; margin-top: 0.7rem" />
      <div class="skeleton" style="width: 100%; height: 4rem; margin-top: 1.4rem" />
      <div class="skeleton" style="width: 100%; height: 8rem; margin-top: 1rem" />
    </div>

    <EmptyState
      v-else-if="error"
      icon="alert"
      title="没有找到这个药品"
      :text="error"
    >
      <router-link to="/" class="btn mt-2">回到首页</router-link>
    </EmptyState>

    <template v-else-if="drug">
      <section class="detail-hero">
        <div class="detail-tags">
          <TagPill :label="drug.isOtc ? '非处方药' : '处方药'" :variant="drug.isOtc ? 'otc' : 'rx'" />
          <TagPill :label="drug.dosageForm" variant="soft" />
          <TagPill v-if="drug.drugType !== '其他'" :label="drug.drugType" variant="muted" />
        </div>

        <h1 class="detail-name">{{ drug.genericName }}</h1>
        <p v-if="drug.tradeName" class="detail-trade">商品名：{{ drug.tradeName }}</p>

        <div class="detail-meta">
          <span>规格 {{ drug.spec }}</span>
          <span>{{ drug.manufacturer }}</span>
        </div>
      </section>

      <div class="l1-box">
        <span class="l1-label">一句话</span>
        <p>{{ drug.l1Summary }}</p>
      </div>

      <div class="detail-body">
        <div v-if="drug.warnings.length" class="warning-list">
          <div v-for="(warning, index) in drug.warnings" :key="index" class="alert" :class="warningClass(warning.level)">
            <AppIcon name="alert" :size="17" class="alert-icon" />
            <div>
              <div class="alert-title">{{ warning.title }}</div>
              <div>{{ warning.text }}</div>
            </div>
          </div>
        </div>

        <section class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">怎么吃</h2>
          </div>
          <div class="card">
            <p class="usage-text">{{ drug.usageDosage }}</p>
            <div class="divider" />
            <div class="kv">
              <span class="kv-key">主要成分</span>
              <span class="kv-val">{{ drug.ingredients.join('、') }}</span>
            </div>
            <div class="kv">
              <span class="kv-key">贮藏</span>
              <span class="kv-val">{{ drug.storage }}</span>
            </div>
            <div class="kv">
              <span class="kv-key">有效期</span>
              <span class="kv-val">{{ drug.shelfLife }}</span>
            </div>
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">谁不能吃</h2>
          </div>
          <div class="alert alert--danger">
            <AppIcon name="alert" :size="17" class="alert-icon" />
            <div>
              <div class="alert-title">禁忌</div>
              <div>{{ drug.contraindications }}</div>
            </div>
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">需要注意什么</h2>
          </div>
          <div class="card">
            <ul class="bullet-list">
              <li v-for="(item, index) in drug.precautions" :key="index" class="bullet">{{ item }}</li>
            </ul>
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">可能的不良反应</h2>
          </div>
          <div class="card">
            <p class="note">{{ drug.adverseReactions }}</p>
          </div>
        </section>

        <section v-if="drug.specialPopulations.length" class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">特殊人群</h2>
          </div>
          <div class="pop-grid">
            <div v-for="(person, index) in drug.specialPopulations" :key="index" class="pop-item">
              <p class="pop-group">{{ person.group }}</p>
              <span class="pop-level" :class="populationClass(person.level)">{{ person.level }}</span>
              <p class="pop-text">{{ person.text }}</p>
            </div>
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">药物相互作用</h2>
          </div>
          <InteractionChecker :drug="drug" />
        </section>

        <section class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">说明书原文</h2>
            <span class="section-extra">{{ drug.originalSections.length }} 节 · 未改写</span>
          </div>
          <details v-for="section in drug.originalSections" :key="section.code" class="accordion">
            <summary>{{ section.title }}</summary>
            <div class="accordion-body">{{ section.text }}</div>
          </details>
        </section>

        <section class="section">
          <div class="section-head">
            <span class="section-bar" />
            <h2 class="section-title">数据来源</h2>
          </div>
          <div class="card">
            <div class="kv">
              <span class="kv-key">来源</span>
              <span class="kv-val">{{ drug.source.name }}</span>
            </div>
            <div class="kv">
              <span class="kv-key">版本</span>
              <span class="kv-val">{{ drug.source.version }}</span>
            </div>
            <div class="kv">
              <span class="kv-key">更新</span>
              <span class="kv-val">{{ drug.source.updatedAt }}</span>
            </div>
            <div class="kv">
              <span class="kv-key">批准文号</span>
              <span class="kv-val">{{ drug.approvalNo }}</span>
            </div>
            <div class="kv">
              <span class="kv-key">条形码</span>
              <span class="kv-val">{{ drug.barcode }}</span>
            </div>
          </div>
        </section>

        <p class="foot-note foot-note--inline">
          以上内容为演示占位数据，不构成用药建议。真实用药请阅读药品说明书并咨询医师或药师。
          <router-link to="/about">免责声明</router-link>
        </p>
      </div>
    </template>
  </main>
</template>

<style scoped>
.detail-skeleton { padding: 1.2rem 1.05rem; }
.detail-body { padding: 0 1.05rem; }
.warning-list { margin-top: 1rem; }
.usage-text { font-size: 0.95rem; line-height: 1.75; color: var(--ink); white-space: pre-line; }
.foot-note--inline { margin: 1.6rem 0 0; }
</style>
