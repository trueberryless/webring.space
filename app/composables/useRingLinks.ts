import type { LinkStatus } from '~~/shared/webring/links'
import type { Member } from '~~/shared/webring/ring'

const PARALLEL_CHECKS = 4

export function useRingLinks(ring: () => { did: string; rkey: string } | null, sites: () => readonly Member[]) {
  const statuses = ref<Record<string, LinkStatus>>({})
  const checking = ref(false)
  const latest = new Map<string, number>()
  const keyOf = (site: Member) => `${site.uri} ${site.url}`

  async function load(site: Member, fresh: boolean) {
    const target = ring()
    if (!target) return
    const key = keyOf(site)
    const run = (latest.get(key) ?? 0) + 1
    latest.set(key, run)
    const status = await fetchLinkStatus(target, site.uri, fresh).catch(() => 'unreachable' as const)
    if (latest.get(key) === run) statuses.value[key] = status
  }

  async function check(site: Member) {
    checking.value = true
    await load(site, true)
    checking.value = false
  }

  onMounted(() => {
    const requested = new Map<string, string>()
    watch(
      () => sites().map(keyOf).join('\n'),
      async () => {
        const queue = sites()
          .filter((site) => requested.get(site.uri) !== site.url)
          .map((site) => ({ moved: requested.has(site.uri), site }))
        for (const { site } of queue) requested.set(site.uri, site.url)
        async function work() {
          for (let next = queue.shift(); next; next = queue.shift()) {
            if (next.moved || !latest.has(keyOf(next.site))) await load(next.site, next.moved)
          }
        }
        await Promise.all(Array.from({ length: PARALLEL_CHECKS }, work))
      },
      { immediate: true },
    )
  })

  return { check, checking, statusOf: (site: Member) => statuses.value[keyOf(site)] }
}
