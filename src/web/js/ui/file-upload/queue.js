import { esc, formatSize } from '../dom.js'
import { icon } from '../icons.js'
import { miniTileHtml } from './file-tile.js'

/**
 * The queue rows, ported from FileUploadWeb's QueueRow (parts.tsx).
 * One row per task: mini tile, name, live meta line, and a right-hand
 * control — live percent while uploading, a green check when done, a
 * Retry button when the upload failed, an X to drop a queued file.
 *
 * Rows are rendered once per task-set change (renderQueue) and updated
 * in place on every progress tick (updateQueueProgress) so buttons keep
 * focus and CSS transitions are not reset by innerHTML churn.
 */

export function rowView(task) {
  if (task.status === 'done') return 'done'
  if (task.status === 'error') return 'failed'
  if (task.status === 'uploading') return 'uploading'
  return 'waiting'
}

/** "1.6 of 4.2 MB" while a file is going up. */
export function formatSent(fraction, bytes) {
  if (bytes >= 1048576) return `${((bytes * fraction) / 1048576).toFixed(1)} of ${(bytes / 1048576).toFixed(1)} MB`
  return `${Math.round((bytes * fraction) / 1024)} of ${Math.max(1, Math.round(bytes / 1024))} KB`
}

function rowMeta(task) {
  switch (rowView(task)) {
    case 'waiting':
      return `${formatSize(task.size)} · Up next`
    case 'uploading':
      return `<span data-row-meta="${esc(task.id)}">0 of ${formatSize(task.size)}</span>`
    case 'done':
      return `${formatSize(task.size)} · Uploaded`
    case 'failed':
      return `<span class="fuw-row__err">Connection lost · tap Retry</span>`
    default:
      return formatSize(task.size)
  }
}

function rowControl(task) {
  switch (rowView(task)) {
    case 'uploading':
      return `<span data-row-pct="${esc(task.id)}" class="fuw-row__pct">0%</span>`
    case 'done':
      return `<span class="fuw-row__done">${icon('check', 14, '', 3.4)}</span>`
    case 'failed':
      return `<button type="button" class="fuw-row__retry" data-retry="${esc(task.id)}">${icon('refresh', 12, '', 2.6)} Retry</button>`
    default:
      return `<button type="button" class="fuw-row__x" data-remove-queue="${esc(task.id)}" aria-label="Remove ${esc(task.name)}">${icon('x', 16, '', 2.2)}</button>`
  }
}

export function queueRowHtml(task, index) {
  return `<div class="fuw-row" data-row="${esc(task.id)}" data-view="${rowView(task)}" style="animation-delay:${0.08 + index * 0.07}s">
    <div class="fuw-row__tile">${miniTileHtml(task)}</div>
    <div class="fuw-row__main">
      <div class="fuw-row__name" title="${esc(task.name)}">${esc(task.name)}</div>
      <div class="fuw-row__meta">${rowMeta(task)}</div>
    </div>
    <div class="fuw-row__side">${rowControl(task)}</div>
  </div>`
}

/** Shown in the rows area before anything is dropped. */
export function emptyQueueHtml({ acceptsLabel, limitLabel }) {
  return `<div class="fuw-empty">
    <div class="fuw-empty__tiles">
      <div style="transform:rotate(-9deg) translate(-6px, 0)">${miniTileHtml({ name: 'a.pdf', kind: 'pdf' })}</div>
      <div style="transform:rotate(9deg) translate(6px, 2px)">${miniTileHtml({ name: 'a.mp4', kind: 'video' })}</div>
    </div>
    <div class="fuw-empty__title">Photos, documents and videos</div>
    <div class="fuw-empty__sub">${esc(acceptsLabel)} · Up to ${esc(limitLabel)} each</div>
  </div>`
}

/** Full (re)render of the rows area. Called only when ids/statuses change. */
export function renderQueue(container, tasks, labels) {
  if (!tasks.length) {
    container.innerHTML = emptyQueueHtml(labels)
    return
  }
  container.innerHTML = tasks.map((t, i) => queueRowHtml(t, i)).join('')
}

/** In-place progress update: percent text, meta line and the row fill. */
export function updateQueueProgress(container, tasks) {
  for (const task of tasks) {
    const row = container.querySelector(`[data-row="${CSS.escape(task.id)}"]`)
    if (!row) continue
    const pct = Math.round(Math.min(99, task.progress || 0))
    row.style.setProperty('--p', task.status === 'uploading' ? String((task.progress || 0) / 100) : '0')
    const pctEl = row.querySelector('[data-row-pct]')
    if (pctEl) pctEl.textContent = `${pct}%`
    const metaEl = row.querySelector('[data-row-meta]')
    if (metaEl) metaEl.textContent = formatSent((task.progress || 0) / 100, task.size)
  }
}
