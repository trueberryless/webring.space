<script setup lang="ts">
import { useI18n } from 'vue-i18n'

definePageMeta({ centered: true })
const { t } = useI18n()
useHead(() => ({ title: `${t('common.signIn')} · webring.space` }))

const route = useRoute()
const user = useAuthUser()
const online = useOnline()
const identifier = ref('')
const loading = ref(false)
const error = ref<string | null>(null)

watchEffect(() => {
  if (user.value) navigateTo((route.query.redirect as string) || '/')
})

async function signIn() {
  const value = identifier.value.trim()
  if (!value) return
  loading.value = true
  error.value = null
  try {
    await Promise.race([authReady, new Promise((resolve) => setTimeout(resolve, 10000))])
    const oauth = await loadOAuth()
    if (!oauth) throw new Error('OAuth client unavailable')
    try {
      sessionStorage.setItem(SIGNIN_HANDLE_KEY, value)
      const redirect = route.query.redirect
      if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
        sessionStorage.setItem(SIGNIN_REDIRECT_KEY, redirect)
      }
    } catch {}
    const { scopes } = await import('~~/shared/atproto/collections')
    await oauth.signIn(value, { scopes })
  } catch {
    error.value = t('login.error')
    loading.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-sm space-y-6 py-12">
    <div class="space-y-3 text-center">
      <Logo :size="64" shadow class="mx-auto" decorative />
      <p class="kicker text-muted justify-center">
        <span class="blink text-accent" aria-hidden="true">▶</span>
        {{ $t('login.kicker') }}
      </p>
      <h1 class="text-2xl font-bold tracking-tight">{{ $t('login.title') }}</h1>
      <p class="text-muted text-sm">{{ $t('login.subtitle') }}</p>
    </div>

    <form class="space-y-3" @submit.prevent="signIn">
      <UFormField :label="$t('login.handleLabel')" name="identifier">
        <div dir="ltr">
          <UInput
            v-model="identifier"
            placeholder="alice.bsky.social"
            autocomplete="username"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            icon="i-pixelarticons-at-sign"
            size="lg"
            class="w-full"
            :disabled="loading"
          />
        </div>
      </UFormField>

      <UAlert
        v-if="!online"
        role="status"
        :description="$t('offline.signIn')"
        color="neutral"
        variant="subtle"
        icon="i-pixelarticons-cellular-signal-off"
      />

      <UAlert
        v-if="error"
        role="alert"
        :description="error"
        color="error"
        variant="subtle"
        icon="i-pixelarticons-warning-box"
      />

      <UButton
        type="submit"
        :label="$t('common.continue')"
        size="lg"
        block
        :loading="loading"
        :disabled="!identifier.trim() || !online"
        trailing-icon="i-pixelarticons-arrow-right"
        :ui="{ trailingIcon: 'rtl:-scale-x-100' }"
      />
    </form>

    <p class="text-muted text-center text-xs">
      {{ $t('login.agreePre') }}
      <NuxtLink to="/terms" class="hover:text-accent underline">{{ $t('login.terms') }}</NuxtLink>
      {{ $t('login.agreeMid') }}
      <NuxtLink to="/privacy" class="hover:text-accent underline">{{ $t('login.privacyPolicy') }}</NuxtLink
      >{{ $t('login.agreeEnd') }}
    </p>
  </div>
</template>
