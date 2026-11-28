const EXT = {
  image: 'png jpg jpeg jfif gif webp avif heic heif jxl bmp tif tiff svg ico apng',
  video: 'mp4 m4v mov webm mkv avi wmv flv mpg mpeg 3gp ogv ts',
  audio: 'mp3 wav ogg oga opus m4a aac flac weba',
}

const LOOKUP = new Map()
for (const [kind, list] of Object.entries(EXT)) for (const ext of list.split(' ')) LOOKUP.set(ext, kind)

export function extOf(name) {
  const match = /\.([a-z0-9]{1,8})$/i.exec(name || '')
  return match ? match[1].toLowerCase() : ''
}

export function kindOf(file) {
  const type = String(file.type || '')
  if (type.startsWith('image/')) return 'image'
  if (type.startsWith('video/')) return 'video'
  if (type.startsWith('audio/')) return 'audio'
  return LOOKUP.get(extOf(file.name)) || 'file'
}

export function kindFromName(name, fallback = 'image') {
  return LOOKUP.get(extOf(name)) || fallback
}

export const KIND_ICON = { image: 'image', video: 'film', audio: 'music', file: 'file' }

export const KIND_LABEL = { image: 'Images', video: 'Videos', audio: 'Audio', file: 'Files' }

export const ACCEPTS_LABEL = { image: 'Images', media: 'Images + video', any: 'Any file' }

export function accepts(host, kind) {
  const mode = host?.accepts || 'any'
  if (mode === 'any') return true
  if (mode === 'media') return kind === 'image' || kind === 'video'
  return kind === 'image'
}

export function isMobile() {
  return window.matchMedia('(max-width: 767px)').matches
}
