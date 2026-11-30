<script setup lang="ts">
import { computed } from 'vue';
import type { DrugSummary } from '../api/types.ts';
import TagPill from './TagPill.vue';

const props = defineProps<{ drug: DrugSummary; matchedOn?: string[] }>();

const otcTag = computed(() => (props.drug.isOtc ? '非处方药' : '处方药'));
const otcVariant = computed(() => (props.drug.isOtc ? 'otc' : 'rx'));
const metaLine = computed(() => {
  const parts = [props.drug.spec, props.drug.manufacturer].filter(Boolean);
  return parts.join(' · ');
});
</script>

<template>
  <router-link class="drug-card" :to="'/drug/' + encodeURIComponent(drug.approvalNo)">
    <div class="drug-card-top">
      <div class="grow">
        <h3 class="drug-card-title">{{ drug.genericName }}</h3>
        <p v-if="drug.tradeName" class="drug-card-trade">商品名：{{ drug.tradeName }}</p>
      </div>
      <TagPill :label="otcTag" :variant="otcVariant" />
    </div>

    <div class="drug-card-tags">
      <TagPill :label="drug.dosageForm" variant="soft" />
      <TagPill v-if="drug.drugType !== '其他'" :label="drug.drugType" variant="muted" />
    </div>

    <p class="drug-card-desc clamp-2">{{ drug.l1Summary }}</p>

    <div class="drug-card-foot">
      <span>{{ metaLine }}</span>
      <span v-if="matchedOn && matchedOn.length" class="match-badge">匹配：{{ matchedOn.join('/') }}</span>
    </div>
  </router-link>
</template>
