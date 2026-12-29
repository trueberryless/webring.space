import type { LinkStatus } from '~~/shared/webring/links'
import type { Member } from '~~/shared/webring/ring'

const PARALLEL_CHECKS = 4

export function useRingLinks(ring: () => { did: string; rkey: string } | null, sites: () => readonly Member[]) {
  const statuses = ref<Record<string, LinkStatus>>({})
  const checking = ref(false)
  const keyOf = (site: Member) => `${site.uri} ${site.url}`

  async function load(site: Member, fresh: boolean) {
    const target = ring()
    if (!target) return
    statuses.value[keyOf(site)] = await fetchLinkStatus(target, site.uri, fresh).catch(() => 'unreachable' as const)
  }

  async function check(site: Member) {
    checking.value = true
    await load(site, true)
    checking.value = false
  }

  onMounted(() => {
    const requested = new Set<string>()
    watch(
      () => sites().map(keyOf).join('\n'),
      async () => {
        const queue = sites().filter((site) => !requested.has(keyOf(site)))
        for (const site of queue) requested.add(keyOf(site))
        async function work() {
          for (let site = queue.shift(); site; site = queue.shift()) await load(site, false)
        }
        await Promise.all(Array.from({ length: PARALLEL_CHECKS }, work))
      },
      { immediate: true },
    )
  })

  return { check, checking, statusOf: (site: Member) => statuses.value[keyOf(site)] }
}
