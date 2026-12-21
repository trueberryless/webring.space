<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
useHead(() => ({ title: `${t('settings.title')} · webring.space` }))

const colorMode = useColorMode()
const { accent, setAccent } = useAccent()
const loggedIn = useIsLoggedIn()
const { supported: spacesSupported } = useSpacesSupport()
const syncsSettings = computed(() => loggedIn.value && spacesSupported.value !== false)
const toast = useToast()
const { running: deletingAll, done: deletedCount, total: deleteTotal, deleteAll } = useDeleteAllData()
const { available: installAvailable, installed } = useInstallApp()

const theme = computed({
  get: () => colorMode.preference,
  set: (value: string) => {
    colorMode.preference = value
  },
})
const themeItems = computed(() => [
  { label: t('theme.system'), value: 'system', icon: 'i-pixelarticons-monitor' },
  { label: t('theme.light'), value: 'light', icon: 'i-pixelarticons-sun' },
  { label: t('theme.dark'), value: 'dark', icon: 'i-pixelarticons-moon' },
])

const localAccent = ref(accent.value)
watch(accent, (v) => (localAccent.value = v))
watch(localAccent, (value) => setAccent(value))

async function deleteAllData() {
  try {
    await deleteAll()
  } catch (err) {
    toast.add({ title: t('settings.deleteAllError'), description: String(err), color: 'error' })
  }
}
</script>

<template>
  <div class="w-full space-y-10">
    <div class="brand-line">
      <span class="brand-slot">
        <UButton
          to="/"
          icon="i-pixelarticons-arrow-left"
          :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
          color="neutral"
          variant="ghost"
          size="sm"
          class="-mx-px"
          :aria-label="$t('common.back')"
        />
      </span>
      <h1 class="text-2xl font-bold tracking-tight">{{ $t('settings.title') }}</h1>
    </div>
    <ClientOnly>
      <p class="brand-line text-muted -mt-6 text-sm">
        <span class="brand-slot">
          <UIcon
            :name="syncsSettings ? 'i-pixelarticons-cloud-done' : 'i-pixelarticons-database'"
            class="size-4"
            aria-hidden="true"
          />
        </span>
        {{ syncsSettings ? $t('settings.syncedNote') : $t('settings.localNote') }}
      </p>
      <template #fallback>
        <p class="-mt-6 h-5" aria-hidden="true" />
      </template>
    </ClientOnly>

    <section class="space-y-4">
      <h2 class="text-lg font-semibold">{{ $t('settings.appearance') }}</h2>
      <div class="space-y-2">
        <p id="settings-theme" class="text-sm font-medium">{{ $t('settings.theme') }}<DeviceOnly /></p>
        <div class="flex flex-wrap gap-2" role="group" aria-labelledby="settings-theme">
          <UButton
            v-for="item in themeItems"
            :key="item.value"
            :aria-pressed="theme === item.value"
            :icon="item.icon"
            :label="item.label"
            :color="theme === item.value ? 'primary' : 'neutral'"
            :variant="theme === item.value ? 'solid' : 'subtle'"
            @click="theme = item.value"
          />
        </div>
      </div>
      <div class="space-y-2">
        <p class="text-sm font-medium">{{ $t('settings.language') }}</p>
        <LocaleSwitcher />
        <p class="text-muted text-xs">
          {{ $t('settings.languageHint') }}
          <NuxtLink to="/translations" class="text-(--accent) underline underline-offset-4 hover:opacity-80">
            {{ $t('translations.settingsLink') }}
          </NuxtLink>
        </p>
      </div>
      <div class="space-y-2">
        <p class="text-sm font-medium">{{ $t('motion.title') }}<DeviceOnly /></p>
        <p class="text-muted text-sm">{{ $t('motion.body') }}</p>
        <AnimationToggle label />
      </div>
      <div class="space-y-2">
        <p id="settings-accent" class="text-sm font-medium">{{ $t('settings.accentColor') }}</p>
        <AccentPicker v-model="localAccent" role="group" aria-labelledby="settings-accent" />
      </div>
    </section>

    <ClientOnly>
      <section v-if="installAvailable && !installed" class="space-y-4">
        <h2 class="text-lg font-semibold">{{ $t('install.title') }}</h2>
        <p class="text-muted text-sm">{{ $t('install.body') }}</p>
        <InstallAppButton />
      </section>
    </ClientOnly>

    <ClientOnly>
      <section v-if="loggedIn" class="space-y-4">
        <h2 class="text-lg font-semibold">{{ $t('settings.data') }}</h2>
        <div class="border-default space-y-3 rounded-lg border p-4">
          <p class="font-medium">{{ $t('settings.deleteTitle') }}</p>
          <p class="text-muted text-sm">{{ $t('settings.deleteAllBody') }}</p>
          <p v-if="deletingAll" class="text-muted text-sm" role="status">
            {{ $t('settings.deleting', { done: deletedCount, total: deleteTotal }) }}
          </p>
          <ConfirmPopover
            :title="$t('settings.deleteAllConfirm')"
            :description="$t('settings.deleteAllConfirmBody')"
            :confirm-label="$t('settings.deleteAll')"
            :disabled="deletingAll"
            @confirm="deleteAllData"
          >
            <UButton
              color="error"
              variant="subtle"
              icon="i-pixelarticons-trash"
              :label="$t('settings.deleteAll')"
              :loading="deletingAll"
            />
          </ConfirmPopover>
        </div>
      </section>
    </ClientOnly>

    <LegalLinks class="md:hidden" />
  </div>
</template>
