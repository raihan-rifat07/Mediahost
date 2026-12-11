const { UpstreamError, InputError, readText, readJson, formData, basic, request } = require('./http')

const stem = f => (f.image ? 'img' : 'file')
const cleanName = f => {
  const base = /\.[a-z0-9]{1,8}$/i.test(f.name || '') ? f.name : `file.${f.ext}`
  return base.replace(/[\r\n"\\/]/g, '_')
}
const named = f => ({ data: f.data, filename: f.image ? `img.${f.ext}` : cleanName(f), type: f.mime })
const named2 = f => ({ data: f.data, filename: f.image ? `img.${f.ext}` : cleanName(f) })
const bare = f => ({ data: f.data, filename: f.image ? 'image' : cleanName(f), ...(f.image ? {} : { type: f.mime }) })

const post = (ctx, url, body, headers = {}) => request(ctx.fetch, url, { method: 'POST', body, headers })

// Keyed providers read their credentials from ctx.keys (server env vars or
// the browser's X-Host-Keys header). A missing key fails fast with a clear
// 400 instead of a confusing upstream 401. Restored in v3.0.0.
const key = (ctx, env) => {
  const value = ctx.keys[env]
  if (!value) throw new InputError(`please set ${env}`, 400)
  return value
}

const k = (env, label, extra = {}) => ({ env, label, secret: true, ...extra })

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
  if (!server || !/^[a-z0-9-]+$/i.test(String(server.name || ''))) {
    throw new UpstreamError('gofile returned no servers')
  }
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
  // show_url comes from the upstream reply; only fetch it if it really
  // points back at pixhost, never at an arbitrary/internal address.
  try {
    const parsed = new URL(showUrl)
    if (parsed.protocol !== 'https:' || !(parsed.hostname === 'pixhost.to' || parsed.hostname.endsWith('.pixhost.to'))) return ''
  } catch {
    return ''
  }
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

// FastPic (fastpic.org) — the site's own upload form fields, replayed through
// the ?api=1 endpoint, which returns the same fields as XML. The site blocks
// bare curl/default UAs ("uploading are not allowed"), so a browser UA is
// sent. Options verified live 2026-11-30: resize 1000x800 -> 500x400,
// rotate 90 -> 800x1000. The XML also carries thumb/view/session links.
const FASTPIC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
const FASTPIC_SIZES = ['150', '320', '500', '640', '800']
const FASTPIC_ROTATES = ['0', '90', '180', '270']

function fastpicFields(ctx) {
  const o = ctx.options && typeof ctx.options === 'object' ? ctx.options : {}
  const fields = [
    ['method', 'file'],
    ['uploading', '1'],
  ]
  const thumb = ['size', 'text', 'filename', 'no'].includes(String(o.thumb || '')) ? String(o.thumb) : 'no'
  fields.push(['check_thumb', thumb])
  if (thumb === 'text' && o.thumb_text) fields.push(['thumb_text', String(o.thumb_text).slice(0, 100)])
  if (thumb !== 'no') {
    const size = Math.min(400, Math.max(50, parseInt(o.thumb_size, 10) || 150))
    fields.push(['thumb_size', String(size)])
    if (o.thumb_vertical) fields.push(['check_thumb_size_vertical', '1'])
  }
  if (o.resize) {
    const size = FASTPIC_SIZES.includes(String(o.resize)) ? String(o.resize) : '500'
    fields.push(['check_orig_resize', '1'], ['orig_resize', size], ['res_select', size])
  }
  if (o.rotate) {
    const rot = FASTPIC_ROTATES.includes(String(o.rotate)) ? String(o.rotate) : '0'
    fields.push(['check_orig_rotate', '1'], ['orig_rotate', rot])
  }
  if (o.optimization) {
    fields.push(['check_optimization', 'on'])
    if (o.jpeg_quality != null) {
      fields.push(['jpeg_quality', String(Math.min(100, Math.max(1, parseInt(o.jpeg_quality, 10) || 75)))])
    }
  }
  if (o.poster) fields.push(['check_poster', 'on'])
  fields.push(['file1', bare(ctx.file)])
  return fields
}

async function fastpic(ctx) {
  const fd = formData(fastpicFields(ctx))
  const body = await readText(await post(ctx, 'https://fastpic.org/upload?api=1', fd, { 'user-agent': FASTPIC_UA }), 'fastpic')
  const link = tag(body, 'imagepath')
  if (!link) {
    const error = tag(body, 'error')
    throw new UpstreamError(error ? `fastpic error: ${error.replace(/<[^>]+>/g, ' ').trim()}` : 'image link not found in fastpic response')
  }
  const links = {}
  const thumb = tag(body, 'thumbpath')
  if (thumb) links.thumb = thumb
  const view = tag(body, 'viewurl') || tag(body, 'viewfullurl')
  if (view) links.view = view
  const session = tag(body, 'sessionurl')
  if (session) links.session = session
  return Object.keys(links).length ? { url: link, links } : link
}

// The registry mixes keyless hosts (auth 'none') and keyed hosts
// (auth 'required') added back in v3.0.0. Keyed hosts stay dormant until
// their env key (or a browser key) is set — see README "Keyed hosts".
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
    options: [
      { name: 'thumb', label: 'Thumbnail caption', type: 'select', values: ['size', 'text', 'filename', 'no'], default: 'no' },
      { name: 'thumb_text', label: 'Thumbnail text', type: 'string' },
      { name: 'thumb_size', label: 'Thumbnail size (px, 50-400)', type: 'number', default: 150 },
      { name: 'thumb_vertical', label: 'Vertical thumbnail size', type: 'boolean' },
      { name: 'resize', label: 'Resize original to', type: 'select', values: ['150', '320', '500', '640', '800'] },
      { name: 'rotate', label: 'Rotate original (degrees)', type: 'select', values: ['0', '90', '180', '270'] },
      { name: 'jpeg_quality', label: 'JPEG quality (1-100)', type: 'number', default: 75 },
      { name: 'optimization', label: 'Optimize (JPEG recompress)', type: 'boolean' },
      { name: 'poster', label: 'Poster (lift hotlink limits)', type: 'boolean' },
    ],
    upload: fastpic,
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
      return out?.link ? `${out.link}${out.ext || ''}` : ''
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
      return out?.url ? `${out.url}.${ctx.file.ext}` : ''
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
  {
    id: 'x0at',
    accepts: 'any',
    name: 'x0.at',
    site: 'https://x0.at/',
    auth: 'none',
    keys: [],
    example: 'https://x0.at/{id}.png',
    async upload(ctx) {
      const fd = formData([['file', bare(ctx.file)]])
      return (await readText(await post(ctx, 'https://x0.at/', fd), 'x0.at')).trim()
    },
  },
  {
    id: 'uguu',
    accepts: 'any',
    name: 'Uguu',
    site: 'https://uguu.se/',
    auth: 'none',
    keys: [],
    retention: '3 hours',
    example: 'https://n.uguu.se/{id}.png',
    async upload(ctx) {
      const fd = formData([['files[]', named2(ctx.file)]])
      const out = await readJson(await post(ctx, 'https://uguu.se/upload.php', fd), 'uguu')
      const file = out?.files?.[0]
      if (!file?.url) throw new UpstreamError('uguu returned no files')
      return file.url
    },
  },
  {
    id: 'pomf2',
    accepts: 'any',
    name: 'Pomf2',
    site: 'https://pomf2.lain.la/',
    auth: 'none',
    keys: [],
    example: 'https://pomf2.lain.la/f/{id}.png',
    async upload(ctx) {
      const fd = formData([['files[]', named2(ctx.file)]])
      const out = await readJson(await post(ctx, 'https://pomf2.lain.la/upload.php', fd), 'pomf2')
      const file = out?.files?.[0]
      if (!file?.url) throw new UpstreamError('pomf2 returned no files')
      return file.url
    },
  },
  // --- Keyed hosts (auth 'required', restored in v3.0.0 from the v1.0.0
  // protocols). Each one stays dormant until its key is set on the server
  // (env var) or in the browser (Picbeds page / X-Host-Keys header). None of
  // these uploads could be live-verified here — they need a real key — so
  // they ship per the v1 protocol and the host's documented API.
  {
    id: 'cloudinary',
    accepts: 'any',
    name: 'Cloudinary',
    site: 'https://cloudinary.com/',
    auth: 'required',
    keys: [
      k('CLOUDINARY_CLOUD_NAME', 'Cloud name', { secret: false }),
      k('CLOUDINARY_API_KEY', 'API key'),
      k('CLOUDINARY_API_SECRET', 'API secret'),
    ],
    example: 'https://res.cloudinary.com/{cloud}/image/upload/{id}.png',
    async upload(ctx) {
      const cloud = key(ctx, 'CLOUDINARY_CLOUD_NAME')
      const apiKey = key(ctx, 'CLOUDINARY_API_KEY')
      const secret = key(ctx, 'CLOUDINARY_API_SECRET')
      const fd = formData([['file', named2(ctx.file)]])
      const resource = ctx.file.image ? 'image' : 'auto'
      const res = await post(ctx, `https://api.cloudinary.com/v1_1/${cloud}/${resource}/upload`, fd, {
        authorization: basic(apiKey, secret),
      })
      return (await readJson(res, 'cloudinary'))?.secure_url
    },
  },
  {
    id: 'filepost',
    accepts: 'any',
    name: 'FilePost',
    site: 'https://filepost.dev/',
    auth: 'required',
    keys: [k('FILEPOST_KEY', 'API key')],
    example: 'https://cdn.filepost.dev/file/.../{id}.png',
    async upload(ctx) {
      const fd = formData([['file', named(ctx.file)]])
      const res = await post(ctx, 'https://filepost.dev/v1/upload', fd, { 'x-api-key': key(ctx, 'FILEPOST_KEY') })
      return (await readJson(res, 'filepost'))?.url
    },
  },
  {
    id: 'gyazo',
    accepts: 'image',
    name: 'Gyazo',
    site: 'https://gyazo.com/',
    auth: 'required',
    keys: [k('GYAZO_TOKEN', 'Access token')],
    example: 'https://i.gyazo.com/{id}.png',
    async upload(ctx) {
      const fd = formData([['imagedata', bare(ctx.file)]])
      const res = await post(ctx, 'https://upload.gyazo.com/api/upload', fd, {
        authorization: `Bearer ${key(ctx, 'GYAZO_TOKEN')}`,
      })
      return (await readJson(res, 'gyazo'))?.url
    },
  },
  {
    id: 'imageban',
    accepts: 'image',
    name: 'ImageBan',
    site: 'https://imageban.ru/',
    auth: 'required',
    keys: [k('IMAGEBAN_TOKEN', 'API token')],
    example: 'https://i2.imageban.ru/out/2022/07/30/{id}.png',
    async upload(ctx) {
      const fd = formData([['image', bare(ctx.file)]])
      const res = await post(ctx, 'https://api.imageban.ru/v1', fd, {
        authorization: `TOKEN ${key(ctx, 'IMAGEBAN_TOKEN')}`,
      })
      return (await readJson(res, 'imageban'))?.data?.link
    },
  },
  {
    id: 'imagekit',
    accepts: 'any',
    name: 'ImageKit',
    site: 'https://imagekit.io/',
    auth: 'required',
    keys: [k('IMAGEKIT_PRIVATE_KEY', 'Private key')],
    example: 'https://ik.imagekit.io/{id}/img_{id}.png',
    async upload(ctx) {
      const filename = `${stem(ctx.file)}.${ctx.file.ext}`
      const fd = formData([
        ['fileName', filename],
        ['file', named2(ctx.file)],
      ])
      const res = await post(ctx, 'https://upload.imagekit.io/api/v1/files/upload', fd, {
        authorization: basic(key(ctx, 'IMAGEKIT_PRIVATE_KEY'), ''),
      })
      return (await readJson(res, 'imagekit'))?.url
    },
  },
  {
    id: 'imgchest',
    accepts: 'media',
    name: 'Imgchest',
    site: 'https://imgchest.com/',
    auth: 'required',
    keys: [k('IMGCHEST_KEY', 'API key')],
    example: 'https://cdn.imgchest.com/files/{id}.png',
    async upload(ctx) {
      const fd = formData([['images[]', named2(ctx.file)]])
      const res = await post(ctx, 'https://api.imgchest.com/v1/post', fd, {
        authorization: `Bearer ${key(ctx, 'IMGCHEST_KEY')}`,
      })
      const image = (await readJson(res, 'imgchest'))?.data?.images?.[0]
      if (!image) throw new UpstreamError('imgchest returned no images')
      return image.link
    },
  },
  {
    id: 'imghippo',
    accepts: 'image',
    name: 'Imghippo',
    site: 'https://imghippo.com/',
    auth: 'required',
    keys: [k('IMGHIPPO_KEY', 'API key')],
    example: 'https://i.imghippo.com/files/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['api_key', key(ctx, 'IMGHIPPO_KEY')],
        ['file', named2(ctx.file)],
      ])
      return (await readJson(await post(ctx, 'https://api.imghippo.com/v1/upload', fd), 'imghippo'))?.data?.url
    },
  },
  {
    id: 'imglink',
    accepts: 'image',
    name: 'ImgLink',
    site: 'https://imglink.cc/',
    auth: 'required',
    keys: [k('IMGLINK_KEY', 'API key')],
    example: 'https://imglink.cc/cdn/{id}.png',
    async upload(ctx) {
      const fd = formData([['file', named(ctx.file)]])
      const res = await post(ctx, 'https://imglink.cc/api/v1/upload', fd, { 'x-api-key': key(ctx, 'IMGLINK_KEY') })
      return (await readJson(res, 'imglink'))?.url
    },
  },
  {
    id: 'lensdump',
    accepts: 'image',
    name: 'Lensdump',
    site: 'https://lensdump.com/',
    auth: 'required',
    keys: [k('LENSDUMP_KEY', 'API key')],
    example: 'https://i.lensdump.com/i/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['key', key(ctx, 'LENSDUMP_KEY')],
        ['source', bare(ctx.file)],
      ])
      return (await readJson(await post(ctx, 'https://lensdump.com/api/1/upload', fd), 'lensdump'))?.image?.url
    },
  },
  {
    id: 'pixeldrain',
    accepts: 'any',
    name: 'Pixeldrain',
    site: 'https://pixeldrain.com/',
    auth: 'required',
    keys: [k('PIXELDRAIN_KEY', 'API key')],
    example: 'https://pixeldrain.com/api/file/{id}',
    async upload(ctx) {
      const fd = formData([['file', bare(ctx.file)]])
      const res = await post(ctx, 'https://pixeldrain.com/api/file', fd, {
        authorization: basic('', key(ctx, 'PIXELDRAIN_KEY')),
      })
      const out = await readJson(res, 'pixeldrain')
      return out?.id ? `https://pixeldrain.com/api/file/${out.id}` : ''
    },
  },
  {
    id: 'pixvid',
    accepts: 'image',
    name: 'Pixvid',
    site: 'https://pixvid.org/',
    auth: 'required',
    keys: [k('PIXVID_KEY', 'API key')],
    example: 'https://pixvid.org/images/2022/07/30/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['format', 'json'],
        ['source', bare(ctx.file)],
      ])
      const res = await post(ctx, 'https://pixvid.org/api/1/upload', fd, { 'x-api-key': key(ctx, 'PIXVID_KEY') })
      return (await readJson(res, 'pixvid'))?.image?.url
    },
  },
  {
    id: 'postimages',
    accepts: 'image',
    name: 'Postimages',
    site: 'https://postimages.org/',
    auth: 'required',
    keys: [k('POSTIMAGES_KEY', 'API key')],
    example: 'https://i.postimg.cc/{id}/img.png',
    async upload(ctx) {
      const body = new URLSearchParams({
        key: key(ctx, 'POSTIMAGES_KEY'),
        image: ctx.file.data.toString('base64'),
        name: 'img',
        type: 'jpg',
        version: '1.0.1',
        o: '2b819584285c102318568238c7d4a4c7',
        m: 'fb733cccce28e7db3ff9f17d7ccff3d1',
      })
      const text = await readText(await post(ctx, 'https://api.postimage.org/1/upload', body), 'postimages')
      const link = tag(text, 'hotlink')
      if (!link) throw new UpstreamError('hotlink not found in postimages response')
      return link
    },
  },
  {
    id: 'redacted',
    accepts: 'image',
    name: 'Redacted',
    site: 'https://redacted.sh/',
    auth: 'required',
    keys: [k('REDACTED_API_KEY', 'API key')],
    example: 'https://redacted.sh/i/{id}.png',
    async upload(ctx) {
      const fd = formData([['file', named(ctx.file)]])
      const res = await post(ctx, 'https://redacted.sh/ajax.php?action=upload_image', fd, {
        authorization: key(ctx, 'REDACTED_API_KEY'),
      })
      return (await readJson(res, 'redacted'))?.response?.url
    },
  },
  {
    id: 'thumbsnap',
    accepts: 'media',
    name: 'ThumbSnap',
    site: 'https://thumbsnap.com/',
    auth: 'required',
    keys: [k('THUMBSNAP_KEY', 'API key')],
    example: 'https://thumbsnap.com/i/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['key', key(ctx, 'THUMBSNAP_KEY')],
        ['media', bare(ctx.file)],
      ])
      return (await readJson(await post(ctx, 'https://thumbsnap.com/api/upload', fd), 'thumbsnap'))?.data?.media
    },
  },
  {
    id: 'tixte',
    accepts: 'any',
    name: 'Tixte',
    site: 'https://tixte.com/',
    auth: 'required',
    keys: [k('TIXTE_KEY', 'API key')],
    example: 'https://{domain}.tixte.co/r/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['payload_json', '{"random":true}'],
        ['file', named2(ctx.file)],
      ])
      const res = await post(ctx, 'https://api.tixte.com/v1/upload', fd, { authorization: key(ctx, 'TIXTE_KEY') })
      return (await readJson(res, 'tixte'))?.data?.direct_url
    },
  },
  {
    id: 'uplio',
    accepts: 'image',
    name: 'Upl.io',
    site: 'https://upl.io/',
    auth: 'required',
    keys: [k('UPLIO_KEY', 'API key')],
    example: 'https://upl.io/i/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['key', key(ctx, 'UPLIO_KEY')],
        ['file', named2(ctx.file)],
      ])
      const text = (await readText(await post(ctx, 'https://upl.io', fd), 'uplio')).trim()
      const cut = text.lastIndexOf('/')
      if (cut === -1) throw new UpstreamError('unexpected uplio response format')
      const host = text.slice(0, cut)
      const uid = text.slice(cut + 1)
      const dot = uid.lastIndexOf('.')
      const base = dot === -1 ? uid : uid.slice(0, dot)
      return `${host}/i/${base}.${ctx.file.ext}`
    },
  },
  {
    id: 'vgy',
    accepts: 'image',
    name: 'vgy.me',
    site: 'https://vgy.me/',
    auth: 'required',
    keys: [k('VGY_KEY', 'User key')],
    example: 'https://i.vgy.me/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['userkey', key(ctx, 'VGY_KEY')],
        ['file[]', named2(ctx.file)],
      ])
      return (await readJson(await post(ctx, 'https://vgy.me/upload', fd), 'vgy'))?.image
    },
  },
  {
    id: 'zpic',
    accepts: 'image',
    name: 'ZPic',
    site: 'https://zpic.org/',
    auth: 'required',
    keys: [k('ZPIC_KEY', 'API key')],
    example: 'https://zpi.cx/b/{id}.png',
    async upload(ctx) {
      // v1 used zpic.biz; the site moved to zpic.org (endpoint not
      // live-verified — it needs a key anyway).
      const fd = formData([
        ['format', 'json'],
        ['source', bare(ctx.file)],
      ])
      const res = await post(ctx, 'https://zpic.org/api/1/upload', fd, { 'x-api-key': key(ctx, 'ZPIC_KEY') })
      return (await readJson(res, 'zpic'))?.image?.url
    },
  },
]

const BY_ID = new Map(PROVIDERS.map(p => [p.id, p]))

function getProvider(id) {
  return BY_ID.get(String(id || '').toLowerCase()) || null
}

function publicInfo(provider, serverKeys = {}) {
  const required = provider.keys.filter(item => !item.optional)
  return {
    id: provider.id,
    name: provider.name,
    site: provider.site,
    auth: provider.auth,
    accepts: provider.accepts,
    example: provider.example,
    ...(provider.retention ? { retention: provider.retention } : {}),
    ...(provider.options ? { options: provider.options } : {}),
    keys: provider.keys.map(({ env, label, secret, optional }) => ({
      env,
      label,
      secret: Boolean(secret),
      optional: Boolean(optional),
    })),
    serverConfigured: required.length === 0 || required.every(item => Boolean(serverKeys[item.env])),
  }
}

module.exports = { PROVIDERS, getProvider, publicInfo }
