import { $, delegate, esc, formatSize, formatDate, copyText, bus } from '../ui/dom.js'
import { icon } from '../ui/icons.js'
import { button, pageShell, pageHeader, emptyState } from '../ui/components.js'
import { toast } from '../ui/toast.js'
import { confirmBox, openModal } from '../ui/modal.js'
import { settings, gallery } from '../store.js'
import { STYLES, formatLink } from '../format.js'
import { kindFromName, KIND_ICON, KIND_LABEL, isMobile } from '../kind.js'

const PAGE_SIZE = 240
const SORTS = [
  { value: 'time', label: 'Upload Time' },
  { value: 'name', label: 'File Name' },
  { value: 'ext', label: 'Extension' },
  { value: 'provider', label: 'PicBed' },
  { value: 'size', label: 'File Size' },
]

let items = []
let loaded = false
let selected = new Set()
let state = { q: '', qUrl: '', hosts: new Set(), kinds: new Set(), from: '', to: '', sort: 'time', asc: false, panel: false, limit: PAGE_SIZE }

const kindOfItem = item => item.kind || kindFromName(item.fileName || item.url, 'image')
let root = null

// Gooey search tabs (vendor, /vendor/gooey-search-tabs.js): replaces the
// filename search box with a tabbed search bar. Tabs filter by file kind
// (state.kinds, single-kind), the input live-filters by filename (state.q).
// render() rebuilds the toolbar HTML, so the widget is destroyed and
// re-mounted on every render; focus inside it is restored afterwards.
const KIND_TABS = [
  { label: 'All', value: 'all' },
  { label: 'Images', value: 'image' },
  { label: 'Videos', value: 'video' },
  { label: 'Audio', value: 'audio' },
  { label: 'Files', value: 'file' },
]

let gst = null
let gstFocused = false
let gstWasExpanded = false

function destroyGst() {
  if (gst) {
    try {
      gst.destroy()
    } catch {
      // already gone with the old toolbar
    }

    gst = null
  }
}

function mountGst() {
  const slot = root?.querySelector('#gst-slot')

  if (!slot || typeof window === 'undefined' || !window.GooeySearchTabs) {
    return
  }

  destroyGst()

  const activeKind =
    state.kinds.size === 1 ? [...state.kinds][0] : 'all'

  gst = window.GooeySearchTabs.mount(slot, {
    tabs: KIND_TABS,
    defaultActiveTab: KIND_TABS.some(t => t.value === activeKind)
      ? activeKind
      : 'all',
    placeholder: 'Search filename',
    defaultValue: state.q,
    defaultExpanded: state.q !== '',
    preset: 'smooth',
    gooey: true,
    gooeyIntensity: 0.5,
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    onChange: value => {
      state.q = value
      state.limit = PAGE_SIZE
      render()
    },
    onSearch: value => {
      state.q = value
      state.limit = PAGE_SIZE
      render()
    },
    onTabChange: value => {
      state.kinds =
        value === 'all' ? new Set() : new Set([value])
      state.limit = PAGE_SIZE
      render()
    },
    // Escape / close collapses and clears the input; keep state in sync
    // or the old filter would silently stay applied.
    onExpandedChange: open => {
      if (!open && state.q) {
        state.q = ''
        state.limit = PAGE_SIZE
        render()
      }
    },
  })
}

function filtered() {
  const q = state.q.trim().toLowerCase()
  const qu = state.qUrl.trim().toLowerCase()
  const from = state.from ? new Date(`${state.from}T00:00:00`).getTime() : 0
  const to = state.to ? new Date(`${state.to}T23:59:59`).getTime() : Infinity
  const list = items.filter(
    item =>
      (!q || item.fileName.toLowerCase().includes(q)) &&
      (!qu || item.url.toLowerCase().includes(qu)) &&
      (!state.hosts.size || state.hosts.has(item.host)) &&
      (!state.kinds.size || state.kinds.has(kindOfItem(item))) &&
      item.createdAt >= from &&
      item.createdAt <= to,
  )
  const dir = state.asc ? 1 : -1
  const key = {
    time: i => i.createdAt,
    name: i => i.fileName.toLowerCase(),
    ext: i => (i.ext || i.fileName.split('.').pop() || '').toLowerCase(),
    provider: i => (i.hostName || i.host).toLowerCase(),
    size: i => i.size || 0,
  }[state.sort]
  return list.sort((a, b) => (key(a) > key(b) ? dir : key(a) < key(b) ? -dir : 0))
}

function activeFilterCount() {
  return (state.hosts.size ? 1 : 0) + (state.kinds.size ? 1 : 0) + (state.from || state.to ? 1 : 0)
}

function hasFilters() {
  return Boolean(state.q || state.qUrl || activeFilterCount())
}

function linkOf(item) {
  return formatLink({ url: item.url, thumb: '', name: item.fileName, kind: kindOfItem(item) }, settings.get('pasteStyle'), settings.get('customLink'))
}

function mediaThumb(item, { cover = false, large = false } = {}) {
  const kind = kindOfItem(item)
  const fit = cover ? 'object-cover' : 'object-contain'
  if (kind === 'image') {
    return `<img src="${esc(item.thumb || item.url)}" alt="${esc(item.fileName)}" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer" class="h-full w-full ${fit}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" /><div style="display:none" class="file-tile absolute inset-0 flex-col items-center justify-center gap-1 text-secondary">${icon('image', large ? 26 : 16)}</div>`
  }
  if (kind === 'video') {
    return `<video src="${esc(item.url)}#t=0.1" muted playsinline preload="metadata" class="h-full w-full ${fit}"></video><span class="pointer-events-none absolute inset-0 flex items-center justify-center"><span class="flex ${large ? 'size-10' : 'size-6'} items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">${icon('play', large ? 18 : 11)}</span></span>`
  }
  const ext = (item.ext || item.fileName.split('.').pop() || '').slice(0, 5).toUpperCase()
  return `<span class="file-tile absolute inset-0 flex flex-col items-center justify-center gap-1 text-accent">${icon(KIND_ICON[kind] || 'file', large ? 34 : 18)}<span class="${large ? 'text-xs' : 'text-[9px]'} font-bold tracking-wide">${esc(ext)}</span></span>`
}

function searchBox(id, iconName, placeholder, value) {
  return `<div class="relative flex min-w-[${id === 'q' ? 180 : 160}px] ${id === 'q' ? 'flex-2' : 'flex-1'} items-center max-md:min-w-full">
    ${icon(iconName, 16, 'pointer-events-none absolute left-3 text-secondary')}
    <input data-search="${id}" value="${esc(value)}" type="search" aria-label="${placeholder}" placeholder="${placeholder}" class="h-[36px] w-full rounded-lg border border-border bg-bg-secondary pr-8 pl-9 text-sm text-main transition-all duration-fast ease-apple placeholder:text-secondary focus:border-accent focus:outline-none focus-visible:focus-ring [&::-webkit-search-cancel-button]:hidden" />
    ${value ? `<button type="button" data-clear-search="${id}" aria-label="Clear" class="absolute right-2 flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-accent/10 hover:text-main">${icon('x', 14)}</button>` : ''}
  </div>`
}

function toolbar(total, list) {
  const view = settings.get('viewMode')
  const density = settings.get('density')
  const count = activeFilterCount()
  const hostIds = [...new Map(items.map(i => [i.host, i.hostName || i.host])).entries()]
  const tab = (attr, val, iconName, text, on) =>
    button({ type: 'tab', iconName, iconSize: 14, text, active: on, cls: 'h-full px-2.5! py-0!', attrs: `${attr}="${val}"` })
  return `<div class="drive-card-surface flex w-full flex-col gap-3 px-4 py-3">
    <div class="flex w-full flex-wrap items-center gap-2">
      <div id="gst-slot" class="gst-slot w-full"></div>
    </div>
    <div class="flex w-full flex-wrap items-center gap-2">
      ${searchBox('qUrl', 'link', 'Search URL', state.qUrl)}
      <button type="button" data-toggle-panel aria-expanded="${state.panel}" class="group flex h-[36px] min-w-fit cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-3 text-sm font-medium transition-all duration-fast ease-apple hover:border-accent hover:bg-accent/10 hover:-translate-y-px ${state.panel ? 'border-accent! bg-accent/10! text-accent' : 'bg-bg-secondary text-main'}">${icon('sliders', 16)}<span class="text-sm leading-[1.4] font-semibold">${state.panel ? 'Hide Filters' : 'Show Filters'}</span>${count ? `<span class="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold text-white tabular-nums">${count}</span>` : ''}${icon('chevronDown', 14, `transition-transform duration-fast ease-apple ${state.panel ? 'rotate-180' : ''}`)}</button>
      ${hasFilters() ? `<button type="button" data-clear-filters class="flex h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-accent hover:bg-accent/10">${icon('filterX', 15)}Clear filters</button>` : ''}
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <div class="flex h-[36px] items-center gap-2 rounded-lg border border-border-secondary px-2.5">
          ${icon('clipboard', 14, 'text-secondary')}
          <select data-paste aria-label="Copy format" class="cursor-pointer border-0 bg-transparent text-xs font-semibold text-main focus:outline-none">${STYLES.map(s => `<option value="${s.id}" ${settings.get('pasteStyle') === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}</select>
        </div>
        ${
          view === 'grid'
            ? `<div class="flex h-[36px] items-center gap-2 rounded-lg max-md:hidden border border-border-secondary px-2.5">${icon('grid', 14, 'text-secondary')}<input data-cols type="range" min="2" max="15" step="1" value="${settings.get('gridColumns')}" aria-label="Grid size" data-tip="Grid size" class="h-[4px] w-[72px] cursor-pointer appearance-none rounded-[2px] bg-(--color-background-tertiary) outline-none focus-visible:focus-ring [&::-webkit-slider-thumb]:h-[14px] [&::-webkit-slider-thumb]:w-[14px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:transition-all [&::-webkit-slider-thumb]:duration-200 hover:[&::-webkit-slider-thumb]:scale-110" /><span class="w-[1.25rem] text-center text-xs font-semibold text-secondary tabular-nums" data-cols-label>${settings.get('gridColumns')}</span></div>`
            : ''
        }
        <div class="flex h-[36px] items-center gap-0.5 rounded-lg border border-border-secondary p-0.5" role="group" aria-label="View">${tab('data-view', 'grid', 'grid', 'Grid', view === 'grid')}${tab('data-view', 'table', 'list', 'Table', view === 'table')}</div>
        ${view === 'table' ? `<div class="flex h-[36px] items-center gap-0.5 rounded-lg border border-border-secondary p-0.5" role="group" aria-label="Density">${tab('data-density', 'compact', 'rows4', 'Compact', density === 'compact')}${tab('data-density', 'comfortable', 'rows3', 'Comfortable', density === 'comfortable')}</div>` : ''}
      </div>
    </div>
    <div class="${state.panel ? 'flex' : 'hidden'} w-full flex-col gap-3 border-t border-border-secondary pt-3">
      <div class="grid grid-cols-2 items-end gap-3 md:grid-cols-4" role="group" aria-label="Filter and sort">
        <div class="col-span-2 flex min-w-0 flex-col gap-1">
          <span class="text-[0.925rem] leading-[1.4] font-semibold text-secondary">PicBed Type</span>
          <div class="flex min-h-[32px] flex-wrap items-center gap-1.5">${
            hostIds.length
              ? hostIds.map(([id, name]) => `<button type="button" data-host-filter="${id}" aria-pressed="${state.hosts.has(id)}" class="cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-all duration-fast ease-apple ${state.hosts.has(id) ? 'border-accent bg-accent text-white' : 'border-border-secondary text-secondary hover:border-accent-hover hover:text-main'}">${esc(name)}</button>`).join('')
              : '<span class="text-xs text-secondary">Choose Showed PicBed</span>'
          }</div>
        </div>
        <div class="col-span-2 flex min-w-0 flex-col gap-1">
          <span class="text-[0.925rem] leading-[1.4] font-semibold text-secondary">File Type</span>
          <div class="flex min-h-[32px] flex-wrap items-center gap-1.5">${Object.entries(KIND_LABEL)
            .map(([k, label]) => `<button type="button" data-kind-filter="${k}" aria-pressed="${state.kinds.has(k)}" class="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-all duration-fast ease-apple ${state.kinds.has(k) ? 'border-accent bg-accent text-white' : 'border-border-secondary text-secondary hover:border-accent-hover hover:text-main'}">${icon(KIND_ICON[k], 12)}${label}</button>`)
            .join('')}</div>
        </div>
        <div class="col-span-2 flex min-w-0 flex-col gap-1 max-md:order-last">
          <span class="text-[0.925rem] leading-[1.4] font-semibold text-secondary">Date Range</span>
          <div class="flex w-full items-center gap-2">
            <input data-date="from" type="date" value="${state.from}" ${state.to ? `max="${state.to}"` : ''} aria-label="Start date" class="h-[32px] min-w-0 flex-1 rounded-md border border-border-secondary bg-transparent px-2 text-xs text-main transition-all duration-fast ease-apple hover:border-accent-hover focus:border-accent focus:outline-none focus-visible:focus-ring" />
            <span class="shrink-0 text-secondary" aria-hidden="true">–</span>
            <input data-date="to" type="date" value="${state.to}" ${state.from ? `min="${state.from}"` : ''} aria-label="End date" class="h-[32px] min-w-0 flex-1 rounded-md border border-border-secondary bg-transparent px-2 text-xs text-main transition-all duration-fast ease-apple hover:border-accent-hover focus:border-accent focus:outline-none focus-visible:focus-ring" />
          </div>
        </div>
        <div class="col-span-2 flex min-w-0 items-end gap-1.5 md:col-span-2">
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <span class="text-[0.925rem] leading-[1.4] font-semibold text-secondary">Sort</span>
            <select data-sort aria-label="Sort" class="h-[32px] cursor-pointer rounded-md border border-border-secondary bg-transparent px-2 text-xs text-main focus:border-accent focus:outline-none">${SORTS.map(s => `<option value="${s.value}" ${state.sort === s.value ? 'selected' : ''}>${s.label}</option>`).join('')}</select>
          </div>
          <button type="button" data-sort-dir data-tip="${state.asc ? 'Ascending' : 'Descending'}" aria-label="${state.asc ? 'Ascending' : 'Descending'}" class="flex h-[32px] w-[32px] shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-secondary text-secondary transition-all duration-fast ease-apple hover:border-accent-hover hover:text-main">${icon(state.asc ? 'sortAsc' : 'sortDesc', 16)}</button>
        </div>
      </div>
    </div>
  </div>`
}

const SEG_COLORS = { image: '#007aff', video: '#34c759', audio: '#af52de', file: '#8e8e93' }

function storageCard() {
  const total = items.reduce((sum, i) => sum + (i.size || 0), 0)
  const byKind = {}
  for (const item of items) {
    const k = kindOfItem(item)
    byKind[k] = (byKind[k] || 0) + (item.size || 0)
  }
  const segs = Object.entries(byKind)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<span style="width:${total ? (v / total) * 100 : 0}%;background:${SEG_COLORS[k] || '#8e8e93'}" title="${esc(KIND_LABEL[k] || k)}"></span>`)
    .join('')
  const legend = Object.entries(byKind)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<span class="key"><span class="swatch" style="background:${SEG_COLORS[k] || '#8e8e93'}"></span>${esc(KIND_LABEL[k] || k)} ${formatSize(v)}</span>`)
    .join('')
  return `<section class="drive-storage" aria-label="Storage">
    <div class="drive-storage__head"><strong>${formatSize(total)}</strong><span>used · ${items.length} image${items.length === 1 ? '' : 's'} · saved in this browser</span></div>
    <div class="drive-storage__bar">${segs || '<span style="width:100%;background:var(--color-background-tertiary)"></span>'}</div>
    <div class="drive-storage__legend">${legend || '<span class="key">Nothing saved yet</span>'}</div>
  </section>`
}

function folderPills() {
  const hosts = [...new Map(items.map(i => [i.host, { name: i.hostName || i.host, count: 0 }])).entries()]
  for (const item of items) {
    const h = hosts.find(([id]) => id === item.host)
    if (h) h[1].count += 1
  }
  if (!hosts.length) return ''
  return `<section class="w-full" aria-label="PicBeds"><div class="mb-2 text-left text-sm font-semibold text-secondary">PicBeds</div><div class="drive-folders">${hosts
    .map(([id, h]) => `<button type="button" data-host-filter="${id}" aria-pressed="${state.hosts.has(id)}" class="drive-folder-pill"><span class="drive-folder-pill__icon">${icon('folder', 16)}</span><span>${esc(h.name)}</span><span class="drive-folder-pill__count">${h.count}</span></button>`)
    .join('')}</div></section>`
}

function selectionBar(list) {
  const count = selected.size
  const all = list.length > 0 && list.every(i => selected.has(i.id))
  return `<div class="flex min-h-[52px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-border-secondary px-4 py-2 transition-colors duration-fast ease-apple ${count ? 'bg-accent/10' : ''}">
    <label class="flex cursor-pointer items-center gap-2.5 text-sm select-none">
      <input type="checkbox" data-select-all class="h-[16px] w-[16px] cursor-pointer accent-accent focus-visible:focus-ring disabled:cursor-not-allowed" ${all ? 'checked' : ''} ${list.length ? '' : 'disabled'} aria-label="Select All" />
      ${count ? `<span class="font-semibold text-main tabular-nums" aria-live="polite">${count} selected</span>` : '<span class="text-secondary">Select All</span>'}
    </label>
    ${count ? '<button type="button" data-clear-selection class="cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-medium text-accent hover:bg-accent/10">Clear selection</button>' : list.length ? '<span class="text-xs text-secondary max-md:hidden">Click an image to preview, tick the box to select</span>' : ''}
    <div class="ml-auto flex flex-wrap items-center gap-2">
      ${
        count
          ? button({ type: 'secondary', iconName: 'clipboard', text: 'Copy', cls: 'px-3! py-1.5!', attrs: 'data-multi-copy' }) +
            button({ type: 'secondary', iconName: 'edit', text: 'Batch Edit URL', cls: 'px-3! py-1.5!', attrs: 'data-batch-edit' }) +
            button({ type: 'danger', iconName: 'trash', text: `Delete (${count})`, cls: 'px-3! py-1.5!', attrs: 'data-multi-delete' })
          : button({ type: 'secondary', iconName: 'edit', text: 'Batch Edit URL', cls: 'px-3! py-1.5!', disabled: !list.length, attrs: 'data-batch-edit', tip: 'Edit the URLs of every item in the current filter' })
      }
    </div>
  </div>`
}

function card(item) {
  const on = selected.has(item.id)
  const act = (name, iconName, tip) =>
    `<button type="button" data-act="${name}" data-id="${item.id}" data-tip="${tip}" aria-label="${tip}" class="flex size-7 cursor-pointer items-center justify-center rounded-md bg-bg-secondary/90 text-secondary shadow-sm backdrop-blur-sm transition-all duration-fast ease-apple hover:bg-accent hover:text-white">${icon(iconName, 14)}</button>`
  return `<div class="drive-card group/card relative flex aspect-[5/6] w-full flex-col overflow-hidden rounded-lg border bg-bg-secondary shadow-sm transition-all duration-fast ease-apple hover:shadow-md ${on ? 'border-accent ring-2 ring-accent/40' : 'border-border hover:border-accent/60'}">
    <div data-open="${item.id}" role="button" tabindex="0" aria-label="Open: ${esc(item.fileName)}" class="relative flex min-h-0 flex-1 cursor-pointer items-center justify-center overflow-hidden bg-bg-tertiary focus-visible:focus-ring">
      ${mediaThumb(item, { large: true })}
      ${on ? '<div class="pointer-events-none absolute inset-0 bg-accent/10" aria-hidden="true"></div>' : ''}
    </div>
    <label class="absolute top-2 left-2 z-1 flex cursor-pointer transition-opacity duration-fast ease-apple focus-within:opacity-100 group-hover/card:opacity-100 ${selected.size ? 'opacity-100' : 'opacity-0'}">
      <input type="checkbox" data-select="${item.id}" class="peer sr-only" ${on ? 'checked' : ''} aria-label="Select ${esc(item.fileName)}" />
      <span class="flex h-[28px] w-[28px] items-center justify-center rounded-md bg-bg-secondary/90 shadow-sm backdrop-blur-sm transition-all duration-fast ease-apple peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" aria-hidden="true">${on ? icon('check', 16, 'text-white', 3) : '<span class="h-[16px] w-[16px] rounded-sm border-2 border-accent/60"></span>'}</span>
    </label>
    <div class="absolute top-2 right-2 z-1 flex gap-1 opacity-0 transition-opacity duration-fast ease-apple focus-within:opacity-100 group-hover/card:opacity-100">${act('copy', 'clipboard', 'Copy')}${act('edit', 'edit', 'Edit')}${act('delete', 'trash', 'Delete')}</div>
    <div class="drive-card__meta">
      <span class="truncate text-xs font-medium text-main" title="${esc(item.fileName)}">${esc(item.fileName)}</span>
      <span class="flex items-center justify-between gap-2 truncate text-[10px] text-secondary"><span class="truncate">${esc(item.hostName || item.host)} · ${formatSize(item.size)}</span><span class="drive-card__badge">${icon('checkCircle', 12)}Saved</span></span>
    </div>
  </div>`
}

function table(list) {
  const compact = settings.get('density') === 'compact'
  const rowH = compact ? 'h-[40px]' : 'h-[56px]'
  const thumb = compact ? 'size-7' : 'size-10'
  const head = (key, label, cls = '') =>
    `<th class="${cls} sticky top-0 z-1 border-b border-border-secondary bg-bg-secondary px-3 py-2 text-left text-xs font-semibold tracking-wide text-secondary uppercase"><button type="button" data-sort-col="${key}" class="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-main">${label}${state.sort === key ? icon(state.asc ? 'sortAsc' : 'sortDesc', 12) : ''}</button></th>`
  const rows = list
    .slice(0, state.limit)
    .map(item => {
      const on = selected.has(item.id)
      const btn = (name, iconName, tip) =>
        `<button type="button" data-act="${name}" data-id="${item.id}" data-tip="${tip}" aria-label="${tip}" class="flex size-7 cursor-pointer items-center justify-center rounded-md text-secondary transition-colors duration-fast hover:bg-accent/10 hover:text-accent">${icon(iconName, 15)}</button>`
      return `<tr class="${rowH} border-b border-border-secondary/60 transition-colors duration-fast hover:bg-accent/5 ${on ? 'bg-accent/10' : ''}">
        <td class="w-10 px-3"><input type="checkbox" data-select="${item.id}" ${on ? 'checked' : ''} class="h-[16px] w-[16px] cursor-pointer accent-accent" aria-label="Select ${esc(item.fileName)}" /></td>
        <td class="w-14 px-3"><span data-open="${item.id}" class="relative flex ${thumb} cursor-pointer items-center justify-center overflow-hidden rounded-md border border-border-secondary bg-bg-tertiary">${mediaThumb(item, { cover: true })}</span></td>
        <td class="max-w-[260px] px-3"><div class="truncate text-sm font-medium text-main" title="${esc(item.fileName)}">${esc(item.fileName)}</div><div class="truncate text-xs text-secondary" title="${esc(item.url)}">${esc(item.url)}</div></td>
        <td class="px-3 text-sm text-secondary max-md:hidden">${esc(item.hostName || item.host)}</td>
        <td class="px-3 text-sm whitespace-nowrap text-secondary tabular-nums max-sm:hidden">${formatSize(item.size)}</td>
        <td class="px-3 text-sm whitespace-nowrap text-secondary tabular-nums max-lg:hidden">${formatDate(item.createdAt)}</td>
        <td class="px-3"><div class="flex justify-end gap-0.5">${btn('open', 'image', 'Open')}${btn('copy', 'clipboard', 'Copy')}${btn('edit', 'edit', 'Edit')}${btn('delete', 'trash', 'Delete')}</div></td>
      </tr>`
    })
    .join('')
  return `<div class="no-scrollbar min-h-0 flex-1 overflow-auto"><table class="w-full border-collapse"><thead><tr><th class="sticky top-0 z-1 w-10 border-b border-border-secondary bg-bg-secondary"></th><th class="sticky top-0 z-1 w-14 border-b border-border-secondary bg-bg-secondary"></th>${head('name', 'Name')}${head('provider', 'PicBed', 'max-md:hidden')}${head('size', 'Size', 'max-sm:hidden')}${head('time', 'Uploaded', 'max-lg:hidden')}<th class="sticky top-0 z-1 border-b border-border-secondary bg-bg-secondary"></th></tr></thead><tbody>${rows}</tbody></table></div>`
}

function content(list) {
  if (!loaded) {
    return `<div role="status" class="flex flex-1 items-center justify-center gap-3 p-8 text-secondary">${icon('refresh', 20, 'animate-spin')}Loading…</div>`
  }
  if (!list.length) {
    return emptyState({
      iconName: items.length ? 'searchX' : 'image',
      title: items.length ? 'No matching images' : 'No images found',
      text: items.length ? 'Try a different search term or clear the filters.' : 'Images you upload appear here. They are stored in this browser only.',
      action: items.length
        ? button({ type: 'secondary', iconName: 'filterX', text: 'Clear filters', cls: 'mt-4', attrs: 'data-clear-filters' })
        : button({ iconName: 'upload', text: 'Go Upload', cls: 'mt-4', attrs: 'data-go-upload' }),
    })
  }
  const visible = list.slice(0, state.limit)
  const more = list.length > visible.length
    ? `<div class="flex justify-center py-4">${button({ type: 'secondary', text: `Show more (${list.length - visible.length} left)`, attrs: 'data-more' })}</div>`
    : ''
  if (settings.get('viewMode') === 'table') return `${table(list)}${more}`
  const cols = isMobile() ? Math.min(settings.get('gridColumns'), 3) : settings.get('gridColumns')
  return `<div class="no-scrollbar min-h-0 flex-1 overflow-auto"><div class="grid gap-3 max-md:gap-2" style="--cols:${cols};--card-w:${Math.round(900 / cols)}px;grid-template-columns:repeat(auto-fill,minmax(max(84px,calc(100% / ${cols} - 12px)),1fr))">${visible.map(card).join('')}</div>${more}</div>`
}

function render() {
  if (!root) return
  const list = filtered()
  const scrollEl = root.querySelector('[data-scroll]')
  const prev = scrollEl ? scrollEl.scrollTop : 0
  const focusId = document.activeElement?.dataset?.search
  const caret = document.activeElement?.selectionStart
  gstFocused = Boolean(
    document.activeElement?.closest?.('#gst-slot'),
  )
  gstWasExpanded = gst ? gst.isExpanded() : false
  destroyGst()
  const subtitle = hasFilters() ? `${list.length} of ${items.length} images` : `${items.length} image${items.length === 1 ? '' : 's'}`
  root.innerHTML = pageShell(
    pageHeader({ iconName: 'images', title: 'Gallery', subtitle, actions: button({ type: 'secondary', iconName: 'refresh', text: 'Refresh', loading: !loaded, attrs: 'data-refresh' }) }) +
      storageCard() +
      folderPills() +
      toolbar(items.length, list) +
      `<section class="flex min-h-[240px] w-full min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-border-secondary shadow-md" aria-label="Gallery">${selectionBar(list)}<div data-scroll class="flex min-h-0 flex-1 flex-col overflow-auto p-4">${content(list)}</div></section>`,
  )
  mountGst()
  if (gstFocused && gst) {
    // Restore focus where it was: expanded search -> input, collapsed
    // (e.g. just Escape-collapsed) -> the search trigger, not a re-expand.
    if (gstWasExpanded && !gst.isExpanded()) {
      gst.expand()
    } else if (!gstWasExpanded) {
      root
        .querySelector('#gst-slot .gooey-search-tabs-trigger')
        ?.focus()
    }
  }
  gstFocused = false
  gstWasExpanded = false
  const next = root.querySelector('[data-scroll]')
  if (next) next.scrollTop = prev
  if (focusId) {
    const input = root.querySelector(`[data-search="${focusId}"]`)
    if (input) {
      input.focus()
      if (caret != null) input.setSelectionRange(caret, caret)
    }
  }
}

async function refresh() {
  loaded = false
  render()
  items = await gallery.all()
  loaded = true
  selected = new Set([...selected].filter(id => items.some(i => i.id === id)))
  render()
}

function lightboxMedia(item) {
  const kind = kindOfItem(item)
  if (kind === 'video') return `<video src="${esc(item.url)}" controls playsinline preload="metadata" class="max-h-full max-w-full"></video>`
  if (kind === 'audio') return `<div class="flex w-full max-w-md flex-col items-center gap-4 p-6 text-accent">${icon('music', 56)}<audio src="${esc(item.url)}" controls class="w-full"></audio></div>`
  if (kind === 'file') return `<div class="flex flex-col items-center gap-3 p-6 text-accent">${icon('file', 64)}<span class="text-sm font-semibold text-main">${esc(item.fileName)}</span></div>`
  return `<img src="${esc(item.url)}" alt="${esc(item.fileName)}" referrerpolicy="no-referrer" class="max-h-full max-w-full object-contain" />`
}

function lightbox(list, startIndex) {
  let index = startIndex
  const modal = openModal({
    title: 'Preview',
    width: '72rem',
    body: '<div data-lb></div>',
    onMount: api => {
      const host = api.el.querySelector('[data-lb]')
      const paint = () => {
        const item = list[index]
        if (!item) return api.close()
        host.innerHTML = `<div class="flex flex-col gap-3 p-4">
          <div class="relative flex h-[min(60vh,560px)] items-center justify-center overflow-hidden rounded-lg border border-border-secondary bg-bg-secondary">
            ${lightboxMedia(item)}
            <button type="button" data-lb-close aria-label="Close preview" class="drive-close-pill">${icon('x', 16)}<span>Close preview (Esc)</span></button>
            ${index > 0 ? `<button type="button" data-lb-prev aria-label="Previous" class="absolute left-3 flex size-10 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-elevated text-main shadow-md hover:bg-accent hover:text-white">${icon('chevronLeft', 20)}</button>` : ''}
            ${index < list.length - 1 ? `<button type="button" data-lb-next aria-label="Next" class="absolute right-3 flex size-10 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-elevated text-main shadow-md hover:bg-accent hover:text-white">${icon('chevronRight', 20)}</button>` : ''}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm"><span class="min-w-0 truncate font-semibold text-main">${esc(item.fileName)}</span><span class="text-xs text-secondary tabular-nums">${index + 1} / ${list.length} · ${esc(item.hostName || item.host)} · ${formatSize(item.size)} · ${formatDate(item.createdAt)}</span></div>
          <div class="grid gap-2 sm:grid-cols-2">${STYLES.filter(s => s.id !== 'custom')
            .map(s => {
              const text = formatLink({ url: item.url, thumb: '', name: item.fileName, kind: kindOfItem(item) }, s.id)
              return `<div class="flex items-center gap-2"><span class="w-[70px] shrink-0 text-xs font-semibold text-secondary">${s.label}</span><input readonly value="${esc(text)}" aria-label="${s.label} link" onfocus="this.select()" class="min-w-0 flex-1 rounded-md border border-border bg-bg-secondary px-2.5 py-1.5 font-['SF_Mono',Monaco,Consolas,monospace] text-xs text-main focus:border-accent focus:outline-none" /><button type="button" data-lb-copy="${esc(text)}" aria-label="Copy ${s.label}" class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-bg-secondary text-secondary hover:border-accent hover:text-accent">${icon('copy', 15)}</button></div>`
            })
            .join('')}</div>
          <div class="flex justify-end"><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm font-semibold text-main no-underline hover:border-accent hover:bg-accent/10">${icon('external', 15, 'text-accent')}Open original</a></div>
        </div>`
      }
      host.addEventListener('click', async event => {
        if (event.target.closest('[data-lb-close]')) return api.close()
        if (event.target.closest('[data-lb-prev]')) {
          index -= 1
          paint()
        } else if (event.target.closest('[data-lb-next]')) {
          index += 1
          paint()
        }
        const copy = event.target.closest('[data-lb-copy]')
        if (copy) {
          if (await copyText(copy.dataset.lbCopy)) toast.success('Copy Success')
          else toast.error('Copy failed')
        }
      })
      const onKey = event => {
        if (event.key === 'ArrowLeft' && index > 0) {
          index -= 1
          paint()
        } else if (event.key === 'ArrowRight' && index < list.length - 1) {
          index += 1
          paint()
        }
      }
      document.addEventListener('keydown', onKey)
      const close = api.close
      api.close = () => {
        document.removeEventListener('keydown', onKey)
        close()
      }
      paint()
    },
  })
  return modal
}

function editDialog(item) {
  openModal({
    title: 'Edit',
    width: '34rem',
    body: `<div class="flex flex-col gap-4 p-5">
      <div class="flex flex-col"><label for="edit-name" class="mb-1 text-sm font-semibold text-secondary">File Name</label><input id="edit-name" value="${esc(item.fileName)}" class="box-border w-full rounded-md border border-border bg-bg-secondary p-3 text-sm text-main focus:border-accent focus-visible:focus-ring" /></div>
      <div class="flex flex-col"><label for="edit-url" class="mb-1 text-sm font-semibold text-secondary">URL</label><input id="edit-url" value="${esc(item.url)}" class="box-border w-full rounded-md border border-border bg-bg-secondary p-3 text-sm text-main focus:border-accent focus-visible:focus-ring" /></div>
    </div>`,
    footer: button({ type: 'secondary', text: 'Cancel', attrs: 'data-edit-cancel' }) + button({ iconName: 'check', text: 'Confirm', attrs: 'data-edit-save' }),
    onMount: api => {
      api.el.querySelector('[data-edit-cancel]').addEventListener('click', api.close)
      api.el.querySelector('[data-edit-save]').addEventListener('click', async () => {
        const name = api.el.querySelector('#edit-name').value.trim()
        const url = api.el.querySelector('#edit-url').value.trim()
        if (!name || !/^https?:\/\//i.test(url)) return toast.error('Please enter a valid URL')
        await gallery.put({ ...item, fileName: name, url })
        api.close()
        toast.success('Saved')
      })
    },
  })
}

function batchEditDialog(targets) {
  openModal({
    title: `Batch Edit URL (${targets.length})`,
    width: '34rem',
    body: `<div class="flex flex-col gap-4 p-5">
      <p class="m-0 text-sm text-secondary">Replace part of every URL, for example when you move to a custom CDN domain. Leave the first field empty to prepend text instead.</p>
      <div class="flex flex-col"><label for="be-find" class="mb-1 text-sm font-semibold text-secondary">Find</label><input id="be-find" placeholder="https://old.example.com/" class="box-border w-full rounded-md border border-border bg-bg-secondary p-3 text-sm text-main focus:border-accent focus-visible:focus-ring" /></div>
      <div class="flex flex-col"><label for="be-replace" class="mb-1 text-sm font-semibold text-secondary">Replace with</label><input id="be-replace" placeholder="https://cdn.example.com/" class="box-border w-full rounded-md border border-border bg-bg-secondary p-3 text-sm text-main focus:border-accent focus-visible:focus-ring" /></div>
    </div>`,
    footer: button({ type: 'secondary', text: 'Cancel', attrs: 'data-be-cancel' }) + button({ iconName: 'check', text: 'Apply', attrs: 'data-be-apply' }),
    onMount: api => {
      api.el.querySelector('[data-be-cancel]').addEventListener('click', api.close)
      api.el.querySelector('[data-be-apply]').addEventListener('click', async () => {
        const find = api.el.querySelector('#be-find').value
        const replace = api.el.querySelector('#be-replace').value
        if (!find && !replace) return toast.error('Nothing to change')
        const changed = targets.map(item => ({ ...item, url: find ? item.url.replaceAll(find, replace) : replace + item.url }))
        await gallery.put(changed.filter((item, i) => item.url !== targets[i].url))
        api.close()
        toast.success('URLs updated')
      })
    },
  })
}

async function deleteItems(list) {
  const ok = await confirmBox({
    title: 'Delete',
    message: `${list.length} image${list.length > 1 ? 's' : ''} will be removed from this gallery. The files on the picbed are not deleted.`,
    confirmText: 'Delete',
    danger: true,
  })
  if (!ok) return
  await gallery.remove(list.map(i => i.id))
  selected = new Set([...selected].filter(id => !list.some(i => i.id === id)))
  toast.success('Deleted')
}

export async function mount(el) {
  root = el
  state = { ...state, limit: PAGE_SIZE }
  await refresh()
  const cleanups = []
  const byId = id => items.find(i => i.id === id)
  const on = (type, selector, fn) => cleanups.push(delegate(root, type, selector, fn))

  on('input', '[data-search]', (e, t) => {
    state[t.dataset.search] = t.value
    state.limit = PAGE_SIZE
    render()
  })
  on('click', '[data-clear-search]', (_, t) => {
    state[t.dataset.clearSearch] = ''
    render()
  })
  on('click', '[data-toggle-panel]', () => {
    state.panel = !state.panel
    render()
  })
  on('click', '[data-clear-filters]', () => {
    state = { ...state, q: '', qUrl: '', hosts: new Set(), kinds: new Set(), from: '', to: '', limit: PAGE_SIZE }
    render()
  })
  on('click', '[data-kind-filter]', (_, t) => {
    const next = new Set(state.kinds)
    if (next.has(t.dataset.kindFilter)) next.delete(t.dataset.kindFilter)
    else next.add(t.dataset.kindFilter)
    state.kinds = next
    render()
  })
  on('click', '[data-host-filter]', (_, t) => {
    const next = new Set(state.hosts)
    if (next.has(t.dataset.hostFilter)) next.delete(t.dataset.hostFilter)
    else next.add(t.dataset.hostFilter)
    state.hosts = next
    render()
  })
  on('change', '[data-date]', (_, t) => {
    state[t.dataset.date] = t.value
    render()
  })
  on('change', '[data-sort]', (_, t) => {
    state.sort = t.value
    render()
  })
  on('click', '[data-sort-dir]', () => {
    state.asc = !state.asc
    render()
  })
  on('click', '[data-sort-col]', (_, t) => {
    if (state.sort === t.dataset.sortCol) state.asc = !state.asc
    else state = { ...state, sort: t.dataset.sortCol, asc: false }
    render()
  })
  on('change', '[data-paste]', (_, t) => settings.set({ pasteStyle: t.value }))
  on('input', '[data-cols]', (_, t) => {
    const cols = Number(t.value)
    const label = root.querySelector('[data-cols-label]')
    if (label) label.textContent = String(cols)
    const grid = root.querySelector('[data-scroll] .grid')
    if (grid) {
      grid.style.setProperty('--cols', cols)
      grid.style.setProperty('--card-w', `${Math.round(900 / cols)}px`)
      grid.style.gridTemplateColumns = `repeat(auto-fill,minmax(max(84px,calc(100% / ${cols} - 12px)),1fr))`
    }
  })
  on('change', '[data-cols]', (_, t) => {
    settings.set({ gridColumns: Number(t.value) })
  })
  on('click', '[data-view]', (_, t) => settings.set({ viewMode: t.dataset.view }))
  on('click', '[data-density]', (_, t) => settings.set({ density: t.dataset.density }))
  on('click', '[data-refresh]', refresh)
  on('click', '[data-more]', () => {
    state.limit += PAGE_SIZE
    render()
  })
  on('click', '[data-go-upload]', () => {
    location.hash = '#/upload'
  })
  on('change', '[data-select-all]', (_, t) => {
    const list = filtered()
    selected = t.checked ? new Set(list.map(i => i.id)) : new Set()
    render()
  })
  on('change', '[data-select]', (_, t) => {
    if (t.checked) selected.add(t.dataset.select)
    else selected.delete(t.dataset.select)
    render()
  })
  on('click', '[data-clear-selection]', () => {
    selected = new Set()
    render()
  })
  on('click', '[data-open]', (_, t) => {
    if (selected.size) {
      const id = t.dataset.open
      if (selected.has(id)) selected.delete(id)
      else selected.add(id)
      return render()
    }
    const list = filtered()
    const idx = list.findIndex(i => i.id === t.dataset.open)
    if (idx !== -1) lightbox(list, idx)
  })
  on('click', '[data-act]', async (_, t) => {
    const item = byId(t.dataset.id)
    if (!item) return
    const act = t.dataset.act
    if (act === 'copy') {
      if (await copyText(linkOf(item))) toast.success('Copy Success')
      else toast.error('Copy failed')
    } else if (act === 'edit') editDialog(item)
    else if (act === 'delete') deleteItems([item])
    else if (act === 'open') {
      const list = filtered()
      lightbox(list, list.findIndex(i => i.id === item.id))
    }
  })
  on('click', '[data-multi-copy]', async () => {
    const list = items.filter(i => selected.has(i.id))
    if (list.length) {
      if (await copyText(list.map(linkOf).join('\n'))) toast.success('Copy Success')
      else toast.error('Copy failed')
    }
  })
  on('click', '[data-multi-delete]', () => deleteItems(items.filter(i => selected.has(i.id))))
  on('click', '[data-batch-edit]', () => {
    const targets = selected.size ? items.filter(i => selected.has(i.id)) : filtered()
    if (targets.length) batchEditDialog(targets)
  })

  cleanups.push(
    bus.on('gallery', async () => {
      items = await gallery.all()
      render()
    }),
    bus.on('settings', render),
  )

  return () => {
    destroyGst()
    for (const fn of cleanups) fn()
    root = null
  }
}
