const STYLES = ['url', 'markdown', 'html', 'ubb', 'custom']
const ALIASES = { plain: 'url', bbcode: 'ubb' }
const DEFAULT_CUSTOM = '![$fileName]($url)'

function normalizeStyle(style) {
  const value = String(style || 'markdown').toLowerCase()
  const mapped = ALIASES[value] || value
  return STYLES.includes(mapped) ? mapped : 'markdown'
}

function stripExt(name) {
  return String(name || 'file').replace(/\.[^./\\]+$/, '')
}

const escHtml = value => String(value).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch])

function formatLink({ url, thumb, name, kind = 'image' }, style = 'markdown', custom = DEFAULT_CUSTOM) {
  const type = normalizeStyle(style)
  const label = stripExt(name)
  if (type === 'url') return url
  if (type === 'custom') {
    // Single pass, so a file name containing "$url" is not substituted again.
    const values = { $fileName: label, $url: url, $thumb: thumb || url }
    return String(custom || DEFAULT_CUSTOM).replace(/\$fileName|\$url|\$thumb/g, token => values[token])
  }
  if (kind === 'video') {
    if (type === 'ubb') return `[video]${url}[/video]`
    if (type === 'html') return `<video src="${escHtml(url)}" controls playsinline></video>`
    return `[${label}](${url})`
  }
  if (kind === 'audio') {
    if (type === 'ubb') return `[url=${url}]${label}[/url]`
    if (type === 'html') return `<audio src="${escHtml(url)}" controls></audio>`
    return `[${label}](${url})`
  }
  if (kind === 'file') {
    if (type === 'ubb') return `[url=${url}]${label}[/url]`
    if (type === 'html') return `<a href="${escHtml(url)}">${escHtml(label)}</a>`
    return `[${label}](${url})`
  }
  if (type === 'ubb') return thumb ? `[url=${url}][img]${thumb}[/img][/url]` : `[img]${url}[/img]`
  if (type === 'html') {
    return thumb ? `<a href="${escHtml(url)}"><img src="${escHtml(thumb)}" alt="thumb"></a>` : `<img src="${escHtml(url)}" alt="${escHtml(label)}">`
  }
  return thumb ? `[![thumb](${thumb})](${url})` : `![${label}](${url})`
}

function formatAll(item, custom) {
  const out = {}
  for (const style of STYLES) out[style] = formatLink(item, style, custom)
  return out
}

function joinLinks(items, style, custom) {
  return items.map(item => formatLink(item, style, custom)).join('\n')
}

module.exports = { STYLES, DEFAULT_CUSTOM, normalizeStyle, formatLink, formatAll, joinLinks, stripExt }
