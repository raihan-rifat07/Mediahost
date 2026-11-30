const test = require('node:test')
const assert = require('node:assert/strict')
const { PROVIDERS, getProvider } = require('../src/core/providers')
const { uploadFile } = require('../src/core/upload')

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)])

function json(body, init = {}) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init })
}

function text(body, init = {}) {
  return new Response(body, { status: 200, ...init })
}

// Single-call providers (one POST, one URL back).
const SCRIPT = {
  beeimg: () => json({ files: { url: '//beeimg.com/images/abc.png' } }),
  catbox: () => text('https://files.catbox.moe/abc.png\n'),
  fastpic: () => text('<root><imagepath> https://i1.fastpic.org/big/abc.png </imagepath></root>'),
  kappa: () => json({ link: 'https://kappa.lol/abc', ext: '.png' }),
  sxcu: () => json({ url: 'https://sxcu.net/abc' }),
  imgur: () => json({ data: { link: 'https://i.imgur.com/abc.png' } }),
  uploadcare: () => json({ filename: 'uuid-1' }),
  litterbox: () => text('https://litter.catbox.moe/abc.png\n'),
  pomf: () => json({ success: true, files: [{ url: 'https://pomf2.lain.la/f/abc.png' }] }),
  tempsh: () => text('https://temp.sh/abc/photo.png\n'),
  tmpfiles: () => json({ status: 'success', data: { url: 'https://tmpfiles.org/abc/photo.png' } }),
}

const EXPECT = {
  beeimg: 'https://beeimg.com/images/abc.png',
  catbox: 'https://files.catbox.moe/abc.png',
  fastpic: 'https://i1.fastpic.org/big/abc.png',
  kappa: 'https://kappa.lol/abc.png',
  sxcu: 'https://sxcu.net/abc.png',
  imgur: 'https://i.imgur.com/abc.png',
  uploadcare: 'https://ucarecdn.com/uuid-1/img.png',
  litterbox: 'https://litter.catbox.moe/abc.png',
  pomf: 'https://pomf2.lain.la/f/abc.png',
  tempsh: 'https://temp.sh/abc/photo.png',
  tmpfiles: 'https://tmpfiles.org/abc/photo.png',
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
    const result = await uploadFile({ hostId: id, name: 'photo.png', data: PNG, keys: {}, fetchImpl: impl })
    assert.equal(result.url, EXPECT[id])
    assert.equal(calls.length, 1)
    assert.equal(calls[0].method, 'POST')
  })
}

test('imgur uses the public web client id, no personal key', async () => {
  const { impl, calls } = recorder(() => SCRIPT.imgur())
  await uploadFile({ hostId: 'imgur', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl })
  assert.equal(calls[0].headers.authorization, 'Client-ID dd32dd3c6aaa9a0')
  // A supplied client id is ignored now: every upload uses the public one.
  await uploadFile({ hostId: 'imgur', name: 'a.png', data: PNG, keys: { IMGUR_CLIENT_ID: 'mine' }, fetchImpl: impl })
  assert.equal(calls[1].headers.authorization, 'Client-ID dd32dd3c6aaa9a0')
})

test('request shapes follow the provider reference flows', async () => {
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
    fastpic: c => {
      assert.equal(c.url, 'https://fastpic.org/upload?api=1')
      const f = fields(c.body)
      assert.equal(f.method, 'file')
      assert.equal(f.check_thumb, 'no')
      assert.equal(f.uploading, '1')
      assert.equal(f.file1.filename, 'image')
    },
    kappa: c => assert.equal(fields(c.body).file.type, 'image/png'),
    sxcu: c => assert.equal(c.url, 'https://sxcu.net/api/files/create'),
    uploadcare: c => {
      const f = fields(c.body)
      assert.equal(f.UPLOADCARE_PUB_KEY, 'demopublickey')
      assert.equal(f.UPLOADCARE_STORE, '0')
      assert.equal(f.filename.filename, 'img.png')
    },
    litterbox: c => {
      assert.equal(c.url, 'https://litterbox.catbox.moe/resources/internals/api.php')
      const f = fields(c.body)
      assert.equal(f.reqtype, 'fileupload')
      assert.equal(f.time, '1h')
      assert.equal(f.fileNameLength, '16')
      assert.equal(f.fileToUpload.filename, 'img.png')
    },
    pomf: c => {
      assert.equal(c.url, 'https://pomf.lain.la/upload.php')
      assert.equal(fields(c.body)['files[]'].filename, 'img.png')
    },
    tempsh: c => {
      assert.equal(c.url, 'https://temp.sh/upload')
      assert.equal(fields(c.body).file.filename, 'img.png')
    },
    tmpfiles: c => {
      assert.equal(c.url, 'https://tmpfiles.org/api/v1/upload')
      assert.equal(fields(c.body).file.filename, 'img.png')
    },
  }
  for (const [id, check] of Object.entries(cases)) {
    const { impl, calls } = recorder(() => SCRIPT[id]())
    await uploadFile({ hostId: id, name: 'p.png', data: PNG, keys: {}, fetchImpl: impl })
    check(calls[0])
  }
})

test('chevereto hosts replay the web flow: home page token, then /json', async () => {
  const home = '<html>PF.obj.config.auth_token="0123456789abcdef0123456789abcdef";</html>'
  for (const [id, base, url] of [
    ['freeimage', 'https://freeimage.host', 'https://iili.io/abc.png'],
    ['imgbb', 'https://imgbb.com', 'https://i.ibb.co/abc/image.png'],
  ]) {
    const { impl, calls } = recorder(entry => {
      if (entry.method === 'GET') {
        return text(home, { headers: { 'set-cookie': 'PHPSESSID=abc; Path=/' } })
      }
      return json({ status_code: 200, image: { url } })
    })
    const result = await uploadFile({ hostId: id, name: 'a.png', data: PNG, keys: {}, fetchImpl: impl })
    assert.equal(result.url, url)
    assert.equal(calls.length, 2)
    assert.equal(calls[0].method, 'GET')
    assert.equal(calls[0].url, base)
    assert.equal(calls[1].method, 'POST')
    assert.equal(calls[1].url, `${base}/json`)
    assert.match(calls[1].headers.cookie, /PHPSESSID=abc/)
    const f = fields(calls[1].body)
    assert.equal(f.action, 'upload')
    assert.equal(f.auth_token, '0123456789abcdef0123456789abcdef')
    assert.equal(f.type, 'file')
    assert.equal(f.source.filename, 'img.png')
  }
})

test('chevereto hosts fail clearly without a guest token', async () => {
  const { impl } = recorder(entry => (entry.method === 'GET' ? text('<html>no token here</html>') : json({})))
  await assert.rejects(uploadFile({ hostId: 'imgbb', name: 'a.png', data: PNG, keys: {}, fetchImpl: impl }), /auth token not found/)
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

test('registry exposes sixteen keyless hosts', () => {
  assert.equal(PROVIDERS.length, 16)
  assert.ok(PROVIDERS.every(p => p.auth === 'none' && p.keys.length === 0))
  assert.ok(getProvider('IMGUR'))
  assert.equal(getProvider('nope'), null)
  assert.equal(getProvider('gyazo'), null)
  assert.equal(getProvider('pixeldrain'), null)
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
