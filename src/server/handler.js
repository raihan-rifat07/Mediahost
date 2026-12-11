const crypto = require('node:crypto')
const config = require('../core/config')
const { PROVIDERS, getProvider, publicInfo } = require('../core/providers')
const { InputError, UpstreamError, fetchRemote } = require('../core/http')
const { uploadFile, pool } = require('../core/upload')
const { available: thumbnailsAvailable } = require('../core/thumbnail')
const { normalizeStyle, DEFAULT_CUSTOM } = require('../core/formats')

const KEY_NAMES = new Set(PROVIDERS.flatMap(provider => provider.keys.map(item => item.env)))
const buckets = new Map()

function applyCors(res) {
  res.setHeader('access-control-allow-origin', process.env.CORS_ORIGIN || '*')
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS')
  res.setHeader(
    'access-control-allow-headers',
    'authorization,content-type,x-access-token,x-host-keys,x-file-name',
  )
  res.setHeader('access-control-max-age', '86400')
}

function send(res, status, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('content-length', Buffer.byteLength(body))
  res.end(body)
}

function clientIp(req) {
  if (config.trustProxy()) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    if (forwarded) return forwarded
  }
  return req.socket?.remoteAddress || 'unknown'
}

function rateLimited(req) {
  const limit = config.rateLimitPerMinute()
  const now = Date.now()
  const ip = clientIp(req)
  let bucket = buckets.get(ip)
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + 60000 }
    buckets.set(ip, bucket)
  }
  bucket.count += 1
  if (buckets.size > 5000) {
    for (const [key, value] of buckets) if (value.reset <= now) buckets.delete(key)
    // Still oversized (many live IPs): evict oldest so the map stays bounded.
    while (buckets.size > 5000) buckets.delete(buckets.keys().next().value)
  }
  return bucket.count > limit
}

function authorized(req) {
  const tokens = config.accessTokens()
  if (!tokens.length) return true
  const header = String(req.headers.authorization || '')
  const provided = header.toLowerCase().startsWith('bearer ')
    ? header.slice(7).trim()
    : String(req.headers['x-access-token'] || '').trim()
  if (!provided) return false
  const a = Buffer.from(provided)
  return tokens.some(token => {
    const b = Buffer.from(token)
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  })
}

function resolveKeys(req) {
  const keys = config.allowServerKeys() ? { ...config.serverKeys() } : {}
  if (!config.allowClientKeys()) return keys
  const raw = req.headers['x-host-keys']
  if (!raw) return keys
  try {
    const parsed = JSON.parse(decodeURIComponent(String(raw)))
    for (const [name, value] of Object.entries(parsed || {})) {
      if (KEY_NAMES.has(name) && typeof value === 'string' && value.trim()) keys[name] = value.trim()
    }
  } catch {
    throw new InputError('invalid X-Host-Keys header', 400)
  }
  return keys
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0)
    if (declared > limit) {
      req.resume()
      return reject(new InputError(`request exceeds the ${Math.round(limit / 1048576)} MB upload limit`, 413))
    }
    const chunks = []
    let total = 0
    let failed = false
    req.on('data', chunk => {
      if (failed) return
      total += chunk.length
      if (total > limit) {
        failed = true
        reject(new InputError(`request exceeds the ${Math.round(limit / 1048576)} MB upload limit`, 413))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!failed) resolve(Buffer.concat(chunks))
    })
    req.on('error', error => {
      if (!failed) reject(error)
    })
  })
}

async function parseUpload(req, limit) {
  const type = String(req.headers['content-type'] || '').toLowerCase()
  const url = new URL(req.url, 'http://localhost')
  const body = await readBody(req, limit + 1048576)
  const fields = {
    host: url.searchParams.get('host'),
    format: url.searchParams.get('format'),
    thumbnail: url.searchParams.get('thumbnail'),
    custom: url.searchParams.get('custom'),
  }
  let options = null
  const files = []
  const urls = []
  if (type.startsWith('multipart/form-data')) {
    let form
    try {
      form = await new Request('http://localhost/', {
        method: 'POST',
        headers: { 'content-type': req.headers['content-type'] },
        body,
      }).formData()
    } catch {
      throw new InputError('invalid multipart body', 400)
    }
    for (const [name, value] of form.entries()) {
      if (typeof value === 'string') {
        if (name === 'url' || name === 'urls') urls.push(...value.split(/\s+/).filter(Boolean))
        else if (name === 'options') options = parseOptions(value)
        else if (name in fields && fields[name] == null) fields[name] = value
      } else {
        files.push({ name: value.name || 'image', mime: value.type, data: Buffer.from(await value.arrayBuffer()) })
      }
    }
  } else if (type.startsWith('application/json')) {
    let json
    try {
      json = JSON.parse(body.toString('utf8') || '{}')
    } catch {
      throw new InputError('invalid JSON body', 400)
    }
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      throw new InputError('JSON body must be an object', 400)
    }
    for (const name of Object.keys(fields)) if (fields[name] == null && json[name] != null) fields[name] = String(json[name])
    if (json.options != null) options = parseOptions(json.options)
    if (typeof json.url === 'string') urls.push(json.url)
    if (Array.isArray(json.urls)) urls.push(...json.urls.map(String))
    const inline = Array.isArray(json.files) ? json.files : json.base64 ? [json] : []
    for (const entry of inline) {
      if (!entry || typeof entry !== 'object') throw new InputError('files entries must be objects', 400)
      const raw = String(entry.base64 || '').replace(/^data:[^,]*,/, '')
      const name = typeof entry.name === 'string' && entry.name ? entry.name : 'image'
      const mime = typeof entry.mime === 'string' ? entry.mime : ''
      files.push({ name, mime, data: Buffer.from(raw, 'base64') })
    }
  } else if (body.length) {
    const headerName = req.headers['x-file-name']
    let decodedName = 'image'
    if (headerName) {
      try {
        decodedName = decodeURIComponent(String(headerName))
      } catch {
        throw new InputError('invalid X-File-Name header', 400)
      }
    }
    files.push({
      name: url.searchParams.get('name') || decodedName,
      mime: type.split(';')[0],
      data: body,
    })
  }
  return { fields, files, urls, options }
}

function parseOptions(value) {
  let parsed = value
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed)
    } catch {
      throw new InputError('invalid options JSON', 400)
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new InputError('options must be an object', 400)
  return parsed
}

function remoteName(rawUrl) {
  try {
    const last = new URL(rawUrl).pathname.split('/').filter(Boolean).pop()
    return last ? decodeURIComponent(last) : 'image'
  } catch {
    return 'image'
  }
}

async function handleUpload(req, res) {
  const limit = config.maxUploadBytes()
  const keys = resolveKeys(req)
  const { fields, files, urls, options } = await parseUpload(req, limit)
  const hostIds = resolveHosts(fields.host)
  const style = normalizeStyle(fields.format || 'markdown')
  const thumbnail = ['1', 'true', 'yes', 'on'].includes(String(fields.thumbnail || '').toLowerCase())
  const custom = fields.custom || DEFAULT_CUSTOM
  const jobs = []
  for (const file of files) {
    if (file.data.length > limit) {
      jobs.push({ name: file.name, error: new InputError(`file exceeds the ${Math.round(limit / 1048576)} MB limit`, 413) })
    } else jobs.push(file)
  }
  for (const rawUrl of urls) jobs.push({ remote: rawUrl, name: remoteName(rawUrl) })
  if (!jobs.length) throw new InputError('no file or URL provided', 400)
  // One task per file × host, so `host=all` mirrors a file to every host.
  const tasks = []
  for (const job of jobs) for (const hostId of hostIds) tasks.push({ job, hostId })
  if (tasks.length > 100) throw new InputError('too many uploads in one request (max 100)', 400)

  const remoteCache = new Map()
  const results = await pool(tasks, config.concurrency(), async ({ job, hostId }) => {
    try {
      if (job.error) throw job.error
      let { data, mime } = job
      if (job.remote) {
        // One download per URL, shared by every mirror host.
        if (!remoteCache.has(job)) remoteCache.set(job, fetchRemote(job.remote, { maxBytes: limit }))
        const remote = await remoteCache.get(job)
        data = remote.data
        mime = remote.mime
      }
      const out = await uploadFile({ hostId, name: job.name, data, mime, keys, thumbnail, style, custom, options })
      return { ok: true, ...out }
    } catch (error) {
      return {
        ok: false,
        host: hostId,
        name: job.name,
        status: error.status || 500,
        error: error.status ? error.message : 'internal error while uploading',
      }
    }
  })
  const anyOk = results.some(item => item.ok)
  const status = anyOk ? 200 : results[0].status || 502
  send(res, status, {
    ok: results.every(item => item.ok),
    host: hostIds.length === 1 ? hostIds[0] : hostIds.join(','),
    hosts: hostIds,
    results,
  })
}

function resolveHosts(rawHost) {
  const raw = String(rawHost || config.defaultHost()).toLowerCase()
  if (raw === 'all') return PROVIDERS.map(p => p.id)
  const ids = [...new Set(raw.split(',').map(item => item.trim()).filter(Boolean))]
  if (!ids.length) throw new InputError('no host provided', 400)
  for (const id of ids) {
    if (!getProvider(id)) throw new InputError(`unknown host "${id}"`, 400)
  }
  return ids
}

const ROUTES = {
  '/api/health': ['GET'],
  '/api/config': ['GET'],
  '/api/hosts': ['GET'],
  '/api/upload': ['POST'],
  '/api/upload-url': ['POST'],
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const method = req.method === 'HEAD' ? 'GET' : req.method
  const key = `${method} ${path}`
  const allowed = ROUTES[path]
  if (allowed && !allowed.includes(method)) {
    res.setHeader('allow', [...allowed, 'HEAD', 'OPTIONS'].join(', '))
    throw new InputError('method not allowed', 405)
  }

  if (key === 'GET /api/health') return send(res, 200, { ok: true, version: config.VERSION })

  if (key === 'GET /api/config') {
    return send(res, 200, {
      ok: true,
      name: 'PicHost',
      version: config.VERSION,
      platform: config.platform(),
      node: process.version,
      maxUploadBytes: config.maxUploadBytes(),
      authRequired: config.accessTokens().length > 0,
      thumbnails: thumbnailsAvailable(),
      defaultHost: config.defaultHost(),
      allowClientKeys: config.allowClientKeys(),
      hostCount: PROVIDERS.length,
      jobs: config.concurrency(),
    })
  }

  if (!authorized(req)) throw new InputError('invalid or missing access token', 401)

  if (key === 'GET /api/hosts') {
    const serverKeys = config.allowServerKeys() ? config.serverKeys() : {}
    return send(res, 200, { ok: true, hosts: PROVIDERS.map(provider => publicInfo(provider, serverKeys)) })
  }

  if (key === 'POST /api/upload' || key === 'POST /api/upload-url') return handleUpload(req, res)

  throw new InputError('not found', 404)
}

async function handle(req, res) {
  applyCors(res)
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    return res.end()
  }
  try {
    if (rateLimited(req)) throw new InputError('rate limit exceeded, try again shortly', 429)
    await route(req, res)
  } catch (error) {
    const status = error instanceof InputError || error instanceof UpstreamError ? error.status : error.status || 500
    if (!res.headersSent) {
      send(res, status, { ok: false, error: status === 500 ? 'internal server error' : error.message })
    } else {
      res.end()
    }
    if (status >= 500) console.error('[pichost]', error)
  }
}

module.exports = { handle }
