<script setup lang="ts">
import type { SpriteName } from '~/utils/sprites'

const FLYERS: readonly Flyer[] = [
  { sprite: 'smileCloud', scale: 6, top: 8, duration: 120, delay: -20, rest: 8, sky: 'day' },
  { sprite: 'controller', body: 'var(--pink)', scale: 5, top: 15, duration: 42, delay: -6, rest: 78, move: 'tilt' },
  { sprite: 'note', scale: 4, top: 22, duration: 46, delay: -27, rest: 40, move: 'sway', reverse: true },
  { sprite: 'butterfly', scale: 3, top: 31, duration: 58, delay: -36, rest: 22, move: 'flap' },
  { sprite: 'ufo', scale: 4, top: 41, duration: 72, delay: -51, rest: 64, move: 'hover', reverse: true },
  { sprite: 'coin', scale: 4, top: 27, duration: 28, delay: -15, rest: 4, move: 'spin', reverse: true },
  { sprite: 'star', scale: 4, top: 36, duration: 64, delay: -44, rest: 90, reverse: true },
  {
    sprite: 'controller',
    body: 'var(--cyan)',
    scale: 4,
    top: 46,
    duration: 50,
    delay: -31,
    rest: 6,
    move: 'tilt',
    reverse: true,
  },
  { sprite: 'smileCloud', scale: 5, top: 52, duration: 150, delay: -95, rest: 86, sky: 'day', reverse: true },
  { sprite: 'logo', scale: 3, top: 58, duration: 80, delay: -12, rest: 93 },
  { sprite: 'note', scale: 3, top: 63, duration: 38, delay: -9, rest: 60, move: 'sway' },
  { sprite: 'heart', scale: 5, top: 67, duration: 36, delay: -22, rest: 3 },
  { sprite: 'butterfly', scale: 3, top: 72, duration: 52, delay: -14, rest: 48, move: 'flap', reverse: true },
  { sprite: 'coin', scale: 4, top: 85, duration: 32, delay: -3, rest: 12, move: 'spin', reverse: true },
  {
    sprite: 'controller',
    body: 'var(--green)',
    scale: 4,
    top: 91,
    duration: 54,
    delay: -18,
    rest: 70,
    move: 'tilt',
    reverse: true,
  },
]

const MURALS: readonly Mural[] = [
  { sprite: 'smileCloud', side: 'start', column: 1, row: 6, size: 'lg' },
  { sprite: 'heart', side: 'start', column: 2, row: 21, size: 'sm' },
  { sprite: 'buddy', body: 'var(--green)', side: 'start', column: 3, row: 33, size: 'lg' },
  { sprite: 'flower', side: 'start', column: 2, row: 47, size: 'sm' },
  { sprite: 'tree', body: 'var(--green)', side: 'start', column: 6, row: 58, size: 'lg' },
  { sprite: 'sun', side: 'end', column: 3, row: 5, size: 'lg' },
  { sprite: 'note', side: 'end', column: 1, row: 19, size: 'sm' },
  { sprite: 'rainbow', side: 'end', column: 1, row: 34, size: 'lg' },
  { sprite: 'heart', side: 'end', column: 2, row: 45, size: 'sm' },
  { sprite: 'cat', body: 'var(--orange)', side: 'end', column: 4, row: 55, size: 'lg' },
]

const STAR_COUNT = 42
const stars = createStars(STAR_COUNT)

function createStars(count: number): Star[] {
  let seed = 20261220
  function random() {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    left: random() * 100,
    top: random() * 100,
    size: random() > 0.8 ? 6 : 3,
    delay: -random() * 4,
  }))
}

function muralStyle(mural: Mural) {
  const width = SPRITES[mural.sprite][0]!.length
  return {
    '--column': String(mural.column),
    '--row': String(mural.row),
    '--width': String(width),
  }
}

interface Flyer {
  body?: string
  delay: number
  duration: number
  move?: 'flap' | 'hover' | 'spin' | 'sway' | 'tilt'
  rest: number
  reverse?: boolean
  scale: number
  sky?: 'day'
  sprite: SpriteName
  top: number
}

interface Mural {
  body?: string
  column: number
  row: number
  side: 'end' | 'start'
  size: 'lg' | 'sm'
  sprite: SpriteName
}

interface Star {
  delay: number
  id: number
  left: number
  size: number
  top: number
}
</script>

<template>
  <div class="backdrop" aria-hidden="true">
    <span
      v-for="star in stars"
      :key="star.id"
      class="star"
      :style="{
        left: `${star.left}%`,
        top: `${star.top}%`,
        width: `${star.size}px`,
        height: `${star.size}px`,
        animationDelay: `${star.delay}s`,
      }"
    />
    <div
      v-for="(mural, index) in MURALS"
      :key="`mural-${index}`"
      class="mural"
      :class="[`mural-${mural.side}`, `mural-${mural.size}`]"
      :style="muralStyle(mural)"
    >
      <PixelArt :sprite="mural.sprite" :body="mural.body" tiled />
    </div>
    <div
      v-for="(flyer, index) in FLYERS"
      :key="index"
      class="flyer"
      :class="{ 'flyer-reverse': flyer.reverse, 'flyer-day': flyer.sky === 'day' }"
      :style="{
        top: `${flyer.top}%`,
        '--rest': `${flyer.rest}vw`,
        animationDuration: `${flyer.duration}s`,
        animationDelay: `${flyer.delay}s`,
      }"
    >
      <div class="bob" :style="{ animationDelay: `${index * -0.37}s` }">
        <div :class="flyer.move" :style="{ animationDelay: `${index * -0.21}s` }">
          <PixelArt :sprite="flyer.sprite" :scale="flyer.scale" :body="flyer.body" />
        </div>
      </div>
    </div>
    <div class="walker">
      <div class="hop">
        <PixelArt sprite="buddy" body="var(--cyan)" :scale="3" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
  contain: strict;
  container-type: size;
  background-image:
    linear-gradient(var(--grout) calc(var(--tile) / 6), transparent 0),
    linear-gradient(90deg, var(--grout) calc(var(--tile) / 6), transparent 0);
  background-size: var(--tile) var(--tile);
}

.star {
  position: absolute;
  display: none;
  background-color: var(--ink);
  animation: twinkle 3.2s steps(2) infinite;
}

.dark .star {
  display: block;
}

.dark .flyer-day {
  display: none;
}

.mural {
  position: absolute;
  top: calc(var(--row) * var(--tile));
  display: none;
  line-height: 0;
}

.mural-start {
  left: calc(var(--column) * var(--tile));
}

.mural-end {
  right: calc(var(--column) * var(--tile));
}

@supports (left: round(down, 10px, 3px)) {
  .mural-end {
    right: auto;
    left: round(down, 100cqw - (var(--column) + var(--width)) * var(--tile), var(--tile));
  }
}

@media (min-width: 82rem) {
  .mural-sm {
    display: block;
  }
}

@media (min-width: 90rem) {
  .mural-lg {
    display: block;
  }
}

.flyer {
  position: absolute;
  left: 0;
  animation: fly linear infinite;
  will-change: transform;
}

.flyer-reverse {
  animation-direction: reverse;
}

.flyer-reverse :deep(svg) {
  transform: scaleX(-1);
}

.bob {
  animation: bob 0.9s steps(2) infinite alternate;
}

.tilt {
  animation: tilt 1.6s steps(2) infinite alternate;
}

.sway {
  animation: tilt 0.8s steps(2) infinite alternate;
}

.spin {
  animation: spin 1.2s steps(4) infinite;
}

.flap {
  animation: flap 0.6s steps(2) infinite;
}

.hover {
  animation: hover 2.4s steps(4) infinite alternate;
}

.walker {
  position: absolute;
  bottom: calc(var(--tile) * 2);
  left: 0;
  display: none;
  animation: walk 70s steps(280) infinite;
}

.hop {
  animation: bob 0.5s steps(2) infinite alternate;
}

@media (min-width: 48rem) {
  .walker {
    display: block;
  }
}

@keyframes fly {
  from {
    transform: translateX(-12vw);
  }

  to {
    transform: translateX(112vw);
  }
}

@keyframes walk {
  from {
    transform: translateX(-4rem);
  }

  to {
    transform: translateX(calc(100cqw + 4rem));
  }
}

@keyframes bob {
  to {
    transform: translateY(-0.5rem);
  }
}

@keyframes tilt {
  from {
    transform: rotate(-8deg);
  }

  to {
    transform: rotate(8deg);
  }
}

@keyframes spin {
  50% {
    transform: scaleX(0.15);
  }
}

@keyframes flap {
  50% {
    transform: scaleX(0.45);
  }
}

@keyframes hover {
  from {
    transform: translateY(0) rotate(-4deg);
  }

  to {
    transform: translateY(0.75rem) rotate(4deg);
  }
}

@keyframes twinkle {
  50% {
    opacity: 0.25;
  }
}

@media (prefers-reduced-motion: reduce) {
  .flyer {
    animation: none;
    transform: translateX(var(--rest));
  }

  .walker {
    animation: none;
    transform: translateX(8vw);
  }

  .bob,
  .hop,
  .tilt,
  .sway,
  .flap,
  .hover,
  .spin,
  .star {
    animation: none;
  }
}

@media print {
  .backdrop {
    display: none;
  }
}
</style>
