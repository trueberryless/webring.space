import type { PrivateRecord, PrivateRef } from '../../shared/webring/private'
import { groupSpaceUri } from '../../shared/webring/group'
import { mapLimit } from './map-limit'

const PAGE_LIMIT = 100
const REPO_CONCURRENCY = 32
const REPO_TIMEOUT_MS = 5000
const TIMEOUT_MS = 8000
const SITE = 'space.webring.site'
const SPACE_TYPE = 'space.webring.group'
const GONE_ERRORS = new Set(['SpaceDeleted', 'SpaceNotFound'])

export function createGroupSource(): GroupSource {
  return {
    async read(ref) {
      const [{ SpaceReader }, { l }, { safeFetchWrap }] = await Promise.all([
        import('@atproto/lex-space'),
        import('@atproto/lex-schema'),
        import('@atproto-labs/fetch-node'),
      ])
      const signal = AbortSignal.timeout(TIMEOUT_MS)
      const reader = SpaceReader.openSpace({ main: l.space('tid', SPACE_TYPE, []) }, groupSpaceUri(ref) as never, {
        fetch: safeFetchWrap({ timeout: TIMEOUT_MS }),
      })

      async function readRepo(repo: string): Promise<PrivateRecord[]> {
        const sites: PrivateRecord[] = []
        const repoSignal = AbortSignal.any([signal, AbortSignal.timeout(REPO_TIMEOUT_MS)])
        let cursor: string | undefined
        do {
          const { body } = await reader.listRecords({
            collection: SITE as never,
            cursor,
            limit: PAGE_LIMIT,
            repo: repo as never,
            signal: repoSignal,
          })
          for (const { rkey, value } of body.records) if (value) sites.push({ repo, rkey, value })
          cursor = body.records.length ? body.cursor : undefined
        } while (cursor)
        return sites
      }

      const repos = new Set<string>()
      try {
        for await (const writer of reader.writers({ signal })) {
          if (writer.$type === 'com.atproto.space.defs#repoRemoved') repos.delete(writer.repo)
          else repos.add(writer.repo)
        }
      } catch (error) {
        if (GONE_ERRORS.has(String((error as { error?: unknown }).error))) return []
        throw error
      }
      const sites = await mapLimit([...repos], (repo) => readRepo(repo).catch(() => null), REPO_CONCURRENCY)
      if (sites.every((site) => site === null)) signal.throwIfAborted()
      return sites.flatMap((site) => site ?? [])
    },
  }
}

export interface GroupSource {
  read: (ref: PrivateRef) => Promise<PrivateRecord[]>
}
