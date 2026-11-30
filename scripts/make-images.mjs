import { createRequire } from 'node:module'
import { writeFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const sharp = require('sharp')
const pub = path.join(root, 'public')
const source = path.join(root, 'src/web/logo-source.png')
mkdirSync(path.join(pub, 'icons'), { recursive: true })

const transparent = { r: 0, g: 0, b: 0, alpha: 0 }

async function icon(size, file, background) {
  const pad = background ? Math.round(size * 0.14) : 0
  const logo = await sharp(source).resize(size - pad * 2, size - pad * 2, { fit: 'contain', background: transparent }).png().toBuffer()
  await sharp({ create: { width: size, height: size, channels: 4, background: background || transparent } })
    .composite([{ input: logo, left: pad, top: pad }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(pub, 'icons', file))
}

await icon(16, 'favicon-16.png')
await icon(32, 'favicon-32.png')
await icon(180, 'apple-touch-icon.png', { r: 255, g: 255, b: 255, alpha: 1 })
await icon(192, 'icon-192.png', { r: 255, g: 255, b: 255, alpha: 1 })
await icon(512, 'icon-512.png', { r: 255, g: 255, b: 255, alpha: 1 })
await sharp(source).resize(160, 160, { fit: 'contain', background: transparent }).png({ compressionLevel: 9, palette: true }).toFile(path.join(pub, 'assets/logo.png'))

writeFileSync(
  path.join(pub, 'manifest.webmanifest'),
  JSON.stringify(
    {
      name: 'MediaHost',
      short_name: 'MediaHost',
      description: 'Self-hosted image, GIF and video hosting gateway with 37 upload targets.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#007aff',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    null,
    2,
  ) + '\n',
)

const shotPath = path.join(root, 'docs/screenshots/gallery-grid.png')
if (existsSync(shotPath)) {
  const W = 1200
  const H = 630
  const shotW = 620
  const shot = await sharp(shotPath).resize({ width: shotW }).png().toBuffer()
  const shotMeta = await sharp(shot).metadata()
  const radius = 18
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${shotW}" height="${shotMeta.height}"><rect width="${shotW}" height="${shotMeta.height}" rx="${radius}" fill="#fff"/></svg>`)
  const rounded = await sharp(shot).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
  const shadow = await sharp({ create: { width: shotW + 120, height: shotMeta.height + 120, channels: 4, background: transparent } })
    .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${shotW + 120}" height="${shotMeta.height + 120}"><rect x="60" y="76" width="${shotW}" height="${shotMeta.height}" rx="${radius}" fill="#000" fill-opacity=".55"/></svg>`), left: 0, top: 0 }])
    .blur(24)
    .png()
    .toBuffer()
  const logo = await sharp(source).resize(110, 110, { fit: 'contain', background: transparent }).png().toBuffer()
  const chips = ['37 hosts', 'Any file type', 'REST API']
  let chipX = 72
  const chipSvg = chips
    .map(text => {
      const w = text.length * 11.5 + 36
      const out = `<g transform="translate(${chipX},470)"><rect width="${w}" height="44" rx="22" fill="#ffffff" fill-opacity=".1" stroke="#ffffff" stroke-opacity=".22"/><text x="${w / 2}" y="29" text-anchor="middle" font-family="Inter, DejaVu Sans, sans-serif" font-size="19" font-weight="600" fill="#e8eeff">${text}</text></g>`
      chipX += w + 12
      return out
    })
    .join('')
  const text = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1028"/><stop offset=".55" stop-color="#13206b"/><stop offset="1" stop-color="#0a84ff"/></linearGradient>
      <radialGradient id="glow" cx=".82" cy=".25" r=".6"><stop offset="0" stop-color="#5ac8fa" stop-opacity=".45"/><stop offset="1" stop-color="#5ac8fa" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#glow)"/>
    <text x="72" y="268" font-family="Inter, DejaVu Sans, sans-serif" font-size="88" font-weight="800" fill="#ffffff" letter-spacing="-2">PicHost</text>
    <text x="72" y="340" font-family="Inter, DejaVu Sans, sans-serif" font-size="42" font-weight="700" fill="#cfe0ff">One upload. 37 hosts.</text>
    <text x="72" y="392" font-family="Inter, DejaVu Sans, sans-serif" font-size="25" font-weight="500" fill="#a9bdf0">Images, GIFs, videos and files to Imgur,</text>
    <text x="72" y="428" font-family="Inter, DejaVu Sans, sans-serif" font-size="25" font-weight="500" fill="#a9bdf0">Catbox, ImgBB and 34 more – self-hosted.</text>
    ${chipSvg}
  </svg>`
  await sharp(Buffer.from(text))
    .composite([
      { input: logo, left: 72, top: 72 },
      { input: shadow, left: 520, top: 50 },
      { input: rounded, left: 580, top: 120 },
    ])
    .png({ compressionLevel: 9 })
    .toFile(path.join(pub, 'og.png'))
  console.log('og.png written')
}
console.log('icons written')
