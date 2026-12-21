<script setup lang="ts">
import type { StackedMural } from '~/utils/backdrop'

const seed = useState('backdrop-seed', () => Math.floor(Math.random() * 4294967296))
const flyers = createFlyers(LANES, createRandom(seed.value))
const murals = stackMurals(MURALS)

const STAR_COUNT = 42
const stars = createStars(STAR_COUNT)

function createStars(count: number): Star[] {
  const random = createRandom(20261220)
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    left: random() * 100,
    top: random() * 100,
    size: random() > 0.8 ? 6 : 3,
    delay: -random() * 4,
  }))
}

function muralClasses({ mural, slots }: StackedMural) {
  return [`mural-${mural.side}`, ...Object.keys(slots).map((layout) => `in-${layout}`)]
}

function muralStyle({ mural, slots }: StackedMural) {
  const style: Record<string, string> = {
    '--column': String(mural.column),
    '--width': String(SPRITES[mural.sprite][0]?.length ?? 0),
  }
  for (const [layout, slot] of Object.entries(slots)) {
    for (const [key, value] of Object.entries(slot)) style[`--${key}-${layout}`] = String(value)
  }
  return style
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
      v-for="(stacked, index) in murals"
      :key="`mural-${index}`"
      class="mural"
      :class="muralClasses(stacked)"
      :style="muralStyle(stacked)"
    >
      <PixelArt :sprite="stacked.mural.sprite" :body="stacked.mural.body" tiled />
    </div>
    <div
      v-for="(flyer, index) in flyers"
      :key="index"
      class="flyer"
      :class="{ 'flyer-reverse': flyer.reverse, 'flyer-day': flyer.sky === 'day' }"
      :style="{
        top: `${flyer.top}%`,
        '--lead': `${flyer.lead}px`,
        '--rest': String(flyer.rest),
        '--track': `${flyer.track}px`,
        animationDuration: `${flyer.duration}s`,
        animationDelay: `${flyer.delay}s`,
      }"
    >
      <div class="bob" :style="{ animationDelay: `${index * -0.37}s` }">
        <div :class="flyer.move" :style="{ animationDelay: `${index * -0.21}s` }">
          <PixelArt
            :sprite="flyer.sprite"
            :scale="flyer.scale"
            :body="flyer.body"
            :mirrored="flyer.reverse"
            :trail="flyer.trail !== false"
            outline
          />
        </div>
      </div>
    </div>
    <div class="walker">
      <div class="hop">
        <PixelArt sprite="buddy" body="var(--cyan)" :scale="3" outline />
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
  --gap: calc((100cqh - var(--header-height) - var(--total) * var(--tile)) / (var(--count) + 1));
  --y: calc(var(--header-height) + var(--gap) * (var(--slot) + var(--shift)) + var(--before) * var(--tile));

  position: absolute;
  top: var(--y);
  display: none;
  line-height: 0;
}

.mural-start {
  --shift: -0.15;

  left: calc(var(--column) * var(--tile));
}

.mural-end {
  --shift: 0.15;

  right: calc(var(--column) * var(--tile));
}

@supports (left: round(down, 10px, 3px)) {
  .mural {
    top: round(down, var(--y), var(--tile));
  }

  .mural-end {
    right: auto;
    left: round(down, 100cqw - (var(--column) + var(--width)) * var(--tile), var(--tile));
  }
}

@media (82rem <= width < 90rem) and (height < 60rem) {
  .in-sm {
    --before: var(--before-sm);
    --count: var(--count-sm);
    --slot: var(--slot-sm);
    --total: var(--total-sm);

    display: block;
  }
}

@media (82rem <= width < 90rem) and (height >= 60rem) {
  .in-sm-tall {
    --before: var(--before-sm-tall);
    --count: var(--count-sm-tall);
    --slot: var(--slot-sm-tall);
    --total: var(--total-sm-tall);

    display: block;
  }
}

@media (width >= 90rem) and (height < 60rem) {
  .in-lg {
    --before: var(--before-lg);
    --count: var(--count-lg);
    --slot: var(--slot-lg);
    --total: var(--total-lg);

    display: block;
  }
}

@media (width >= 90rem) and (height >= 60rem) {
  .in-lg-tall {
    --before: var(--before-lg-tall);
    --count: var(--count-lg-tall);
    --slot: var(--slot-lg-tall);
    --total: var(--total-lg-tall);

    display: block;
  }
}

.flyer {
  --span: max(100cqw + 2 * var(--lead), var(--track));

  position: absolute;
  z-index: 1;
  left: 0;
  animation: fly linear infinite;
  will-change: transform;
}

.flyer-reverse {
  animation-direction: reverse;
}

.flyer :deep(.pixel-trail) {
  animation: streak 0.3s steps(2) infinite alternate;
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
  z-index: 1;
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
    transform: translateX(calc(-1 * var(--lead)));
  }

  to {
    transform: translateX(calc(var(--span) - var(--lead)));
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

@keyframes streak {
  to {
    opacity: 0.4;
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
    transform: translateX(calc(var(--rest) * var(--span)));
  }

  .walker {
    animation: none;
    transform: translateX(8vw);
  }

  .flyer :deep(.pixel-trail) {
    display: none;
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
