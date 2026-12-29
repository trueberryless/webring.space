<script setup lang="ts">
import type { RingSummary, RingView } from '~~/shared/webring/ring'

const access = useGroupAccess()
const { listGroupRings } = useGroupRings()
const joined = ref<RingView[]>([])
const rings = computed(() =>
  joined.value.map((ring): RingSummary => Object.assign({}, ring, { memberCount: ring.members.length })),
)

watch(
  access,
  async (value) => {
    if (value !== 'granted') return
    try {
      joined.value = await listGroupRings()
    } catch (error) {
      console.error('[webring] could not list group rings', error)
    }
  },
  { immediate: true },
)
</script>

<template>
  <section v-if="rings.length" class="space-y-4" aria-labelledby="groups-heading">
    <h2 id="groups-heading" class="text-lg font-semibold">{{ $t('group.listTitle') }}</h2>
    <RingList :rings="rings" />
  </section>
</template>
