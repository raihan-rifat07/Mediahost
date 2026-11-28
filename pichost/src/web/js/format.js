export const STYLES = [
  { id: 'markdown', label: 'Markdown', sample: '![alt](url)' },
  { id: 'html', label: 'HTML', sample: '<img src="url"/>' },
  { id: 'url', label: 'URL', sample: 'http://test.com/test.png' },
  { id: 'ubb', label: 'UBB', sample: '[img]url[/img]' },
  { id: 'custom', label: 'Custom', sample: '' },
]

export const DEFAULT_CUSTOM = '![$fileName]($url)'

function baseName(name) {
  return String(name || 'file').replace(/\.[^./\\]+$/, '')
}

export function formatLink({ url, thumb, name, kind = 'image' }, style, custom = DEFAULT_CUSTOM) {
  const label = baseName(name)
  if (style === 'url') return url
  if (style === 'custom') {
    return String(custom || DEFAULT_CUSTOM)
      .replaceAll('$fileName', label)
      .replaceAll('$url', url)
      .replaceAll('$thumb', thumb || url)
  }
  if (kind === 'video') {
    if (style === 'ubb') return `[video]${url}[/video]`
    if (style === 'html') return `<video src="${url}" controls playsinline></video>`
    return `[${label}](${url})`
  }
  if (kind === 'audio') {
    if (style === 'ubb') return `[url=${url}]${label}[/url]`
    if (style === 'html') return `<audio src="${url}" controls></audio>`
    return `[${label}](${url})`
  }
  if (kind === 'file') {
    if (style === 'ubb') return `[url=${url}]${label}[/url]`
    if (style === 'html') return `<a href="${url}">${label}</a>`
    return `[${label}](${url})`
  }
  if (style === 'ubb') return thumb ? `[url=${url}][img]${thumb}[/img][/url]` : `[img]${url}[/img]`
  if (style === 'html') return thumb ? `<a href="${url}"><img src="${thumb}" alt="thumb"></a>` : `<img src="${url}" alt="${label}">`
  return thumb ? `[![thumb](${thumb})](${url})` : `![${label}](${url})`
}
