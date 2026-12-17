import { defineCollections, defineSpace, scopesFor } from 'airspace'
import { lexicons } from './lexicons'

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

function withSpaceCollections(scope: string, spaceType: string, nsids: string[]): string {
  if (!scope.startsWith(`space:${spaceType}`) || scope.includes('collection=')) return scope
  const query = nsids.map((nsid) => `collection=${nsid}`).join('&')
  return `${scope}${scope.includes('?') ? '&' : '?'}${query}`
}
