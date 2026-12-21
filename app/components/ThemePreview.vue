<template>
  <span class="tp">
    <span class="tp-window">
      <span class="tp-strip" />
      <i class="tp-bar tp-title" />
      <span v-for="width in ['70%', '52%', '62%']" :key="width" class="tp-row">
        <i class="tp-icon" /><i class="tp-bar" :style="{ width }" />
      </span>
    </span>
  </span>
</template>
