<script setup lang="ts">
withDefaults(defineProps<{ label: string; variant?: 'otc' | 'rx' | 'soft' | 'muted' }>(), {
  variant: 'soft'
});
</script>

<template>
  <span class="tag" :class="'tag--' + variant">{{ label }}</span>
</template>
