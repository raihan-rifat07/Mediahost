import { esc } from './dom.js'
import { icon } from './icons.js'

function backdrop(inner, { align = 'center' } = {}) {
  const el = document.createElement('div')
  el.className = `fixed inset-0 z-2000 flex ${align === 'center' ? 'items-center' : 'items-start pt-24'} justify-center bg-black/40 p-4 opacity-0 transition-opacity duration-200 ease-apple max-sm:items-end max-sm:p-0`
  el.innerHTML = inner
  document.body.appendChild(el)
  requestAnimationFrame(() => el.classList.remove('opacity-0'))
  return el
}

function closeEl(el) {
  el.classList.add('opacity-0')
  setTimeout(() => el.remove(), 200)
}

export function confirmBox({ title = 'Confirm', message = '', confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) {
  return new Promise(resolve => {
    const el = backdrop(`<div role="alertdialog" aria-modal="true" class="sheet relative max-h-[calc(100dvh-2rem)] w-full max-w-[26rem] overflow-auto overscroll-contain rounded-[1rem] border border-border bg-surface-elevated shadow-xl max-sm:max-w-full max-sm:rounded-b-none">
      <div class="px-8 pt-7 pb-6 max-sm:px-6 max-sm:pt-6 max-sm:pb-5">
        <div class="flex items-start gap-4">
          <div class="flex size-12 shrink-0 animate-icon-pop items-center justify-center rounded-[0.625rem] ${danger ? 'bg-danger/10 text-danger' : 'bg-accent/10 text-accent'}">${icon(danger ? 'alert' : 'info', 24, '', 2.5)}</div>
          <div class="min-w-0 flex-1 pr-2">
            <h3 class="m-0 mb-1.5 text-[1.0625rem] leading-[1.4] font-semibold wrap-anywhere text-main">${esc(title)}</h3>
            <p class="m-0 text-[0.9375rem] leading-normal wrap-anywhere whitespace-pre-wrap text-secondary">${esc(message)}</p>
          </div>
        </div>
      </div>
      <div class="flex justify-end gap-3 border-t border-border-secondary bg-bg-secondary/60 px-6 py-4">
        <button type="button" data-cancel class="cursor-pointer rounded-md border border-border bg-bg-secondary px-4 py-2 text-sm font-semibold text-main transition-all duration-fast ease-apple hover:border-accent hover:bg-accent/10">${esc(cancelText)}</button>
        <button type="button" data-ok class="cursor-pointer rounded-md px-4 py-2 text-sm font-semibold text-white transition-all duration-fast ease-apple ${danger ? 'bg-danger/80 hover:bg-danger' : 'bg-accent hover:bg-accent-hover'}">${esc(confirmText)}</button>
      </div>
    </div>`)
    const done = value => {
      document.removeEventListener('keydown', onKey)
      closeEl(el)
      resolve(value)
    }
    const onKey = event => {
      if (event.key === 'Escape') done(false)
    }
    document.addEventListener('keydown', onKey)
    el.addEventListener('click', event => {
      if (event.target === el) done(false)
    })
    el.querySelector('[data-cancel]').addEventListener('click', () => done(false))
    el.querySelector('[data-ok]').addEventListener('click', () => done(true))
    el.querySelector('[data-cancel]').focus()
  })
}

export function promptBox({ title, placeholder = '', value = '', multiLine = false, confirmText = 'Confirm', hint = '' }) {
  return new Promise(resolve => {
    const field = multiLine
      ? `<textarea data-input rows="6" placeholder="${esc(placeholder)}" class="box-border w-full resize-y rounded-md border border-border bg-bg-secondary p-3 text-sm text-main focus:border-accent focus-visible:focus-ring">${esc(value)}</textarea>`
      : `<input data-input type="text" value="${esc(value)}" placeholder="${esc(placeholder)}" class="box-border w-full rounded-md border border-border bg-bg-secondary p-3 text-sm text-main focus:border-accent focus-visible:focus-ring" />`
    const el = backdrop(`<div role="dialog" aria-modal="true" class="sheet w-full max-w-[32rem] overflow-hidden rounded-lg border border-border-secondary bg-bg-tertiary shadow-xl max-sm:max-w-full max-sm:rounded-b-none">
      <div class="flex items-center justify-between gap-3 border-b border-border-secondary px-5 py-4">
        <h3 class="m-0 text-xl font-semibold text-main">${esc(title)}</h3>
        <button type="button" data-cancel aria-label="Close" class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-elevated text-secondary transition-all duration-fast ease-apple hover:scale-105 hover:border-danger hover:bg-danger hover:text-white">${icon('x', 20)}</button>
      </div>
      <div class="p-5">${field}${hint ? `<p class="m-0 mt-2 text-xs text-secondary whitespace-pre-line">${esc(hint)}</p>` : ''}</div>
      <div class="flex justify-end gap-3 border-t border-border-secondary p-3">
        <button type="button" data-cancel class="cursor-pointer rounded-md border border-border bg-bg-secondary px-4 py-2 text-sm font-semibold text-main transition-all duration-fast ease-apple hover:border-accent hover:bg-accent/10">Cancel</button>
        <button type="button" data-ok class="cursor-pointer rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white transition-all duration-fast ease-apple hover:bg-accent-hover">${esc(confirmText)}</button>
      </div>
    </div>`)
    const input = el.querySelector('[data-input]')
    const done = result => {
      document.removeEventListener('keydown', onKey)
      closeEl(el)
      resolve(result)
    }
    const onKey = event => {
      if (event.key === 'Escape') done(null)
      if (event.key === 'Enter' && !multiLine) done(input.value)
    }
    document.addEventListener('keydown', onKey)
    el.addEventListener('click', event => {
      if (event.target === el) done(null)
    })
    for (const btn of el.querySelectorAll('[data-cancel]')) btn.addEventListener('click', () => done(null))
    el.querySelector('[data-ok]').addEventListener('click', () => done(input.value))
    input.focus()
  })
}

export function openModal({ title, body, footer = '', width = '40rem', onMount }) {
  const el = backdrop(`<div role="dialog" aria-modal="true" class="sheet flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-lg border border-border-secondary bg-bg-tertiary shadow-xl max-sm:max-w-full max-sm:rounded-b-none" style="max-width:${width}">
      <div class="flex shrink-0 items-center justify-between gap-3 border-b border-border-secondary px-5 py-4">
        <h3 class="m-0 min-w-0 truncate text-xl font-semibold text-main">${esc(title)}</h3>
        <button type="button" data-close aria-label="Close" class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-elevated text-secondary transition-all duration-fast ease-apple hover:scale-105 hover:border-danger hover:bg-danger hover:text-white">${icon('x', 20)}</button>
      </div>
      <div class="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">${body}</div>
      ${footer ? `<div class="flex shrink-0 justify-end gap-3 border-t border-border-secondary p-3">${footer}</div>` : ''}
    </div>`)
  const api = {
    el,
    close() {
      document.removeEventListener('keydown', onKey)
      closeEl(el)
    },
  }
  const onKey = event => {
    if (event.key === 'Escape') api.close()
  }
  document.addEventListener('keydown', onKey)
  el.addEventListener('click', event => {
    if (event.target === el) api.close()
  })
  el.querySelector('[data-close]').addEventListener('click', api.close)
  if (onMount) onMount(api)
  return api
}
