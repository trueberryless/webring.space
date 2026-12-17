<script setup lang="ts">
const { rows = 4 } = defineProps<{ rows?: number }>()
</script>

<template>
  <ul class="border-default divide-default divide-y rounded-lg border" aria-hidden="true">
    <li v-for="n in rows" :key="n" class="flex items-start gap-3 p-4">
      <div class="bg-muted mt-0.5 size-5 shrink-0 animate-pulse rounded-full" />
      <div class="min-w-0 flex-1">
        <div class="bg-muted my-0.5 h-5 w-40 animate-pulse rounded" />
        <div class="bg-muted my-0.5 h-4 w-3/4 animate-pulse rounded" />
        <div class="bg-muted mt-1 h-4 w-28 animate-pulse rounded" />
      </div>
      <div class="bg-muted my-0.5 h-5 w-14 shrink-0 animate-pulse rounded" />
    </li>
  </ul>
</template>
