import { defineEventHandler } from 'nitro/h3'
import { appview, cacheFor, wantsFresh } from '../utils/appview'

export default defineEventHandler(async (event) => {
  cacheFor(event, 30, 60)
  return { rings: await appview.listRings(wantsFresh(event)) }
})
