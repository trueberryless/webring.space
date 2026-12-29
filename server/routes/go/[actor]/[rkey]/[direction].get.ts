import { defineEventHandler, getQuery, getRequestHeader, getRouterParam, redirect, setResponseHeaders } from 'nitro/h3'
import type { Direction } from '../../../../../shared/webring/ring'
import { actorParam, rkeyParam, rotation } from '../../../../utils/appview'

const DIRECTIONS: readonly Direction[] = ['next', 'prev', 'random']

export default defineEventHandler(async (event) => {
  const actor = actorParam(event)
  const rkey = rkeyParam(event)
  const direction = DIRECTIONS.find((d) => d === getRouterParam(event, 'direction'))
  const page = `/ring/${encodeURIComponent(actor)}/${encodeURIComponent(rkey)}`
  setResponseHeaders(event, { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' })
  if (!direction) return redirect(page, 302)

  const query = getQuery(event).from
  const from = (typeof query === 'string' && query) || getRequestHeader(event, 'referer') || undefined
  const hop = await rotation.hop(actor, rkey, from, direction).catch(() => null)
  if (hop) event.waitUntil(hop.refresh())
  return redirect(hop?.url ?? page, 302)
})
