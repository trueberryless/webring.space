<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { RingInput } from '~/composables/useWebrings'
import { privatePath } from '~~/shared/webring/private'

const { t } = useI18n()
useHead(() => ({ title: `${t('ringForm.createTitle')} · webring.space` }))

const isLoggedIn = useIsLoggedIn()
const user = useAuthUser()
const hydrated = useHydrated()
const toast = useToast()
const { createRing } = useWebrings()
const { createPrivateRing } = usePrivateRings()
const busy = ref(false)

watchEffect(() => {
  if (hydrated.value && !user.value) void navigateTo({ path: '/login', query: { redirect: '/new' } })
})

async function create(input: RingInput) {
  busy.value = true
  try {
    if (input.visibility === 'private') {
      const ref = await createPrivateRing(input)
      toast.add({ title: t('ringForm.created'), color: 'success', icon: 'i-pixelarticons-checkbox-on' })
      await navigateTo(privatePath(ref))
      return
    }
    const ring = await createRing(input)
    toast.add({ title: t('ringForm.created'), color: 'success', icon: 'i-pixelarticons-checkbox-on' })
    await navigateTo(ringPath({ did: user.value!.did, handle: user.value!.handle ?? undefined, rkey: ring.rkey }))
  } catch (err) {
    toast.add({ title: t('common.saveFailed'), description: String(err), color: 'error' })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="w-full max-w-2xl space-y-8">
    <div class="space-y-2">
      <h1 class="text-2xl font-bold tracking-tight">{{ $t('ringForm.createTitle') }}</h1>
      <p class="text-muted text-sm">{{ $t('ringForm.createIntro') }}</p>
    </div>
    <RingForm v-if="isLoggedIn" :submit-label="$t('ringForm.create')" :busy="busy" @submit="create" />
  </div>
</template>
