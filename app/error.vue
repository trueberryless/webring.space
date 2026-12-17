<script setup lang="ts">
const { error } = defineProps<{ error: { statusCode?: number } }>()
const notFound = computed(() => error.statusCode === 404)

useHead({ title: 'webring.space' })
</script>

<template>
  <UApp>
    <NuxtLayout>
      <div class="space-y-4 py-12 text-center">
        <p class="text-muted text-sm tabular-nums">{{ error.statusCode }}</p>
        <h1 class="text-2xl font-bold tracking-tight">
          {{ notFound ? $t('notFound.title') : $t('notFound.errorTitle') }}
        </h1>
        <p class="text-muted text-sm">{{ notFound ? $t('notFound.body') : $t('notFound.errorBody') }}</p>
        <UButton :label="$t('notFound.home')" color="neutral" variant="subtle" @click="clearError({ redirect: '/' })" />
      </div>
    </NuxtLayout>
  </UApp>
</template>
