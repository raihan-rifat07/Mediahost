import { esc } from './dom.js'

let node
let showTimer
let current

function ensure() {
  if (node) return node
  node = document.createElement('div')
  node.setAttribute('role', 'tooltip')
  node.className =
    'fixed z-100000 hidden w-max max-w-[min(320px,calc(100vw-16px))] animate-tooltip-appear rounded-[10px] border border-border bg-(--tooltip-surface) px-[12px] py-[8px] text-[12px] leading-[1.55] font-medium wrap-anywhere whitespace-pre-line text-main shadow-[0_4px_12px_rgb(0_0_0/8%),0_12px_32px_rgb(0_0_0/12%)] backdrop-blur-[20px] [--tooltip-surface:color-mix(in_srgb,var(--color-surface-elevated)_96%,var(--color-accent))]'
  document.body.appendChild(node)
  return node
}

function place(anchor, placement) {
  const tip = ensure()
  const rect = anchor.getBoundingClientRect()
  const box = tip.getBoundingClientRect()
  const gap = 8
  let left
  let top
  if (placement === 'right') {
    left = rect.right + gap
    top = rect.top + rect.height / 2 - box.height / 2
  } else if (placement === 'left') {
    left = rect.left - box.width - gap
    top = rect.top + rect.height / 2 - box.height / 2
  } else if (placement === 'bottom') {
    left = rect.left + rect.width / 2 - box.width / 2
    top = rect.bottom + gap
  } else {
    left = rect.left + rect.width / 2 - box.width / 2
    top = rect.top - box.height - gap
  }
  left = Math.max(8, Math.min(left, window.innerWidth - box.width - 8))
  top = Math.max(8, Math.min(top, window.innerHeight - box.height - 8))
  tip.style.left = `${left}px`
  tip.style.top = `${top}px`
}

function hide() {
  clearTimeout(showTimer)
  current = null
  if (node) node.classList.add('hidden')
}

function show(anchor) {
  const text = anchor.getAttribute('data-tip')
  if (!text) return
  clearTimeout(showTimer)
  showTimer = setTimeout(() => {
    if (!anchor.isConnected) return
    const tip = ensure()
    tip.innerHTML = esc(text)
    tip.classList.remove('hidden')
    current = anchor
    place(anchor, anchor.getAttribute('data-tip-placement') || 'top')
  }, 350)
}

export function initTooltips() {
  document.addEventListener('pointerover', event => {
    const anchor = event.target instanceof Element ? event.target.closest('[data-tip]') : null
    if (anchor && anchor !== current) show(anchor)
  })
  document.addEventListener('pointerout', event => {
    const anchor = event.target instanceof Element ? event.target.closest('[data-tip]') : null
    if (anchor && !anchor.contains(event.relatedTarget)) hide()
  })
  document.addEventListener('pointerdown', hide)
  document.addEventListener('scroll', hide, true)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hide()
  })
}
