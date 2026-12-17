import { HTTPError, defineEventHandler } from 'nitro/h3'
import { actorParam, appview, cacheFor, rkeyParam, wantsFresh } from '../../../utils/appview'

export default defineEventHandler(async (event) => {
  const ring = await appview.ring(actorParam(event), rkeyParam(event), wantsFresh(event))
  if (!ring) throw new HTTPError({ status: 404, message: 'This webring does not exist.' })
  cacheFor(event, 60)
  return ring
})
