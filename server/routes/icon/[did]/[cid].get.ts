import { HTTPError, defineEventHandler, getRouterParam, setResponseHeaders } from 'nitro/h3'
import { isCid } from '../../../../shared/webring/icon'
import { sniffImageType } from '../../../../shared/webring/image-bytes'
import { appview, didParam } from '../../../utils/appview'

const SERVED = { png: 'image/png', webp: 'image/webp' } as const

export default defineEventHandler(async (event) => {
  const did = didParam(event)
  const cid = getRouterParam(event, 'cid') ?? ''
  if (!isCid(cid)) throw new HTTPError({ status: 400, message: 'That is not a CID.' })

  const identity = await appview.identity(did).catch(() => null)
  const blob = identity ? await appview.blob(identity, cid).catch(() => null) : null
  const kind = blob ? sniffImageType(blob.bytes) : null
  const type = kind === 'png' || kind === 'webp' ? SERVED[kind] : null
  if (!blob || !type) throw new HTTPError({ status: 404, message: 'This icon does not exist.' })

  setResponseHeaders(event, {
    'content-type': type,
    'cache-control': 'public, max-age=31536000, immutable',
    'netlify-cdn-cache-control': 'public, durable, max-age=31536000, immutable',
    'content-security-policy': "default-src 'none'; sandbox",
    'x-content-type-options': 'nosniff',
    'cross-origin-resource-policy': 'same-origin',
  })
  return blob.bytes
})
