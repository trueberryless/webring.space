import type { ClientMetadataOptions } from 'airspace/oauth/metadata'
import { baseScopes, groupAccountScopes, groupScopes, privateScopes, scopes } from './collections'

const OAUTH_METADATA_PATH = '/oauth-client-metadata.json'
const OAUTH_REDIRECT_PATH = '/'
const OAUTH_CLIENT_NAME = 'webring.space'

export function clientMetadataOptions(baseUrl: string): ClientMetadataOptions {
  return {
    baseUrl,
    redirectPath: OAUTH_REDIRECT_PATH,
    name: OAUTH_CLIENT_NAME,
    scopes: [...new Set([...scopes, ...groupAccountScopes])],
    metadataPath: OAUTH_METADATA_PATH,
  }
}

const withoutGroups = scopes.filter((scope) => !groupScopes.includes(scope))

export const FALLBACK_SCOPES = [
  withoutGroups,
  withoutGroups.filter((scope) => !privateScopes.includes(scope)),
  baseScopes,
]
