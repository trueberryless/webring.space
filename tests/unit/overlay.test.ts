import { describe, expect, it } from 'vitest'
import { applyOverlay, emptyOverlay } from '~/utils/overlay'
import type { Member, RingView } from '~~/shared/webring/ring'

function member(did: string, joinedAt: string): Member {
  return { uri: `at://${did}/space.webring.site/s`, cid: 'c', did, url: `https://${did}.test`, title: did, joinedAt }
}

function view(overrides: Partial<RingView> = {}): RingView {
  return {
    uri: 'at://owner/space.webring.ring/r',
    cid: 'c',
    did: 'owner',
    rkey: 'r',
    name: 'Ring',
    joinPolicy: 'approval',
    createdAt: '2026',
    members: [member('a', '1')],
    pending: [member('b', '2')],
    blocked: ['z'],
    ...overrides,
  }
}

describe('applyOverlay', () => {
  it('changes nothing without local changes', () => {
    expect(applyOverlay(view(), emptyOverlay())).toEqual(view())
  })

  it('shows a fresh join as pending in an approval ring and listed in an open ring', () => {
    const overlay = { ...emptyOverlay(), added: [member('c', '3')] }
    expect(applyOverlay(view(), overlay).pending.map((m) => m.did)).toEqual(['b', 'c'])
    expect(applyOverlay(view({ joinPolicy: 'open' }), overlay).members.map((m) => m.did)).toEqual(['a', 'b', 'c'])
  })

  it('does not show the join of a blocked account until it is unblocked', () => {
    const overlay = { ...emptyOverlay(), added: [member('z', '3')] }
    const blocked = applyOverlay(view({ joinPolicy: 'group' }), overlay)
    expect(blocked.members.map((m) => m.did)).not.toContain('z')
    expect(blocked.pending.map((m) => m.did)).not.toContain('z')
    const unblocked = applyOverlay(view({ joinPolicy: 'group' }), { ...overlay, unblocked: ['z'] })
    expect(unblocked.members.map((m) => m.did)).toContain('z')
  })

  it('does not show a join twice once the server knows it', () => {
    const overlay = { ...emptyOverlay(), added: [member('b', '2')] }
    expect(applyOverlay(view(), overlay).pending).toHaveLength(1)
  })

  it('moves accepted sites into the ring and drops removed and departed ones', () => {
    const accepted = applyOverlay(view(), { ...emptyOverlay(), accepted: [member('b', '2').uri] })
    expect(accepted.members.map((m) => m.did)).toEqual(['a', 'b'])
    const removed = applyOverlay(view(), { ...emptyOverlay(), removed: ['a'], left: [member('b', '2').uri] })
    expect(removed.members).toEqual([])
    expect(removed.pending).toEqual([])
    expect(removed.blocked).toEqual(['a', 'z'])
  })

  it('applies edits to sites, the ring and unblocks', () => {
    const result = applyOverlay(view(), {
      ...emptyOverlay(),
      edited: { [member('a', '1').uri]: { url: 'https://new.test', title: 'New' } },
      ring: { name: 'Renamed', joinPolicy: 'approval' },
      unblocked: ['z'],
    })
    expect(result.members[0]).toMatchObject({ url: 'https://new.test', title: 'New' })
    expect(result.name).toBe('Renamed')
    expect(result.blocked).toEqual([])
  })

  it('lists the owner without approval', () => {
    const result = applyOverlay(view(), { ...emptyOverlay(), added: [member('owner', '0')] })
    expect(result.members.map((m) => m.did)).toEqual(['owner', 'a'])
  })
})
