<script setup lang="ts">
import type { LinkStatus } from '~~/shared/webring/links'

const { status } = defineProps<{ status: LinkStatus }>()

const COLORS = { found: 'success', missing: 'warning', unreachable: 'neutral' } as const
</script>

<template>
  <UBadge :color="COLORS[status]" variant="subtle" :label="$t(`widget.${status}`)" />
</template>
