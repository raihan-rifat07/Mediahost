import { esc } from './dom.js'
import { icon } from './icons.js'

const BUTTON_TYPES = {
  primary: 'bg-accent text-white not-disabled:hover:bg-accent-hover not-disabled:hover:-translate-y-px',
  secondary:
    'border border-border bg-bg-secondary text-main not-disabled:hover:border-accent not-disabled:hover:bg-accent/10! not-disabled:hover:-translate-y-px',
  danger: 'bg-danger/70 text-white not-disabled:hover:bg-danger',
  tab: 'flex-1 text-secondary not-disabled:data-[active=false]:hover:bg-accent/30 data-[active=true]:text-white data-[active=true]:bg-accent not-disabled:hover:text-white!',
}

const BUTTON_BASE =
  'group flex min-w-fit cursor-pointer items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all duration-fast ease-apple not-disabled:hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50'

export function button({ text = '', iconName = '', type = 'primary', active, disabled, loading, cls = '', attrs = '', iconSize = 16, extra = '', tip = '' }) {
  const glyph = loading
    ? icon('loader', iconSize, 'shrink-0 animate-spin motion-reduce:animate-none')
    : iconName
      ? icon(iconName, iconSize, 'shrink-0')
      : ''
  const label = text ? `<span class="text-sm leading-[1.4] font-semibold">${esc(text)}</span>` : ''
  const activeAttr = type === 'tab' ? ` data-active="${active ? 'true' : 'false'}" aria-pressed="${active ? 'true' : 'false'}"` : ''
  const tipAttr = tip ? ` data-tip="${esc(tip)}"` : ''
  return `<button type="button" class="${BUTTON_BASE} ${BUTTON_TYPES[type] || ''} ${cls}"${activeAttr}${tipAttr}${disabled || loading ? ' disabled' : ''} ${attrs}>${glyph}${label}${extra}</button>`
}

export function pageShell(inner) {
  return `<div class="relative flex h-full w-full items-center justify-center"><div class="relative z-1 flex h-full w-full min-w-0 flex-col items-center justify-start gap-4 rounded-xl border-none p-4 max-md:gap-3 max-md:p-3">${inner}</div></div>`
}

export function pageHeader({ iconName, title, subtitle = '', actions = '' }) {
  return `<header class="flex w-full flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-secondary px-6 py-2 shadow-md max-md:gap-3 max-md:px-4 max-md:py-2">
    <div class="flex min-w-0 flex-1 items-center gap-4 p-1">
      ${icon(iconName, 24, 'shrink-0 text-accent max-md:hidden')}
      <div class="min-w-0">
        <h1 class="m-0 text-2xl font-semibold tracking-tight text-main max-md:text-xl">${esc(title)}</h1>
        ${subtitle ? `<p class="m-0 text-sm text-secondary tabular-nums" aria-live="polite">${esc(subtitle)}</p>` : ''}
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-3">${actions}</div>
  </header>`
}

export function settingSection({ iconName, title, description = '', body, single = false }) {
  return `<section class="w-full rounded-lg border border-border bg-bg-secondary p-6 shadow-sm max-md:p-4">
    <div class="mb-2 flex items-start gap-3">
      <div class="mb-2 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-accent text-white">${icon(iconName, 18)}</div>
      <div class="min-w-0 wrap-break-word">
        <h2 class="mb-2 text-lg font-semibold text-main">${esc(title)}</h2>
        ${description ? `<p class="mb-6 text-sm text-secondary">${esc(description)}</p>` : ''}
      </div>
    </div>
    <div class="${single ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-2 gap-4 max-md:grid-cols-1'}">${body}</div>
  </section>`
}

export function settingCard(body, p1 = false) {
  return `<div class="relative min-w-0 rounded-lg border border-border bg-bg-secondary shadow-sm ${p1 ? 'p-1' : 'p-4'}">${body}</div>`
}

export function switchRow({ id, title, description = '', checked, attrs = '' }) {
  return `<div class="flex min-w-0 items-center gap-2 rounded-xl hover:border-accent hover:bg-surface hover:shadow-sm">
    <label class="relative flex max-w-full min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-lg border border-none transition-all duration-200 ease-apple hover:border-accent">
      <input id="${esc(id)}" type="checkbox" role="switch" class="peer sr-only" ${checked ? 'checked' : ''} ${attrs} />
      <span class="relative shrink-0 rounded-full bg-gray-400/80 shadow-sm transition-all duration-medium ease-standard peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg-tertiary before:absolute before:rounded-full before:bg-white before:shadow-sm before:transition-all before:duration-200 before:ease-apple before:content-[''] h-[21px] w-[44px] before:top-[2px] before:left-[2px] before:h-[17px] before:w-[17px] peer-checked:before:translate-x-[23px]" aria-hidden="true"></span>
      <div class="flex min-w-0 flex-1 flex-col gap-1 p-2">
        <span class="text-[0.925rem] leading-[1.4] font-semibold text-secondary">${esc(title)}</span>
        ${description ? `<span class="text-xs text-secondary/90">${esc(description)}</span>` : ''}
      </div>
    </label>
  </div>`
}

export function inputField({ id, title, value = '', placeholder = '', type = 'text', attrs = '', hint = '', required = false }) {
  const password = type === 'password'
  return `<div class="flex flex-col">
    <div class="mb-1 flex items-center gap-2">
      <label for="${esc(id)}" class="text-sm font-semibold text-secondary">${esc(title)}${required ? '<span class="ml-1 text-danger" aria-hidden="true">*</span>' : ''}</label>
    </div>
    <div class="relative w-full">
      <input id="${esc(id)}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" spellcheck="false" ${attrs}
        class="box-border w-full rounded-md border border-border bg-bg-tertiary p-3 text-sm text-main transition-all duration-200 ease-apple focus:border-accent focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${password ? 'pr-10' : ''}" />
      ${password ? `<button type="button" data-toggle-password="${esc(id)}" aria-label="Show password" class="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-accent">${icon('eye', 16)}</button>` : ''}
    </div>
    ${hint ? `<p class="m-0 mt-1 text-xs text-secondary">${esc(hint)}</p>` : ''}
  </div>`
}

export function selectField({ id, title, value, options, attrs = '' }) {
  const items = options.map(o => `<option value="${esc(o.value)}" ${String(o.value) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')
  return `<div class="flex flex-col">
    <label for="${esc(id)}" class="mb-1 text-sm font-semibold text-secondary">${esc(title)}</label>
    <select id="${esc(id)}" ${attrs} class="box-border w-full cursor-pointer rounded-md border border-border bg-bg-tertiary p-3 text-sm text-main transition-all duration-200 ease-apple focus:border-accent focus-visible:focus-ring">${items}</select>
  </div>`
}

export function emptyState({ iconName, title, text, action = '' }) {
  return `<div class="flex flex-1 flex-col items-center justify-center px-8 py-12 text-center">
    <div class="mb-4 flex h-[64px] w-[64px] items-center justify-center rounded-2xl bg-accent/10 text-accent" aria-hidden="true">${icon(iconName, 30)}</div>
    <h3 class="mx-0 mt-0 mb-1.5 text-lg font-semibold text-main">${esc(title)}</h3>
    <p class="m-0 max-w-[360px] text-sm text-secondary">${esc(text)}</p>
    ${action}
  </div>`
}

export function hostDomain(host) {
  return String(host.site || '').replace(/^https?:\/\//, '').replace(/[/?#].*$/, '')
}

export function hostAvatar(host, size = 36) {
  const letter = esc((host.name || '?').trim().charAt(0).toUpperCase())
  const hue = [...host.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) * 37 % 360
  const domain = hostDomain(host)
  const google = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`
  const duck = `https://icons.duckduckgo.com/ip3/${domain}.ico`
  const fallback = `if(!this.dataset.s){this.dataset.s='1';this.src='${google}'}else if(this.dataset.s==='1'){this.dataset.s='2';this.src='${duck}'}else{this.remove()}`
  return `<span class="host-logo flex shrink-0 items-center justify-center rounded-lg font-semibold text-white" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:linear-gradient(135deg,hsl(${hue} 70% 55%),hsl(${(hue + 40) % 360} 70% 45%))" aria-hidden="true">${letter}<img src="/assets/hosts/${esc(host.id)}.png" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="${fallback}" /></span>`
}

const ACCEPT_STYLE = {
  image: ['Images', 'bg-bg-tertiary text-secondary'],
  media: ['Images + video', 'bg-accent/10 text-accent'],
  any: ['Any file', 'bg-success/10 text-success'],
}

export function acceptsBadge(host) {
  const [label, cls] = ACCEPT_STYLE[host.accepts] || ACCEPT_STYLE.any
  return `<span class="rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}">${label}</span>`
}
