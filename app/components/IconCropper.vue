<script setup lang="ts">
import type { Crop, PictureBackground, PixelLevel, Rect } from '~/utils/icon-image'
import {
  ARCADE_PALETTE,
  ICON_SIZE,
  MAX_ZOOM,
  MIN_ZOOM,
  PICTURE_BACKGROUNDS,
  PIXEL_LEVELS,
  createCrop,
  cropRect,
  findFocus,
  getSvgSize,
  getSvgViewBox,
  lumaOf,
  panCrop,
  placePicture,
  quantize,
  zoomCrop,
} from '~/utils/icon-image'

const MAX_SOURCE = 2048
const FOCUS_SAMPLE = 64
const WEBP_QUALITY = 0.92

const { file } = defineProps<{ file: Blob }>()
const emit = defineEmits<{ cancel: []; done: [picture: { blob: Blob; preview: string }]; failed: [] }>()

const helpId = useId()
const stage = useTemplateRef<HTMLCanvasElement>('stage')
const original = shallowRef<CanvasImageSource & { width: number; height: number }>()
const source = shallowRef<HTMLCanvasElement>()
const rotation = ref(0)
const crop = ref<Crop>({ x: 0, y: 0, zoom: 1 })
const level = ref<PixelLevel>('off')
const arcade = ref(false)
const background = ref<PictureBackground | 'custom' | null>(null)
const customColor = ref('#ffffff')
const ready = ref(false)
const exporting = ref(false)
const pointers = new Map<number, { x: number; y: number }>()
let pinch: { distance: number; zoom: number } | null = null
let frame = 0

const levels = computed(() =>
  (Object.keys(PIXEL_LEVELS) as PixelLevel[]).map((value) => ({ value, size: PIXEL_LEVELS[value] })),
)
const backgrounds = Object.entries(PICTURE_BACKGROUNDS) as [PictureBackground, string][]
const fill = computed(() => {
  if (background.value === 'custom') return customColor.value
  return background.value ? PICTURE_BACKGROUNDS[background.value] : null
})
const zoom = computed({
  get: () => crop.value.zoom,
  set: (value: number) => updateCrop(zoomCrop(crop.value, value, ...dimensions())),
})

onMounted(async () => {
  try {
    original.value = await decode(file)
    buildSource()
    ready.value = true
  } catch {
    emit('failed')
  }
})

onBeforeUnmount(() => cancelAnimationFrame(frame))

watch([crop, level, arcade, fill], () => schedule(), { deep: true })

function dimensions(): [number, number] {
  return [source.value?.width ?? 1, source.value?.height ?? 1]
}

async function decode(blob: Blob) {
  if (blob.type === 'image/svg+xml') return loadImage(await sizeSvg(blob))
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' })
  } catch {
    return loadImage(blob)
  }
}

async function sizeSvg(blob: Blob) {
  const root = new DOMParser().parseFromString(await blob.text(), 'image/svg+xml').documentElement
  const attributes = {
    height: root.getAttribute('height'),
    viewBox: root.getAttribute('viewBox'),
    width: root.getAttribute('width'),
  }
  const viewBox = getSvgViewBox(attributes)
  const { width, height } = getSvgSize(attributes)
  if (viewBox) root.setAttribute('viewBox', viewBox)
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  return new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' })
}

async function loadImage(blob: Blob) {
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return Object.assign(image, { width: image.naturalWidth, height: image.naturalHeight })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function buildSource() {
  const image = original.value
  if (!image) return
  const scale = Math.min(1, MAX_SOURCE / Math.max(image.width, image.height))
  const width = Math.round(image.width * scale)
  const height = Math.round(image.height * scale)
  const turned = rotation.value % 180 !== 0
  const canvas = document.createElement('canvas')
  canvas.width = turned ? height : width
  canvas.height = turned ? width : height
  const ctx = canvas.getContext('2d')!
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((rotation.value * Math.PI) / 180)
  ctx.drawImage(image, -width / 2, -height / 2, width, height)
  source.value = canvas
  crop.value = createCrop(canvas.width, canvas.height, focusOf(canvas))
  schedule()
}

function focusOf(canvas: HTMLCanvasElement) {
  const scale = FOCUS_SAMPLE / Math.max(canvas.width, canvas.height)
  const width = Math.max(1, Math.round(canvas.width * scale))
  const height = Math.max(1, Math.round(canvas.height * scale))
  const sample = document.createElement('canvas')
  sample.width = width
  sample.height = height
  const ctx = sample.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(canvas, 0, 0, width, height)
  return findFocus(lumaOf(ctx.getImageData(0, 0, width, height).data), width, height)
}

function schedule() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    if (stage.value) draw(stage.value)
  })
}

function draw(canvas: HTMLCanvasElement) {
  const image = source.value
  if (!image) return
  const rect = cropRect(crop.value, image.width, image.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const size = PIXEL_LEVELS[level.value]
  ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE)

  if (!size) {
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    paint(ctx, image, rect, ICON_SIZE)
    if (arcade.value) recolor(ctx, ICON_SIZE)
    return
  }

  const small = document.createElement('canvas')
  small.width = size
  small.height = size
  const smallCtx = small.getContext('2d', { willReadFrequently: true })!
  smallCtx.imageSmoothingQuality = 'high'
  paint(smallCtx, image, rect, size)
  if (arcade.value) recolor(smallCtx, size)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(small, 0, 0, ICON_SIZE, ICON_SIZE)
}

function paint(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, rect: Rect, size: number) {
  if (fill.value) {
    ctx.fillStyle = fill.value
    ctx.fillRect(0, 0, size, size)
  }
  const place = placePicture(rect, image.width, image.height, size)
  ctx.drawImage(image, place.x, place.y, place.width, place.height)
}

function pickCustomColor() {
  background.value = 'custom'
}

function recolor(ctx: CanvasRenderingContext2D, size: number) {
  const pixels = ctx.getImageData(0, 0, size, size)
  quantize(pixels.data, size, ARCADE_PALETTE)
  ctx.putImageData(pixels, 0, 0)
}

function updateCrop(next: Crop) {
  crop.value = next
}

function toSource(event: { clientX: number; clientY: number }) {
  const canvas = stage.value!
  const box = canvas.getBoundingClientRect()
  const rect = cropRect(crop.value, ...dimensions())
  return {
    x: rect.x + ((event.clientX - box.left) / box.width) * rect.size,
    y: rect.y + ((event.clientY - box.top) / box.height) * rect.size,
  }
}

function onPointerDown(event: PointerEvent) {
  stage.value?.setPointerCapture(event.pointerId)
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pointers.size === 2) pinch = { distance: spread(), zoom: crop.value.zoom }
}

function onPointerMove(event: PointerEvent) {
  const last = pointers.get(event.pointerId)
  if (!last || !stage.value) return
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()]
    const focus = toSource({ clientX: (a!.x + b!.x) / 2, clientY: (a!.y + b!.y) / 2 })
    updateCrop(zoomCrop(crop.value, (pinch.zoom * spread()) / pinch.distance, ...dimensions(), focus))
    return
  }
  const scale = cropRect(crop.value, ...dimensions()).size / stage.value.getBoundingClientRect().width
  updateCrop(panCrop(crop.value, (last.x - event.clientX) * scale, (last.y - event.clientY) * scale, ...dimensions()))
}

function onPointerUp(event: PointerEvent) {
  pointers.delete(event.pointerId)
  if (pointers.size < 2) pinch = null
}

function spread() {
  const [a, b] = [...pointers.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) || 1 : 1
}

function onWheel(event: WheelEvent) {
  const next = crop.value.zoom * Math.exp(-event.deltaY * 0.0015)
  updateCrop(zoomCrop(crop.value, next, ...dimensions(), toSource(event)))
}

function onKey(event: KeyboardEvent) {
  const step = cropRect(crop.value, ...dimensions()).size * (event.shiftKey ? 0.2 : 0.05)
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const move = moves[event.key]
  if (move) {
    event.preventDefault()
    updateCrop(panCrop(crop.value, move[0], move[1], ...dimensions()))
    return
  }
  if (event.key === '+' || event.key === '=') zoom.value = crop.value.zoom * 1.15
  else if (event.key === '-' || event.key === '−') zoom.value = crop.value.zoom / 1.15
  else return
  event.preventDefault()
}

function rotate() {
  rotation.value = (rotation.value + 90) % 360
  buildSource()
}

async function finish() {
  if (!source.value || exporting.value) return
  exporting.value = true
  try {
    const canvas = document.createElement('canvas')
    canvas.width = ICON_SIZE
    canvas.height = ICON_SIZE
    draw(canvas)
    const photo = level.value === 'off' && !arcade.value
    const blob =
      (photo ? await encode(canvas, 'image/webp', WEBP_QUALITY) : null) ?? (await encode(canvas, 'image/png'))
    if (!blob) throw new Error('The picture could not be encoded.')
    emit('done', { blob, preview: URL.createObjectURL(blob) })
  } catch {
    emit('failed')
  } finally {
    exporting.value = false
  }
}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob?.type === type ? blob : null), type, quality))
}
</script>

<template>
  <div class="cropper grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
    <div class="space-y-2">
      <div class="cropper-frame">
        <canvas
          ref="stage"
          :width="ICON_SIZE"
          :height="ICON_SIZE"
          class="cropper-stage"
          :class="{ pixelated: level !== 'off' }"
          tabindex="0"
          role="img"
          :aria-label="$t('icon.editor')"
          :aria-describedby="helpId"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @wheel.prevent="onWheel"
          @keydown="onKey"
        />
        <span class="cropper-grid" aria-hidden="true" />
        <div v-if="!ready" class="cropper-loading">
          <UIcon name="i-pixelarticons-loader" class="size-6 animate-spin" aria-hidden="true" />
          <span class="text-sm">{{ $t('icon.preparing') }}</span>
        </div>
      </div>
      <p :id="helpId" class="text-muted max-w-72 text-xs">{{ $t('icon.cropHelp') }}</p>
    </div>

    <div class="min-w-0 space-y-5">
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="font-pixel text-sm" aria-hidden="true">{{ $t('icon.zoom') }}</span>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-pixelarticons-redo"
            :label="$t('icon.rotate')"
            :disabled="!ready"
            @click="rotate"
          />
        </div>
        <USlider
          v-model="zoom"
          :min="MIN_ZOOM"
          :max="MAX_ZOOM"
          :step="0.01"
          :disabled="!ready"
          :aria-label="$t('icon.zoom')"
        />
      </div>

      <fieldset class="space-y-1.5">
        <legend class="font-pixel mb-1.5 text-sm">{{ $t('icon.pixelate') }}</legend>
        <div class="segmented">
          <label
            v-for="item in levels"
            :key="item.value"
            class="segment"
            :data-checked="level === item.value || undefined"
          >
            <input v-model="level" class="sr-only" type="radio" :value="item.value" :disabled="!ready" />
            <span class="segment-dots" :data-size="item.size" aria-hidden="true" />
            <span>{{ $t(`icon.pixel${item.value[0]!.toUpperCase()}${item.value.slice(1)}`) }}</span>
          </label>
        </div>
      </fieldset>

      <fieldset class="space-y-1.5">
        <legend class="font-pixel mb-1.5 text-sm">{{ $t('icon.background') }}</legend>
        <div class="flex flex-wrap gap-2">
          <label
            class="swatch swatch-none"
            :data-checked="background === null || undefined"
            :title="$t('icon.backgroundNone')"
          >
            <input
              v-model="background"
              class="sr-only"
              type="radio"
              :name="`${helpId}-background`"
              :value="null"
              :disabled="!ready"
              :aria-label="$t('icon.backgroundNone')"
            />
            <UIcon v-if="background === null" name="i-pixelarticons-check" class="swatch-check" aria-hidden="true" />
          </label>
          <label
            v-for="[name, hex] in backgrounds"
            :key="name"
            class="swatch"
            :style="{ backgroundColor: hex }"
            :data-checked="background === name || undefined"
            :title="$t(`icon.colors.${name}`)"
          >
            <input
              v-model="background"
              class="sr-only"
              type="radio"
              :name="`${helpId}-background`"
              :value="name"
              :disabled="!ready"
              :aria-label="$t(`icon.colors.${name}`)"
            />
            <UIcon
              v-if="background === name"
              name="i-pixelarticons-check"
              class="swatch-check"
              :class="{ 'text-white': name === 'dark' }"
              aria-hidden="true"
            />
          </label>
          <label
            class="swatch swatch-custom"
            :style="background === 'custom' ? { backgroundColor: customColor } : undefined"
            :data-checked="background === 'custom' || undefined"
            :title="$t('icon.backgroundCustom')"
          >
            <input
              v-model="customColor"
              class="sr-only"
              type="color"
              :disabled="!ready"
              :aria-label="$t('icon.backgroundCustom')"
              @input="pickCustomColor"
            />
            <UIcon name="i-pixelarticons-paint-bucket" class="swatch-check" aria-hidden="true" />
          </label>
        </div>
      </fieldset>

      <USwitch v-model="arcade" :label="$t('icon.arcadeColors')" :disabled="!ready" />

      <p class="privacy-note">
        <UIcon name="i-pixelarticons-shield" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ $t('icon.privacy') }}</span>
      </p>

      <div class="flex flex-wrap gap-2">
        <UButton
          icon="i-pixelarticons-check"
          :label="$t('icon.usePicture')"
          :loading="exporting"
          :disabled="!ready"
          @click="finish"
        />
        <UButton color="neutral" variant="subtle" :label="$t('icon.another')" @click="emit('cancel')" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.cropper-frame {
  position: relative;
  width: min(18rem, 100%);
  aspect-ratio: 1;
  border: var(--edge) solid var(--ink);
  box-shadow: var(--lift) var(--lift) 0 var(--ink);
  background-color: var(--surface);
  background-image:
    linear-gradient(45deg, var(--ui-bg-accented) 25%, transparent 25%),
    linear-gradient(-45deg, var(--ui-bg-accented) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, var(--ui-bg-accented) 75%),
    linear-gradient(-45deg, transparent 75%, var(--ui-bg-accented) 75%);
  background-size: 1rem 1rem;
  background-position:
    0 0,
    0 0.5rem,
    0.5rem -0.5rem,
    -0.5rem 0;
}

.cropper-stage {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
}

.cropper-stage:active {
  cursor: grabbing;
}

.cropper-stage.pixelated {
  image-rendering: pixelated;
}

.cropper-stage:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}

.cropper-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(
      to right,
      transparent calc(33.33% - 1px),
      rgb(255 255 255 / 0.5) 0 calc(33.33% + 1px),
      transparent 0
    ),
    linear-gradient(
      to right,
      transparent calc(66.66% - 1px),
      rgb(255 255 255 / 0.5) 0 calc(66.66% + 1px),
      transparent 0
    ),
    linear-gradient(
      to bottom,
      transparent calc(33.33% - 1px),
      rgb(255 255 255 / 0.5) 0 calc(33.33% + 1px),
      transparent 0
    ),
    linear-gradient(
      to bottom,
      transparent calc(66.66% - 1px),
      rgb(255 255 255 / 0.5) 0 calc(66.66% + 1px),
      transparent 0
    );
  opacity: 0;
  transition: opacity 120ms steps(2);
}

.cropper-frame:hover .cropper-grid,
.cropper-frame:focus-within .cropper-grid {
  opacity: 1;
}

.cropper-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.5rem;
  background-color: var(--surface);
}

.segmented {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: var(--edge) solid var(--ink);
}

.segment {
  display: grid;
  justify-items: center;
  gap: 0.25rem;
  padding: 0.5rem 0.25rem;
  font-size: 0.75rem;
  cursor: pointer;
  text-align: center;
}

.segment + .segment {
  border-inline-start: var(--edge) solid var(--ink);
}

.segment[data-checked] {
  background-color: var(--accent);
  color: var(--accent-contrast);
}

.segment:has(:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
  position: relative;
  z-index: 1;
}

.segment:has(:disabled) {
  opacity: 0.5;
  cursor: not-allowed;
}

.segment-dots {
  width: 1.25rem;
  height: 1.25rem;
  border: 2px solid currentcolor;
  background: currentcolor;
}

.segment-dots[data-size='0'] {
  background: none;
}

.segment-dots[data-size='48'] {
  background: repeating-conic-gradient(currentcolor 0 25%, transparent 0 50%) 0 0 / 0.25rem 0.25rem;
}

.segment-dots[data-size='32'] {
  background: repeating-conic-gradient(currentcolor 0 25%, transparent 0 50%) 0 0 / 0.5rem 0.5rem;
}

.segment-dots[data-size='16'] {
  background: repeating-conic-gradient(currentcolor 0 25%, transparent 0 50%) 0 0 / 0.75rem 0.75rem;
}

.privacy-note {
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 2px dashed var(--ui-border-muted);
  font-size: 0.8125rem;
  color: var(--ui-text-toned);
}
</style>
