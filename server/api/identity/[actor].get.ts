import { HTTPError, defineEventHandler } from 'nitro/h3'
import { actorParam, appview, cacheFor } from '../../utils/appview'

export default defineEventHandler(async (event) => {
  const identity = await appview.identity(actorParam(event))
  if (!identity) throw new HTTPError({ status: 404, message: 'This account does not exist.' })
  cacheFor(event, 300)
  return { did: identity.did, ...(identity.handle ? { handle: identity.handle } : {}) }
})
