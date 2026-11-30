<script setup lang="ts">
import { usePrefs } from './composables/usePrefs.ts';

usePrefs();
</script>

<template>
  <div class="shell">
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
  </div>
</template>
