<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
useHead(() => ({ title: `${t('profile.mine')} · webring.space` }))

const user = useAuthUser()
const hydrated = useHydrated()

watchEffect(() => {
  if (hydrated.value && !user.value) void navigateTo({ path: '/login', query: { redirect: '/me' } })
})
</script>

<template>
  <div class="w-full space-y-10">
    <ClientOnly>
      <template v-if="user">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0 space-y-1">
            <h1 class="text-2xl font-bold tracking-tight">{{ $t('profile.mine') }}</h1>
            <NuxtLink :to="`/u/${user.handle ?? user.did}`" class="text-muted hover:text-accent block truncate text-sm">
              <bdi>@{{ user.handle ?? user.did }}</bdi>
            </NuxtLink>
          </div>
          <UButton
            color="neutral"
            variant="subtle"
            icon="i-pixelarticons-logout"
            :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
            :label="$t('common.signOut')"
            @click="signOut"
          />
        </div>
        <ProfileRings :actor="user.did" self />
        <GroupRingList />
        <PrivateRingList />
      </template>
      <template #fallback>
        <div class="space-y-10" aria-hidden="true">
          <div class="space-y-1">
            <div class="bg-muted h-8 w-40 animate-pulse rounded" />
            <div class="bg-muted h-5 w-32 animate-pulse rounded" />
          </div>
          <div v-for="n in 3" :key="n" class="space-y-4">
            <div class="bg-muted h-7 w-28 animate-pulse rounded" />
            <RingListSkeleton :rows="n === 3 ? 1 : 2" />
          </div>
        </div>
      </template>
    </ClientOnly>
  </div>
</template>
