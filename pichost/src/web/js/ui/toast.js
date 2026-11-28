import { esc } from './dom.js'
import { icon } from './icons.js'

const ICONS = { success: 'checkCircle', error: 'xCircle', warning: 'alert', info: 'info' }
const BORDER = {
  success: 'border-l-4 border-l-success',
  error: 'border-l-4 border-l-danger',
  warning: 'border-l-4 border-l-warning',
  info: 'border-l-4 border-l-accent',
}
const COLOR = { success: 'text-success', error: 'text-danger', warning: 'text-warning', info: 'text-accent' }

let host

function ensureHost() {
  if (host) return host
  host = document.createElement('div')
  host.className =
    'toast-host pointer-events-none fixed top-[44px] right-4 z-10000 max-h-[calc(100dvh-3rem)] max-w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain'
  host.setAttribute('aria-live', 'polite')
  document.body.appendChild(host)
  return host
}

function show(type, message, duration = 3000) {
  const container = ensureHost()
  const node = document.createElement('div')
  node.className = `group pointer-events-auto mb-2 flex w-96 max-w-full translate-x-[100%] items-start gap-3 rounded-md border border-border bg-bg-tertiary px-4 py-3 opacity-0 shadow-md transition-all duration-300 ease-in-out wrap-break-word ${BORDER[type]}`
  node.setAttribute('role', type === 'error' ? 'alert' : 'status')
  node.innerHTML = `<div class="shrink-0 ${COLOR[type]}">${icon(ICONS[type], 16)}</div>
    <div class="min-w-0 flex-1 text-sm leading-normal font-medium wrap-anywhere whitespace-pre-wrap text-main">${esc(message)}</div>
    <button type="button" aria-label="Close" class="flex shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-none p-1 text-secondary hover:bg-danger/10">${icon('x', 16)}</button>`
  container.appendChild(node)
  requestAnimationFrame(() => {
    node.classList.remove('translate-x-[100%]', 'opacity-0')
  })
  let timer
  const close = () => {
    clearTimeout(timer)
    node.classList.add('translate-x-[100%]', 'opacity-0')
    setTimeout(() => node.remove(), 300)
  }
  node.querySelector('button').addEventListener('click', close)
  node.addEventListener('mouseenter', () => clearTimeout(timer))
  node.addEventListener('mouseleave', () => {
    timer = setTimeout(close, 1500)
  })
  timer = setTimeout(close, duration)
}

export const toast = {
  success: (message, duration) => show('success', message, duration),
  error: (message, duration = 5000) => show('error', message, duration),
  warning: (message, duration = 4000) => show('warning', message, duration),
  info: (message, duration) => show('info', message, duration),
}
