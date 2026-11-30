<script setup lang="ts">
import AppIcon from './AppIcon.vue';

withDefaults(defineProps<{ title: string; text?: string; icon?: string }>(), {
  text: '',
  icon: 'search'
});
</script>

<template>
  <div class="empty">
    <div class="empty-icon"><AppIcon :name="icon" :size="26" /></div>
    <p class="empty-title">{{ title }}</p>
    <p v-if="text" class="empty-text">{{ text }}</p>
    <slot />
  </div>
</template>
