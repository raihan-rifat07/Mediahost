const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const crypto = require('node:crypto')
const { renderIndex } = require('./page')

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.ico', '.txt'])
const HASHED = /\.[0-9a-f]{8,}\.(js|css)$/
const cache = new Map()

function variants(buf, ext) {
  if (!COMPRESSIBLE.has(ext) || buf.length < 512) return {}
  return {
    br: zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }),
    gzip: zlib.gzipSync(buf, { level: 9 }),
  }
}

function load(file, stat, ext) {
  const hit = cache.get(file)
  if (hit && hit.mtime === stat.mtimeMs) return hit
  const body = fs.readFileSync(file)
  const entry = {
    mtime: stat.mtimeMs,
    body,
    etag: `"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 20)}"`,
    ...variants(body, ext),
  }
  cache.set(file, entry)
  return entry
}

function pickEncoding(req, entry) {
  const accept = String(req.headers['accept-encoding'] || '')
  if (entry.br && /\bbr\b/.test(accept)) return 'br'
  if (entry.gzip && /\bgzip\b/.test(accept)) return 'gzip'
  return null
}

function cacheControl(file, ext, isIndex) {
  if (isIndex) return 'no-cache'
  if (HASHED.test(file)) return 'public, max-age=31536000, immutable'
  if (file.includes(`${path.sep}hosts${path.sep}`)) return 'public, max-age=604800'
  if (ext === '.png' || ext === '.webp' || ext === '.ico' || ext === '.svg') return 'public, max-age=86400'
  return 'public, max-age=3600'
}

function send(req, res, { entry, ext, control, type }) {
  const encoding = pickEncoding(req, entry)
  const body = encoding ? entry[encoding] : entry.body
  res.setHeader('content-type', type)
  res.setHeader('cache-control', control)
  res.setHeader('etag', entry.etag)
  res.setHeader('vary', 'accept-encoding')
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin')
  if (encoding) res.setHeader('content-encoding', encoding)
  if (req.headers['if-none-match'] === entry.etag) {
    res.statusCode = 304
    return res.end()
  }
  res.statusCode = 200
  res.setHeader('content-length', body.length)
  if (req.method === 'HEAD') return res.end()
  return res.end(body)
}

function indexEntry(req) {
  const html = renderIndex(req)
  const body = Buffer.from(html)
  const key = `index:${crypto.createHash('sha1').update(body).digest('hex')}`
  const hit = cache.get(key)
  if (hit) return hit
  const entry = {
    body,
    etag: `"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 20)}"`,
    ...variants(body, '.html'),
  }
  // Index variants are keyed by request origin; keep the cache bounded.
  if (cache.size >= 128) {
    for (const existing of cache.keys()) if (existing.startsWith('index:')) cache.delete(existing)
  }
  cache.set(key, entry)
  return entry
}

function createStatic(dir) {
  return function serve(req, res) {
    let pathname
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    } catch {
      res.statusCode = 400
      return res.end('Bad request')
    }
    if (pathname === '/' || pathname === '/index.html') {
      return send(req, res, { entry: indexEntry(req), ext: '.html', control: 'no-cache', type: TYPES['.html'] })
    }
    const target = path.normalize(path.join(dir, pathname))
    if (!target.startsWith(dir + path.sep)) {
      res.statusCode = 403
      return res.end('Forbidden')
    }
    let stat
    try {
      stat = fs.statSync(target)
    } catch {
      stat = null
    }
    if (!stat || !stat.isFile()) {
      if (path.extname(pathname)) {
        res.statusCode = 404
        res.setHeader('content-type', 'text/plain; charset=utf-8')
        return res.end('Not found')
      }
      return send(req, res, { entry: indexEntry(req), ext: '.html', control: 'no-cache', type: TYPES['.html'] })
    }
    const ext = path.extname(target).toLowerCase()
    return send(req, res, {
      entry: load(target, stat, ext),
      ext,
      control: cacheControl(target, ext, false),
      type: TYPES[ext] || 'application/octet-stream',
    })
  }
}

module.exports = { createStatic }
