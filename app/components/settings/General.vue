<script setup lang="ts">
const { available: installAvailable, installed } = useInstallApp()
</script>

<template>
  <div class="settings-panel">
    <section class="settings-section" aria-labelledby="settings-language">
      <h2 id="settings-language" class="settings-heading">{{ $t('settings.language') }}</h2>
      <div class="settings-group">
        <SettingsRow>
          <template #description>
            <p class="text-muted text-sm text-pretty">
              {{ $t('settings.languageHint') }}
              <NuxtLink to="/translations" class="text-(--accent) underline underline-offset-4 hover:opacity-80">
                {{ $t('translations.settingsLink') }}
              </NuxtLink>
            </p>
          </template>
          <LocaleSwitcher />
        </SettingsRow>
      </div>
    </section>

    <section class="settings-section" aria-labelledby="settings-motion">
      <h2 id="settings-motion" class="settings-heading">{{ $t('motion.title') }}<DeviceOnly /></h2>
      <div class="settings-group">
        <SettingsRow :description="$t('motion.body')">
          <AnimationToggle label />
        </SettingsRow>
      </div>
    </section>

    <ClientOnly>
      <section v-if="installAvailable && !installed" class="settings-section" aria-labelledby="settings-install">
        <h2 id="settings-install" class="settings-heading">{{ $t('install.section') }}</h2>
        <div class="settings-group">
          <SettingsRow :title="$t('install.title')" :description="$t('install.body')">
            <InstallAppButton />
          </SettingsRow>
        </div>
      </section>
    </ClientOnly>
  </div>
</template>
