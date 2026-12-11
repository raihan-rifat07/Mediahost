const dns = require('node:dns')
const http = require('node:http')
const https = require('node:https')
const net = require('node:net')

const USER_AGENT = 'pichost/1.1.0'
const TIMEOUT_MS = 120000

class UpstreamError extends Error {
  constructor(message, status = 502) {
    super(message)
    this.name = 'UpstreamError'
    this.status = status
  }
}

class InputError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'InputError'
    this.status = status
  }
}

function clip(body) {
  const value = String(body)
  return value.length > 128 ? `${value.slice(0, 128)}…` : value
}

const MAX_UPSTREAM_BODY = 5 * 1024 * 1024

async function readText(res, provider) {
  let body
  try {
    // Stream with a cap: an upstream returning an endless/huge body must not
    // be buffered whole into memory.
    const chunks = []
    let total = 0
    for await (const chunk of res.body) {
      total += chunk.length
      if (total > MAX_UPSTREAM_BODY) throw new UpstreamError(`${provider} response too large`)
      chunks.push(Buffer.from(chunk))
    }
    body = Buffer.concat(chunks).toString('utf8')
  } catch (error) {
    if (error instanceof UpstreamError) throw error
    throw new UpstreamError(`failed to read ${provider} response: ${error.message}`)
  }
  if (!res.ok) throw new UpstreamError(`${provider} returned ${res.status}: ${clip(body)}`)
  return body
}

async function readJson(res, provider) {
  const body = await readText(res, provider)
  try {
    return JSON.parse(body)
  } catch {
    throw new UpstreamError(`failed to parse ${provider} response: ${clip(body)}`)
  }
}

function formData(entries) {
  const fd = new FormData()
  for (const [name, value] of entries) {
    if (value && typeof value === 'object' && value.data) {
      const blob = new Blob([value.data], value.type ? { type: value.type } : {})
      fd.append(name, blob, value.filename)
    } else {
      fd.append(name, String(value))
    }
  }
  return fd
}

function basic(user, pass) {
  return `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`
}

async function request(fetchImpl, url, init = {}) {
  const headers = { 'user-agent': USER_AGENT, ...(init.headers || {}) }
  try {
    return await fetchImpl(url, { ...init, headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    if (error instanceof InputError || error instanceof UpstreamError) throw error
    const host = (() => {
      try {
        return new URL(String(url)).host
      } catch {
        return 'upstream host'
      }
    })()
    if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new UpstreamError(`${host} timed out`, 504)
    }
    const cause = error?.cause?.code || error?.cause?.message || error?.message || 'network error'
    throw new UpstreamError(`could not reach ${host} (${cause})`, 502)
  }
}

function isPrivateAddress(address) {
  if (net.isIPv4(address)) {
    const [a, b] = address.split('.').map(Number)
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 192 && b === 0) return true
    if (a === 198 && (b === 18 || b === 19)) return true
    if (a >= 224) return true
    return false
  }
  // Expand the IPv6 address to its 8 groups so embedded-IPv4 forms are
  // caught in every spelling: ::ffff:127.0.0.1, ::ffff:7f00:1 (the form
  // URL/DNS normalisation produces), 0:0:0:0:0:ffff:7f00:1, NAT64
  // 64:ff9b::a9fe:a9fe, etc. A prefix string check misses the hex forms.
  const lower = address.toLowerCase().split('%')[0]
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(lower)
  let tail = lower
  if (dotted) {
    const [a, b, c, d] = dotted[1].split('.').map(Number)
    tail = `${lower.slice(0, dotted.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }
  const halves = tail.split('::')
  if (halves.length > 2) return true
  const head = halves[0] ? halves[0].split(':') : []
  const rest = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const groups = [...head, ...Array(Math.max(0, 8 - head.length - rest.length)).fill('0'), ...rest]
  if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/.test(group))) return true
  const g = groups.map(group => parseInt(group, 16))
  const embeddedV4 = () => isPrivateAddress(`${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`)
  if (g.every(group => group === 0)) return true // :: unspecified
  if (g.slice(0, 7).every(group => group === 0) && g[7] === 1) return true // ::1 loopback
  if (g.slice(0, 5).every(group => group === 0) && (g[5] === 0xffff || g[5] === 0)) return embeddedV4() // v4-mapped / compatible
  if (g[0] === 0x64 && g[1] === 0xff9b) return embeddedV4() // NAT64 well-known / local-use prefix
  if (g.slice(0, 4).every(group => group === 0) && g[4] === 0xffff && g[5] === 0) return embeddedV4() // SIIT ::ffff:0:x
  if (g[0] === 0x2002) return isPrivateAddress(`${g[1] >> 8}.${g[1] & 255}.${g[2] >> 8}.${g[2] & 255}`) // 6to4 embedded v4
  if ((g[0] & 0xfe00) === 0xfc00) return true // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true // fe80::/10 link local
  if ((g[0] & 0xff00) === 0xff00) return true // ff00::/8 multicast
  if (g[0] === 0x2001 && g[1] === 0xdb8) return true // documentation
  return false
}

function guardedLookup(hostname, options, callback) {
  const opts = typeof options === 'function' ? {} : options
  const done = typeof options === 'function' ? options : callback
  dns.lookup(hostname, opts, (error, address, family) => {
    if (error) return done(error)
    const list = Array.isArray(address) ? address : [{ address, family }]
    if (list.some(item => isPrivateAddress(item.address))) {
      return done(new InputError('URL points to a private or reserved address', 400))
    }
    return Array.isArray(address) ? done(null, address) : done(null, address, family)
  })
}

function fetchRemote(rawUrl, { maxBytes, redirects = 3 } = {}) {
  return new Promise((resolve, reject) => {
    let url
    try {
      url = new URL(rawUrl)
    } catch {
      return reject(new InputError(`invalid URL: ${clip(rawUrl)}`))
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return reject(new InputError('only http and https URLs are supported'))
    }
    const hostname = url.hostname.replace(/^\[|\]$/g, '')
    if (net.isIP(hostname) && isPrivateAddress(hostname)) {
      return reject(new InputError('URL points to a private or reserved address'))
    }
    const client = url.protocol === 'https:' ? https : http
    const req = client.request(
      url,
      {
        method: 'GET',
        lookup: guardedLookup,
        headers: { 'user-agent': USER_AGENT, accept: 'image/*,*/*;q=0.8' },
        timeout: 30000,
      },
      res => {
        const status = res.statusCode || 0
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume()
          if (redirects <= 0) return reject(new InputError('too many redirects'))
          const next = new URL(res.headers.location, url).toString()
          return fetchRemote(next, { maxBytes, redirects: redirects - 1 }).then(resolve, reject)
        }
        if (status < 200 || status >= 300) {
          res.resume()
          return reject(new UpstreamError(`remote server returned ${status}`, 400))
        }
        const declared = Number(res.headers['content-length'] || 0)
        if (maxBytes && declared > maxBytes) {
          res.destroy()
          return reject(new InputError('remote file exceeds the upload limit', 413))
        }
        const chunks = []
        let total = 0
        res.on('data', chunk => {
          total += chunk.length
          if (maxBytes && total > maxBytes) {
            res.destroy()
            reject(new InputError('remote file exceeds the upload limit', 413))
            return
          }
          chunks.push(chunk)
        })
        res.on('end', () =>
          resolve({
            data: Buffer.concat(chunks),
            mime: String(res.headers['content-type'] || '').split(';')[0].trim(),
            finalUrl: url.toString(),
          }),
        )
        res.on('error', reject)
      },
    )
    req.on('timeout', () => req.destroy(new UpstreamError('remote server timed out', 504)))
    req.on('error', error => reject(error instanceof InputError || error instanceof UpstreamError ? error : new UpstreamError(`failed to download URL: ${error.message}`, 400)))
    // Overall deadline on top of the socket inactivity timeout, so a
    // slow-drip response cannot hold an upload lane indefinitely.
    const deadline = setTimeout(() => req.destroy(new UpstreamError('remote server timed out', 504)), TIMEOUT_MS)
    deadline.unref?.()
    req.on('close', () => clearTimeout(deadline))
    req.end()
  })
}

module.exports = {
  USER_AGENT,
  UpstreamError,
  InputError,
  clip,
  readText,
  readJson,
  formData,
  basic,
  request,
  fetchRemote,
  isPrivateAddress,
  guardedLookup,
}
