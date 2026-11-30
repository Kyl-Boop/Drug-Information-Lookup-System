<script setup lang="ts">
import { usePrefs } from '../composables/usePrefs.ts';

const emit = defineEmits<{ close: [] }>();
const { fontScale, highContrast, fontOptions, setFont, toggleContrast } = usePrefs();
</script>

<template>
  <div class="prefs-panel" role="dialog" aria-label="阅读设置" @click.stop>
    <div class="prefs-head">
      <span class="prefs-title">阅读设置</span>
      <button class="prefs-close" type="button" aria-label="关闭设置" @click="emit('close')">×</button>
    </div>

    <p class="prefs-label">字号</p>
    <div class="prefs-seg" role="group" aria-label="字号">
      <button
        v-for="option in fontOptions"
        :key="option.value"
        type="button"
        class="prefs-seg-btn"
        :class="{ 'is-active': fontScale === option.value }"
        :aria-pressed="fontScale === option.value"
        @click="setFont(option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <label class="prefs-row">
      <span>
        <span class="prefs-row-title">高对比度</span>
        <span class="prefs-row-sub">深色文字、加粗边框</span>
      </span>
      <input
        class="switch"
        type="checkbox"
        :checked="highContrast"
        @change="toggleContrast"
      />
    </label>

    <p class="prefs-hint">设置会自动保存，下次打开仍然生效。</p>
  </div>
</template>

<style scoped>
.prefs-panel {
  position: absolute;
  top: calc(100% + 0.3rem);
  right: 0.9rem;
  width: 17rem;
  padding: 0.85rem 0.9rem 0.8rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 20px 45px -20px rgba(10, 40, 35, 0.45);
  z-index: 50;
  animation: pop 0.14s ease;
}

@keyframes pop {
  from { opacity: 0; transform: translateY(-4px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.prefs-head { display: flex; align-items: center; justify-content: space-between; }
.prefs-title { font-size: 0.88rem; font-weight: 800; }

.prefs-close {
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 1.2rem;
  line-height: 1;
  padding: 0.1rem 0.3rem;
}

.prefs-label { margin: 0.75rem 0 0.4rem; font-size: 0.75rem; color: var(--muted); }

.prefs-seg {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.3rem;
  padding: 0.25rem;
  background: var(--surface-2);
  border-radius: 10px;
}

.prefs-seg-btn {
  border: 0;
  background: transparent;
  border-radius: 8px;
  padding: 0.42rem 0;
  font-size: 0.82rem;
  color: var(--ink-2);
}

.prefs-seg-btn.is-active {
  background: var(--surface);
  color: var(--brand-strong);
  font-weight: 800;
  box-shadow: var(--shadow-sm);
}

.prefs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin-top: 0.9rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--line);
  cursor: pointer;
}

.prefs-row-title { display: block; font-size: 0.85rem; font-weight: 700; }
.prefs-row-sub { display: block; font-size: 0.7rem; color: var(--muted); }

.switch {
  appearance: none;
  width: 2.7rem;
  height: 1.55rem;
  border-radius: 999px;
  background: var(--line-strong);
  position: relative;
  transition: background 0.18s ease;
  flex: 0 0 auto;
  cursor: pointer;
}

.switch::after {
  content: '';
  position: absolute;
  top: 0.15rem;
  left: 0.15rem;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.18s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
}

.switch:checked { background: var(--brand); }
.switch:checked::after { transform: translateX(1.15rem); }

.prefs-hint { margin-top: 0.75rem; font-size: 0.68rem; color: var(--muted); line-height: 1.5; }
</style>
