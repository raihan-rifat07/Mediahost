const test = require('node:test')
const assert = require('node:assert/strict')
const { PROVIDERS, getProvider } = require('../src/core/providers')
const { uploadFile } = require('../src/core/upload')

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)])

const KEYS = {
  CLOUDINARY_CLOUD_NAME: 'demo',
  CLOUDINARY_API_KEY: 'ck',
  CLOUDINARY_API_SECRET: 'cs',
  FILEPOST_KEY: 'k1',
  FREEIMAGE_KEY: 'k2',
  GYAZO_TOKEN: 'k3',
  IMAGEBAN_TOKEN: 'k4',
  IMAGEKIT_PRIVATE_KEY: 'k5',
  IMGBB_KEY: 'k6',
  IMGHIPPO_KEY: 'k7',
  IMGCHEST_KEY: 'k8',
  IMGLINK_KEY: 'k9',
  LENSDUMP_KEY: 'k10',
  PIXELDRAIN_KEY: 'k11',
  PIXVID_KEY: 'k12',
  POSTIMAGES_KEY: 'k13',
  REDACTED_API_KEY: 'k14',
  THUMBSNAP_KEY: 'k15',
  TIXTE_KEY: 'k16',
  UPLIO_KEY: 'k17',
  UPLOADCARE_KEY: 'k18',
  VGY_KEY: 'k19',
  ZPIC_KEY: 'k20',
}

function json(body, init = {}) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init })
}

function text(body, init = {}) {
  return new Response(body, { status: 200, ...init })
}

const SCRIPT = {
  beeimg: () => json({ files: { url: '//beeimg.com/images/abc.png' } }),
  catbox: () => text('https://files.catbox.moe/abc.png\n'),
  fastpic: () => text('<root><imagepath> https://i1.fastpic.org/big/abc.png </imagepath></root>'),
  kappa: () => json({ link: 'https://kappa.lol/abc', ext: '.png' }),
  sxcu: () => json({ url: 'https://sxcu.net/abc' }),
  imgur: () => json({ data: { link: 'https://i.imgur.com/abc.png' } }),
  cloudinary: () => json({ secure_url: 'https://res.cloudinary.com/demo/image/upload/abc.png' }),
  filepost: () => json({ url: 'https://cdn.filepost.dev/abc.png' }),
  freeimage: () => json({ image: { url: 'https://iili.io/abc.png' } }),
  gyazo: () => json({ url: 'https://i.gyazo.com/abc.png' }),
  imageban: () => json({ data: { link: 'https://i2.imageban.ru/out/abc.png' } }),
  imagekit: () => json({ url: 'https://ik.imagekit.io/x/abc.png' }),
  imgbb: () => json({ data: { url: 'https://i.ibb.co/abc/image.png' } }),
  imgchest: () => json({ data: { images: [{ link: 'https://cdn.imgchest.com/files/abc.png' }] } }),
  imghippo: () => json({ data: { url: 'https://i.imghippo.com/files/abc.png' } }),
  imglink: () => json({ url: 'https://imglink.cc/cdn/abc.png' }),
  lensdump: () => json({ image: { url: 'https://i.lensdump.com/i/abc.png' } }),
  pixeldrain: () => json({ id: 'XYZ' }),
  pixvid: () => json({ image: { url: 'https://pixvid.org/images/abc.png' } }),
  postimages: () => text('<r><hotlink>https://i.postimg.cc/abc/img.png</hotlink></r>'),
  redacted: () => json({ response: { url: 'https://redacted.sh/i/abc.png' } }),
  thumbsnap: () => json({ data: { media: 'https://thumbsnap.com/i/abc.png' } }),
  tixte: () => json({ data: { direct_url: 'https://me.tixte.co/r/abc.png' } }),
  uplio: () => text('https://upl.io/UID123.jpg'),
  uploadcare: () => json({ filename: 'uuid-1' }),
  vgy: () => json({ image: 'https://i.vgy.me/abc.png' }),
  zpic: () => json({ image: { url: 'https://zpi.cx/b/abc.png' } }),
}

const EXPECT = {
  beeimg: 'https://beeimg.com/images/abc.png',
  catbox: 'https://files.catbox.moe/abc.png',
  fastpic: 'https://i1.fastpic.org/big/abc.png',
  kappa: 'https://kappa.lol/abc.png',
  sxcu: 'https://sxcu.net/abc.png',
  imgur: 'https://i.imgur.com/abc.png',
  cloudinary: 'https://res.cloudinary.com/demo/image/upload/abc.png',
  filepost: 'https://cdn.filepost.dev/abc.png',
  freeimage: 'https://iili.io/abc.png',
  gyazo: 'https://i.gyazo.com/abc.png',
  imageban: 'https://i2.imageban.ru/out/abc.png',
  imagekit: 'https://ik.imagekit.io/x/abc.png',
  imgbb: 'https://i.ibb.co/abc/image.png',
  imgchest: 'https://cdn.imgchest.com/files/abc.png',
  imghippo: 'https://i.imghippo.com/files/abc.png',
  imglink: 'https://imglink.cc/cdn/abc.png',
  lensdump: 'https://i.lensdump.com/i/abc.png',
  pixeldrain: 'https://pixeldrain.com/api/file/XYZ',
  pixvid: 'https://pixvid.org/images/abc.png',
  postimages: 'https://i.postimg.cc/abc/img.png',
  redacted: 'https://redacted.sh/i/abc.png',
  thumbsnap: 'https://thumbsnap.com/i/abc.png',
  tixte: 'https://me.tixte.co/r/abc.png',
  uplio: 'https://upl.io/i/UID123.png',
  uploadcare: 'https://ucarecdn.com/uuid-1/img.png',
  vgy: 'https://i.vgy.me/abc.png',
  zpic: 'https://zpi.cx/b/abc.png',
}

function recorder(handler) {
  const calls = []
  const impl = async (url, init = {}) => {
    const entry = { url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body }
    calls.push(entry)
    return handler(entry)
  }
  return { impl, calls }
}

function fields(body) {
  const out = {}
  if (body instanceof FormData) {
    for (const [name, value] of body.entries()) out[name] = typeof value === 'string' ? value : { filename: value.name, type: value.type }
  } else if (body instanceof URLSearchParams) {
    for (const [name, value] of body.entries()) out[name] = value
  }
  return out
}

for (const id of Object.keys(SCRIPT)) {
  test(`${id} uploads and parses the response`, async () => {
    const { impl, calls } = recorder(() => SCRIPT[id]())
    const result = await uploadFile({ hostId: id, name: 'photo.png', data: PNG, keys: KEYS, fetchImpl: impl })
    assert.equal(result.url, EXPECT[id])
    assert.equal(calls.length, 1)
    assert.equal(calls[0].method, 'POST')
  })
}

test('imgur falls back to the public client id', async () => {
  const { impl, calls } = recorder(() => SCRIPT.imgur())
  await uploadFile({ hostId: 'imgur', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl })
  assert.equal(calls[0].headers.authorization, 'Client-ID dd32dd3c6aaa9a0')
  await uploadFile({ hostId: 'imgur', name: 'a.png', data: PNG, keys: { IMGUR_CLIENT_ID: 'mine' }, fetchImpl: impl })
  assert.equal(calls[1].headers.authorization, 'Client-ID mine')
})

test('keyed providers reject when the key is missing', async () => {
  for (const provider of PROVIDERS.filter(p => p.auth === 'required')) {
    const { impl } = recorder(() => text('x'))
    await assert.rejects(
      uploadFile({ hostId: provider.id, name: 'a.png', data: PNG, keys: {}, fetchImpl: impl }),
      /please set/,
      provider.id,
    )
  }
})

test('request shapes follow the imgup reference implementation', async () => {
  const cases = {
    catbox: c => {
      assert.equal(c.url, 'https://catbox.moe/user/api.php')
      const f = fields(c.body)
      assert.equal(f.reqtype, 'fileupload')
      assert.equal(f.fileToUpload.filename, 'image')
    },
    beeimg: c => {
      assert.equal(c.url, 'https://beeimg.com/api/upload/file/json/')
      assert.deepEqual(fields(c.body).file, { filename: 'img.png', type: 'image/png' })
    },
    cloudinary: c => {
      assert.equal(c.url, 'https://api.cloudinary.com/v1_1/demo/image/upload')
      assert.equal(c.headers.authorization, `Basic ${Buffer.from('ck:cs').toString('base64')}`)
    },
    fastpic: c => {
      assert.equal(c.url, 'https://fastpic.org/upload?api=1')
      const f = fields(c.body)
      assert.equal(f.method, 'file')
      assert.equal(f.check_thumb, 'no')
      assert.equal(f.uploading, '1')
      assert.equal(f.file1.filename, 'image')
    },
    filepost: c => assert.equal(c.headers['x-api-key'], 'k1'),
    freeimage: c => {
      const f = fields(c.body)
      assert.equal(f.key, 'k2')
      assert.equal(f.source.filename, 'image')
    },
    gyazo: c => {
      assert.equal(c.headers.authorization, 'Bearer k3')
      assert.equal(fields(c.body).imagedata.filename, 'image')
    },
    imageban: c => assert.equal(c.headers.authorization, 'TOKEN k4'),
    imagekit: c => {
      assert.equal(c.headers.authorization, `Basic ${Buffer.from('k5:').toString('base64')}`)
      assert.equal(fields(c.body).fileName, 'img.png')
    },
    imgbb: c => {
      const f = fields(c.body)
      assert.equal(f.key, 'k6')
      assert.equal(f.image.filename, 'image')
    },
    imgchest: c => {
      assert.equal(c.headers.authorization, 'Bearer k8')
      assert.equal(fields(c.body)['images[]'].filename, 'img.png')
    },
    imghippo: c => assert.equal(fields(c.body).api_key, 'k7'),
    imglink: c => {
      assert.equal(c.headers['x-api-key'], 'k9')
      assert.equal(fields(c.body).file.type, 'image/png')
    },
    kappa: c => assert.equal(fields(c.body).file.type, 'image/png'),
    lensdump: c => assert.equal(fields(c.body).key, 'k10'),
    pixeldrain: c => assert.equal(c.headers.authorization, `Basic ${Buffer.from(':k11').toString('base64')}`),
    pixvid: c => {
      assert.equal(c.headers['x-api-key'], 'k12')
      assert.equal(fields(c.body).format, 'json')
    },
    postimages: c => {
      const f = fields(c.body)
      assert.equal(f.key, 'k13')
      assert.equal(f.type, 'jpg')
      assert.equal(f.version, '1.0.1')
      assert.equal(f.o, '2b819584285c102318568238c7d4a4c7')
      assert.equal(f.m, 'fb733cccce28e7db3ff9f17d7ccff3d1')
      assert.equal(Buffer.from(f.image, 'base64').length, PNG.length)
    },
    redacted: c => {
      assert.equal(c.url, 'https://redacted.sh/ajax.php?action=upload_image')
      assert.equal(c.headers.authorization, 'k14')
    },
    sxcu: c => assert.equal(c.url, 'https://sxcu.net/api/files/create'),
    thumbsnap: c => {
      const f = fields(c.body)
      assert.equal(f.key, 'k15')
      assert.equal(f.media.filename, 'image')
    },
    tixte: c => {
      assert.equal(c.headers.authorization, 'k16')
      assert.equal(fields(c.body).payload_json, '{"random":true}')
    },
    uplio: c => {
      assert.equal(c.url, 'https://upl.io')
      assert.equal(fields(c.body).key, 'k17')
    },
    uploadcare: c => {
      const f = fields(c.body)
      assert.equal(f.UPLOADCARE_PUB_KEY, 'k18')
      assert.equal(f.UPLOADCARE_STORE, '1')
      assert.equal(f.filename.filename, 'img.png')
    },
    vgy: c => {
      const f = fields(c.body)
      assert.equal(f.userkey, 'k19')
      assert.equal(f['file[]'].filename, 'img.png')
    },
    zpic: c => {
      assert.equal(c.headers['x-api-key'], 'k20')
      assert.equal(fields(c.body).format, 'json')
    },
  }
  for (const [id, check] of Object.entries(cases)) {
    const { impl, calls } = recorder(() => SCRIPT[id]())
    await uploadFile({ hostId: id, name: 'p.png', data: PNG, keys: KEYS, fetchImpl: impl })
    check(calls[0])
  }
})

test('gofile resolves a server first', async () => {
  const { impl, calls } = recorder(c =>
    c.url === 'https://api.gofile.io/servers'
      ? json({ data: { servers: [{ name: 'store9' }] } })
      : json({ data: { downloadPage: 'https://gofile.io/d/abc' } }),
  )
  const result = await uploadFile({ hostId: 'gofile', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl })
  assert.equal(result.url, 'https://gofile.io/d/abc')
  assert.equal(calls[1].url, 'https://store9.gofile.io/contents/uploadfile')
})

test('pixhost extracts the direct link from the show page', async () => {
  const { impl } = recorder(c => {
    if (c.url === 'https://api.pixhost.to/images') return json({ show_url: 'https://pixhost.to/show/69/abc_img.png' })
    return text('<html><img src="https://img75.pixhost.to/images/69/abc_img.png"></html>')
  })
  const result = await uploadFile({ hostId: 'pixhost', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl })
  assert.equal(result.url, 'https://img75.pixhost.to/images/69/abc_img.png')
})

test('pixhost falls back to the show url', async () => {
  const { impl } = recorder(c => {
    if (c.url === 'https://api.pixhost.to/images') return json({ show_url: 'https://pixhost.to/show/69/abc_img.png' })
    return text('<html></html>')
  })
  const result = await uploadFile({ hostId: 'pixhost', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl })
  assert.equal(result.url, 'https://pixhost.to/show/69/abc_img.png')
})

test('imgbox runs the csrf, token and upload flow with cookies', async () => {
  const { impl, calls } = recorder(c => {
    if (c.url === 'https://imgbox.com') {
      return text('<html>\n<meta content="CSRF123" name="csrf-token">\n</html>', { headers: { 'set-cookie': '_session=abc; Path=/' } })
    }
    if (c.url.endsWith('/ajax/token/generate')) {
      return json({ token_id: 7, token_secret: 'sec', gallery_id: 'g1', gallery_secret: 'gs' })
    }
    return json({ files: [{ original_url: 'https://images2.imgbox.com/52/8c/abc_o.png' }] })
  })
  const result = await uploadFile({ hostId: 'imgbox', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl })
  assert.equal(result.url, 'https://images2.imgbox.com/52/8c/abc_o.png')
  assert.equal(calls[1].headers['x-csrf-token'], 'CSRF123')
  assert.match(calls[1].headers.cookie, /_session=abc/)
  const f = fields(calls[2].body)
  assert.equal(f.token_id, '7')
  assert.equal(f.gallery_id, 'g1')
  assert.equal(f.thumbnail_size, '100r')
})

test('upstream errors surface a clipped message', async () => {
  const { impl } = recorder(() => new Response('x'.repeat(400), { status: 500 }))
  await assert.rejects(uploadFile({ hostId: 'catbox', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl }), err => {
    assert.match(err.message, /^catbox returned 500: x{128}…$/)
    return true
  })
})

test('empty upstream URLs are rejected', async () => {
  const { impl } = recorder(() => text('   '))
  await assert.rejects(uploadFile({ hostId: 'catbox', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl }), /empty URL/)
})

test('registry exposes the thirty imgup hosts', () => {
  assert.equal(PROVIDERS.length, 30)
  assert.ok(getProvider('IMGUR'))
  assert.equal(getProvider('nope'), null)
})

test('network failures become 502 upstream errors', async () => {
  const failing = async () => {
    const error = new TypeError('fetch failed')
    error.cause = { code: 'ENOTFOUND' }
    throw error
  }
  await assert.rejects(uploadFile({ hostId: 'catbox', name: 'a.png', data: PNG, keys: {}, fetchImpl: failing }), err => {
    assert.equal(err.status, 502)
    assert.match(err.message, /could not reach catbox\.moe \(ENOTFOUND\)/)
    return true
  })
  const timeout = async () => {
    const error = new Error('timeout')
    error.name = 'TimeoutError'
    throw error
  }
  await assert.rejects(uploadFile({ hostId: 'catbox', name: 'a.png', data: PNG, keys: {}, fetchImpl: timeout }), err => err.status === 504)
})
