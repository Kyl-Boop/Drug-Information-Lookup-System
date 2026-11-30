<script setup lang="ts">
import { computed, ref } from 'vue';
import { api, ApiError } from '../api/client.ts';
import type { DrugDetail, DrugSummary, InteractionResult, SearchHit } from '../api/types.ts';
import AppIcon from './AppIcon.vue';
import AppModal from './AppModal.vue';
import TagPill from './TagPill.vue';

const props = defineProps<{ drug: DrugDetail }>();

const modalOpen = ref(false);
const query = ref('');
const hits = ref<SearchHit[]>([]);
const searching = ref(false);
const selected = ref<DrugSummary[]>([]);
const checking = ref(false);
const result = ref<InteractionResult | null>(null);
const error = ref('');
let timer: ReturnType<typeof setTimeout> | null = null;

const otherDrugs = computed(() => selected.value.filter((d) => d.approvalNo !== props.drug.approvalNo));
const canCheck = computed(() => otherDrugs.value.length >= 1);

function open(): void {
  modalOpen.value = true;
  query.value = '';
  hits.value = [];
}

function close(): void {
  modalOpen.value = false;
}

function onQueryInput(event: Event): void {
  query.value = (event.target as HTMLInputElement).value;
  if (timer) clearTimeout(timer);
  const value = query.value.trim();
  if (!value) {
    hits.value = [];
    return;
  }
  timer = setTimeout(() => void performSearch(value), 220);
}

async function performSearch(value: string): Promise<void> {
  searching.value = true;
  try {
    const res = await api.search(value, 'all', 8);
    hits.value = res.items.filter(
      (item) => item.approvalNo !== props.drug.approvalNo &&
        !selected.value.some((s) => s.approvalNo === item.approvalNo)
    );
  } catch {
    hits.value = [];
  } finally {
    searching.value = false;
  }
}

function add(item: DrugSummary): void {
  if (selected.value.some((s) => s.approvalNo === item.approvalNo)) return;
  selected.value.push(item);
  result.value = null;
  modalOpen.value = false;
  query.value = '';
}

function remove(approvalNo: string): void {
  selected.value = selected.value.filter((d) => d.approvalNo !== approvalNo);
  result.value = null;
}

async function check(): Promise<void> {
  if (!canCheck.value) return;
  checking.value = true;
  error.value = '';
  result.value = null;
  try {
    const ids = [props.drug.approvalNo, ...otherDrugs.value.map((d) => d.approvalNo)];
    result.value = await api.checkInteractions(ids);
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : '检查失败，请稍后重试';
  } finally {
    checking.value = false;
  }
}

function levelMeta(level: InteractionResult['level']): { cls: string; text: string } {
  if (level === 'contraindicated') return { cls: 'alert--danger', text: '存在禁忌：请勿同时使用' };
  if (level === 'major') return { cls: 'alert--warning', text: '存在严重相互作用：需医生评估' };
  if (level === 'moderate') return { cls: 'alert--warning', text: '存在需注意的相互作用' };
  return { cls: 'alert--info', text: '演示库未发现明确相互作用' };
}
</script>

<template>
  <div class="card checker">
    <div class="checker-head">
      <div class="checker-icon"><AppIcon name="shield" :size="20" /></div>
      <div class="grow">
        <p class="checker-title">和其他药一起吃，安全吗？</p>
        <p class="checker-sub">添加正在服用的其他药品，做一次相互作用自查</p>
      </div>
    </div>

    <div class="selected-list">
      <span class="selected-chip selected-chip--current">
        {{ drug.genericName }}<em>当前</em>
      </span>
      <span v-for="item in otherDrugs" :key="item.approvalNo" class="selected-chip">
        {{ item.genericName }}
        <button type="button" :aria-label="'移除' + item.genericName" @click="remove(item.approvalNo)">×</button>
      </span>
    </div>

    <div class="action-row">
      <button class="btn btn--ghost" type="button" @click="open">
        <AppIcon name="plus" :size="16" /> 添加药品
      </button>
      <button class="btn" type="button" :disabled="!canCheck || checking" @click="check">
        {{ checking ? '检查中…' : '开始检查' }}
      </button>
    </div>

    <p v-if="error" class="checker-error">{{ error }}</p>

    <div v-if="result" class="result-box">
      <div class="alert" :class="levelMeta(result.level).cls">
        <AppIcon name="alert" :size="17" class="alert-icon" />
        <div>
          <div class="alert-title">{{ levelMeta(result.level).text }}</div>
          <div>{{ result.note }}</div>
        </div>
      </div>
      <div v-for="(hit, index) in result.hits" :key="index" class="hit">
        <div class="hit-title">
          <TagPill label="演示规则" variant="muted" />
          <span>{{ hit.title }}</span>
        </div>
        <p class="hit-advice">{{ hit.advice }}</p>
        <p class="hit-drugs">涉及成分：{{ hit.ingredients.join(' + ') }}</p>
      </div>
    </div>

    <p class="checker-foot">结果为演示数据，不能替代药师或医师的判断。</p>

    <AppModal v-if="modalOpen" title="添加药品" @close="close">
      <label class="modal-search">
        <AppIcon name="search" :size="17" class="muted" />
        <input
          :value="query"
          type="search"
          placeholder="输入药名，如：感冒、退烧"
          aria-label="搜索要添加的药品"
          @input="onQueryInput"
        />
      </label>

      <p v-if="searching" class="modal-hint">正在搜索…</p>
      <p v-else-if="query && hits.length === 0" class="modal-hint">没有找到相关药品，换个关键词试试。</p>

      <ul class="modal-list">
        <li v-for="item in hits" :key="item.approvalNo">
          <button type="button" class="modal-item" @click="add(item)">
            <span class="grow">
              <span class="modal-item-name">{{ item.genericName }}</span>
              <span class="modal-item-sub">{{ item.dosageForm }} · {{ item.spec }}</span>
            </span>
            <TagPill :label="item.isOtc ? '非处方药' : '处方药'" :variant="item.isOtc ? 'otc' : 'rx'" />
          </button>
        </li>
      </ul>
    </AppModal>
  </div>
</template>

<style scoped>
.checker { margin-top: 0.6rem; }

.checker-head { display: flex; gap: 0.65rem; align-items: flex-start; }

.checker-icon {
  flex: 0 0 auto;
  width: 2.3rem;
  height: 2.3rem;
  border-radius: 0.75rem;
  display: grid;
  place-items: center;
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.checker-title { font-size: 0.95rem; font-weight: 800; }
.checker-sub { margin-top: 0.15rem; font-size: 0.76rem; color: var(--muted); line-height: 1.5; }

.selected-list { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.8rem; }

.selected-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  font-size: 0.78rem;
}

.selected-chip--current { background: var(--brand-soft); border-color: #cfe9e2; color: var(--brand-strong); }

.selected-chip em { font-style: normal; font-size: 0.66rem; opacity: 0.8; }

.selected-chip button {
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 0.95rem;
  line-height: 1;
  padding: 0 0.1rem;
}

.action-row { margin-top: 0.85rem; }

.checker-error { margin-top: 0.6rem; font-size: 0.8rem; color: var(--danger); }

.result-box { margin-top: 0.9rem; }

.hit { margin-top: 0.7rem; padding-top: 0.7rem; border-top: 1px dashed var(--line); }

.hit-title { display: flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; font-weight: 700; }
.hit-advice { margin-top: 0.3rem; font-size: 0.8rem; line-height: 1.6; color: var(--ink-2); }
.hit-drugs { margin-top: 0.25rem; font-size: 0.72rem; color: var(--muted); }

.checker-foot { margin-top: 0.8rem; font-size: 0.7rem; color: var(--muted); line-height: 1.5; }

.modal-search {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 0.8rem;
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 12px;
}

.modal-search input { flex: 1; min-width: 0; border: 0; background: transparent; outline: none; font-size: 0.92rem; }

.modal-hint { margin-top: 0.8rem; font-size: 0.8rem; color: var(--muted); }

.modal-list { margin-top: 0.5rem; }

.modal-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  padding: 0.7rem 0.2rem;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: transparent;
  text-align: left;
}

.modal-item-name { display: block; font-size: 0.9rem; font-weight: 700; }
.modal-item-sub { display: block; margin-top: 0.1rem; font-size: 0.72rem; color: var(--muted); }
</style>
