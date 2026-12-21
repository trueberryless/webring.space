<script setup lang="ts">
const { description, title } = defineProps<{ description?: string; title?: string }>()
</script>

<template>
  <div class="settings-row">
    <div>
      <p v-if="title" class="font-pixel text-base font-semibold">{{ title }}</p>
      <p v-if="description" class="text-muted text-sm text-pretty">{{ description }}</p>
      <slot name="description" />
    </div>
    <div class="settings-row-control"><slot /></div>
  </div>
</template>
