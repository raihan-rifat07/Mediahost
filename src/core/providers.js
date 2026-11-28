const { UpstreamError, InputError, readText, readJson, formData, basic, request } = require('./http')

const stem = f => (f.image ? 'img' : 'file')
const cleanName = f => {
  const base = /\.[a-z0-9]{1,8}$/i.test(f.name || '') ? f.name : `file.${f.ext}`
  return base.replace(/[\r\n"\\/]/g, '_')
}
const named = f => ({ data: f.data, filename: f.image ? `img.${f.ext}` : cleanName(f), type: f.mime })
const named2 = f => ({ data: f.data, filename: f.image ? `img.${f.ext}` : cleanName(f) })
const bare = f => ({ data: f.data, filename: f.image ? 'image' : cleanName(f), ...(f.image ? {} : { type: f.mime }) })

const key = (ctx, env) => {
  const value = ctx.keys[env]
  if (!value) throw new InputError(`please set ${env}`, 400)
  return value
}

const tag = (body, name) => {
  const start = body.indexOf(`<${name}>`)
  if (start === -1) return null
  const rest = body.slice(start + name.length + 2)
  const end = rest.indexOf(`</${name}>`)
  if (end === -1) return null
  const inner = rest.slice(0, end).trim()
  return inner || null
}

const post = (ctx, url, body, headers = {}) => request(ctx.fetch, url, { method: 'POST', body, headers })

const k = (env, label, extra = {}) => ({ env, label, secret: true, ...extra })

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
    auth: 'optional',
    keys: [k('IMGUR_CLIENT_ID', 'Client ID', { optional: true, secret: false })],
    example: 'https://i.imgur.com/{id}.png',
    async upload(ctx) {
      const clientId = ctx.keys.IMGUR_CLIENT_ID || 'dd32dd3c6aaa9a0'
      const video = ctx.file.kind === 'video'
      const fd = formData([[video ? 'video' : 'image', bare(ctx.file)]])
      const res = await post(ctx, video ? 'https://api.imgur.com/3/upload' : 'https://api.imgur.com/3/image', fd, {
        authorization: `Client-ID ${clientId}`,
      })
      return (await readJson(res, 'imgur'))?.data?.link
    },
  },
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
      return (await readJson(res, 'cloudinary')).secure_url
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
      return (await readJson(res, 'filepost')).url
    },
  },
  {
    id: 'freeimage',
    accepts: 'image',
    name: 'Freeimage.host',
    site: 'https://freeimage.host/',
    auth: 'required',
    keys: [k('FREEIMAGE_KEY', 'API key')],
    example: 'https://iili.io/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['key', key(ctx, 'FREEIMAGE_KEY')],
        ['source', bare(ctx.file)],
      ])
      return (await readJson(await post(ctx, 'https://freeimage.host/api/1/upload', fd), 'freeimage'))?.image?.url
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
      return (await readJson(res, 'gyazo')).url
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
      return (await readJson(res, 'imagekit')).url
    },
  },
  {
    id: 'imgbb',
    accepts: 'image',
    name: 'ImgBB',
    site: 'https://imgbb.com/',
    auth: 'required',
    keys: [k('IMGBB_KEY', 'API key')],
    example: 'https://i.ibb.co/{id}/image.png',
    async upload(ctx) {
      const fd = formData([
        ['key', key(ctx, 'IMGBB_KEY')],
        ['image', bare(ctx.file)],
      ])
      return (await readJson(await post(ctx, 'https://api.imgbb.com/1/upload', fd), 'imgbb'))?.data?.url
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
      return (await readJson(res, 'imglink')).url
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
    id: 'uploadcare',
    accepts: 'any',
    name: 'Uploadcare',
    site: 'https://uploadcare.com/',
    auth: 'required',
    keys: [k('UPLOADCARE_KEY', 'Public key')],
    example: 'https://ucarecdn.com/{id}/img.png',
    async upload(ctx) {
      const fd = formData([
        ['UPLOADCARE_PUB_KEY', key(ctx, 'UPLOADCARE_KEY')],
        ['UPLOADCARE_STORE', '1'],
        ['filename', named2(ctx.file)],
      ])
      const out = await readJson(await post(ctx, 'https://upload.uploadcare.com/base/', fd), 'uploadcare')
      return out?.filename ? `https://ucarecdn.com/${out.filename}/${stem(ctx.file)}.${ctx.file.ext}` : ''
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
      return (await readJson(await post(ctx, 'https://vgy.me/upload', fd), 'vgy')).image
    },
  },
  {
    id: 'zpic',
    accepts: 'image',
    name: 'ZPic',
    site: 'https://zpic.biz/',
    auth: 'required',
    keys: [k('ZPIC_KEY', 'API key')],
    example: 'https://zpi.cx/b/{id}.png',
    async upload(ctx) {
      const fd = formData([
        ['format', 'json'],
        ['source', bare(ctx.file)],
      ])
      const res = await post(ctx, 'https://zpic.biz/api/1/upload', fd, { 'x-api-key': key(ctx, 'ZPIC_KEY') })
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
