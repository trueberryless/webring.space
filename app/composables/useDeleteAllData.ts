import { groupBackend } from '~/utils/group-rings'
import { privateBackend } from '~/utils/private-rings'
import { ringUri } from '~~/shared/webring/ring'

export const DATA_DELETED_KEY = 'webring-data-deleted'

const DELETE_ORDER = ['site', 'accept', 'block', 'ring'] as const
const DEVICE_KEYS = ['webring-accent', 'webring-last-did', 'webring-install-dismissed', TRANSLATION_NOTICE_KEY]

type RepoCollection = (typeof DELETE_ORDER)[number]

export function useDeleteAllData() {
  const running = useState('webring-delete-all-running', () => false)
  const done = useState('webring-delete-all-done', () => 0)
  const total = useState('webring-delete-all-total', () => 0)

  async function listRkeys(name: RepoCollection): Promise<string[]> {
    const client = requireAirspace()[name] as { list: () => Promise<{ rkey: string }[]> }
    const records = await client.list()
    return records.map((r) => r.rkey)
  }

  async function deleteVault() {
    const vault = requireAirspace().vault
    if (!(await vault.supported().catch(() => false))) return
    if (!(await vault.manage.exists().catch(() => false))) return
    await retryOnRateLimit(() => vault.manage.delete())
  }

  async function deletePrivateRings() {
    const backend = privateBackend()
    const did = useAuthUser().value?.did
    if (!backend || !did) return
    for (const ref of await backend.discover().catch(() => [])) {
      await retryOnRateLimit(() => (ref.authority === did ? backend.destroy(ref) : backend.leave(ref)))
    }
  }

  async function deleteGroupSites() {
    const backend = groupBackend()
    if (!backend) return
    for (const ref of await backend.discover().catch(() => [])) {
      await retryOnRateLimit(() => backend.leave(ref))
    }
  }

  async function deleteAll(): Promise<void> {
    if (running.value) return
    const airspace = requireAirspace()
    const did = useAuthUser().value?.did
    running.value = true
    done.value = 0
    total.value = 0
    try {
      const plan: { name: RepoCollection; rkeys: string[] }[] = []
      for (const name of DELETE_ORDER) {
        const rkeys = await listRkeys(name)
        if (rkeys.length) plan.push({ name, rkeys })
      }
      total.value = plan.reduce((n, p) => n + p.rkeys.length, 1)

      await deleteVault()
      done.value += 1
      await deletePrivateRings()
      await deleteGroupSites()

      for (const { name, rkeys } of plan) {
        for (const chunk of chunks(rkeys)) {
          await retryOnRateLimit(() =>
            airspace.batch((b) => {
              for (const rkey of chunk) b[name].delete(rkey)
            }),
          )
          if (name === 'ring' && did) rememberDeletedRings(chunk.map((rkey) => ringUri(did, rkey)))
          done.value += chunk.length
        }
      }

      try {
        for (const key of DEVICE_KEYS) localStorage.removeItem(key)
        sessionStorage.setItem(DATA_DELETED_KEY, '1')
      } catch {}
      await signOut()
    } finally {
      running.value = false
    }
  }

  return { running, done, total, deleteAll }
}
