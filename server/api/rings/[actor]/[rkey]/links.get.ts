import { HTTPError, defineEventHandler } from 'nitro/h3'
import { actorParam, appview, cacheFor, rkeyParam, siteQuery, wantsFresh } from '../../../../utils/appview'

export default defineEventHandler(async (event) => {
  const status = await appview.links(actorParam(event), rkeyParam(event), siteQuery(event), wantsFresh(event))
  if (!status) throw new HTTPError({ status: 404, message: 'This site is not in this webring.' })
  cacheFor(event, 300)
  return { status }
})
