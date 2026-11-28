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
    `${provider.name} only accepts ${ACCEPT_LABEL[mode]}. Choose Catbox, Gofile, Pixeldrain or another host that accepts ${file.kind === 'file' ? 'any file type' : `${file.kind}s`}.`,
    415,
  )
}

async function sendFile({ provider, file, keys, fetchImpl }) {
  const url = await provider.upload({ file, keys, fetch: fetchImpl })
  if (!url || typeof url !== 'string') throw new UpstreamError(`${provider.id} returned empty URL`)
  return url.trim()
}

async function uploadFile({ hostId, name, data, mime, keys, fetchImpl = fetch, thumbnail = false, style, custom }) {
  const provider = getProvider(hostId)
  if (!provider) throw new InputError(`unknown host "${hostId}"`, 400)
  if (!data || !data.length) throw new InputError('file is empty', 400)
  const file = { ...describe(data, name, mime), data, name }
  checkAccepts(provider, file)
  const url = await sendFile({ provider, file, keys, fetchImpl })
  let thumbUrl = null
  let warning = null
  if (thumbnail && file.image) {
    try {
      const thumbFile = await makeThumbnail(data)
      thumbUrl = await sendFile({ provider, file: { ...thumbFile, name: 'thumb.jpg' }, keys, fetchImpl })
    } catch (error) {
      if (error instanceof UpstreamError) throw error
      warning = `thumbnail skipped: ${error.message}`
    }
  }
  const item = { name: name || `file.${file.ext}`, url, thumb: thumbUrl, kind: file.kind }
  return {
    host: provider.id,
    name: item.name,
    size: data.length,
    type: file.mime,
    kind: file.kind,
    ext: file.ext,
    url,
    thumb: thumbUrl,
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
