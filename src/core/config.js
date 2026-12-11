const { PROVIDERS } = require('./providers')

const VERSION = '3.0.1'

function envNumber(name, fallback) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

function platform() {
  if (process.env.VERCEL) return 'vercel'
  if (process.env.RENDER) return 'render'
  if (process.env.RAILWAY_ENVIRONMENT) return 'railway'
  if (process.env.FLY_APP_NAME) return 'fly'
  return 'node'
}

function maxUploadBytes() {
  const fallback = process.env.VERCEL ? 4 : 50
  return Math.floor(envNumber('MAX_UPLOAD_MB', fallback) * 1024 * 1024)
}

function accessTokens() {
  return String(process.env.ACCESS_TOKEN || '')
    .split(',')
    .map(token => token.trim())
    .filter(Boolean)
}

function serverKeys() {
  const out = {}
  for (const provider of PROVIDERS) {
    for (const item of provider.keys) {
      if (process.env[item.env]) out[item.env] = process.env[item.env]
    }
  }
  return out
}

function allowClientKeys() {
  return String(process.env.ALLOW_CLIENT_KEYS || 'true').toLowerCase() !== 'false'
}

function allowServerKeys() {
  return String(process.env.ALLOW_SERVER_KEYS || 'true').toLowerCase() !== 'false'
}

function defaultHost() {
  const wanted = String(process.env.DEFAULT_HOST || 'catbox').trim().toLowerCase()
  return PROVIDERS.some(provider => provider.id === wanted) ? wanted : 'catbox'
}

// X-Forwarded-For is only honoured behind a proxy that sets/overwrites it:
// the known PaaS platforms, or TRUST_PROXY=1 for your own reverse proxy.
// On a direct deployment the header is client-controlled and trusting it
// would let anyone spoof their way around the per-IP rate limit.
function trustProxy() {
  if (String(process.env.TRUST_PROXY || '').toLowerCase() === 'true' || process.env.TRUST_PROXY === '1') return true
  return platform() !== 'node'
}

function rateLimitPerMinute() {
  return Math.max(1, Math.floor(envNumber('RATE_LIMIT_PER_MIN', 120)))
}

function concurrency() {
  return Math.max(1, Math.min(16, Math.floor(envNumber('UPLOAD_JOBS', 4))))
}

module.exports = {
  VERSION,
  platform,
  maxUploadBytes,
  accessTokens,
  serverKeys,
  allowClientKeys,
  allowServerKeys,
  defaultHost,
  rateLimitPerMinute,
  concurrency,
  trustProxy,
}
