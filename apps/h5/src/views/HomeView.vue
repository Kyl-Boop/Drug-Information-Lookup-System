<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api/client.ts';
import type { Meta } from '../api/types.ts';
import AppHeader from '../components/AppHeader.vue';
import AppIcon from '../components/AppIcon.vue';
import SearchBar from '../components/SearchBar.vue';

const router = useRouter();
const meta = ref<Meta | null>(null);
const query = ref('');
const hot = ref<string[]>(['感冒', '发烧', '咳嗽', '胃痛', '过敏', '高血压']);

onMounted(async () => {
  try {
    meta.value = await api.meta();
    hot.value = meta.value.hotKeywords.slice(0, 8);
  } catch {
    /* 首页在接口不可用时仍可展示静态内容 */
  }
});

function goSearch(value?: string): void {
  const keyword = (value ?? query.value).trim();
  if (!keyword) return;
  router.push({ name: 'search', query: { q: keyword } });
}
</script>

<template>
  <AppHeader />

  <main class="page page--flush">
    <section class="hero">
      <span class="hero-eyebrow">演示版 DEMO · 全部数据为占位内容</span>
      <h1 class="hero-title">药品说明书，<br />说人话。</h1>
      <p class="hero-sub">查药名 · 看禁忌 · 懂用法 · 问相互作用</p>

      <SearchBar v-model="query" placeholder="搜索药名、症状" @submit="goSearch" />

      <div class="hot-row">
        <span class="hot-label">热门</span>
        <button
          v-for="keyword in hot"
          :key="keyword"
          class="hot-chip"
          type="button"
          @click="goSearch(keyword)"
        >
          {{ keyword }}
        </button>
      </div>
    </section>

    <div class="home-body">
      <div class="quick-grid">
        <router-link to="/scan" class="quick-card">
          <span class="quick-icon"><AppIcon name="scan" :size="21" /></span>
          <span>
            <span class="quick-title">扫码识药</span>
            <span class="quick-sub">对准包装条码</span>
          </span>
        </router-link>

        <div class="quick-card quick-card--disabled" aria-disabled="true">
          <span class="quick-icon"><AppIcon name="pill" :size="21" /></span>
          <span>
            <span class="quick-title">家庭药箱<span class="quick-badge">规划中</span></span>
            <span class="quick-sub">整理 · 提醒</span>
          </span>
        </div>
      </div>

      <section class="section">
        <div class="section-head">
          <span class="section-bar" />
          <h2 class="section-title">用药前，先看这三点</h2>
        </div>

        <div class="card">
          <div class="tip">
            <span class="tip-num">1</span>
            <div>
              <p class="tip-title">先看“谁不能吃”</p>
              <p class="tip-text">孕妇、哺乳期、儿童、老人、肝肾功能不全者，先看禁忌与特殊人群提示。</p>
            </div>
          </div>
          <div class="tip">
            <span class="tip-num">2</span>
            <div>
              <p class="tip-title">小心重复用药</p>
              <p class="tip-text">很多复方感冒药含相同成分，叠加服用可能造成过量。</p>
            </div>
          </div>
          <div class="tip">
            <span class="tip-num">3</span>
            <div>
              <p class="tip-title">不确定就问人</p>
              <p class="tip-text">用药前咨询医师或药师；出现呼吸困难、意识异常等急症，请立即拨打 120。</p>
            </div>
          </div>
        </div>
      </section>

      <div class="demo-note">
        <AppIcon name="info" :size="16" />
        <span>
          当前为演示数据，共 {{ meta?.stats.drugs ?? 12 }} 种虚构药品、{{ meta?.stats.interactions ?? 3 }} 条相互作用规则，
          不代表任何真实药品信息。
        </span>
      </div>
    </div>

    <p class="foot-note">
      本系统用于产品原型演示，所有药品名称、批准文号与说明书内容均为虚构占位。
      真实用药请以国家药监局核准的说明书为准，并咨询医师或药师。
      <router-link to="/about">了解详情</router-link>
    </p>
  </main>
</template>

<style scoped>
.home-body { padding: 0 1.05rem; }

.demo-note {
  display: flex;
  gap: 0.45rem;
  align-items: flex-start;
  margin-top: 1.1rem;
  padding: 0.7rem 0.8rem;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px dashed var(--line-strong);
  font-size: 0.74rem;
  line-height: 1.55;
  color: var(--muted);
}
</style>
