import type { AccountAgent, Agent } from '@atproto/lex-client'
import type { GroupAccount, GroupBackend } from '~/utils/group-rings'
import { GROUP_SPACE_TYPE } from '~~/shared/atproto/collections'
import { groupSpaceUri, parseGroupSpaceUri } from '~~/shared/webring/group'
import type { PrivateRef } from '~~/shared/webring/private'

const CONFIRMATION = 'org.atgrp.confirmation'
const MEMBERS_SPACE = 'org.atgrp.members'
const SITE = 'space.webring.site'
const ROLES = ['admin', 'member']

export async function createGroupBackend(session: GroupSession): Promise<GroupBackend> {
  const { agent, client, l, lexSpace } = await load(session)
  const { SpaceClient, listSpaces } = lexSpace
  const ringSpace = { main: l.space('tid', GROUP_SPACE_TYPE, []) }
  const membersSpace = { main: l.space('literal:self', MEMBERS_SPACE, []) }

  function open(ref: PrivateRef) {
    return SpaceClient.openSpace(ringSpace, groupSpaceUri(ref) as never, { agent })
  }

  async function confirm(group: string) {
    const space = SpaceClient.openSpace(membersSpace, `at:space/${group}/${MEMBERS_SPACE}/self` as never, { agent })
    await space.createRecord({ $type: CONFIRMATION, createdAt: new Date().toISOString() } as never, 'self')
  }

  return {
    async deleteSite(ref, rkey) {
      await open(ref).deleteRecord(SITE as never, rkey)
    },
    async discover() {
      const refs: PrivateRef[] = []
      let cursor: string | undefined
      do {
        const page = await client.call(listSpaces, { cursor, spaceType: GROUP_SPACE_TYPE as never })
        for (const view of page.spaces) {
          const ref = parseGroupSpaceUri(view.space)
          if (ref) refs.push(ref)
        }
        cursor = page.spaces.length ? page.cursor : undefined
      } while (cursor)
      return refs
    },
    async join(group, host) {
      const response = await session.fetchHandler('/xrpc/org.atgrp.requestJoin', {
        body: JSON.stringify({ group }),
        headers: { 'atproto-proxy': `${host}#atgrp`, 'content-type': 'application/json' },
        method: 'POST',
      })
      const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string; status?: string }
      if (!response.ok) {
        throw Object.assign(new Error(body.message ?? `The group answered with ${response.status}.`), {
          error: body.error,
        })
      }
      if (body.status !== 'admitted') return 'pending'
      await confirm(group).catch((error) => console.warn('[webring] could not confirm the group membership', error))
      return 'admitted'
    },
    async leave(ref) {
      await open(ref).clearRecords()
    },
    async putSite(ref, rkey, site) {
      await open(ref).putRecord({ ...(site as object), $type: SITE } as never, rkey)
    },
  }
}

export async function createGroupSpaces(session: Agent): Promise<Pick<GroupAccount, 'createSpace' | 'deleteSpace'>> {
  const { agent, l, lexSpace } = await load(session)
  const { SpaceClient, SpaceManager } = lexSpace

  return {
    async createSpace(skey) {
      await SpaceClient.createSpace(
        agent,
        { main: l.space('tid', GROUP_SPACE_TYPE, []) },
        {
          policy: {
            $type: 'org.atgrp.policy',
            grants: ROLES.map((role) => ({ read: true, role, write: true })),
            publicRead: true,
          } as never,
          skey: skey as never,
        },
      )
    },
    async deleteSpace(skey) {
      const uri = groupSpaceUri({ authority: agent.did, skey })
      await new SpaceManager(agent, uri as never).deleteSpace()
    },
  }
}

async function load(session: Agent) {
  const [{ Client }, lexSpace, { l }] = await Promise.all([
    import('@atproto/lex-client'),
    import('@atproto/lex-space'),
    import('@atproto/lex-schema'),
  ])
  const client = new Client(session)
  return { agent: client.agent as AccountAgent, client, l, lexSpace }
}

type GroupSession = Agent & { fetchHandler: (path: string, init?: RequestInit) => Promise<Response> }
