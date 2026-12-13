import { esc } from '../dom.js'
import { icon } from '../icons.js'

/**
 * A glossy document tile, ported from FileUploadWeb's FileTile (parts.tsx).
 * Always 64×82; scale the wrapper to shrink it (MiniTile renders at 0.5×).
 * Image tasks show their real preview; video tasks get a play badge;
 * anything else is a white page with a folded corner and an extension tag.
 */
export function extOf(name) {
  return (name.split('.').pop() || '').toUpperCase().slice(0, 4)
}

export function fileTileHtml(task) {
  const ext = extOf(task.name || '')
  const kind = task.kind

  if (kind === 'image' && task.preview) {
    return `<div class="fuw-tile fuw-tile--image">
      <img src="${esc(task.preview)}" alt="" draggable="false" />
      <span class="fuw-tile__ext fuw-tile__ext--glass">${esc(ext)}</span>
    </div>`
  }

  if (kind === 'video') {
    return `<div class="fuw-tile fuw-tile--video">
      ${task.preview ? `<img src="${esc(task.preview)}" alt="" draggable="false" />` : ''}
      <div class="fuw-tile__shade"></div>
      <span class="fuw-tile__play">${icon('play', 11)}</span>
      <span class="fuw-tile__ext fuw-tile__ext--glass">${esc(ext)}</span>
    </div>`
  }

  // Documents: a white page, a few lines of text and a coloured tag.
  const tag = kind === 'pdf' ? '#f2453d' : '#6b7280'
  return `<div class="fuw-tile">
    <div class="fuw-tile__lines">
      <span class="fuw-tile__line fuw-tile__line--title"></span>
      <span class="fuw-tile__line"></span>
      <span class="fuw-tile__line"></span>
      <span class="fuw-tile__bars">
        ${[7, 12, 9, 15, 11].map((h, i) => `<span style="height:${h}px;background:${i === 3 ? tag : tag + '47'}"></span>`).join('')}
      </span>
      <span class="fuw-tile__line fuw-tile__line--short"></span>
    </div>
    <span class="fuw-tile__fold"></span>
    <span class="fuw-tile__ext" style="background:linear-gradient(180deg, ${tag}d9, ${tag})">${esc(ext)}</span>
  </div>`
}

/** The same tile at row size (32×41). */
export function miniTileHtml(task) {
  return `<div class="fuw-mini-tile"><div class="fuw-mini-tile__inner">${fileTileHtml(task)}</div></div>`
}
