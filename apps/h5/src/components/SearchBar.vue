<script setup lang="ts">
import { ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
    compact?: boolean;
    autofocus?: boolean;
  }>(),
  { modelValue: '', placeholder: '搜索药名、症状，如：感冒、发烧', compact: false, autofocus: false }
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  submit: [value: string];
}>();

const inner = ref(props.modelValue);
watch(
  () => props.modelValue,
  (value) => {
    inner.value = value;
  }
);

function onInput(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  inner.value = value;
  emit('update:modelValue', value);
}

function onSubmit(): void {
  emit('submit', inner.value.trim());
}
</script>

<template>
  <form class="search" :class="{ 'search--compact': compact }" role="search" @submit.prevent="onSubmit">
    <AppIcon name="search" :size="compact ? 17 : 19" class="muted" />
    <input
      :value="inner"
      :placeholder="placeholder"
      :autofocus="autofocus"
      type="search"
      enterkeyhint="search"
      aria-label="搜索药品"
      @input="onInput"
    />
    <button class="search-btn" type="submit">搜索</button>
  </form>
</template>
