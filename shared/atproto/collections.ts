import { defineCollections, defineSpace, scopesFor } from 'airspace'
import { lexicons } from './lexicons'

const BLOB_SCOPE_RE = /^blob(:|(?=\?))/
const REQUEST_JOIN_SCOPE_RE = /(^|\s)rpc[:?]\S*org\.atgrp\.requestJoin/

export const collections = defineCollections(lexicons)

const vault = defineSpace(lexicons.vault, {
  collections: { preferences: collections.preferences },
})

const { preferences: _preferences, ...repoCollections } = collections

export const spaces = { vault }

export const PRIVATE_SPACE_TYPE = lexicons.private.nsid

export const GROUP_SPACE_TYPE = lexicons.group.nsid

const PRIVATE_COLLECTIONS = [collections.ring.nsid, collections.site.nsid].map((nsid) => `collection=${nsid}`).join('&')

export const privateScopes = [
  `space:${PRIVATE_SPACE_TYPE}?manage=create&manage=update&manage=delete&${PRIVATE_COLLECTIONS}`,
  `space:${PRIVATE_SPACE_TYPE}?authority=*&${PRIVATE_COLLECTIONS}`,
]

export const groupScopes = [
  `space:${GROUP_SPACE_TYPE}?authority=*&collection=${collections.site.nsid}`,
  'space:org.atgrp.members?authority=*&collection=org.atgrp.confirmation&action=create',
  'rpc:org.atgrp.requestJoin?aud=*',
]

export const groupAccountScopes = [
  ...scopesFor({ collections: { block: collections.block, ring: collections.ring } }),
  `space:${GROUP_SPACE_TYPE}?manage=create&manage=update&manage=delete&collection=${collections.site.nsid}`,
]

export const scopes = [
  ...scopesFor({ collections: repoCollections, spaces, manage: ['create', 'update', 'delete'] }).map((scope) =>
    withSpaceCollections(scope, lexicons.vault.nsid, [collections.preferences.nsid]),
  ),
  ...privateScopes,
  ...groupScopes,
]

export const baseScopes = scopesFor({ collections: repoCollections })

export function hasPrivateScopes(granted: string | null | undefined): boolean {
  const { manages, writesSites } = spaceGrants(granted, PRIVATE_SPACE_TYPE)
  return ['create', 'update', 'delete'].every((m) => manages.has(m)) && writesSites
}

export function hasGroupScopes(granted: string | null | undefined): boolean {
  return spaceGrants(granted, GROUP_SPACE_TYPE).writesSites && REQUEST_JOIN_SCOPE_RE.test(granted ?? '')
}

export function hasBlobScopes(granted: string | null | undefined, types: readonly string[]): boolean {
  if (!granted) return false
  const patterns = granted
    .split(/\s+/)
    .filter((scope) => BLOB_SCOPE_RE.test(scope))
    .flatMap((scope) => {
      const [base = '', query = ''] = scope.replace(BLOB_SCOPE_RE, '').split('?')
      return [base, ...new URLSearchParams(query).getAll('accept')].flatMap((value) => value.split(','))
    })
    .filter(Boolean)
  return types.every((type) =>
    patterns.some((pattern) => pattern === type || pattern === '*/*' || pattern === `${type.split('/')[0]}/*`),
  )
}

function withSpaceCollections(scope: string, spaceType: string, nsids: string[]): string {
  if (!scope.startsWith(`space:${spaceType}`) || scope.includes('collection=')) return scope
  const query = nsids.map((nsid) => `collection=${nsid}`).join('&')
  return `${scope}${scope.includes('?') ? '&' : '?'}${query}`
}

function spaceGrants(granted: string | null | undefined, spaceType: string) {
  const prefix = `space:${spaceType}?`
  const manages = new Set<string>()
  const writable = new Set<string>()
  for (const scope of (granted ?? '').split(/\s+/)) {
    if (!scope.startsWith(prefix)) continue
    const params = new URLSearchParams(scope.slice(prefix.length))
    const values = (key: string) =>
      params
        .getAll(key)
        .flatMap((value) => value.split(','))
        .filter(Boolean)
    for (const value of values('manage')) manages.add(value)
    if (!values('authority').includes('*')) continue
    for (const value of values('collection')) writable.add(value)
  }
  return { manages, writesSites: writable.has('*') || writable.has(collections.site.nsid) }
}
