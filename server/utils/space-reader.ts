import type { PrivateRecord } from '../../shared/webring/private'
import { spaceUri } from '../../shared/webring/ring'
import type { Network } from './network'
import type { PrivateSource } from './private'

const PAGE_LIMIT = 100
const RING = 'space.webring.ring'
const SITE = 'space.webring.site'
const SPACE_TYPE = 'space.webring.private'
const TIMEOUT_MS = 8000

export interface AppviewAccount {
  identifier: string
  password: string
}

export function createSpaceSource(network: Network, account: AppviewAccount): PrivateSource | null {
  if (!account.identifier || !account.password) return null
  let agent: Promise<unknown> | null = null

  async function login() {
    const [{ passwordSession }, { Client }] = await Promise.all([import('airspace'), import('@atproto/lex-client')])
    const identity = await network.resolveIdentity(account.identifier)
    if (!identity) throw new Error(`Could not resolve the appview account ${account.identifier}.`)
    const session = await passwordSession({
      service: identity.pds,
      identifier: identity.did,
      password: account.password,
    })
    return new Client(session as never).agent
  }

  function signIn() {
    agent ??= login().catch((err) => {
      agent = null
      throw err
    })
    return agent
  }

  return {
    async read(ref) {
      const [{ SpaceReader, delegationTokenProviderFor }, { l }, { safeFetchWrap }] = await Promise.all([
        import('@atproto/lex-space'),
        import('@atproto/lex-schema'),
        import('@atproto-labs/fetch-node'),
      ])
      const schema = { main: l.space('tid', SPACE_TYPE, []) }
      const reader = SpaceReader.openSpace(schema, spaceUri(ref.authority, ref.skey) as never, {
        delegationTokenProvider: delegationTokenProviderFor((await signIn()) as never),
        fetch: safeFetchWrap({ timeout: TIMEOUT_MS }),
      })
      const { body } = await reader.getRecord(RING as never, ref.skey, { repo: ref.authority as never })
      const repos = new Set<string>([ref.authority])
      for await (const writer of reader.writers()) {
        if (writer.$type === 'com.atproto.space.defs#repoRemoved') repos.delete(writer.repo)
        else repos.add(writer.repo)
      }
      const sites: PrivateRecord[] = []
      for (const repo of repos) {
        let cursor: string | undefined
        do {
          const page = await reader.listRecords({
            repo: repo as never,
            collection: SITE as never,
            limit: PAGE_LIMIT,
            cursor,
          })
          for (const record of page.body.records) {
            if (record.value) sites.push({ repo, rkey: record.rkey, value: record.value })
          }
          cursor = page.body.records.length ? page.body.cursor : undefined
        } while (cursor)
      }
      return { ring: body.value, sites }
    },
  }
}
