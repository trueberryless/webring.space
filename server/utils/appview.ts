import type { H3Event } from 'nitro/h3'
import { HTTPError, getQuery, getRequestHeader, getRouterParam, setResponseHeaders } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { createGroupSource } from './group-space'
import { parseHidden } from './hidden'
import { createNetwork } from './network'
import { createPrivateRings } from './private'
import { createRateLimit } from './rate-limit'
import { createRingStore } from './ring-store'
import { createRings } from './rings'
import { createRotation } from './rotation'
import { createSpaceSource } from './space-reader'

const FRESH_PER_MINUTE = 30

const allowFresh = createRateLimit(FRESH_PER_MINUTE, 60 * 1000)
const network = createNetwork()
const config = useRuntimeConfig()

const hidden = parseHidden(String(config.hidden ?? ''))

export const appview = createRings(network, hidden, createGroupSource())

export const rotation = createRotation(appview, createRingStore(String(config.deployContext ?? '')), hidden)

export const privateRings = createPrivateRings(
  createSpaceSource(network, {
    identifier: String(config.appviewIdentifier ?? ''),
    password: String(config.appviewPassword ?? ''),
  }),
)

const ACTOR_RE = /^(did:[a-z]+:[a-zA-Z0-9._:%-]+|([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*)$/i
const RKEY_RE = /^[a-zA-Z0-9._:~-]{1,512}$/
const SITE_URI_RE =
  /^at:(?:\/\/|space\/did:[a-z]+:[a-zA-Z0-9._:%-]+\/space\.webring\.group\/[a-zA-Z0-9._:~-]{1,512}\/)did:[a-z]+:[a-zA-Z0-9._:%-]+\/space\.webring\.site\/[a-zA-Z0-9._:~-]{1,512}$/
const DID_RE = /^did:[a-z]+:[a-zA-Z0-9._:%-]+$/

export function actorParam(event: H3Event): string {
  const actor = decodeURIComponent(getRouterParam(event, 'actor') ?? '').replace(/^@/, '')
  if (!ACTOR_RE.test(actor)) throw new HTTPError({ status: 400, message: 'That is not a handle or DID.' })
  return actor
}

export function didParam(event: H3Event): string {
  const did = decodeURIComponent(getRouterParam(event, 'did') ?? '')
  if (!DID_RE.test(did)) throw new HTTPError({ status: 400, message: 'That is not a DID.' })
  return did
}

export function rkeyParam(event: H3Event): string {
  const rkey = getRouterParam(event, 'rkey') ?? ''
  if (!RKEY_RE.test(rkey)) throw new HTTPError({ status: 400, message: 'That is not a record key.' })
  return rkey
}

export function siteQuery(event: H3Event): string {
  const { site } = getQuery(event)
  if (typeof site !== 'string' || !SITE_URI_RE.test(site)) {
    throw new HTTPError({ status: 400, message: 'That is not the address of a site record.' })
  }
  return site
}

function asksForFresh(event: H3Event): boolean {
  return getQuery(event).fresh !== undefined
}

export function wantsFresh(event: H3Event): boolean {
  return asksForFresh(event) && allowFresh(getRequestHeader(event, 'x-nf-client-connection-ip') ?? '')
}

export function cacheFor(event: H3Event, seconds: number, staleSeconds = 600): void {
  setResponseHeaders(
    event,
    asksForFresh(event)
      ? { 'cache-control': 'no-store' }
      : {
          'cache-control': 'public, max-age=0, must-revalidate',
          'netlify-cdn-cache-control': `public, durable, s-maxage=${seconds}, stale-while-revalidate=${staleSeconds}`,
        },
  )
}
