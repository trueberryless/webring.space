<script setup lang="ts">
const route = useRoute()
const actor = computed(() => String(route.params.actor).replace(/^@/, ''))

useHead(() => ({ title: `@${actor.value} · webring.space` }))
</script>

<template>
  <div class="w-full space-y-10">
    <h1 class="truncate text-2xl font-bold tracking-tight">
      <bdi>@{{ actor }}</bdi>
    </h1>
    <ProfileRings :key="actor" :actor="actor" />
  </div>
</template>
