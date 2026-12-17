<script setup lang="ts">
const { size = 28, decorative = false } = defineProps<{ size?: number | string; decorative?: boolean }>()
const mask = useId()
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 320 320"
    fill="none"
    :width="size"
    :height="size"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : 'webring.space'"
    :aria-hidden="decorative ? 'true' : undefined"
    focusable="false"
  >
    <defs>
      <mask :id="mask" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="320">
        <rect width="320" height="320" fill="#fff" />
        <circle cx="160" cy="88" r="38" fill="#000" />
        <circle cx="222.4" cy="196" r="38" fill="#000" />
        <circle cx="97.6" cy="196" r="38" fill="#000" />
      </mask>
    </defs>
    <rect x="24" y="24" width="272" height="272" rx="76" fill="var(--accent)" />
    <circle cx="160" cy="160" r="72" stroke="var(--accent-contrast)" stroke-width="24" :mask="`url(#${mask})`" />
    <circle cx="160" cy="88" r="26" fill="var(--accent-contrast)" />
    <circle cx="222.4" cy="196" r="26" fill="var(--accent-contrast)" />
    <circle cx="97.6" cy="196" r="26" fill="var(--accent-contrast)" />
  </svg>
</template>
