<script setup lang="ts">
import type { SpriteName } from '~/utils/sprites'

const SATELLITES: readonly { sprite: SpriteName; body?: string; angle: number }[] = [
  { sprite: 'controller', body: 'var(--pink)', angle: 0 },
  { sprite: 'coin', angle: 72 },
  { sprite: 'heart', angle: 144 },
  { sprite: 'controller', body: 'var(--cyan)', angle: 216 },
  { sprite: 'star', angle: 288 },
]
</script>

<template>
  <div class="orbit" aria-hidden="true">
    <div class="track" />
    <Logo :size="104" decorative class="core" />
    <div class="spinner">
      <div
        v-for="satellite in SATELLITES"
        :key="satellite.angle"
        class="arm"
        :style="{ transform: `rotate(${satellite.angle}deg)` }"
      >
        <div class="satellite" :style="{ '--angle': `${-satellite.angle}deg` }">
          <PixelArt :sprite="satellite.sprite" :body="satellite.body" :scale="3" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.orbit {
  position: relative;
  overflow: clip;
  display: grid;
  place-items: center;
  width: 15rem;
  height: 15rem;
}

.track {
  position: absolute;
  inset: 1.5rem;
  border: var(--edge) dashed var(--ink);
  border-radius: 50%;
  opacity: 0.35;
}

.core {
  position: relative;
  filter: drop-shadow(6px 6px 0 var(--ink));
  animation: float 1.4s steps(2) infinite alternate;
}

.spinner {
  position: absolute;
  inset: 0;
  animation: orbit 16s steps(48) infinite;
}

.arm {
  position: absolute;
  inset: 0;
}

.satellite {
  position: absolute;
  top: 1.5rem;
  left: 50%;
  translate: -50% -50%;
  rotate: var(--angle);
}

.satellite :deep(svg) {
  animation: counter 16s steps(48) infinite;
}

@keyframes orbit {
  to {
    transform: rotate(360deg);
  }
}

@keyframes counter {
  to {
    transform: rotate(-360deg);
  }
}

@keyframes float {
  to {
    transform: translateY(-0.375rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .core,
  .spinner,
  .satellite :deep(svg) {
    animation: none;
  }
}
</style>
