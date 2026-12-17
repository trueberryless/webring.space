import type { Page } from '@playwright/test'
import type { RingSummary, RingView } from '../../shared/webring/ring'

export const RING: RingView = {
  uri: 'at://did:plc:owner/space.webring.ring/3cozy',
  cid: 'cid-ring',
  did: 'did:plc:owner',
  rkey: '3cozy',
  handle: 'owner.test',
  name: 'Cozy personal sites',
  description: 'Small hand-made websites.',
  joinPolicy: 'open',
  createdAt: '2026-12-01T00:00:00.000Z',
  members: [
    {
      uri: 'at://did:plc:alice/space.webring.site/a',
      cid: 'cid-a',
      did: 'did:plc:alice',
      handle: 'alice.test',
      url: 'https://alice.test/',
      title: 'Alice’s garden',
      description: 'Notes and photos.',
      joinedAt: '2026-12-02T00:00:00.000Z',
    },
    {
      uri: 'at://did:plc:bob/space.webring.site/b',
      cid: 'cid-b',
      did: 'did:plc:bob',
      url: 'https://bob.test/blog',
      title: 'Bob writes',
      joinedAt: '2026-12-03T00:00:00.000Z',
    },
  ],
  pending: [],
  blocked: [],
}

const SUMMARY: RingSummary = {
  uri: RING.uri,
  did: RING.did,
  rkey: RING.rkey,
  handle: RING.handle,
  name: RING.name,
  description: RING.description,
  joinPolicy: RING.joinPolicy,
  createdAt: RING.createdAt,
  memberCount: RING.members.length,
}

export async function serveAppview(page: Page, rings: RingSummary[] = [SUMMARY]): Promise<void> {
  await page.route('**/api/rings', (route) => route.fulfill({ json: { rings } }))
  await page.route('**/api/rings/*/*', (route) => route.fulfill({ json: RING }))
}
