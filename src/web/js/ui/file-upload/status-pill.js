import { esc } from '../dom.js'
import { icon } from '../icons.js'

/**
 * The footer button, ported from FileUploadWeb's StatusPill (parts.tsx).
 * Idle: solid accent "Browse files". While uploading it becomes the
 * progress bar: the accent fill grows with --total and the label is drawn
 * twice — dark over the track, white over the fill — so it inverts exactly
 * where the fill passes. Attention: red tint with Retry. Done: green.
 */
export function pillHtml(mode, label) {
  const right =
    mode === 'uploading'
      ? `<span data-part="pill-pct" class="fuw-pill__pct">0%</span>`
      : mode === 'attention'
        ? `<span class="fuw-pill__retry">${icon('refresh', 15, '', 2.4)} Retry</span>`
        : ''

  const inner = (ink) => `<div class="fuw-pill__label" style="color:${ink}">
    <span class="fuw-pill__text">
      ${mode === 'idle' ? icon('upload', 18, '', 2.2) : ''}
      ${mode === 'done' ? icon('check', 18, '', 3) : ''}
      <span>${esc(label)}</span>
    </span>
    ${right}
  </div>`

  const busy = mode === 'uploading' || mode === 'processing'
  return `<button type="button" data-part="pill" class="fuw-pill" data-mode="${mode}" data-label="${esc(label)}" ${busy ? 'disabled' : ''} aria-label="${esc(label)}">
    ${inner(mode === 'idle' ? '#ffffff' : mode === 'attention' ? '#dc2626' : 'var(--color-text-primary)')}
    ${mode !== 'idle' ? `<div class="fuw-pill__fill">${inner('#ffffff')}</div>` : ''}
  </button>`
}

/** In-place update: mode/label swap only when they change, fill every tick. */
export function updatePill(pill, mode, label, total) {
  if (pill.dataset.mode !== mode || pill.dataset.label !== label) {
    const replacement = document.createRange().createContextualFragment(pillHtml(mode, label)).firstElementChild
    pill.replaceWith(replacement)
    replacement.style.setProperty('--total', String(total))
    return replacement
  }
  pill.style.setProperty('--total', String(total))
  const pct = pill.querySelector('[data-part="pill-pct"]')
  if (pct) pct.textContent = `${Math.round(total * 100)}%`
  return pill
}
