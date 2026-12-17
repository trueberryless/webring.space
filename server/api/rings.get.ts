import { defineEventHandler } from 'nitro/h3'
import { appview, cacheFor, wantsFresh } from '../utils/appview'

export default defineEventHandler(async (event) => {
  cacheFor(event, 300)
  return { rings: await appview.listRings(wantsFresh(event)) }
})
