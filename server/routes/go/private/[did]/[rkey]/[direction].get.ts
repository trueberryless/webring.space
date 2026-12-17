import { defineEventHandler, getQuery, getRequestHeader, getRouterParam, redirect, setResponseHeaders } from 'nitro/h3'
import type { Direction } from '../../../../../../shared/webring/ring'
import { neighbour } from '../../../../../../shared/webring/ring'
import { didParam, privateRings, rkeyParam } from '../../../../../utils/appview'

const DIRECTIONS: readonly Direction[] = ['next', 'prev', 'random']

export default defineEventHandler(async (event) => {
  const did = didParam(event)
  const skey = rkeyParam(event)
  const direction = DIRECTIONS.find((d) => d === getRouterParam(event, 'direction'))
  const page = `/private/${did}/${skey}`
  setResponseHeaders(event, { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' })
  if (!direction) return redirect(page, 302)

  const ring = await privateRings.ring({ authority: did, skey }).catch(() => null)
  const query = getQuery(event).from
  const from = (typeof query === 'string' && query) || getRequestHeader(event, 'referer') || undefined
  const target = ring ? neighbour(ring.members, from, direction) : null
  return redirect(target?.url ?? page, 302)
})
