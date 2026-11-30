<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../api/client.ts';
import type { Meta } from '../api/types.ts';
import AppHeader from '../components/AppHeader.vue';
import AppIcon from '../components/AppIcon.vue';

const meta = ref<Meta | null>(null);

onMounted(async () => {
  try {
    meta.value = await api.meta();
  } catch {
    /* 离线时仍展示静态说明 */
  }
});
</script>

<template>
  <AppHeader back title="关于与免责" />

  <main class="page">
    <section class="about-hero">
      <span class="brand-mark about-mark" aria-hidden="true">药</span>
      <div>
        <h1 class="about-title">药明白</h1>
        <p class="about-sub">面向普通百姓的药品信息查询 · MVP 演示版</p>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <span class="section-bar" />
        <h2 class="section-title">这是什么</h2>
      </div>
      <div class="card">
        <p class="about-text">
          这是一个用于验证产品形态的前端 + 接口原型：把药品说明书拆成“一句话、要点卡、原文”三层，
          让不熟悉医学术语的人也能快速看懂，并提供扫码识药与药物相互作用自查。
        </p>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <span class="section-bar" />
        <h2 class="section-title">数据说明（重要）</h2>
      </div>
      <div class="alert alert--warning">
        <AppIcon name="alert" :size="17" class="alert-icon" />
        <div>
          <div class="alert-title">全部为虚构占位数据</div>
          <div>
            演示药品的批准文号统一以 DEMO- 开头，说明书文本以“【占位】”标注，
            不对应任何真实药品、生产企业或批准文号。请勿据此用药。
          </div>
        </div>
      </div>

      <div class="card mt-2">
        <div class="kv">
          <span class="kv-key">演示药品</span>
          <span class="kv-val">{{ meta?.stats.drugs ?? '—' }} 种</span>
        </div>
        <div class="kv">
          <span class="kv-key">相互作用</span>
          <span class="kv-val">{{ meta?.stats.interactions ?? '—' }} 条演示规则</span>
        </div>
        <div class="kv">
          <span class="kv-key">版本</span>
          <span class="kv-val">{{ meta?.version ?? '0.1.0-mvp' }}</span>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <span class="section-bar" />
        <h2 class="section-title">安全边界</h2>
      </div>
      <div class="card">
        <ul class="bullet-list">
          <li class="bullet">不提供疾病诊断，不判断“我得了什么病”。</li>
          <li class="bullet">不提供个体化剂量建议，剂量以说明书和医师处方为准。</li>
          <li class="bullet">不推荐、不销售处方药，系统内无购买链路。</li>
          <li class="bullet">出现呼吸困难、意识异常、大量误服等急症，请立即拨打 120。</li>
        </ul>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <span class="section-bar" />
        <h2 class="section-title">正式上线前的合规提示</h2>
      </div>
      <div class="card">
        <p class="about-text">
          本项目仅为技术原型。若要在国内公开提供药品信息服务，需办理《互联网药品信息服务资格证书》，
          使用国家药监局核准的说明书数据，并满足个人信息保护、等保测评、生成式 AI 备案等要求。
        </p>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <span class="section-bar" />
        <h2 class="section-title">技术栈</h2>
      </div>
      <div class="card">
        <div class="kv"><span class="kv-key">前端</span><span class="kv-val">Vue 3 + Vite + TypeScript（H5）</span></div>
        <div class="kv"><span class="kv-key">后端</span><span class="kv-val">Fastify + Node.js（原生 TypeScript）</span></div>
        <div class="kv"><span class="kv-key">数据</span><span class="kv-val">SQLite（node:sqlite），可替换为 PostgreSQL + Elasticsearch</span></div>
      </div>
    </section>

    <p class="foot-note">
      本项目不收集个人健康信息；后续若加入家庭药箱等功能，将遵循最小必要与单独同意原则。
    </p>
  </main>
</template>

<style scoped>
.about-hero { display: flex; align-items: center; gap: 0.8rem; padding: 1.2rem 0 0.4rem; }
.about-mark { width: 2.9rem; height: 2.9rem; font-size: 1.4rem; border-radius: 0.9rem; }
.about-title { font-size: 1.35rem; font-weight: 800; }
.about-sub { margin-top: 0.15rem; font-size: 0.78rem; color: var(--muted); }
.about-text { font-size: 0.88rem; line-height: 1.75; color: var(--ink-2); }
</style>
