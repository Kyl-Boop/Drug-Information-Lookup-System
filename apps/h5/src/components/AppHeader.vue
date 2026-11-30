<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppIcon from './AppIcon.vue';
import AccessibilityMenu from './AccessibilityMenu.vue';

withDefaults(defineProps<{ title?: string; back?: boolean }>(), { title: '', back: false });

const router = useRouter();
const menuOpen = ref(false);
const root = ref<HTMLElement | null>(null);

function onDocumentClick(event: MouseEvent): void {
  if (root.value && !root.value.contains(event.target as Node)) menuOpen.value = false;
}

onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));
</script>

<template>
  <header ref="root" class="app-header">
    <button
      v-if="back"
      class="icon-btn icon-btn--plain"
      type="button"
      aria-label="返回上一页"
      @click="router.back()"
    >
      <AppIcon name="arrow-left" :size="20" />
    </button>

    <template v-else>
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">药</span>
        <div>
          <div class="brand-name">药明白</div>
          <div class="brand-sub">药品信息查询 · 演示版</div>
        </div>
      </div>
    </template>

    <h1 v-if="title" class="header-title">{{ title }}</h1>

    <div class="spacer" />

    <router-link to="/about" class="icon-btn icon-btn--plain" aria-label="关于与免责声明">
      <AppIcon name="info" :size="19" />
    </router-link>

    <button
      class="icon-btn"
      type="button"
      aria-label="阅读设置：字号与高对比度"
      :aria-expanded="menuOpen"
      @click.stop="menuOpen = !menuOpen"
    >
      <span class="aa-label">Aa</span>
    </button>

    <AccessibilityMenu v-if="menuOpen" @close="menuOpen = false" />
  </header>
</template>
