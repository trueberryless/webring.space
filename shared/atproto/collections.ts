import { defineCollections, defineSpace, scopesFor } from 'airspace'
import { lexicons } from './lexicons'

const BLOB_SCOPE_RE = /^blob(:|(?=\?))/

export const collections = defineCollections(lexicons)

const vault = defineSpace(lexicons.vault, {
  collections: { preferences: collections.preferences },
})

const { preferences: _preferences, ...repoCollections } = collections

export const spaces = { vault }

export const PRIVATE_SPACE_TYPE = lexicons.private.nsid

const PRIVATE_COLLECTIONS = [collections.ring.nsid, collections.site.nsid].map((nsid) => `collection=${nsid}`).join('&')

export const privateScopes = [
  `space:${PRIVATE_SPACE_TYPE}?manage=create&manage=update&manage=delete&${PRIVATE_COLLECTIONS}`,
  `space:${PRIVATE_SPACE_TYPE}?authority=*&${PRIVATE_COLLECTIONS}`,
]

export const scopes = [
  ...scopesFor({ collections: repoCollections, spaces, manage: ['create', 'update', 'delete'] }).map((scope) =>
    withSpaceCollections(scope, lexicons.vault.nsid, [collections.preferences.nsid]),
  ),
  ...privateScopes,
]

export const baseScopes = scopesFor({ collections: repoCollections })

export function hasPrivateScopes(granted: string | null | undefined): boolean {
  if (!granted) return false
  const prefix = `space:${PRIVATE_SPACE_TYPE}?`
  const manages = new Set<string>()
  const authorities = new Set<string>()
  const writable = new Set<string>()
  for (const scope of granted.split(/\s+/)) {
    if (!scope.startsWith(prefix)) continue
    const params = new URLSearchParams(scope.slice(prefix.length))
    const values = (key: string) =>
      params
        .getAll(key)
        .flatMap((value) => value.split(','))
        .filter(Boolean)
    for (const value of values('manage')) manages.add(value)
    if (!values('authority').includes('*')) continue
    authorities.add('*')
    for (const value of values('collection')) writable.add(value)
  }
  const writesSites = writable.has('*') || writable.has(collections.site.nsid)
  return ['create', 'update', 'delete'].every((m) => manages.has(m)) && authorities.has('*') && writesSites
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
