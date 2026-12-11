const fs = require('node:fs')
const path = require('node:path')

const INDEX_FILE = path.join(__dirname, '..', '..', 'public', 'index.html')
let cached = { mtime: 0, html: '' }
const rendered = new Map()

function originOf(req) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim()
  const proto = forwardedProto || (req.socket && req.socket.encrypted ? 'https' : 'http')
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim()
  const host = /^[a-z0-9.\-:[\]]+$/i.test(rawHost) ? rawHost : 'localhost'
  return `${proto === 'https' ? 'https' : 'http'}://${host}`
}

function renderIndex(req) {
  const stat = fs.statSync(INDEX_FILE)
  if (stat.mtimeMs !== cached.mtime) {
    cached = { mtime: stat.mtimeMs, html: fs.readFileSync(INDEX_FILE, 'utf8') }
    rendered.clear()
  }
  const origin = originOf(req)
  if (!rendered.has(origin)) {
    // Origin comes from request headers; keep the cache bounded.
    if (rendered.size >= 64) rendered.clear()
    rendered.set(origin, cached.html.replaceAll('__ORIGIN__', origin))
  }
  return rendered.get(origin)
}

module.exports = { renderIndex, originOf }
