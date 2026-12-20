<script setup lang="ts">
const RAIN_MS = 2800
const COINS = Array.from({ length: 24 }, (_, index) => ({
  id: index,
  left: (index * 37) % 100,
  delay: ((index * 13) % 10) * 0.08,
  duration: 1.4 + ((index * 7) % 5) * 0.18,
}))

const rain = useCoinRain()
const { paused } = useAnimations()
const active = ref(0)
let timer: ReturnType<typeof setTimeout> | undefined

watch(rain, (value) => {
  if (paused.value || prefersReducedMotion()) return
  active.value = value
  clearTimeout(timer)
  timer = setTimeout(() => (active.value = 0), RAIN_MS)
})

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div v-if="active" :key="active" class="rain" aria-hidden="true">
    <div
      v-for="coin in COINS"
      :key="coin.id"
      class="drop"
      :style="{ left: `${coin.left}%`, animationDelay: `${coin.delay}s`, animationDuration: `${coin.duration}s` }"
    >
      <PixelArt sprite="coin" :scale="5" class="coin" />
    </div>
  </div>
</template>

<style scoped>
.rain {
  position: fixed;
  inset: 0;
  z-index: 60;
  overflow: hidden;
  pointer-events: none;
}

.drop {
  position: absolute;
  top: -3rem;
  animation: drop ease-in forwards;
}

.coin {
  animation: spin 0.5s steps(4) infinite;
}

@keyframes drop {
  to {
    transform: translateY(calc(100dvh + 4rem));
  }
}

@keyframes spin {
  50% {
    transform: scaleX(0.15);
  }
}
</style>
