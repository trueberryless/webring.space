<script setup lang="ts">
const route = useRoute()
const isLoggedIn = useIsLoggedIn()
const isExplore = computed(() => route.path === '/')
const isMine = computed(() => route.path === '/me')
</script>

<template>
  <header
    class="sticky top-0 z-40 border-b-(length:--edge) border-(--ink) bg-(--surface) pt-[env(safe-area-inset-top)]"
  >
    <div class="bar-width flex h-14 items-center gap-2">
      <NuxtLink to="/" class="brand group flex items-center">
        <Logo :size="28" decorative class="brand-logo" />
        <span class="font-pixel text-lg leading-none font-bold">webring.space</span>
      </NuxtLink>

      <div class="flex-1" />

      <nav class="flex items-center gap-1.5" :aria-label="$t('a11y.mainNav')">
        <UButton
          to="/"
          :label="$t('nav.explore')"
          class="hidden md:inline-flex"
          size="sm"
          color="neutral"
          :variant="isExplore ? 'soft' : 'ghost'"
          :aria-current="isExplore ? 'page' : undefined"
        />
        <UButton
          v-if="isLoggedIn"
          to="/me"
          :label="$t('nav.mine')"
          class="hidden md:inline-flex"
          size="sm"
          color="neutral"
          :variant="isMine ? 'soft' : 'ghost'"
          :aria-current="isMine ? 'page' : undefined"
        />
        <UButton
          v-if="!isLoggedIn"
          to="/login"
          :label="$t('common.signIn')"
          icon="i-pixelarticons-login"
          :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
          size="sm"
          color="neutral"
          :variant="route.path === '/login' ? 'soft' : 'ghost'"
          :aria-current="route.path === '/login' ? 'page' : undefined"
        />
        <UButton
          to="/settings"
          icon="i-pixelarticons-settings-cog"
          class="hidden md:inline-flex"
          size="sm"
          color="neutral"
          :variant="route.path.startsWith('/settings') ? 'soft' : 'ghost'"
          :aria-label="$t('nav.settings')"
          :aria-current="route.path.startsWith('/settings') ? 'page' : undefined"
        />
        <span class="hidden md:inline-flex"><AnimationToggle /></span>
        <ThemeToggle />
      </nav>
    </div>
  </header>
</template>

<style scoped>
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .brand:hover .brand-logo {
    animation: hop 360ms steps(3);
  }
}

@keyframes hop {
  50% {
    transform: translateY(-0.25rem);
  }
}
</style>
