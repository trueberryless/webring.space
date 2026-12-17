import { HTTPError, defineEventHandler } from 'nitro/h3'
import { actorParam, appview, cacheFor, wantsFresh } from '../../utils/appview'

export default defineEventHandler(async (event) => {
  const actor = await appview.actor(actorParam(event), wantsFresh(event))
  if (!actor) throw new HTTPError({ status: 404, message: 'This account does not exist.' })
  cacheFor(event, 60)
  return actor
})
