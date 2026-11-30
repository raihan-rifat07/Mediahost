const { UpstreamError, readText, readJson, formData, request } = require('./http')

const stem = f => (f.image ? 'img' : 'file')
const cleanName = f => {
  const base = /\.[a-z0-9]{1,8}$/i.test(f.name || '') ? f.name : `file.${f.ext}`
  return base.replace(/[\r\n"\\/]/g, '_')
}
const named = f => ({ data: f.data, filename: f.image ? `img.${f.ext}` : cleanName(f), type: f.mime })
const named2 = f => ({ data: f.data, filename: f.image ? `img.${f.ext}` : cleanName(f) })
const bare = f => ({ data: f.data, filename: f.image ? 'image' : cleanName(f), ...(f.image ? {} : { type: f.mime }) })

const post = (ctx, url, body, headers = {}) => request(ctx.fetch, url, { method: 'POST', body, headers })

const tag = (body, name) => {
  const start = body.indexOf(`<${name}>`)
  if (start === -1) return null
  const rest = body.slice(start + name.length + 2)
  const end = rest.indexOf(`</${name}>`)
  if (end === -1) return null
  const inner = rest.slice(0, end).trim()
  return inner || null
}

function cookieJar() {
  const jar = new Map()
  return {
    store(res) {
      const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
      for (const line of list) {
        const [pair] = line.split(';')
        const idx = pair.indexOf('=')
        if (idx > 0) jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim())
      }
    },
    header() {
      return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
    },
  }
}

// Chevereto image hosts (freeimage.host, imgbb.com) let anyone upload from the
// website: the home page carries a guest auth_token tied to a session cookie.
// We replay that web flow, so no API key is needed. Verified live 2026-11-30.
async function chevereto(ctx, base, label) {
  const jar = cookieJar()
  const home = await request(ctx.fetch, base)
  jar.store(home)
  const html = await readText(home, label)
  const match = html.match(/auth_token["'=: ]+([0-9a-f]{32})/)
  if (!match) throw new UpstreamError(`${label} auth token not found`)
  const fd = formData([
    ['action', 'upload'],
    ['auth_token', match[1]],
    ['source', named(ctx.file)],
    ['type', 'file'],
    ['nsfw', '0'],
  ])
  const res = await post(ctx, `${base}/json`, fd, { cookie: jar.header() })
  const out = await readJson(res, label)
  const url = out?.image?.url
  if (!url) throw new UpstreamError(`${label} returned no image url`)
  return url
}

async function gofile(ctx) {
  const servers = await readJson(await request(ctx.fetch, 'https://api.gofile.io/servers'), 'gofile servers')
  const server = servers?.data?.servers?.[0]
  if (!server) throw new UpstreamError('gofile returned no servers')
  const fd = formData([['file', named2(ctx.file)]])
  const res = await post(ctx, `https://${server.name}.gofile.io/contents/uploadfile`, fd)
  const out = await readJson(res, 'gofile')
  return out?.data?.downloadPage
}

async function pixhost(ctx) {
  const fd = formData([
    ['content_type', '0'],
    ['img', bare(ctx.file)],
  ])
  const res = await post(ctx, 'https://api.pixhost.to/images', fd)
  const out = await readJson(res, 'pixhost')
  const showUrl = out?.show_url
  if (!showUrl) return ''
  try {
    const page = await readText(await request(ctx.fetch, showUrl), 'pixhost')
    const marker = showUrl.split('/show/')[1]
    if (!marker) return showUrl
    const pattern = `/images/${marker}`
    for (const segment of page.split('"')) {
      if (segment.includes(pattern) && segment.startsWith('https://')) return segment
    }
  } catch {
    return showUrl
  }
  return showUrl
}

async function imgbox(ctx) {
  const base = 'https://imgbox.com'
  const jar = cookieJar()
  const home = await request(ctx.fetch, base)
  jar.store(home)
  const html = await readText(home, 'imgbox')
  let csrf = ''
  for (const line of html.split('\n')) {
    if (!line.includes('csrf-token')) continue
    const after = line.split('content="')[1]
    const token = after ? after.split('"')[0] : ''
    if (token) {
      csrf = token
      break
    }
  }
  if (!csrf) throw new UpstreamError('csrf token not found in imgbox page')
  const tokenRes = await post(
    ctx,
    `${base}/ajax/token/generate`,
    new URLSearchParams({ gallery: 'true', gallery_title: '', comments_enabled: '0' }),
    { 'x-csrf-token': csrf, cookie: jar.header() },
  )
  jar.store(tokenRes)
  const token = await readJson(tokenRes, 'imgbox token')
  const fd = formData([
    ['token_id', String(token.token_id)],
    ['token_secret', token.token_secret],
    ['gallery_id', token.gallery_id ?? 'null'],
    ['gallery_secret', token.gallery_secret ?? 'null'],
    ['content_type', '1'],
    ['thumbnail_size', '100r'],
    ['comments_enabled', '0'],
    ['files[]', named2(ctx.file)],
  ])
  const res = await post(ctx, `${base}/upload/process`, fd, { 'x-csrf-token': csrf, cookie: jar.header() })
  const out = await readJson(res, 'imgbox')
  const first = out?.files?.[0]
  if (!first) throw new UpstreamError('imgbox returned no files')
  return first.original_url
}

// Every provider below works with no API key, no account and no login.
// Hosts that could not be used without a key were removed in v2.0.0 — see
// README "Hosts removed in v2.0.0" for the per-host reason.
const PROVIDERS = [
  {
    id: 'beeimg',
    accepts: 'image',
    name: 'BeeImg',
    site: 'https://beeimg.com/',
    auth: 'none',
    keys: [],
    example: 'https://beeimg.com/images/{id}.png',
    async upload(ctx) {
      const fd = formData([['file', named(ctx.file)]])
      const out = await readJson(await post(ctx, 'https://beeimg.com/api/upload/file/json/', fd), 'beeimg')
      const url = out?.files?.url || ''
      return url.startsWith('//') ? `https:${url}` : url
    },
  },
  {
    id: 'catbox',
    accepts: 'any',
    name: 'Catbox',
    site: 'https://catbox.moe/',
    auth: 'none',
    keys: [],
    example: 'https://files.catbox.moe/{id}',
    async upload(ctx) {
      const fd = formData([
        ['reqtype', 'fileupload'],
        ['fileToUpload', bare(ctx.file)],
      ])
      return (await readText(await post(ctx, 'https://catbox.moe/user/api.php', fd), 'catbox')).trim()
    },
  },
  {
    id: 'fastpic',
    accepts: 'image',
    name: 'FastPic',
    site: 'https://fastpic.org/',
    auth: 'none',
    keys: [],
    example: 'https://i120.fastpic.org/big/2022/0730/d9/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['method', 'file'],
        ['check_thumb', 'no'],
        ['uploading', '1'],
        ['file1', bare(ctx.file)],
      ])
      const body = await readText(await post(ctx, 'https://fastpic.org/upload?api=1', fd), 'fastpic')
      const link = tag(body, 'imagepath')
      if (link) return link
      const error = tag(body, 'error')
      throw new UpstreamError(error ? `fastpic error: ${error}` : 'image link not found in fastpic response')
    },
  },
  {
    id: 'gofile',
    accepts: 'any',
    name: 'Gofile',
    site: 'https://gofile.io/',
    auth: 'none',
    keys: [],
    example: 'https://gofile.io/d/{id}',
    upload: gofile,
  },
  {
    id: 'imgbox',
    accepts: 'image',
    name: 'Imgbox',
    site: 'https://imgbox.com/',
    auth: 'none',
    keys: [],
    example: 'https://images2.imgbox.com/52/8c/{id}_o.png',
    upload: imgbox,
  },
  {
    id: 'kappa',
    accepts: 'any',
    name: 'Kappa',
    site: 'https://kappa.lol/',
    auth: 'none',
    keys: [],
    example: 'https://kappa.lol/{id}.png',
    async upload(ctx) {
      const fd = formData([['file', named(ctx.file)]])
      const out = await readJson(await post(ctx, 'https://kappa.lol/api/upload', fd), 'kappa')
      return `${out.link}${out.ext}`
    },
  },
  {
    id: 'pixhost',
    accepts: 'image',
    name: 'Pixhost',
    site: 'https://pixhost.to/',
    auth: 'none',
    keys: [],
    example: 'https://img75.pixhost.to/images/69/{id}_img.png',
    upload: pixhost,
  },
  {
    id: 'sxcu',
    accepts: 'any',
    name: 'SXCU',
    site: 'https://sxcu.net/',
    auth: 'none',
    keys: [],
    example: 'https://sxcu.net/{id}.png',
    async upload(ctx) {
      const fd = formData([['file', bare(ctx.file)]])
      const out = await readJson(await post(ctx, 'https://sxcu.net/api/files/create', fd), 'sxcu')
      return `${out.url}.${ctx.file.ext}`
    },
  },
  {
    id: 'imgur',
    accepts: 'media',
    name: 'Imgur',
    site: 'https://imgur.com/',
    auth: 'none',
    keys: [],
    example: 'https://i.imgur.com/{id}.png',
    async upload(ctx) {
      // Imgur's public web client id, used by the site itself; no personal key.
      const clientId = 'dd32dd3c6aaa9a0'
      const video = ctx.file.kind === 'video'
      const fd = formData([[video ? 'video' : 'image', bare(ctx.file)]])
      const res = await post(ctx, video ? 'https://api.imgur.com/3/upload' : 'https://api.imgur.com/3/image', fd, {
        authorization: `Client-ID ${clientId}`,
      })
      return (await readJson(res, 'imgur'))?.data?.link
    },
  },
  {
    id: 'freeimage',
    accepts: 'image',
    name: 'Freeimage.host',
    site: 'https://freeimage.host/',
    auth: 'none',
    keys: [],
    example: 'https://iili.io/{id}.png',
    upload: ctx => chevereto(ctx, 'https://freeimage.host', 'freeimage'),
  },
  {
    id: 'imgbb',
    accepts: 'image',
    name: 'ImgBB',
    site: 'https://imgbb.com/',
    auth: 'none',
    keys: [],
    example: 'https://i.ibb.co/{id}/image.png',
    upload: ctx => chevereto(ctx, 'https://imgbb.com', 'imgbb'),
  },
  {
    id: 'uploadcare',
    accepts: 'any',
    name: 'Uploadcare',
    site: 'https://uploadcare.com/',
    auth: 'none',
    keys: [],
    retention: '24 hours',
    example: 'https://ucarecdn.com/{id}/img.png',
    async upload(ctx) {
      // Uploadcare's official public demo key (from their docs). Files are
      // uploaded unstored, so they are kept about 24 hours. No personal key.
      const fd = formData([
        ['UPLOADCARE_PUB_KEY', 'demopublickey'],
        ['UPLOADCARE_STORE', '0'],
        ['filename', named2(ctx.file)],
      ])
      const out = await readJson(await post(ctx, 'https://upload.uploadcare.com/base/', fd), 'uploadcare')
      // The response key matches the field name the file was sent under.
      return out?.filename ? `https://ucarecdn.com/${out.filename}/${stem(ctx.file)}.${ctx.file.ext}` : ''
    },
  },
  {
    id: 'litterbox',
    accepts: 'any',
    name: 'Litterbox',
    site: 'https://litterbox.catbox.moe/',
    auth: 'none',
    keys: [],
    retention: '1 hour',
    example: 'https://litter.catbox.moe/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['reqtype', 'fileupload'],
        ['time', '1h'],
        ['fileNameLength', '16'],
        ['fileToUpload', named2(ctx.file)],
      ])
      return (await readText(await post(ctx, 'https://litterbox.catbox.moe/resources/internals/api.php', fd), 'litterbox')).trim()
    },
  },
  {
    id: 'pomf',
    accepts: 'any',
    name: 'Pomf (lain.la)',
    site: 'https://pomf.lain.la/',
    auth: 'none',
    keys: [],
    example: 'https://pomf2.lain.la/f/{id}.png',
    async upload(ctx) {
      const fd = formData([['files[]', named2(ctx.file)]])
      const out = await readJson(await post(ctx, 'https://pomf.lain.la/upload.php', fd), 'pomf')
      const file = out?.files?.[0]
      if (!file?.url) throw new UpstreamError('pomf returned no files')
      return file.url
    },
  },
  {
    id: 'tempsh',
    accepts: 'any',
    name: 'temp.sh',
    site: 'https://temp.sh/',
    auth: 'none',
    keys: [],
    retention: '3 days',
    example: 'https://temp.sh/{id}/{name}',
    async upload(ctx) {
      const fd = formData([['file', named2(ctx.file)]])
      return (await readText(await post(ctx, 'https://temp.sh/upload', fd), 'temp.sh')).trim()
    },
  },
  {
    id: 'tmpfiles',
    accepts: 'any',
    name: 'Tmpfiles',
    site: 'https://tmpfiles.org/',
    auth: 'none',
    keys: [],
    retention: '1 hour',
    example: 'https://tmpfiles.org/{id}/{name}',
    async upload(ctx) {
      const fd = formData([['file', named2(ctx.file)]])
      const out = await readJson(await post(ctx, 'https://tmpfiles.org/api/v1/upload', fd), 'tmpfiles')
      const url = out?.data?.url
      if (!url) throw new UpstreamError(out?.message ? `tmpfiles: ${out.message}` : 'tmpfiles returned no url')
      return url
    },
  },
]

const BY_ID = new Map(PROVIDERS.map(p => [p.id, p]))

function getProvider(id) {
  return BY_ID.get(String(id || '').toLowerCase()) || null
}

function publicInfo(provider, serverKeys = {}) {
  return {
    id: provider.id,
    name: provider.name,
    site: provider.site,
    auth: provider.auth,
    accepts: provider.accepts,
    example: provider.example,
    ...(provider.retention ? { retention: provider.retention } : {}),
    keys: [],
    serverConfigured: true,
  }
}

module.exports = { PROVIDERS, getProvider, publicInfo }
