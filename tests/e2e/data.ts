import { readFileSync } from 'node:fs'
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
  emblem: { name: 'sprite:cat', color: 'violet' },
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
      links: 'found',
    },
    {
      uri: 'at://did:plc:bob/space.webring.site/b',
      cid: 'cid-b',
      did: 'did:plc:bob',
      url: 'https://bob.test/blog',
      title: 'Bob writes',
      joinedAt: '2026-12-03T00:00:00.000Z',
      links: 'missing',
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
  emblem: RING.emblem,
  joinPolicy: RING.joinPolicy,
  createdAt: RING.createdAt,
  memberCount: RING.members.length,
}

export const PICTURE_RING: RingSummary = {
  uri: 'at://did:plc:owner/space.webring.ring/3snap',
  did: RING.did,
  rkey: '3snap',
  handle: RING.handle,
  name: 'Snapshots',
  description: 'Photo blogs.',
  icon: { cid: 'bafkreibme22gw2h7y2h7tg2fhqotaqjucnbc24deqo72b6mkl2egezxhvy', mimeType: 'image/png', size: 100 },
  joinPolicy: 'open',
  createdAt: RING.createdAt,
  memberCount: 0,
}

const PICTURE = readFileSync('public/pwa-192x192.png')

export async function serveAppview(page: Page, rings: RingSummary[] = [SUMMARY]): Promise<void> {
  await page.route('**/api/rings', (route) => route.fulfill({ json: { rings } }))
  await page.route('**/api/rings/*/*', (route) => route.fulfill({ json: RING }))
  await page.route('**/icon/**', (route) => route.fulfill({ body: PICTURE, contentType: 'image/png' }))
}
