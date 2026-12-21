<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { EmblemCategory, EmblemEntry } from '~/utils/emblems'
import { checkUpload } from '~/utils/icon-image'
import type { IconChoice } from '~/utils/ring-icon'
import type { EmblemColor } from '~~/shared/webring/icon'
import { EMBLEM_COLORS } from '~~/shared/webring/icon'

const model = defineModel<IconChoice | null>({ default: null })
const {
  allowUpload = true,
  description = '',
  name,
  seed,
} = defineProps<{
  allowUpload?: boolean
  description?: string
  name: string
  seed: string
}>()

type Tab = 'arcade' | 'icons' | 'upload'

const { t } = useI18n()
const { dir } = useLocale()
const uploadAccess = useUploadAccess()
const uid = useId()
const tabs: Tab[] = ['arcade', 'icons', 'upload']
const TAB_ICONS: Record<Tab, string> = {
  arcade: 'i-pixelarticons-gamepad',
  icons: 'i-pixelarticons-icons',
  upload: 'i-pixelarticons-image',
}

const tab = ref<Tab>(initialTab())
const query = ref('')
const topic = ref<EmblemCategory | 'all'>('all')
const pending = shallowRef<Blob | null>(null)
const original = shallowRef<Blob | null>(null)
const problem = ref<'notImage' | 'tooBig' | null>(null)
const dragging = ref(false)
const bump = ref(0)
const painted = ref(false)
const previews = new Set<string>()

const selectedName = computed(() => (model.value?.kind === 'emblem' ? model.value.emblem.name : undefined))
const color = computed<EmblemColor>(() =>
  model.value?.kind === 'emblem' ? emblemColor(model.value.emblem, seed) : emblemColor(undefined, seed),
)
const preview = computed(() => {
  const value = model.value
  if (value?.kind === 'emblem') return { emblem: value.emblem }
  if (value?.kind === 'upload') return { src: value.preview }
  if (value?.kind === 'stored') return { icon: value.icon }
  return {}
})
const currentLabel = computed(() => {
  const value = model.value
  if (value?.kind === 'emblem') {
    const entry = findEmblem(value.emblem.name)
    return entry ? labelOf(entry) : t('icon.letter')
  }
  return value ? t('icon.picture') : t('icon.letter')
})
const sprites = computed(() => EMBLEMS.filter((entry) => entry.kind === 'sprite'))
const icons = computed(() =>
  searchEmblems(query.value, labelOf).filter(
    (entry) => entry.kind === 'pixel' && (topic.value === 'all' || entry.category === topic.value || query.value),
  ),
)
const suggestions = computed(() => suggestEmblems(`${name} ${description}`, labelOf))
const topics = computed(() => [
  { value: 'all' as const, label: t('icon.all') },
  ...EMBLEM_CATEGORIES.map((value) => ({ value, label: t(`icon.topics.${value}`) })),
])
const did = computed(() => useAuthUser().value?.did)

watch(
  () => allowUpload,
  (allowed) => {
    if (!allowed && tab.value === 'upload') tab.value = 'arcade'
  },
)

onBeforeUnmount(() => {
  for (const url of previews) URL.revokeObjectURL(url)
})

useEventListener(
  () => (import.meta.client ? window : undefined),
  'paste',
  (event: ClipboardEvent) => {
    if (tab.value !== 'upload' || !allowUpload) return
    const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
    if (!file) return
    event.preventDefault()
    takeFile(file)
  },
)

function initialTab(): Tab {
  const value = model.value
  if (value?.kind === 'upload' || value?.kind === 'stored') return 'upload'
  if (value?.kind === 'emblem' && findEmblem(value.emblem.name)?.kind === 'pixel') return 'icons'
  return 'arcade'
}

function labelOf(entry: EmblemEntry): string {
  return t(emblemLabelKey(entry))
}

function choose(entry: EmblemEntry) {
  const kept = painted.value && model.value?.kind === 'emblem' ? model.value.emblem.color : undefined
  model.value = {
    kind: 'emblem',
    emblem: { name: entry.name, color: kept ?? emblemColor({ name: entry.name }, entry.name) },
  }
  bump.value++
}

function tileEmblem(entry: EmblemEntry) {
  return { name: entry.name, ...(selectedName.value === entry.name ? { color: color.value } : {}) }
}

function paint(next: EmblemColor) {
  if (model.value?.kind !== 'emblem') return
  painted.value = true
  model.value = { kind: 'emblem', emblem: { ...model.value.emblem, color: next } }
  bump.value++
}

function surprise() {
  const emblem = randomEmblem()
  const entry = findEmblem(emblem.name)!
  tab.value = entry.kind === 'sprite' ? 'arcade' : 'icons'
  topic.value = 'all'
  query.value = ''
  model.value = { kind: 'emblem', emblem }
  bump.value++
}

function clear() {
  model.value = null
  bump.value++
}

function onTabKey(event: KeyboardEvent) {
  const visible = tabs.filter((item) => item !== 'upload' || allowUpload)
  const position = visible.indexOf(tab.value)
  const forward = dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const backward = dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  const targets: Record<string, number> = {
    [forward]: (position + 1) % visible.length,
    [backward]: (position - 1 + visible.length) % visible.length,
    Home: 0,
    End: visible.length - 1,
  }
  const target = targets[event.key]
  if (target === undefined) return
  event.preventDefault()
  const next = visible[target]!
  tab.value = next
  void nextTick(() => document.getElementById(`${uid}-tab-${next}`)?.focus())
}

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) takeFile(file)
}

function onDrop(event: DragEvent) {
  dragging.value = false
  const file = [...(event.dataTransfer?.files ?? [])][0]
  if (file) takeFile(file)
}

function takeFile(file: Blob) {
  problem.value = checkUpload(file)
  if (problem.value) return
  original.value = file
  pending.value = file
}

function usePicture(picture: { blob: Blob; preview: string }) {
  previews.add(picture.preview)
  model.value = { kind: 'upload', ...picture }
  pending.value = null
  bump.value++
}

function onCropFailed() {
  pending.value = null
  problem.value = 'notImage'
}
</script>

<template>
  <fieldset class="icon-picker">
    <legend class="font-pixel mb-1 text-[0.9375rem]">{{ $t('icon.label') }}</legend>
    <p class="text-muted mb-3 text-sm">{{ $t('icon.hint') }}</p>

    <div class="picker">
      <div class="picker-stage">
        <div class="stage-spot">
          <RingTile
            :key="bump"
            :seed="seed"
            :name="name || '?'"
            :did="did"
            size="xl"
            class="stage-tile"
            v-bind="preview"
          />
        </div>
        <div class="min-w-0 flex-1 space-y-3">
          <div>
            <p class="kicker text-muted">{{ $t('icon.label') }}</p>
            <p class="font-pixel truncate text-lg">{{ currentLabel }}</p>
            <p class="sr-only" aria-live="polite">{{ $t('icon.current', { name: currentLabel }) }}</p>
          </div>
          <div class="stage-row" aria-hidden="true">
            <RingTile :seed="seed" :name="name || '?'" :did="did" size="md" v-bind="preview" />
            <span class="min-w-0">
              <span class="font-pixel block truncate text-sm">{{ name || $t('ringForm.namePlaceholder') }}</span>
              <span class="text-muted block text-xs">{{ $t('ring.sites', 3) }}</span>
            </span>
          </div>
          <div class="flex flex-wrap gap-2">
            <UButton
              size="sm"
              color="neutral"
              variant="subtle"
              icon="i-pixelarticons-dice"
              :label="$t('icon.surprise')"
              @click="surprise"
            />
            <UButton
              v-if="model"
              size="sm"
              color="neutral"
              variant="ghost"
              icon="i-pixelarticons-letter-a"
              :label="$t('icon.useLetter')"
              @click="clear"
            />
          </div>
        </div>
      </div>

      <div v-if="suggestions.length" class="picker-suggestions">
        <p class="kicker mb-2">
          <UIcon name="i-pixelarticons-sparkles" class="size-4" aria-hidden="true" />
          {{ $t('icon.suggested') }}
        </p>
        <div role="radiogroup" :aria-label="$t('icon.suggested')" class="emblem-grid">
          <label
            v-for="entry in suggestions"
            :key="entry.name"
            class="emblem-option"
            :data-checked="selectedName === entry.name || undefined"
            :title="labelOf(entry)"
          >
            <input
              class="sr-only"
              type="radio"
              :name="`${uid}-suggested`"
              :checked="selectedName === entry.name"
              :aria-label="labelOf(entry)"
              @change="choose(entry)"
            />
            <RingTile :seed="entry.name" :name="name" :emblem="tileEmblem(entry)" size="sm" />
          </label>
        </div>
      </div>

      <div role="tablist" :aria-label="$t('icon.tabs')" class="picker-tabs">
        <template v-for="item in tabs" :key="item">
          <button
            v-if="item !== 'upload' || allowUpload"
            :id="`${uid}-tab-${item}`"
            type="button"
            role="tab"
            class="picker-tab"
            :aria-selected="tab === item"
            :aria-controls="`${uid}-panel`"
            :tabindex="tab === item ? 0 : -1"
            @click="tab = item"
            @keydown="onTabKey"
          >
            <UIcon :name="TAB_ICONS[item]" class="size-4" aria-hidden="true" />
            {{ $t(`icon.${item}`) }}
          </button>
        </template>
      </div>

      <div :id="`${uid}-panel`" role="tabpanel" :aria-labelledby="`${uid}-tab-${tab}`" class="picker-panel">
        <template v-if="tab === 'arcade'">
          <div role="radiogroup" :aria-label="$t('icon.arcade')" class="emblem-grid">
            <label
              v-for="entry in sprites"
              :key="entry.name"
              class="emblem-option"
              :data-checked="selectedName === entry.name || undefined"
              :title="labelOf(entry)"
            >
              <input
                class="sr-only"
                type="radio"
                :name="`${uid}-emblem`"
                :checked="selectedName === entry.name"
                :aria-label="labelOf(entry)"
                @change="choose(entry)"
              />
              <RingTile :seed="entry.name" :name="name" :emblem="tileEmblem(entry)" size="sm" />
            </label>
          </div>
        </template>

        <template v-else-if="tab === 'icons'">
          <div class="space-y-3">
            <UInput
              v-model="query"
              type="search"
              icon="i-pixelarticons-search"
              class="w-full"
              :placeholder="$t('icon.searchPlaceholder')"
              :aria-label="$t('icon.search')"
            />
            <div v-if="!query" role="radiogroup" :aria-label="$t('icon.categories')" class="topic-row">
              <label
                v-for="item in topics"
                :key="item.value"
                class="topic"
                :data-checked="topic === item.value || undefined"
              >
                <input v-model="topic" class="sr-only" type="radio" :name="`${uid}-topic`" :value="item.value" />
                {{ item.label }}
              </label>
            </div>
            <div v-if="icons.length" role="radiogroup" :aria-label="$t('icon.icons')" class="emblem-grid">
              <label
                v-for="entry in icons"
                :key="entry.name"
                class="emblem-option"
                :data-checked="selectedName === entry.name || undefined"
                :title="labelOf(entry)"
              >
                <input
                  class="sr-only"
                  type="radio"
                  :name="`${uid}-emblem`"
                  :checked="selectedName === entry.name"
                  :aria-label="labelOf(entry)"
                  @change="choose(entry)"
                />
                <RingTile :seed="entry.name" :name="name" :emblem="tileEmblem(entry)" size="sm" />
              </label>
            </div>
            <p v-else class="empty-state">{{ $t('icon.noMatch') }}</p>
          </div>
        </template>

        <template v-else>
          <UAlert
            v-if="uploadAccess === 'missing'"
            color="neutral"
            variant="subtle"
            icon="i-pixelarticons-lock"
            :description="$t('icon.uploadAccess')"
            :actions="[
              {
                label: $t('icon.allowUploads'),
                color: 'neutral',
                variant: 'subtle',
                onClick: () => void requestUploadAccess(),
              },
            ]"
          />
          <IconCropper
            v-else-if="pending"
            :file="pending"
            @done="usePicture"
            @cancel="pending = null"
            @failed="onCropFailed"
          />
          <div v-else class="space-y-3">
            <div v-if="model?.kind === 'upload' || model?.kind === 'stored'" class="flex flex-wrap items-center gap-3">
              <UButton
                v-if="original && model.kind === 'upload'"
                size="sm"
                color="neutral"
                variant="subtle"
                icon="i-pixelarticons-crop"
                :label="$t('icon.adjust')"
                @click="pending = original"
              />
            </div>
            <label
              class="dropzone"
              :data-dragging="dragging || undefined"
              @dragenter.prevent="dragging = true"
              @dragover.prevent="dragging = true"
              @dragleave.prevent="dragging = false"
              @drop.prevent="onDrop"
            >
              <input class="sr-only" type="file" accept="image/*" :aria-label="$t('icon.choose')" @change="onFiles" />
              <PixelArt sprite="floppy" :scale="4" class="dropzone-art" />
              <span class="font-pixel text-base">{{ dragging ? $t('icon.dropActive') : $t('icon.dropTitle') }}</span>
              <span class="text-muted text-sm">{{ $t('icon.dropBody') }}</span>
              <span class="text-dimmed text-xs">{{ $t('icon.dropTypes') }}</span>
            </label>
            <p v-if="problem" class="text-error text-sm" role="alert">{{ $t(`icon.${problem}`) }}</p>
            <p class="privacy-note">
              <UIcon name="i-pixelarticons-shield" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{{ $t('icon.privacy') }}</span>
            </p>
          </div>
        </template>

        <fieldset v-if="tab !== 'upload' && model?.kind === 'emblem'" class="mt-4">
          <legend class="font-pixel mb-2 text-sm">{{ $t('icon.color') }}</legend>
          <div class="flex flex-wrap gap-2">
            <label
              v-for="item in EMBLEM_COLORS"
              :key="item"
              class="swatch"
              :style="{ backgroundColor: `var(--${item})` }"
              :data-checked="color === item || undefined"
              :title="$t(`icon.colors.${item}`)"
            >
              <input
                class="sr-only"
                type="radio"
                :name="`${uid}-color`"
                :checked="color === item"
                :aria-label="$t(`icon.colors.${item}`)"
                @change="paint(item)"
              />
              <UIcon
                v-if="color === item"
                name="i-pixelarticons-check"
                class="size-4 text-[#1b1035]"
                aria-hidden="true"
              />
            </label>
          </div>
        </fieldset>
      </div>

      <p v-if="!allowUpload" class="text-muted px-4 pb-4 text-sm">{{ $t('icon.privateOnly') }}</p>
    </div>
  </fieldset>
</template>

<style scoped>
.picker {
  border: var(--edge) solid var(--ink);
  background-color: var(--surface);
  box-shadow: var(--lift) var(--lift) 0 var(--ink);
}

.picker-stage {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding: 1rem;
  border-bottom: var(--edge) solid var(--ink);
  background-color: color-mix(in srgb, var(--accent) 6%, var(--surface));
  background-image: radial-gradient(color-mix(in srgb, var(--ink) 14%, transparent) 1px, transparent 1px);
  background-size: 0.75rem 0.75rem;
}

.stage-spot {
  display: grid;
  place-items: center;
  padding: 0.5rem 0.75rem 0.75rem 0.5rem;
}

@media (prefers-reduced-motion: no-preference) {
  .stage-tile {
    animation: stage-pop 320ms steps(4);
  }
}

@keyframes stage-pop {
  0% {
    transform: translateY(0) scale(0.9);
  }
  50% {
    transform: translateY(-0.5rem) scale(1.05);
  }
  100% {
    transform: translateY(0) scale(1);
  }
}

.stage-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  border: 2px solid var(--ui-border-muted);
  background-color: var(--surface);
  max-width: 18rem;
}

.picker-suggestions {
  padding: 1rem 1rem 0;
}

.picker-tabs {
  display: flex;
  gap: 0.25rem;
  padding: 1rem 1rem 0;
  border-bottom: var(--edge) solid var(--ink);
}

.picker-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  margin-bottom: calc(var(--edge) * -1);
  padding: 0.5rem 0.875rem;
  border: var(--edge) solid transparent;
  font-family: var(--font-pixel);
  font-weight: 600;
  font-size: 0.9375rem;
  cursor: pointer;
}

.picker-tab[aria-selected='true'] {
  border-color: var(--ink);
  border-bottom-color: var(--surface);
  background-color: var(--surface);
  color: var(--accent);
}

.picker-tab:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: -6px;
}

.picker-panel {
  padding: 1rem;
}

.emblem-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(3rem, 1fr));
  gap: 0.375rem;
}

.picker-panel .emblem-grid {
  max-height: 17rem;
  overflow-y: auto;
  padding: 0.25rem 0.5rem 0.5rem 0.25rem;
  scrollbar-width: thin;
}

.emblem-option {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border: 2px solid transparent;
  cursor: pointer;
}

@media (hover: hover) {
  .emblem-option:hover {
    background-color: color-mix(in srgb, var(--accent) 10%, transparent);
  }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .emblem-option:hover :deep(.ring-tile) {
    animation: hop 280ms steps(3);
  }
}

.emblem-option[data-checked] {
  border-color: var(--ink);
  background-color: color-mix(in srgb, var(--accent) 18%, transparent);
}

.emblem-option:has(:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 1px;
}

@keyframes hop {
  50% {
    transform: translateY(-0.2rem);
  }
}

.topic-row {
  display: flex;
  gap: 0.375rem;
  overflow-x: auto;
  padding-bottom: 0.25rem;
  scrollbar-width: thin;
}

.topic {
  flex-shrink: 0;
  padding: 0.25rem 0.625rem;
  border: 2px solid var(--ink);
  font-size: 0.8125rem;
  cursor: pointer;
}

.topic[data-checked] {
  background-color: var(--ink);
  color: var(--surface);
}

.topic:has(:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

.dropzone {
  display: grid;
  justify-items: center;
  gap: 0.375rem;
  padding: 1.5rem 1rem;
  border: var(--edge) dashed var(--ink);
  text-align: center;
  cursor: pointer;
  transition: background-color 80ms steps(2);
}

.dropzone[data-dragging],
.dropzone:hover {
  background-color: color-mix(in srgb, var(--accent) 10%, transparent);
}

.dropzone:has(:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}

.dropzone-art {
  margin-bottom: 0.25rem;
}

@media (prefers-reduced-motion: no-preference) {
  .dropzone[data-dragging] .dropzone-art {
    animation: hop 400ms steps(3) infinite;
  }
}

.privacy-note {
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 2px dashed var(--ui-border-muted);
  font-size: 0.8125rem;
  color: var(--ui-text-toned);
}

@media (max-width: 30rem) {
  .picker-stage {
    flex-direction: column;
    align-items: flex-start;
  }

  .picker-tab {
    padding-inline: 0.5rem;
  }
}
</style>
