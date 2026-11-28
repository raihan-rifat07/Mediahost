const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const path = require('node:path')
const fs = require('node:fs')
const sharp = require('sharp')
const { createStatic } = require('../src/server/static')
const { handle } = require('../src/server/handler')

const realFetch = global.fetch
const upstream = []
global.fetch = async (url, init = {}) => {
  upstream.push({ url: String(url), init })
  if (String(url).startsWith('https://catbox.moe')) return new Response('https://files.catbox.moe/clip.mp4', { status: 200 })
  return realFetch(url, init)
}

let server
let base
const PUBLIC = path.join(__dirname, '..', 'public')

test.before(async () => {
  const serve = createStatic(PUBLIC)
  server = http.createServer((req, res) => (req.url.startsWith('/api/') ? handle(req, res) : serve(req, res)))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})

test.after(() => {
  server.close()
  global.fetch = realFetch
})

const assetOf = ext => fs.readdirSync(path.join(PUBLIC, 'assets')).find(name => new RegExp(`^app\\.[0-9a-f]{10}\\.${ext}$`).test(name))

test('index injects the request origin into the open graph tags', async () => {
  const res = await realFetch(`${base}/`, { headers: { 'x-forwarded-host': 'img.example.com', 'x-forwarded-proto': 'https' } })
  const html = await res.text()
  assert.equal(res.status, 200)
  assert.match(html, /<meta property="og:image" content="https:\/\/img\.example\.com\/og\.png">/)
  assert.match(html, /<link rel="canonical" href="https:\/\/img\.example\.com\/">/)
  assert.ok(!html.includes('__ORIGIN__'))
  assert.ok(!html.includes('__JS__'))
  assert.equal(res.headers.get('cache-control'), 'no-cache')
})

test('hashed assets are immutable and brotli compressed', async () => {
  const name = assetOf('js')
  const res = await realFetch(`${base}/assets/${name}`, { headers: { 'accept-encoding': 'br' } })
  assert.equal(res.headers.get('cache-control'), 'public, max-age=31536000, immutable')
  assert.equal(res.headers.get('content-encoding'), 'br')
  const raw = fs.readFileSync(path.join(PUBLIC, 'assets', name))
  const body = Buffer.from(await res.arrayBuffer())
  assert.equal(body.length, raw.length)
  assert.match(res.headers.get('content-type'), /javascript/)
})

test('gzip fallback and conditional requests', async () => {
  const name = assetOf('css')
  const first = await realFetch(`${base}/assets/${name}`, { headers: { 'accept-encoding': 'gzip' } })
  assert.equal(first.headers.get('content-encoding'), 'gzip')
  const etag = first.headers.get('etag')
  const second = await realFetch(`${base}/assets/${name}`, { headers: { 'if-none-match': etag, 'accept-encoding': 'gzip' } })
  assert.equal(second.status, 304)
})

test('og image, icons and manifest are served', async () => {
  for (const [file, type] of [['og.png', 'image/png'], ['icons/favicon-32.png', 'image/png'], ['icons/apple-touch-icon.png', 'image/png'], ['manifest.webmanifest', 'application/manifest+json']]) {
    const res = await realFetch(`${base}/${file}`)
    assert.equal(res.status, 200, file)
    assert.match(res.headers.get('content-type'), new RegExp(type.replace('+', '\\+')), file)
  }
  const og = Buffer.from(await (await realFetch(`${base}/og.png`)).arrayBuffer())
  const meta = await sharp(og).metadata()
  assert.deepEqual([meta.width, meta.height], [1200, 630])
})

test('unknown files 404 while app routes fall back to the shell', async () => {
  assert.equal((await realFetch(`${base}/assets/hosts/nothing.png`)).status, 404)
  assert.equal((await realFetch(`${base}/assets/missing.js`)).status, 404)
  const route = await realFetch(`${base}/gallery`)
  assert.equal(route.status, 200)
  assert.match(route.headers.get('content-type'), /text\/html/)
})

test('path traversal never leaves the public folder', async () => {
  const res = await realFetch(`${base}/..%2f..%2fserver.js`)
  const text = await res.text()
  assert.ok(!text.includes('createServer'))
})

function mp4() {
  return Buffer.concat([Buffer.from('\0\0\0\x18ftypisom', 'latin1'), Buffer.alloc(64)])
}

test('video upload goes through multipart and returns the video kind', async () => {
  const fd = new FormData()
  fd.append('file', new Blob([mp4()], { type: 'video/mp4' }), 'holiday.mp4')
  fd.append('host', 'catbox')
  fd.append('format', 'html')
  const res = await realFetch(`${base}/api/upload`, { method: 'POST', body: fd })
  const out = await res.json()
  assert.equal(res.status, 200)
  assert.equal(out.results[0].kind, 'video')
  assert.equal(out.results[0].text, '<video src="https://files.catbox.moe/clip.mp4" controls playsinline></video>')
  const sent = upstream.at(-1).init.body.get('fileToUpload')
  assert.equal(sent.name, 'holiday.mp4')
})

test('image-only hosts answer 415 for videos', async () => {
  const fd = new FormData()
  fd.append('file', new Blob([mp4()], { type: 'video/mp4' }), 'holiday.mp4')
  fd.append('host', 'imgbb')
  const res = await realFetch(`${base}/api/upload`, { method: 'POST', headers: { 'x-host-keys': encodeURIComponent(JSON.stringify({ IMGBB_KEY: 'k' })) }, body: fd })
  assert.equal(res.status, 415)
  assert.match((await res.json()).results[0].error, /only accepts images/)
})

test('hosts endpoint reports what each host accepts', async () => {
  const { hosts } = await (await realFetch(`${base}/api/hosts`)).json()
  const by = Object.fromEntries(hosts.map(h => [h.id, h.accepts]))
  assert.equal(by.catbox, 'any')
  assert.equal(by.imgur, 'media')
  assert.equal(by.imgbb, 'image')
  assert.ok(hosts.every(h => ['image', 'media', 'any'].includes(h.accepts)))
})
