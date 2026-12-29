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
const { connectGroup, createGroupRing } = useGroupRings()
const busy = ref(false)
const connecting = shallowRef<AbortController | null>(null)

onBeforeUnmount(() => connecting.value?.abort())

watchEffect(() => {
  if (hydrated.value && !user.value) void navigateTo({ path: '/login', query: { redirect: '/new' } })
})

async function connect(group: string): Promise<string | null> {
  const controller = new AbortController()
  connecting.value = controller
  try {
    return await connectGroup(group, controller.signal)
  } catch (err) {
    if (controller.signal.aborted) return null
    throw err
  } finally {
    connecting.value = null
  }
}

async function create(input: RingInput) {
  busy.value = true
  try {
    if (input.visibility === 'private') {
      const ref = await createPrivateRing(input)
      toast.add({ title: t('ringForm.created'), color: 'success', icon: 'i-pixelarticons-checkbox-on' })
      await navigateTo(privatePath(ref))
      return
    }
    if (input.group) {
      const group = await connect(input.group)
      if (!group) return
      const ref = await createGroupRing(group, input)
      toast.add({ title: t('ringForm.created'), color: 'success', icon: 'i-pixelarticons-checkbox-on' })
      await navigateTo(ringPath({ did: ref.authority, rkey: ref.skey }))
      return
    }
    const ring = await createRing(input)
    toast.add({ title: t('ringForm.created'), color: 'success', icon: 'i-pixelarticons-checkbox-on' })
    await navigateTo(ringPath({ did: user.value!.did, handle: user.value!.handle ?? undefined, rkey: ring.rkey }))
  } catch (err) {
    const key = input.group ? groupErrorKey(err) : null
    toast.add({
      title: t('common.saveFailed'),
      description: key ? t(`group.${key}`) : String(err),
      color: 'error',
    })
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
    <RingForm v-if="isLoggedIn" :submit-label="$t('ringForm.create')" :busy="busy" @submit="create">
      <template v-if="connecting" #actions>
        <UButton color="neutral" variant="ghost" :label="$t('common.cancel')" @click="connecting?.abort()" />
      </template>
    </RingForm>
  </div>
</template>
