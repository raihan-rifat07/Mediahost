const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const sharp = require('sharp')

const realFetch = global.fetch
const upstream = []
global.fetch = async (url, init = {}) => {
  upstream.push({ url: String(url), init })
  if (String(url).startsWith('https://catbox.moe')) return new Response(`https://files.catbox.moe/f${upstream.length}.png`, { status: 200 })
  if (String(url).startsWith('https://beeimg.com')) return new Response('{"files":{"url":"//beeimg.com/images/k.png"}}', { status: 200 })
  if (String(url) === 'https://imgbb.com/json') return new Response('{"image":{"url":"https://i.ibb.co/x/image.png"}}', { status: 200 })
  if (String(url) === 'https://imgbb.com') return new Response('<html>auth_token="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"</html>', { status: 200 })
  if (String(url).startsWith('https://fastpic.org/upload')) {
    return new Response('<UploadSettings><imagepath>https://i1.fastpic.org/big/abc.png</imagepath><status>ok</status><error></error><viewurl>https://fastpic.org/view/1/abc.png.html</viewurl><thumbpath>https://i1.fastpic.org/thumb/abc.jpeg</thumbpath><sessionurl>https://fastpic.org/session/1/s1.html</sessionurl></UploadSettings>', { status: 200 })
  }
  return realFetch(url, init)
}

const { handle } = require('../src/server/handler')

let server
let base

test.before(async () => {
  server = http.createServer((req, res) => handle(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})

test.after(() => {
  server.close()
  global.fetch = realFetch
})

async function png(width = 120, height = 80) {
  return sharp({ create: { width, height, channels: 3, background: '#3366ff' } }).png().toBuffer()
}

test('health and config are public', async () => {
  const health = await (await realFetch(`${base}/api/health`)).json()
  assert.equal(health.ok, true)
  const cfg = await (await realFetch(`${base}/api/config`)).json()
  assert.equal(cfg.hostCount, 37)
  assert.equal(cfg.thumbnails, true)
  assert.equal(cfg.authRequired, false)
})

test('hosts lists thirty-seven providers: nineteen keyless, eighteen keyed', async () => {
  const out = await (await realFetch(`${base}/api/hosts`)).json()
  assert.equal(out.hosts.length, 37)
  assert.equal(out.hosts.filter(h => h.auth === 'none').length, 19)
  assert.equal(out.hosts.filter(h => h.auth === 'required').length, 18)
  const imgbb = out.hosts.find(h => h.id === 'imgbb')
  assert.equal(imgbb.auth, 'none')
  assert.deepEqual(imgbb.keys, [])
  assert.equal(imgbb.serverConfigured, true)
  assert.equal(out.hosts.find(h => h.id === 'catbox').serverConfigured, true)
  const pixeldrain = out.hosts.find(h => h.id === 'pixeldrain')
  assert.equal(pixeldrain.auth, 'required')
  assert.deepEqual(pixeldrain.keys, [{ env: 'PIXELDRAIN_KEY', label: 'API key', secret: true, optional: false }])
  assert.equal(pixeldrain.serverConfigured, false)
  const fastpic = out.hosts.find(h => h.id === 'fastpic')
  assert.equal(fastpic.options.length, 9)
  assert.ok(fastpic.options.some(o => o.name === 'resize'))
})

test('keyed upload without a key fails with a clear message', async () => {
  const fd = new FormData()
  fd.append('file', new Blob([await png()], { type: 'image/png' }), 'k.png')
  fd.append('host', 'pixeldrain')
  const res = await realFetch(`${base}/api/upload`, { method: 'POST', body: fd })
  const out = await res.json()
  assert.equal(out.ok, false)
  assert.equal(out.results[0].ok, false)
  assert.equal(out.results[0].status, 400)
  assert.equal(out.results[0].error, 'please set PIXELDRAIN_KEY')
})

test('fastpic options reach the site and links come back', async () => {
  const before = upstream.length
  const data = (await png()).toString('base64')
  const res = await realFetch(`${base}/api/upload`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ host: 'fastpic', options: { resize: '500', thumb: 'text', thumb_text: 'Hi' }, files: [{ name: 'b.png', base64: `data:image/png;base64,${data}` }] }),
  })
  const out = await res.json()
  assert.equal(out.ok, true)
  assert.equal(out.results[0].url, 'https://i1.fastpic.org/big/abc.png')
  assert.equal(out.results[0].links.thumb, 'https://i1.fastpic.org/thumb/abc.jpeg')
  assert.equal(out.results[0].links.view, 'https://fastpic.org/view/1/abc.png.html')
  const call = upstream.slice(before).find(entry => entry.url.startsWith('https://fastpic.org/upload'))
  assert.ok(call, 'fastpic was called')
  const sent = {}
  for (const [name, value] of call.init.body.entries()) sent[name] = typeof value === 'string' ? value : value.name
  assert.equal(sent.check_orig_resize, '1')
  assert.equal(sent.orig_resize, '500')
  assert.equal(sent.check_thumb, 'text')
  assert.equal(sent.thumb_text, 'Hi')
})

test('bad options are rejected', async () => {
  const data = (await png()).toString('base64')
  const res = await realFetch(`${base}/api/upload`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ host: 'fastpic', options: ['resize'], files: [{ name: 'b.png', base64: `data:image/png;base64,${data}` }] }),
  })
  const out = await res.json()
  assert.equal(out.ok, false)
  assert.match(out.error, /options must be an object/)
})

test('multipart upload returns formatted links', async () => {
  const fd = new FormData()
  fd.append('file', new Blob([await png()], { type: 'image/png' }), 'blue.png')
  fd.append('host', 'catbox')
  fd.append('format', 'markdown')
  const res = await realFetch(`${base}/api/upload`, { method: 'POST', body: fd })
  const out = await res.json()
  assert.equal(res.status, 200)
  assert.equal(out.ok, true)
  assert.equal(out.results[0].url.startsWith('https://files.catbox.moe/'), true)
  assert.equal(out.results[0].text, `![blue](${out.results[0].url})`)
  assert.equal(out.results[0].formats.ubb, `[img]${out.results[0].url}[/img]`)
})

test('raw body upload uses query params', async () => {
  const res = await realFetch(`${base}/api/upload?host=catbox&format=url&name=raw.png`, {
    method: 'POST',
    headers: { 'content-type': 'image/png' },
    body: await png(),
  })
  const out = await res.json()
  assert.equal(out.results[0].text, out.results[0].url)
  assert.equal(out.results[0].name, 'raw.png')
})

test('json base64 upload', async () => {
  const data = (await png()).toString('base64')
  const res = await realFetch(`${base}/api/upload`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ host: 'catbox', files: [{ name: 'b.png', base64: `data:image/png;base64,${data}` }] }),
  })
  assert.equal((await res.json()).ok, true)
})

test('imgbb uploads with no key through the web flow', async () => {
  const fd = new FormData()
  fd.append('file', new Blob([await png()], { type: 'image/png' }), 'k.png')
  fd.append('host', 'imgbb')
  const res = await realFetch(`${base}/api/upload`, { method: 'POST', body: fd })
  const out = await res.json()
  assert.equal(out.ok, true)
  assert.equal(out.results[0].url, 'https://i.ibb.co/x/image.png')
})

test('comma list mirrors one file to several hosts', async () => {
  const fd = new FormData()
  fd.append('file', new Blob([await png()], { type: 'image/png' }), 'k.png')
  fd.append('host', 'catbox,beeimg')
  const res = await realFetch(`${base}/api/upload`, { method: 'POST', body: fd })
  const out = await res.json()
  assert.equal(out.ok, true)
  assert.deepEqual(out.hosts, ['catbox', 'beeimg'])
  assert.equal(out.results.length, 2)
  assert.equal(out.results[0].host, 'catbox')
  assert.equal(out.results[1].host, 'beeimg')
  assert.match(out.results[1].url, /^https:\/\/beeimg\.com\//)
})

test('removed hosts are unknown now', async () => {
  const fd = new FormData()
  fd.append('file', new Blob([await png()], { type: 'image/png' }), 'k.png')
  fd.append('host', 'notahost')
  const res = await realFetch(`${base}/api/upload`, { method: 'POST', body: fd })
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /unknown host "notahost"/)
})

test('thumbnail upload sends the original and a captioned jpeg', async () => {
  const before = upstream.length
  const fd = new FormData()
  fd.append('file', new Blob([await png(640, 480)], { type: 'image/png' }), 'big.png')
  fd.append('host', 'catbox')
  fd.append('thumbnail', '1')
  fd.append('format', 'bbcode')
  const out = await (await realFetch(`${base}/api/upload`, { method: 'POST', body: fd })).json()
  assert.equal(out.ok, true)
  assert.ok(out.results[0].thumb)
  assert.equal(upstream.length - before, 2)
  assert.match(out.results[0].text, /^\[url=.*\]\[img\].*\[\/img\]\[\/url\]$/)
  const sent = upstream.at(-1).init.body.get('fileToUpload')
  const meta = await sharp(Buffer.from(await sent.arrayBuffer())).metadata()
  assert.equal(meta.format, 'jpeg')
  assert.equal(meta.width, 300)
  assert.equal(meta.height, 225 + 18)
})

test('private addresses are blocked for URL uploads', async () => {
  const res = await realFetch(`${base}/api/upload-url`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ host: 'catbox', urls: ['http://127.0.0.1:1/a.png', 'http://localhost/a.png', 'http://169.254.169.254/x'] }),
  })
  const out = await res.json()
  assert.equal(out.ok, false)
  for (const item of out.results) assert.match(item.error, /private|reserved|download/)
})

test('empty requests and unknown hosts are rejected', async () => {
  const empty = await realFetch(`${base}/api/upload`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
  assert.equal(empty.status, 400)
  const unknown = await realFetch(`${base}/api/upload?host=nope`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: await png() })
  assert.equal(unknown.status, 400)
  const missing = await realFetch(`${base}/api/nothing`)
  assert.equal(missing.status, 404)
})

test('access token protects the api when configured', async () => {
  process.env.ACCESS_TOKEN = 's3cret,other'
  try {
    const denied = await realFetch(`${base}/api/hosts`)
    assert.equal(denied.status, 401)
    const cfg = await (await realFetch(`${base}/api/config`)).json()
    assert.equal(cfg.authRequired, true)
    const bearer = await realFetch(`${base}/api/hosts`, { headers: { authorization: 'Bearer s3cret' } })
    assert.equal(bearer.status, 200)
    const header = await realFetch(`${base}/api/hosts`, { headers: { 'x-access-token': 'other' } })
    assert.equal(header.status, 200)
    const wrong = await realFetch(`${base}/api/hosts`, { headers: { 'x-access-token': 'nope' } })
    assert.equal(wrong.status, 401)
  } finally {
    delete process.env.ACCESS_TOKEN
  }
})

test('oversized bodies get 413', async () => {
  process.env.MAX_UPLOAD_MB = '1'
  try {
    const res = await realFetch(`${base}/api/upload?host=catbox`, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: Buffer.alloc(3 * 1024 * 1024, 1),
    })
    assert.equal(res.status, 413)
  } finally {
    delete process.env.MAX_UPLOAD_MB
  }
})
