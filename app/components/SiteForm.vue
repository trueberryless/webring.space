<script setup lang="ts">
import type { SiteInput } from '~/composables/useWebrings'
import { httpUrl } from '~~/shared/webring/ring'

const {
  initial,
  submitLabel,
  busy = false,
} = defineProps<{
  initial?: SiteInput
  submitLabel: string
  busy?: boolean
}>()
const emit = defineEmits<{ submit: [input: SiteInput]; cancel: [] }>()

const url = ref(initial?.url ?? '')
const title = ref(initial?.title ?? '')
const description = ref(initial?.description ?? '')
const touched = ref(false)
const form = useTemplateRef('form')

const normalizedUrl = computed(() => httpUrl(url.value.includes('://') ? url.value : `https://${url.value}`))
const urlError = computed(() => {
  if (!touched.value && !url.value) return undefined
  return normalizedUrl.value ? undefined : 'join.urlInvalid'
})

async function submit() {
  touched.value = true
  if (!normalizedUrl.value || !title.value.trim()) {
    await nextTick()
    form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  emit('submit', {
    url: normalizedUrl.value,
    title: title.value.trim(),
    description: description.value.trim() || undefined,
  })
}
</script>

<template>
  <form ref="form" data-draft class="space-y-5" novalidate @submit.prevent="submit">
    <UFormField
      :label="$t('join.url')"
      name="url"
      required
      :error="urlError ? $t(urlError) : undefined"
      @focusout="touched = Boolean(url) || touched"
    >
      <UInput
        v-model="url"
        type="url"
        inputmode="url"
        dir="ltr"
        autocomplete="url"
        autocapitalize="none"
        spellcheck="false"
        class="w-full"
        placeholder="https://"
      />
    </UFormField>
    <UFormField
      :label="$t('join.siteTitle')"
      name="title"
      required
      :error="touched && !title.trim() ? $t('join.titleRequired') : undefined"
    >
      <UInput v-model="title" class="w-full" :maxlength="100" />
    </UFormField>
    <UFormField :label="$t('join.siteDescription')" name="description" :hint="$t('common.optional')">
      <UTextarea v-model="description" class="w-full" :rows="2" autoresize :maxlength="300" />
    </UFormField>
    <div class="flex flex-wrap gap-2">
      <UButton type="submit" :label="submitLabel" :loading="busy" :disabled="busy" />
      <UButton color="neutral" variant="ghost" :label="$t('common.cancel')" @click="emit('cancel')" />
    </div>
  </form>
</template>
