import { esc } from './dom.js'
import { icon } from './icons.js'
import { hostAvatar, acceptsBadge } from './components.js'
import { isMobile } from '../kind.js'
import { hostReady } from '../api.js'

let open

export function closePicker() {
  if (open) {
    open.cleanup()
    open = null
  }
}

export function openPicker({ anchor, hosts, current, onSelect }) {
  closePicker()
  const panel = document.createElement('div')
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', 'Change PicBed')
  panel.className =
    'fixed z-[1500] flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-bg-tertiary text-main shadow-xl transition-[opacity,transform] duration-fast ease-standard scale-[0.98] opacity-0'
  const sheet = isMobile()
  let shade = null
  if (sheet) {
    shade = document.createElement('div')
    shade.className = 'fixed inset-0 z-[1400] bg-black/40'
    document.body.appendChild(shade)
    panel.classList.add('rounded-b-none!', 'rounded-t-2xl!')
    panel.style.cssText = 'left:0;right:0;bottom:0;width:100%;max-height:82dvh;padding-bottom:env(safe-area-inset-bottom)'
  } else {
    const rect = anchor.getBoundingClientRect()
    const width = Math.min(380, window.innerWidth - 16)
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))
    const top = rect.bottom + 8
    panel.style.cssText = `width:${width}px;left:${left}px;top:${top}px;max-height:${Math.max(240, window.innerHeight - top - 16)}px`
  }
  panel.innerHTML = `<div class="flex shrink-0 items-center gap-2 border-b border-border-secondary p-3">
      <div class="relative min-w-0 flex-1">
        ${icon('search', 16, 'pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-secondary')}
        <input data-q type="text" autocomplete="off" spellcheck="false" aria-label="Search picbeds" placeholder="Search picbeds…" class="w-full rounded-lg border border-border bg-bg-secondary py-2 pr-9 pl-9 text-sm text-main placeholder:text-tertiary focus:border-accent focus:outline-none" />
      </div>
    </div>
    <div data-list role="listbox" class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"></div>
    <div data-summary class="shrink-0 border-t border-border-secondary px-3 py-2 text-xs text-secondary"></div>`
  document.body.appendChild(panel)
  requestAnimationFrame(() => panel.classList.remove('scale-[0.98]', 'opacity-0'))
  const list = panel.querySelector('[data-list]')
  const input = panel.querySelector('[data-q]')
  let active = 0
  let rows = []

  const draw = () => {
    const q = input.value.trim().toLowerCase()
    rows = hosts.filter(h => !q || h.name.toLowerCase().includes(q) || h.id.includes(q))
    if (active >= rows.length) active = Math.max(0, rows.length - 1)
    list.innerHTML = rows.length
      ? rows
          .map((h, i) => {
            const ready = hostReady(h)
            const selected = h.id === current
            return `<div role="option" data-id="${h.id}" aria-selected="${selected}" class="mb-0.5 flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors duration-fast ${i === active ? 'bg-accent/10' : 'hover:bg-bg-secondary'} ${selected ? 'text-accent' : 'text-main'}">
              ${hostAvatar(h, 32)}
              <div class="min-w-0 flex-1"><div class="flex min-w-0 items-center gap-1.5"><span class="truncate font-medium">${esc(h.name)}</span>${acceptsBadge(h)}</div><div class="truncate text-xs text-secondary">${esc(h.example)}</div></div>
              ${selected ? '<span class="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">Current</span>' : ready ? (h.auth === 'none' ? '<span class="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">No key</span>' : '<span class="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">Ready</span>') : '<span class="shrink-0 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">Needs key</span>'}
            </div>`
          })
          .join('')
      : '<div class="px-4 py-8 text-center text-sm text-secondary">No matching picbeds or configurations</div>'
    panel.querySelector('[data-summary]').textContent = `Picbeds: ${rows.length} · Configurations: ${rows.filter(hostReady).length}`
    const el = list.children[active]
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }

  const choose = id => {
    closePicker()
    onSelect(id)
  }
  list.addEventListener('click', event => {
    const row = event.target.closest('[data-id]')
    if (row) choose(row.dataset.id)
  })
  list.addEventListener('pointermove', event => {
    const row = event.target.closest('[data-id]')
    if (!row) return
    const idx = rows.findIndex(h => h.id === row.dataset.id)
    if (idx !== -1 && idx !== active) {
      active = idx
      for (const [i, child] of [...list.children].entries()) {
        child.classList.toggle('bg-accent/10', i === active)
      }
    }
  })
  input.addEventListener('input', () => {
    active = 0
    draw()
  })
  const onKey = event => {
    if (event.key === 'Escape') closePicker()
    else if (event.key === 'ArrowDown') {
      event.preventDefault()
      active = Math.min(rows.length - 1, active + 1)
      draw()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      active = Math.max(0, active - 1)
      draw()
    } else if (event.key === 'Enter' && rows[active]) choose(rows[active].id)
  }
  const onDown = event => {
    if (!panel.contains(event.target) && !anchor.contains(event.target)) closePicker()
  }
  if (sheet) input.setAttribute('inputmode', 'search')
  document.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', onDown, true)
  if (!sheet) window.addEventListener('resize', closePicker)
  open = {
    cleanup() {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('resize', closePicker)
      if (shade) shade.remove()
      panel.remove()
    },
  }
  draw()
  input.focus()
}
