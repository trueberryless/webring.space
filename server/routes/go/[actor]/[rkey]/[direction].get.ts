import { defineEventHandler, getQuery, getRequestHeader, getRouterParam, redirect, setResponseHeaders } from 'nitro/h3'
import type { Direction } from '../../../../../shared/webring/ring'
import { neighbour } from '../../../../../shared/webring/ring'
import { actorParam, appview, rkeyParam } from '../../../../utils/appview'

const DIRECTIONS: readonly Direction[] = ['next', 'prev', 'random']

export default defineEventHandler(async (event) => {
  const actor = actorParam(event)
  const rkey = rkeyParam(event)
  const direction = DIRECTIONS.find((d) => d === getRouterParam(event, 'direction'))
  const page = `/ring/${encodeURIComponent(actor)}/${encodeURIComponent(rkey)}`
  setResponseHeaders(event, { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' })
  if (!direction) return redirect(page, 302)

  const ring = await appview.ring(actor, rkey).catch(() => null)
  const query = getQuery(event).from
  const from = (typeof query === 'string' && query) || getRequestHeader(event, 'referer') || undefined
  const target = ring ? neighbour(ring.members, from, direction) : null
  return redirect(target?.url ?? page, 302)
})
