const { describe } = require('./image')
const { getProvider } = require('./providers')
const { InputError, UpstreamError } = require('./http')
const { makeThumbnail } = require('./thumbnail')
const { formatAll, normalizeStyle, formatLink } = require('./formats')

const ACCEPT_LABEL = { image: 'images', media: 'images and videos', any: 'any file type' }

function checkAccepts(provider, file) {
  const mode = provider.accepts || 'any'
  if (mode === 'any') return
  if (mode === 'media' && (file.kind === 'image' || file.kind === 'video')) return
  if (mode === 'image' && file.kind === 'image') return
  throw new InputError(
    `${provider.name} only accepts ${ACCEPT_LABEL[mode]}. Choose Catbox, Gofile, Tmpfiles or another host that accepts ${file.kind === 'file' ? 'any file type' : `${file.kind}s`}.`,
    415,
  )
}

const isHttpUrl = value => typeof value === 'string' && /^https?:\/\/\S+$/.test(value.trim())

async function sendFile({ provider, file, keys, fetchImpl, options }) {
  const out = await provider.upload({ file, keys, fetch: fetchImpl, options })
  const url = typeof out === 'string' ? out : out?.url
  // Some hosts answer errors as plain text with HTTP 200, and a malformed
  // JSON reply can stringify to "undefined.png" — never report those as a
  // successful upload URL.
  if (!isHttpUrl(url)) throw new UpstreamError(`${provider.id} returned empty URL`)
  let links = null
  if (out && typeof out === 'object' && out.links && typeof out.links === 'object') {
    links = Object.fromEntries(Object.entries(out.links).filter(([, value]) => isHttpUrl(value)))
    if (!Object.keys(links).length) links = null
  }
  return { url: url.trim(), links }
}

async function uploadFile({ hostId, name, data, mime, keys, fetchImpl = fetch, thumbnail = false, style, custom, options }) {
  const provider = getProvider(hostId)
  if (!provider) throw new InputError(`unknown host "${hostId}"`, 400)
  if (!data || !data.length) throw new InputError('file is empty', 400)
  name = typeof name === 'string' && name ? name : 'image'
  const file = { ...describe(data, name, mime), data, name }
  checkAccepts(provider, file)
  const { url, links } = await sendFile({ provider, file, keys, fetchImpl, options })
  let thumbUrl = null
  let warning = null
  if (thumbnail && file.image) {
    try {
      const thumbFile = await makeThumbnail(data)
      thumbUrl = (await sendFile({ provider, file: { ...thumbFile, name: 'thumb.jpg' }, keys, fetchImpl, options })).url
    } catch (error) {
      // The original is already uploaded; a thumbnail failure must not
      // discard its URL and fail the whole upload.
      warning = `thumbnail skipped: ${error.message}`
    }
  }
  const thumb = thumbUrl || (links && links.thumb) || null
  const item = { name: name || `file.${file.ext}`, url, thumb, kind: file.kind }
  return {
    host: provider.id,
    name: item.name,
    size: data.length,
    type: file.mime,
    kind: file.kind,
    ext: file.ext,
    url,
    thumb,
    links: links || null,
    warning,
    formats: formatAll(item, custom),
    text: formatLink(item, normalizeStyle(style), custom),
  }
}

async function pool(items, limit, worker) {
  const results = new Array(items.length)
  let cursor = 0
  const lanes = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(lanes)
  return results
}

module.exports = { uploadFile, pool }
