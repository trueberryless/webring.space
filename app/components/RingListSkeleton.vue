<script setup lang="ts">
const { rows = 4 } = defineProps<{ rows?: number }>()
</script>

<template>
  <ul class="divide-default divide-y border-(length:--edge) border-(--ink)" aria-hidden="true">
    <li v-for="n in rows" :key="n" class="flex items-start gap-4 p-4">
      <div class="bg-muted size-10 shrink-0 animate-pulse border-(length:--edge) border-(--ink)" />
      <div class="min-w-0 flex-1">
        <div class="bg-muted my-0.5 h-5 w-40 animate-pulse" />
        <div class="bg-muted my-0.5 h-4 w-3/4 animate-pulse" />
        <div class="bg-muted mt-1 h-4 w-28 animate-pulse" />
      </div>
      <div class="bg-muted my-0.5 h-5 w-14 shrink-0 animate-pulse" />
      <div class="w-3 shrink-0" />
    </li>
  </ul>
</template>
