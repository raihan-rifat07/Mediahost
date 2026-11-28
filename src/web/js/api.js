import { settings } from './store.js'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

let configCache = null
let hostsCache = null

function headers(extra = {}, hostId) {
  const out = { ...extra }
  const token = settings.get('accessToken')
  if (token) out.authorization = `Bearer ${token}`
  const keys = settings.get('hostKeys') || {}
  const scoped = {}
  const host = hostsCache?.find(item => item.id === hostId)
  if (host) {
    for (const key of host.keys) if (keys[key.env]) scoped[key.env] = keys[key.env]
  }
  if (Object.keys(scoped).length) out['x-host-keys'] = encodeURIComponent(JSON.stringify(scoped))
  return out
}

function explain(status, text, config) {
  if (status === 413) {
    const limit = config ? Math.round(config.maxUploadBytes / 1048576) : 4
    return `File is too large for this server (limit ${limit} MB)`
  }
  if (status === 401) return 'Access token required or invalid'
  if (status === 429) return 'Too many requests, slow down a little'
  try {
    const parsed = JSON.parse(text)
    return parsed.error || `Request failed (${status})`
  } catch {
    return text && text.length < 160 ? text : `Request failed (${status})`
  }
}

async function getJson(path, hostId) {
  const res = await fetch(path, { headers: headers({}, hostId) })
  const text = await res.text()
  if (!res.ok) throw new ApiError(explain(res.status, text, configCache), res.status)
  return JSON.parse(text)
}

export async function loadConfig(force = false) {
  if (!configCache || force) configCache = await getJson('/api/config')
  return configCache
}

export function getConfigSync() {
  return configCache
}

export async function loadHosts(force = false) {
  if (!hostsCache || force) hostsCache = (await getJson('/api/hosts')).hosts
  return hostsCache
}

export function getHostsSync() {
  return hostsCache
}

export function hostReady(host) {
  if (!host) return false
  const keys = settings.get('hostKeys') || {}
  return host.keys.filter(k => !k.optional).every(k => keys[k.env] || host.serverConfigured)
}

function parseResponse(status, text) {
  let body
  try {
    body = JSON.parse(text)
  } catch {
    throw new ApiError(explain(status, text, configCache), status)
  }
  const first = body.results?.[0]
  if (!first) throw new ApiError(body.error || `Request failed (${status})`, status)
  if (!first.ok) throw new ApiError(first.error || 'Upload failed', first.status || status)
  return first
}

export function uploadFile({ file, host, thumbnail, onProgress }) {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', file, file.name || 'image.png')
    form.append('host', host)
    if (thumbnail) form.append('thumbnail', '1')
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/upload')
    for (const [name, value] of Object.entries(headers({}, host))) xhr.setRequestHeader(name, value)
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded, event.total)
    }
    xhr.onerror = () => reject(new ApiError('Network error while uploading', 0))
    xhr.ontimeout = () => reject(new ApiError('Upload timed out', 0))
    xhr.onload = () => {
      try {
        resolve(parseResponse(xhr.status, xhr.responseText))
      } catch (error) {
        reject(error)
      }
    }
    xhr.send(form)
  })
}

export async function uploadUrl({ url, host, thumbnail }) {
  const res = await fetch('/api/upload-url', {
    method: 'POST',
    headers: headers({ 'content-type': 'application/json' }, host),
    body: JSON.stringify({ urls: [url], host, thumbnail: thumbnail ? '1' : '' }),
  })
  return parseResponse(res.status, await res.text())
}
