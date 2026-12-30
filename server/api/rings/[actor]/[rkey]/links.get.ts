import { HTTPError, defineEventHandler } from 'nitro/h3'
import { actorParam, appview, cacheFor, rkeyParam, rotation, siteQuery, wantsFresh } from '../../../../utils/appview'

export default defineEventHandler(async (event) => {
  const actor = actorParam(event)
  const rkey = rkeyParam(event)
  const site = siteQuery(event)
  const fresh = wantsFresh(event)
  const checked = await appview.links(actor, rkey, site, fresh)
  if (!checked) throw new HTTPError({ status: 404, message: 'This site is not in this webring.' })
  event.waitUntil(rotation.record(actor, rkey, site, checked, fresh))
  cacheFor(event, 300)
  return { status: checked.status }
})
