<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { RingInput, RingVisibility } from '~/composables/useWebrings'
import type { IconChoice } from '~/utils/ring-icon'
import { httpUrl } from '~~/shared/webring/ring'

const {
  busy = false,
  initial,
  mode = 'new',
  seed = 'new ring',
  submitLabel,
} = defineProps<{
  busy?: boolean
  initial?: Partial<RingInput>
  mode?: 'new' | 'public' | 'private'
  seed?: string
  submitLabel: string
}>()
const emit = defineEmits<{ submit: [input: RingInput] }>()
const { t } = useI18n()
const privateAccess = usePrivateAccess()

const name = ref(initial?.name ?? '')
const description = ref(initial?.description ?? '')
const homepage = ref(initial?.homepage ?? '')
const joinPolicy = ref<RingInput['joinPolicy']>(initial?.joinPolicy ?? 'open')
const icon = ref<IconChoice | null>(initial?.icon ?? null)
const visibility = ref<RingVisibility>(mode === 'private' ? 'private' : (initial?.visibility ?? 'listed'))
const runBy = ref<'me' | 'group'>(initial?.joinPolicy === 'group' ? 'group' : 'me')
const group = ref('')
const touched = ref(false)
const form = useTemplateRef('form')

const homepageInvalid = computed(() => Boolean(homepage.value.trim()) && !httpUrl(homepage.value))
const groupHandle = computed(() => group.value.trim().replace(/^@/, ''))
const groupMissing = computed(() => mode === 'new' && runBy.value === 'group' && !groupHandle.value)
const valid = computed(() => Boolean(name.value.trim()) && !homepageInvalid.value && !groupMissing.value)
const allowUpload = computed(() => visibility.value !== 'private')
const privateBlocked = computed(() => visibility.value === 'private' && privateAccess.value !== 'granted')
const visibilityItems = computed(() => [
  { value: 'listed', label: t('ringForm.listed'), description: t('ringForm.listedHint') },
  { value: 'unlisted', label: t('ringForm.unlisted'), description: t('ringForm.unlistedHint') },
  ...(mode === 'new' && runBy.value === 'me'
    ? [{ value: 'private', label: t('ringForm.private'), description: t('ringForm.privateHint') }]
    : []),
])

const runByItems = computed(() => [
  { value: 'me' as const, label: t('group.me'), description: t('group.meHint') },
  { value: 'group' as const, label: t('group.group'), description: t('group.groupHint') },
])

watch(runBy, () => {
  if (runBy.value === 'group' && visibility.value === 'private') visibility.value = 'listed'
})

const joinItems = computed(() => [
  { value: 'open' as const, label: t('ringForm.open'), description: t('ringForm.openHint') },
  { value: 'approval' as const, label: t('ringForm.approval'), description: t('ringForm.approvalHint') },
])

async function submit() {
  touched.value = true
  if (!valid.value || privateBlocked.value) {
    await nextTick()
    form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  emit('submit', {
    name: name.value.trim(),
    description: description.value.trim() || undefined,
    homepage: httpUrl(homepage.value),
    icon: allowUpload.value || icon.value?.kind === 'emblem' ? icon.value : null,
    joinPolicy: runBy.value === 'group' ? 'group' : joinPolicy.value,
    ...(mode === 'new' && runBy.value === 'group' ? { group: groupHandle.value } : {}),
    visibility: visibility.value,
  })
}
</script>

<template>
  <form ref="form" data-draft class="space-y-5" novalidate @submit.prevent="submit">
    <UFormField
      :label="$t('ringForm.name')"
      name="name"
      required
      :error="touched && !name.trim() ? $t('ringForm.nameRequired') : undefined"
    >
      <UInput v-model="name" class="w-full" :maxlength="100" :placeholder="$t('ringForm.namePlaceholder')" />
    </UFormField>

    <UFormField :label="$t('ringForm.description')" name="description" :hint="$t('common.optional')">
      <UTextarea v-model="description" class="w-full" :rows="3" autoresize :maxlength="1000" />
    </UFormField>

    <RingIconPicker
      v-model="icon"
      :name="name.trim()"
      :description="description"
      :seed="seed"
      :allow-upload="allowUpload"
    />

    <UFormField
      :label="$t('ringForm.homepage')"
      name="homepage"
      :hint="$t('common.optional')"
      :error="homepageInvalid ? $t('join.urlInvalid') : undefined"
    >
      <UInput v-model="homepage" type="url" class="w-full" inputmode="url" dir="ltr" placeholder="https://" />
    </UFormField>

    <div v-if="mode === 'new'" class="space-y-3">
      <ChoiceList v-model="runBy" :legend="$t('group.runBy')" :items="runByItems" />
      <UFormField
        v-if="runBy === 'group'"
        :label="$t('group.handle')"
        name="group"
        required
        :help="$t('group.window')"
        :error="touched && groupMissing ? $t('group.handleRequired') : undefined"
      >
        <div dir="ltr">
          <UInput
            v-model="group"
            class="w-full"
            icon="i-pixelarticons-at-sign"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
          />
        </div>
      </UFormField>
    </div>

    <div v-if="mode !== 'private'" class="space-y-2">
      <ChoiceList v-model="visibility" :legend="$t('ringForm.visibility')" :items="visibilityItems" />
      <UAlert
        v-if="privateBlocked"
        color="neutral"
        variant="subtle"
        icon="i-pixelarticons-lock"
        :description="$t('ringForm.privateAccess')"
        :actions="[
          {
            label: $t('ringForm.allowPrivate'),
            color: 'neutral',
            variant: 'subtle',
            onClick: () => void requestPrivateAccess(),
          },
        ]"
      />
    </div>

    <ChoiceList
      v-if="visibility !== 'private' && runBy === 'me'"
      v-model="joinPolicy"
      :legend="$t('ringForm.joinPolicy')"
      :items="joinItems"
    />

    <div class="flex flex-wrap gap-2">
      <UButton type="submit" :label="submitLabel" :loading="busy" :disabled="busy || privateBlocked" />
      <slot name="actions" />
    </div>
  </form>
</template>
