import type { AccountAgent, Agent } from '@atproto/lex-client'
import type { PrivateBackend } from '~/utils/private-rings'
import type { PrivateRecord, PrivateRef } from '~~/shared/webring/private'
import { parsePrivateUri } from '~~/shared/webring/private'
import { PRIVATE_SPACE_TYPE } from '~~/shared/atproto/collections'
import { spaceUri } from '~~/shared/webring/ring'

const PAGE_LIMIT = 100
const RING = 'space.webring.ring'
const SITE = 'space.webring.site'

type LexSpace = typeof import('@atproto/lex-space')
type SpaceClient = InstanceType<LexSpace['SpaceClient']>

export async function createPrivateBackend(session: Agent): Promise<PrivateBackend> {
  const [{ Client }, lexSpace, { l }] = await Promise.all([
    import('@atproto/lex-client'),
    import('@atproto/lex-space'),
    import('@atproto/lex-schema'),
  ])
  const { MemberspacePolicyManager, SpaceClient, SpaceManager, listSpaces, memberspace } = lexSpace
  const client = new Client(session)
  const agent = client.agent as AccountAgent
  const schema = { main: l.space('tid', PRIVATE_SPACE_TYPE, []) }
  const opened = new Map<string, SpaceClient>()

  function open(ref: PrivateRef): SpaceClient {
    const uri = spaceUri(ref.authority, ref.skey)
    let space = opened.get(uri)
    if (!space) {
      space = SpaceClient.openSpace(schema, uri as never, { agent })
      opened.set(uri, space)
    }
    return space
  }

  function manager(ref: PrivateRef) {
    return SpaceManager.open(agent, spaceUri(ref.authority, ref.skey) as never, {
      policies: [MemberspacePolicyManager],
    })
  }

  async function readRepo(space: SpaceClient, repo: string): Promise<PrivateRecord[]> {
    const out: PrivateRecord[] = []
    let cursor: string | undefined
    do {
      const { body } = await space.listRecords({
        repo: repo as never,
        collection: SITE as never,
        limit: PAGE_LIMIT,
        cursor,
      })
      for (const record of body.records) {
        if (record.value) out.push({ repo, rkey: record.rkey, value: record.value })
      }
      cursor = body.records.length ? body.cursor : undefined
    } while (cursor)
    return out
  }

  return {
    async create(ref, ring, readers) {
      const space = await SpaceClient.createSpace(agent, schema, {
        policy: memberspace.policy.$build({}),
        skey: ref.skey as never,
      })
      opened.set(spaceUri(ref.authority, ref.skey), space)
      if (readers.length) {
        const policy = await manager(ref)
        await policy.putMembers(readers.map((did) => ({ did: did as never, read: true, write: false })))
      }
      await space.putRecord({ ...(ring as object), $type: RING } as never, ref.skey)
    },
    async deleteSite(ref, rkey) {
      await open(ref).deleteRecord(SITE as never, rkey)
    },
    async destroy(ref) {
      await new SpaceManager(agent, spaceUri(ref.authority, ref.skey) as never).deleteSpace()
      opened.delete(spaceUri(ref.authority, ref.skey))
    },
    async discover() {
      const refs: PrivateRef[] = []
      let cursor: string | undefined
      do {
        const page = await listSpaces(client, { spaceType: PRIVATE_SPACE_TYPE as never, cursor })
        for (const view of page.spaces) {
          const ref = parsePrivateUri(view.space)
          if (ref) refs.push(ref)
        }
        cursor = page.spaces.length ? page.cursor : undefined
      } while (cursor)
      return refs
    },
    async invite(ref, did) {
      const policy = await manager(ref)
      await policy.putMembers([{ did: did as never, read: true, write: true }])
    },
    async leave(ref) {
      await open(ref).clearRecords()
      opened.delete(spaceUri(ref.authority, ref.skey))
    },
    async members(ref) {
      const policy = await manager(ref)
      const out = []
      for await (const member of policy.members()) {
        out.push({ did: member.did, read: member.read !== false, write: member.write !== false })
      }
      return out
    },
    async putRing(ref, ring) {
      await open(ref).putRecord({ ...(ring as object), $type: RING } as never, ref.skey)
    },
    async putSite(ref, rkey, site) {
      await open(ref).putRecord({ ...(site as object), $type: SITE } as never, rkey)
    },
    async read(ref) {
      const space = open(ref)
      const { body } = await space.getRecord(RING as never, ref.skey, { repo: ref.authority as never })
      const repos = new Set<string>([ref.authority])
      if (client.did) repos.add(client.did)
      for await (const writer of space.writers()) {
        if (writer.$type === 'com.atproto.space.defs#repoRemoved') repos.delete(writer.repo)
        else repos.add(writer.repo)
      }
      const sites = await Promise.all([...repos].map((repo) => readRepo(space, repo).catch(() => [])))
      return { ring: body.value, sites: sites.flat() }
    },
    async remove(ref, did) {
      const policy = await manager(ref)
      await policy.removeMembers([did as never])
    },
  }
}
