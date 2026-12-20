<script setup lang="ts">
const route = useRoute()

const items = [
  { label: 'nav.explore', to: '/', icon: 'i-pixelarticons-compass' },
  { label: 'nav.mine', to: '/me', icon: 'i-pixelarticons-avatar' },
  { label: 'nav.settings', to: '/settings', icon: 'i-pixelarticons-settings-cog' },
]

function isActive(to: string): boolean {
  return to === '/' ? route.path === '/' : route.path.startsWith(to)
}
</script>

<template>
  <nav
    data-bottom-nav
    class="fixed inset-x-0 bottom-0 z-40 border-t-(length:--edge) border-(--ink) bg-(--surface) pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:hidden"
    :aria-label="$t('a11y.mainNav')"
  >
    <ul class="mx-auto flex h-15 max-w-lg items-stretch justify-around gap-2 px-3 py-1.5">
      <li v-for="item in items" :key="item.to" class="flex-1">
        <NuxtLink
          :to="item.to"
          class="font-pixel flex h-full flex-col items-center justify-center gap-0.5 border-(length:--edge) text-[0.8125rem] leading-4 font-semibold"
          :class="
            isActive(item.to)
              ? 'bg-accent border-(--ink) shadow-[3px_3px_0_var(--ink)]'
              : 'text-muted border-transparent'
          "
          :aria-current="isActive(item.to) ? 'page' : undefined"
        >
          <UIcon :name="item.icon" class="size-5" aria-hidden="true" />
          <span>{{ $t(item.label) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
