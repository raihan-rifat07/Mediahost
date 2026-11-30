const { detect, humanSize } = require('./image')

const SIZE = 300
const CAPTION_HEIGHT = 18
const MAX_SCALE = 2

const GLYPHS = {
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  B: '11110 10001 10001 11110 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01110',
  I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10011 10001 10001 10001',
  P: '11110 10001 10001 11110 10000 10000 10000',
  T: '11111 00100 00100 00100 00100 00100 00100',
  W: '10001 10001 10001 10101 10101 11011 10001',
  b: '10000 10000 10110 11001 10001 10001 11110',
  e: '00000 00000 01110 10001 11111 10000 01110',
  i: '00100 00000 01100 00100 00100 00100 01110',
  p: '00000 00000 11110 10001 11110 10000 10000',
  x: '00000 00000 10001 01010 00100 01010 10001',
  '(': '00010 00100 01000 01000 01000 00100 00010',
  ')': '01000 00100 00010 00010 00010 00100 01000',
  '[': '01110 01000 01000 01000 01000 01000 01110',
  ']': '01110 00010 00010 00010 00010 00010 01110',
  '.': '00000 00000 00000 00000 00000 01100 01100',
}

function captionSvg(text, maxWidth) {
  const rects = []
  let cursor = 0
  for (const ch of text) {
    const rows = (GLYPHS[ch] || '').split(' ')
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] === '1') rects.push(`<rect x="${cursor + x}" y="${y}" width="1" height="1"/>`)
      }
    })
    cursor += 6
  }
  const units = Math.max(1, cursor - 1)
  const scale = Math.min(MAX_SCALE, maxWidth / units)
  const width = Math.max(1, Math.ceil(units * scale))
  const height = Math.max(1, Math.ceil(7 * scale))
  return {
    width,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${units} 7" shape-rendering="crispEdges"><g fill="#000">${rects.join('')}</g></svg>`,
  }
}

let sharpModule
function loadSharp() {
  if (sharpModule !== undefined) return sharpModule
  try {
    sharpModule = require('sharp')
  } catch {
    sharpModule = null
  }
  return sharpModule
}

function available() {
  return Boolean(loadSharp())
}

async function makeThumbnail(data) {
  const sharp = loadSharp()
  if (!sharp) {
    const error = new Error('thumbnails require the optional "sharp" package')
    error.status = 501
    throw error
  }
  const format = detect(data)
  if (!format) {
    const error = new Error('unable to detect image format')
    error.status = 400
    throw error
  }
  const meta = await sharp(data).metadata()
  const resized = await sharp(data)
    .resize(SIZE, SIZE, { fit: 'inside', kernel: 'lanczos3' })
    .flatten({ background: '#ffffff' })
    .toBuffer({ resolveWithObject: true })
  const { width, height } = resized.info
  const caption = `${meta.width}x${meta.height} (${format.label}) [${humanSize(data.length)}]`
  const rendered = captionSvg(caption, Math.max(1, width - 4))
  const left = Math.max(0, Math.floor((width - rendered.width) / 2))
  const out = await sharp(resized.data)
    .extend({ bottom: CAPTION_HEIGHT, background: '#ffffff' })
    .composite([{ input: Buffer.from(rendered.svg), left, top: height + 2 }])
    .jpeg({ quality: 95 })
    .toBuffer()
  return { data: out, ext: 'jpg', mime: 'image/jpeg', label: 'JPEG', kind: 'image', image: true }
}

module.exports = { makeThumbnail, available }
