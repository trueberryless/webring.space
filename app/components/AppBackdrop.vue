<script setup lang="ts">
import type { SpriteName } from '~/utils/sprites'

const FLYERS: readonly Flyer[] = [
  { sprite: 'cloud', scale: 6, top: 9, duration: 120, delay: -20, rest: 8, sky: 'day' },
  { sprite: 'controller', body: 'var(--pink)', scale: 5, top: 15, duration: 42, delay: -6, rest: 78, move: 'tilt' },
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
  { sprite: 'cloud', scale: 5, top: 52, duration: 150, delay: -95, rest: 86, sky: 'day', reverse: true },
  { sprite: 'logo', scale: 3, top: 58, duration: 80, delay: -12, rest: 93 },
  { sprite: 'heart', scale: 5, top: 67, duration: 36, delay: -22, rest: 3 },
  { sprite: 'controller', body: 'var(--yellow)', scale: 6, top: 76, duration: 60, delay: -48, rest: 82, move: 'tilt' },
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

interface Flyer {
  body?: string
  delay: number
  duration: number
  move?: 'spin' | 'tilt'
  rest: number
  reverse?: boolean
  scale: number
  sky?: 'day'
  sprite: SpriteName
  top: number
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

.spin {
  animation: spin 1.2s steps(4) infinite;
}

@keyframes fly {
  from {
    transform: translateX(-12vw);
  }

  to {
    transform: translateX(112vw);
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

  .bob,
  .tilt,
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
