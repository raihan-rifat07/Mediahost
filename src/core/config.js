const { PROVIDERS } = require('./providers')

const VERSION = '1.1.0'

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
  return String(process.env.DEFAULT_HOST || 'catbox').toLowerCase()
}

function rateLimitPerMinute() {
  return Math.floor(envNumber('RATE_LIMIT_PER_MIN', 120))
}

function concurrency() {
  return Math.min(16, Math.floor(envNumber('UPLOAD_JOBS', 4)))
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
}
