const SIZE_UNITS = ['', 'Ki', 'Mi', 'Gi', 'Ti']

const TYPES = {
  png: ['image/png', 'image', 'PNG'],
  jpg: ['image/jpeg', 'image', 'JPEG'],
  jpeg: ['image/jpeg', 'image', 'JPEG'],
  jfif: ['image/jpeg', 'image', 'JPEG'],
  gif: ['image/gif', 'image', 'GIF'],
  webp: ['image/webp', 'image', 'WebP'],
  avif: ['image/avif', 'image', 'AVIF'],
  heic: ['image/heic', 'image', 'HEIC'],
  heif: ['image/heif', 'image', 'HEIF'],
  jxl: ['image/jxl', 'image', 'JXL'],
  bmp: ['image/bmp', 'image', 'BMP'],
  tif: ['image/tiff', 'image', 'TIFF'],
  tiff: ['image/tiff', 'image', 'TIFF'],
  svg: ['image/svg+xml', 'image', 'SVG'],
  ico: ['image/x-icon', 'image', 'ICO'],
  apng: ['image/apng', 'image', 'APNG'],
  mp4: ['video/mp4', 'video', 'MP4'],
  m4v: ['video/x-m4v', 'video', 'M4V'],
  mov: ['video/quicktime', 'video', 'MOV'],
  webm: ['video/webm', 'video', 'WebM'],
  mkv: ['video/x-matroska', 'video', 'MKV'],
  avi: ['video/x-msvideo', 'video', 'AVI'],
  wmv: ['video/x-ms-wmv', 'video', 'WMV'],
  flv: ['video/x-flv', 'video', 'FLV'],
  mpg: ['video/mpeg', 'video', 'MPEG'],
  mpeg: ['video/mpeg', 'video', 'MPEG'],
  '3gp': ['video/3gpp', 'video', '3GP'],
  ogv: ['video/ogg', 'video', 'OGV'],
  ts: ['video/mp2t', 'video', 'TS'],
  mp3: ['audio/mpeg', 'audio', 'MP3'],
  wav: ['audio/wav', 'audio', 'WAV'],
  ogg: ['audio/ogg', 'audio', 'OGG'],
  oga: ['audio/ogg', 'audio', 'OGA'],
  opus: ['audio/opus', 'audio', 'OPUS'],
  m4a: ['audio/mp4', 'audio', 'M4A'],
  aac: ['audio/aac', 'audio', 'AAC'],
  flac: ['audio/flac', 'audio', 'FLAC'],
  weba: ['audio/webm', 'audio', 'WebA'],
  pdf: ['application/pdf', 'file', 'PDF'],
  zip: ['application/zip', 'file', 'ZIP'],
  rar: ['application/vnd.rar', 'file', 'RAR'],
  '7z': ['application/x-7z-compressed', 'file', '7Z'],
  gz: ['application/gzip', 'file', 'GZ'],
  txt: ['text/plain', 'file', 'TXT'],
  json: ['application/json', 'file', 'JSON'],
  csv: ['text/csv', 'file', 'CSV'],
  doc: ['application/msword', 'file', 'DOC'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'file', 'DOCX'],
  xls: ['application/vnd.ms-excel', 'file', 'XLS'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'file', 'XLSX'],
  ppt: ['application/vnd.ms-powerpoint', 'file', 'PPT'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'file', 'PPTX'],
}

function entry(ext, extra = {}) {
  const [mime, kind, label] = TYPES[ext]
  return { ext: ext === 'jpeg' ? 'jpg' : ext === 'tiff' ? 'tif' : ext, mime, kind, label, image: kind === 'image', ...extra }
}

function detect(buf) {
  if (!buf || buf.length < 12) return null
  const head4 = buf.toString('latin1', 0, 4)
  if (buf[0] === 0x89 && head4.slice(1) === 'PNG') return entry('png')
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return entry('jpg')
  if (head4 === 'GIF8') return entry('gif')
  if (head4 === 'RIFF') {
    const form = buf.toString('latin1', 8, 12)
    if (form === 'WEBP') return entry('webp')
    if (form === 'WAVE') return entry('wav')
    if (form === 'AVI ') return entry('avi')
  }
  if (buf[0] === 0x42 && buf[1] === 0x4d) return entry('bmp')
  if (head4 === 'II*\0' || head4 === 'MM\0*') return entry('tif')
  if (buf.toString('latin1', 4, 8) === 'ftyp') {
    const brand = buf.toString('latin1', 8, 12)
    if (brand === 'avif' || brand === 'avis') return entry('avif')
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) return entry('heic')
    if (brand === 'qt  ') return entry('mov')
    if (brand === 'M4A ') return entry('m4a')
    if (brand === 'M4V ') return entry('m4v')
    if (brand.startsWith('3gp')) return entry('3gp')
    return entry('mp4')
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return buf.toString('latin1', 0, 64).includes('webm') ? entry('webm') : entry('mkv')
  }
  if (head4 === 'OggS') return entry('ogg')
  if (head4 === 'fLaC') return entry('flac')
  if (head4.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return entry('mp3')
  if (head4 === 'FLV\x01') return entry('flv')
  if (head4 === '%PDF') return entry('pdf')
  if (head4 === 'PK\x03\x04') return entry('zip')
  if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) return entry('ico')
  if (buf[0] === 0x1f && buf[1] === 0x8b) return entry('gz')
  const text = buf.toString('utf8', 0, Math.min(buf.length, 512)).trimStart().toLowerCase()
  if (text.startsWith('<svg') || (text.startsWith('<?xml') && text.includes('<svg'))) return entry('svg')
  return null
}

function extFromName(name) {
  const match = /\.([a-z0-9]{1,8})$/i.exec(name || '')
  return match ? match[1].toLowerCase() : ''
}

function describe(buf, name, mime) {
  const found = detect(buf)
  if (found) return found
  const ext = extFromName(name)
  if (TYPES[ext]) return entry(ext)
  const declared = String(mime || '').split(';')[0].trim().toLowerCase()
  const kind = declared.startsWith('image/') ? 'image' : declared.startsWith('video/') ? 'video' : declared.startsWith('audio/') ? 'audio' : 'file'
  const guessed = ext || (declared.split('/')[1] || 'bin').replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin'
  return {
    ext: guessed,
    mime: declared && declared !== 'application/octet-stream' ? declared : 'application/octet-stream',
    kind,
    label: guessed.toUpperCase(),
    image: kind === 'image',
  }
}

function humanSize(bytes) {
  let num = bytes
  for (const unit of SIZE_UNITS) {
    if (num < 1024) return `${num.toFixed(1)} ${unit}B`
    num /= 1024
  }
  return `${num.toFixed(1)} PiB`
}

module.exports = { detect, describe, extFromName, humanSize, TYPES }
