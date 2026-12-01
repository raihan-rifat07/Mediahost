import { $, delegate, esc, uid, formatSize, copyText, bus } from '../ui/dom.js'
import { icon } from '../ui/icons.js'
import { button } from '../ui/components.js'
import { toast } from '../ui/toast.js'
import { promptBox } from '../ui/modal.js'
import { openPicker, closePicker } from '../ui/picker.js'
import { settings, gallery } from '../store.js'
import { STYLES, formatLink } from '../format.js'
import { getHostsSync, getConfigSync, hostReady, uploadFile, uploadUrl } from '../api.js'
import { canCompress, compressToFit } from '../compress.js'
import { kindOf, kindFromName, accepts, KIND_ICON, ACCEPTS_LABEL } from '../kind.js'

const MAX_FAVORITES = 8
const tasks = []
let batchTotal = 0
let batchDone = 0
let batchFailed = 0
let batchBytesTotal = 0
let batchBytesDone = 0
let batchLinks = []
let pageRoot = null
let frame = 0

function hostById(id) {
  return getHostsSync()?.find(h => h.id === id)
}

function currentHost() {
  const hosts = getHostsSync() || []
  const wanted = settings.get('host')
  return hosts.find(h => h.id === wanted) || hosts.find(h => h.id === getConfigSync()?.defaultHost) || hosts[0]
}

function isUrl(value) {
  try {
    const u = new URL(value)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

function linkFor(task) {
  const r = task.result
  return formatLink({ url: r.url, thumb: r.thumb, name: task.name, kind: r.kind || task.kind }, settings.get('pasteStyle'), settings.get('customLink'))
}

function emitProgress() {
  const active = tasks.some(t => t.status === 'queued' || t.status === 'uploading')
  if (!active || !batchBytesTotal) return bus.emit('progress', 0)
  const live = tasks.filter(t => t.status === 'uploading').reduce((sum, t) => sum + (t.loaded || 0), 0)
  bus.emit('progress', Math.min(99, ((batchBytesDone + live) / batchBytesTotal) * 100))
}

function schedule() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    if (!pageRoot) return
    renderProgress()
    renderResults()
    emitProgress()
  })
}

function headerHtml() {
  const host = currentHost()
  const favorites = (settings.get('favorites') || []).map(hostById).filter(Boolean)
  const inFav = host && favorites.some(h => h.id === host.id)
  const thumbOn = settings.get('thumbnail')
  return `<div class="flex w-full flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-secondary px-6 py-4 shadow-sm max-md:flex-col max-md:items-stretch max-md:p-4">
    <div class="flex max-w-[calc(100%-300px)] flex-1 flex-wrap items-center gap-2 max-md:order-1 max-md:max-w-full">
      <button id="provider-btn" data-tip="Click to open picbeds settings" class="provider-button group/provider flex w-auto min-w-[150px] shrink-0 cursor-pointer items-center gap-3 rounded-lg bg-bg-secondary px-4 py-2 font-[inherit] shadow-sm duration-fast ease-standard hover:-translate-y-px hover:bg-accent/30 hover:text-white hover:shadow-sm focus-visible:focus-ring max-xs:w-full max-xs:min-w-[100px]">
        <div class="flex flex-1 flex-col items-start">
          <span class="text-sm leading-[1.2] font-semibold text-main group-hover/provider:text-white">${esc(host?.name || '')}</span>
          <span class="text-xs leading-[1.2] text-secondary group-hover/provider:text-white">${hostReady(host) ? 'Default' : 'Needs key'}</span>
        </div>
        ${icon('edit', 16, 'text-secondary duration-fast ease-standard group-hover/provider:text-white')}
      </button>
      <button id="fav-add" type="button" data-tip="Add current picbed to quick switch" aria-label="Add current picbed to quick switch" ${favorites.length >= MAX_FAVORITES || inFav ? 'disabled' : ''} class="flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface font-[inherit] text-secondary duration-fast ease-standard hover:-translate-y-px hover:bg-accent/30 hover:text-white disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50">${icon(inFav ? 'check' : 'plus', 14)}</button>
      <div class="no-scrollbar-x flex flex-wrap items-center gap-[0.2rem] max-md:w-full max-md:flex-nowrap max-md:pb-1" id="fav-list">
        ${favorites
          .map(
            h => `<button type="button" data-fav="${h.id}" data-tip="Long press to remove: ${esc(h.name)}" aria-label="${esc(h.name)}" class="group/badge relative flex w-[85px] shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-md bg-bg-secondary pt-1.5 pr-2 pb-1.5 pl-3 text-xs font-medium whitespace-nowrap text-secondary shadow-sm transition-all duration-fast ease-standard select-none hover:-translate-y-px hover:border-accent-hover hover:bg-accent/30 hover:text-white ${host?.id === h.id ? 'border-[0.1rem] border-accent-hover/80 font-semibold' : ''}">
              <div class="min-w-0 flex-1 overflow-hidden"><div class="flex overflow-hidden text-ellipsis whitespace-nowrap"><span class="leading-none whitespace-nowrap">${esc(h.name)}</span></div></div>
              <span data-fav-remove="${h.id}" data-tip="Remove from quick switch" class="hidden shrink-0 cursor-pointer items-center justify-center rounded-full p-0.5 text-inherit hover:bg-danger/20 hover:text-danger">${icon('x', 12)}</span>
            </button>`,
          )
          .join('')}
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-3 max-md:order-2 max-md:justify-stretch">
      <button id="thumb-btn" type="button" data-tip="Upload a captioned 300px thumbnail with every image" aria-pressed="${thumbOn}" class="flex cursor-pointer items-center gap-2 rounded-md border-r border-none border-r-border-secondary bg-bg-secondary px-4 py-2.5 font-[inherit] text-sm font-medium whitespace-nowrap shadow-sm duration-fast ease-standard last:border-r-0 hover:bg-accent/30 hover:text-white max-md:flex-1 max-md:justify-center ${thumbOn ? 'bg-accent! text-white' : 'text-secondary'}">${icon('image', 16)}<span>Thumbnail ${thumbOn ? 'On' : 'Off'}</span></button>
      <button id="switcher-btn" type="button" aria-haspopup="dialog" class="flex cursor-pointer items-center gap-2 rounded-md border-none bg-accent px-4 py-2.5 font-[inherit] text-sm font-medium text-white duration-fast ease-standard hover:bg-accent-hover hover:shadow-md focus-visible:focus-ring max-md:flex-1 max-md:justify-center max-xs:px-3 max-xs:py-2 max-xs:text-[0.8rem]"><span>Change PicBed</span>${icon('chevronDown', 14)}</button>
    </div>
  </div>`
}

function uploadCard() {
  return `<div class="flex min-h-[230px] w-full flex-1 flex-wrap items-center justify-center gap-4 rounded-2xl border border-border-secondary px-6 py-4 shadow-sm max-md:flex-col max-md:items-stretch max-md:p-4">
    <div id="upload-area" tabindex="0" role="button" aria-label="Upload files" class="group/upload relative flex h-full w-full cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-border bg-bg-secondary px-1 py-12 duration-medium ease-standard focus-visible:focus-ring focus-visible:outline-offset-4 max-md:px-4 max-md:py-8 max-xs:px-2 max-xs:py-6 [&:hover]:border-accent [&:hover]:bg-[linear-gradient(135deg,var(--color-surface-elevated)_0%,color-mix(in_srgb,var(--color-accent),transparent_95%)_100%)] [&:hover]:shadow-lg [&:hover]:translate-y-[-2px] data-[drag=true]:border-accent data-[drag=true]:bg-[linear-gradient(135deg,var(--color-surface-elevated)_0%,color-mix(in_srgb,var(--color-accent),transparent_95%)_100%)] data-[drag=true]:shadow-lg data-[drag=true]:translate-y-[-2px]">
      <div class="flex flex-col items-center justify-center gap-6 text-center">
        <div class="flex h-[80px] w-[80px] items-center justify-center rounded-full bg-accent text-white duration-medium ease-standard group-hover/upload:animate-[float_1.5s_ease-in-out_infinite] max-md:h-[60px] max-md:w-[60px]">${icon('uploadCloud', 48)}</div>
        <div class="flex flex-col gap-2">
          <h3 id="upload-title" class="m-0 text-xl font-semibold tracking-tight text-main max-xs:text-lg">Drag file to here, or click to upload</h3>
          <p class="m-0 text-sm text-secondary">${esc(ACCEPTS_LABEL[currentHost()?.accepts] || ACCEPTS_LABEL.any)} accepted by ${esc(currentHost()?.name || "this host")}</p>
          <div class="mt-2 flex flex-wrap items-center justify-center gap-1.5">${[['image', 'Images'], ['image', 'GIF'], ['video', 'Video'], ['audio', 'Audio'], ['file', 'Any file']].map(([k, t]) => `<span class="inline-flex items-center gap-1 rounded-full bg-bg-tertiary px-2.5 py-1 text-[11px] font-semibold text-secondary">${icon(KIND_ICON[k], 12)}${t}</span>`).join('')}</div>
        </div>
      </div>
      <input id="file-input" type="file" multiple class="hidden" />
    </div>
  </div>`
}

function progressHtml() {
  const active = tasks.some(t => t.status === 'queued' || t.status === 'uploading')
  const finishedRecently = batchTotal > 0 && !active
  if (!batchTotal || (finishedRecently && batchFailed === 0 && batchDone === batchTotal && Date.now() - (tasks.at(-1)?.finishedAt || 0) > 4000)) return ''
  const pct = batchBytesTotal ? Math.min(100, ((batchBytesDone + tasks.filter(t => t.status === 'uploading').reduce((s, t) => s + (t.loaded || 0), 0)) / batchBytesTotal) * 100) : 0
  const showError = !active && batchFailed > 0
  const label = active ? (pct >= 99 ? 'Finalizing' : 'Uploading') : batchFailed ? 'Upload Failed' : 'Completed'
  const shown = active ? pct : batchFailed && batchDone === 0 ? 100 : 100
  return `<div class="flex w-full flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-secondary p-0 shadow-md">
    <div class="flex w-full flex-col gap-2 rounded-lg border border-border bg-surface p-3">
      <div class="flex w-full items-center justify-between gap-3 text-sm">
        <span class="font-medium text-main">${label}</span>
        <span class="font-semibold text-secondary tabular-nums">${Math.round(shown)}%</span>
      </div>
      <div class="h-2 w-full overflow-hidden rounded-lg bg-bg-secondary" role="progressbar" aria-label="${label}" aria-valuenow="${Math.round(shown)}" aria-valuemin="0" aria-valuemax="100">
        <div class="h-full rounded-lg transition-[width] duration-300 ease-standard motion-reduce:transition-none ${showError ? 'bg-danger' : 'bg-[linear-gradient(90deg,var(--color-accent)_0%,var(--color-primary)_50%)]'}" style="width:${shown}%"></div>
      </div>
      <div class="flex flex-wrap justify-between gap-2 text-xs text-secondary tabular-nums">
        <span>${batchDone + batchFailed} / ${batchTotal} files</span>
        <span>${formatSize(Math.min(batchBytesTotal, batchBytesDone + tasks.filter(t => t.status === 'uploading').reduce((s, t) => s + (t.loaded || 0), 0)))} / ${formatSize(batchBytesTotal)}</span>
      </div>
    </div>
  </div>`
}

function quickActions() {
  return `<div class="flex w-full flex-col flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-secondary px-6 py-4 shadow-sm max-md:items-stretch max-md:p-4">
    <div class="flex w-full flex-1 flex-row flex-wrap items-center justify-center gap-4 max-md:gap-3 max-md:px-5">
      <button id="clip-btn" type="button" class="group relative flex flex-1 cursor-pointer items-center gap-2 rounded-lg border-2 border-border/20 bg-bg-secondary px-4 py-3.5 text-left font-[inherit] duration-medium ease-standard hover:translate-y-[-2px] hover:bg-accent/30 hover:shadow-md focus-visible:focus-ring max-xs:px-3.5 max-xs:py-3">${icon('clipboard', 15, 'shrink-0 text-accent group-hover:text-white')}<span class="text-sm font-medium text-secondary group-hover:text-white">Clipboard</span></button>
      <button id="url-btn" type="button" class="group relative flex flex-1 cursor-pointer items-center gap-2 rounded-lg border-2 border-border/20 bg-bg-secondary px-4 py-3.5 text-left font-[inherit] duration-medium ease-standard hover:translate-y-[-2px] hover:bg-accent/30 hover:shadow-md focus-visible:focus-ring max-xs:px-3.5 max-xs:py-3">${icon('link', 15, 'shrink-0 text-accent group-hover:text-white')}<span class="text-sm font-medium text-secondary group-hover:text-white">URL Upload</span></button>
    </div>
  </div>`
}

function optionsCard() {
  const style = settings.get('pasteStyle')
  const custom = settings.get('customLink')
  const thumbOn = settings.get('thumbnail')
  const formats = STYLES.map(s => {
    const tip = s.id === 'custom' ? custom : s.sample
    return `<button type="button" data-style="${s.id}" data-tip="${esc(tip)}" data-active="${style === s.id}" class="flex-1 cursor-pointer rounded-md border border-border-secondary bg-bg-secondary px-1 py-1 font-['SF_Mono',Monaco,'Cascadia_Code','Roboto_Mono',Consolas,'Courier_New',monospace] text-[0.7rem] font-medium text-secondary duration-fast ease-standard hover:bg-accent/30 hover:text-white focus-visible:focus-ring data-[active=true]:border-accent data-[active=true]:bg-accent data-[active=true]:text-white">${s.label}</button>`
  }).join('')
  const seg = (id, val, label, on) => `<button type="button" data-${id}="${val}" data-active="${on}" class="flex-1 cursor-pointer border-0 bg-transparent py-1 font-[inherit] text-xs font-medium text-secondary duration-fast ease-standard hover:bg-accent/30 hover:text-white focus-visible:focus-ring data-[active=true]:bg-accent data-[active=true]:text-white"><span>${label}</span></button>`
  return `<div class="flex w-full flex-row flex-wrap items-center justify-between gap-0 rounded-2xl border-2 border-border/20 px-6 py-4 shadow-sm max-md:flex-col max-md:items-stretch max-md:p-4">
    <div class="flex w-full flex-row gap-2 p-2 max-sm:flex-col">
      <div class="flex flex-1 flex-col gap-3">
        <label class="m-0 text-xs font-medium text-secondary">Output Format</label>
        <div class="flex flex-row">${formats}</div>
      </div>
      <div class="flex flex-1 flex-col gap-3">
        <label class="m-0 text-xs font-medium text-secondary">Thumbnail</label>
        <div class="flex w-full overflow-hidden rounded-md border border-border-secondary bg-bg-secondary">${seg('thumb', 'off', 'Off', !thumbOn)}${seg('thumb', 'on', 'On', thumbOn)}</div>
      </div>
    </div>
  </div>`
}

function previewHtml(task) {
  if (task.kind === 'image' && task.preview) return `<img src="${esc(task.preview)}" alt="" class="h-full w-full object-cover" draggable="false" />`
  if (task.kind === 'video' && task.preview) return `<video src="${esc(task.preview)}#t=0.1" muted playsinline preload="metadata" class="h-full w-full object-cover"></video>`
  const ext = (task.name.split('.').pop() || '').slice(0, 4).toUpperCase()
  return `<span class="flex flex-col items-center gap-0.5 text-accent">${icon(KIND_ICON[task.kind] || 'file', 20)}<span class="text-[9px] font-bold">${esc(ext)}</span></span>`
}

function resultRow(task) {
  const status = task.status
  const bar =
    status === 'uploading' || status === 'queued'
      ? `<div class="mt-2 h-1.5 w-full overflow-hidden rounded-lg bg-bg-tertiary"><div class="h-full rounded-lg bg-[linear-gradient(90deg,var(--color-accent)_0%,var(--color-primary)_50%)] transition-[width] duration-200" style="width:${status === 'queued' ? 0 : task.progress}%"></div></div>`
      : ''
  let body = ''
  if (status === 'done') {
    const text = linkFor(task)
    body = `<div class="mt-2 flex items-center gap-2"><input readonly value="${esc(text)}" aria-label="Link" class="min-w-0 flex-1 rounded-md border border-border bg-bg-tertiary px-2.5 py-1.5 font-['SF_Mono',Monaco,'Cascadia_Code','Roboto_Mono',Consolas,'Courier_New',monospace] text-xs text-main focus:border-accent focus:outline-none" onfocus="this.select()" />
      <button type="button" data-copy="${task.id}" data-tip="Copy" aria-label="Copy link" class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-bg-secondary text-secondary transition-all duration-fast ease-apple hover:border-accent hover:bg-accent/10 hover:text-accent">${icon('copy', 15)}</button>
      <a href="${esc(task.result.url)}" target="_blank" rel="noopener noreferrer" data-tip="Open" aria-label="Open image" class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-bg-secondary text-secondary transition-all duration-fast ease-apple hover:border-accent hover:bg-accent/10 hover:text-accent">${icon('external', 15)}</a></div>`
  } else if (status === 'error') {
    body = `<div class="mt-2 flex items-start justify-between gap-3 rounded-md bg-danger/10 px-3 py-2 text-xs text-danger"><span class="min-w-0 wrap-anywhere">${esc(task.error)}</span><button type="button" data-retry="${task.id}" class="shrink-0 cursor-pointer rounded px-2 py-0.5 font-semibold hover:bg-danger/20">Retry</button></div>`
  }
  const badge = { queued: ['Pending', 'bg-bg-tertiary text-secondary'], uploading: ['Uploading...', 'bg-accent/10 text-accent'], done: ['Completed', 'bg-success/10 text-success'], error: ['Failed', 'bg-danger/10 text-danger'] }[status]
  return `<div class="flex items-start gap-3 rounded-xl border border-border bg-bg-secondary p-3 shadow-sm" data-task="${task.id}">
    <span class="file-tile flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-secondary">${previewHtml(task)}</span>
    <div class="min-w-0 flex-1">
      <div class="flex items-center justify-between gap-3"><span class="min-w-0 truncate text-sm font-semibold text-main" title="${esc(task.name)}">${esc(task.name)}</span><span class="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge[1]}">${badge[0]}</span></div>
      <div class="text-xs text-secondary tabular-nums">${formatSize(task.size)} · ${esc(hostById(task.host)?.name || task.host)}${task.note ? ` · ${esc(task.note)}` : ''}${task.warning ? ` · ${esc(task.warning)}` : ''}</div>
      ${bar}${body}
    </div>
    ${status === 'done' || status === 'error' ? `<button type="button" data-dismiss="${task.id}" data-tip="Remove" aria-label="Remove" class="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-danger/10 hover:text-danger">${icon('x', 14)}</button>` : ''}
  </div>`
}

function resultsHtml() {
  if (!tasks.length) return ''
  const done = tasks.filter(t => t.status === 'done')
  return `<div class="flex w-full flex-col gap-3 rounded-2xl border border-border-secondary px-6 py-4 shadow-sm max-md:p-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 text-sm font-semibold text-main">${icon('images', 18, 'text-accent')}Results<span class="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent tabular-nums">${tasks.length}</span></div>
      <div class="flex gap-2">
        ${button({ text: 'Copy all', iconName: 'copy', type: 'secondary', cls: 'px-3! py-1.5!', disabled: !done.length, attrs: 'id="copy-all"' })}
        ${button({ text: 'Clear finished', iconName: 'trash', type: 'secondary', cls: 'px-3! py-1.5!', attrs: 'id="clear-done"' })}
      </div>
    </div>
    <div class="flex flex-col gap-2">${[...tasks].reverse().map(resultRow).join('')}</div>
  </div>`
}

function renderProgress() {
  const slot = $('#progress-slot', pageRoot)
  if (slot) slot.innerHTML = progressHtml()
}

function renderResults() {
  const slot = $('#results-slot', pageRoot)
  if (slot) slot.innerHTML = resultsHtml()
}

function renderAll() {
  if (!pageRoot) return
  pageRoot.innerHTML = `<div class="relative no-scrollbar flex h-full w-full items-center justify-center">
    <div class="relative z-1 no-scrollbar flex h-full w-full flex-col items-center justify-start gap-6 overflow-auto rounded-xl border-none p-6 shadow-sm max-md:gap-4 max-md:p-4">
      ${headerHtml()}
      ${uploadCard()}
      <div id="progress-slot" class="contents">${progressHtml()}</div>
      ${quickActions()}
      ${optionsCard()}
      <div id="results-slot" class="contents">${resultsHtml()}</div>
    </div>
  </div>`
}

async function prepareFile(file) {
  const limit = getConfigSync()?.maxUploadBytes || 0
  if (limit && file.size > limit) {
    if (canCompress(file)) {
      const compressed = await compressToFit(file, limit)
      return { file: compressed, note: `compressed from ${formatSize(file.size)}` }
    }
    throw new Error(`File exceeds the ${Math.round(limit / 1048576)} MB server limit`)
  }
  return { file, note: '' }
}

function newBatchIfIdle() {
  const active = tasks.some(t => t.status === 'queued' || t.status === 'uploading')
  if (!active) {
    batchTotal = 0
    batchDone = 0
    batchFailed = 0
    batchBytesTotal = 0
    batchBytesDone = 0
    batchLinks = []
  }
}

function ensureHost() {
  const host = currentHost()
  if (!host) {
    toast.error('No picbed available')
    return null
  }
  if (!hostReady(host)) {
    toast.warning(`${host.name} needs an API key first`)
    location.hash = `#/picbeds/${host.id}`
    return null
  }
  return host
}

function addFiles(files) {
  const host = ensureHost()
  if (!host) return
  const list = [...files].filter(f => f && f.size >= 0)
  if (!list.length) return
  const allowed = list.filter(file => accepts(host, kindOf(file)))
  const skipped = list.length - allowed.length
  if (skipped) {
    toast.error(
      `${host.name} only accepts ${(ACCEPTS_LABEL[host.accepts] || '').toLowerCase()}. ${skipped} file${skipped > 1 ? 's were' : ' was'} skipped. Pick Catbox, Gofile or Pixeldrain for any file type.`,
      6000,
    )
  }
  if (!allowed.length) return
  newBatchIfIdle()
  for (const file of allowed) {
    const kind = kindOf(file)
    const task = {
      id: uid(),
      name: file.name || 'image.png',
      size: file.size,
      kind,
      host: host.id,
      status: 'queued',
      progress: 0,
      loaded: 0,
      file,
      preview: kind === 'image' || kind === 'video' ? URL.createObjectURL(file) : '',
      thumbnail: settings.get('thumbnail') && kind === 'image',
    }
    tasks.push(task)
    batchTotal += 1
    batchBytesTotal += file.size
  }
  schedule()
  pump()
}

function addUrls(urls) {
  const host = ensureHost()
  if (!host) return
  newBatchIfIdle()
  for (const url of urls) {
    let name = 'image'
    try {
      name = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() || 'image')
    } catch {
      name = 'image'
    }
    const kind = kindFromName(name, 'image')
    if (!accepts(host, kind)) {
      toast.error(`${host.name} only accepts ${(ACCEPTS_LABEL[host.accepts] || '').toLowerCase()}`)
      continue
    }
    tasks.push({ id: uid(), name, size: 0, kind, host: host.id, status: 'queued', progress: 0, loaded: 0, remote: url, preview: kind === 'image' || kind === 'video' ? url : '', thumbnail: settings.get('thumbnail') && kind === 'image' })
    batchTotal += 1
  }
  schedule()
  pump()
}

function pump() {
  const limit = Math.max(1, settings.get('jobs') || 4)
  while (tasks.filter(t => t.status === 'uploading').length < limit) {
    const next = tasks.find(t => t.status === 'queued')
    if (!next) break
    run(next)
  }
}

async function run(task) {
  task.status = 'uploading'
  schedule()
  try {
    let result
    if (task.remote) {
      result = await uploadUrl({ url: task.remote, host: task.host, thumbnail: task.thumbnail })
      task.progress = 100
    } else {
      const prepared = await prepareFile(task.file)
      if (prepared.file !== task.file) {
        batchBytesTotal += prepared.file.size - task.size
        task.size = prepared.file.size
        task.upload = prepared.file
        task.note = prepared.note
      }
      result = await uploadFile({
        file: prepared.file,
        host: task.host,
        thumbnail: task.thumbnail,
        onProgress: (loaded, total) => {
          task.loaded = loaded
          task.progress = total ? Math.min(99, (loaded / total) * 100) : 0
          schedule()
        },
      })
    }
    task.status = 'done'
    task.progress = 100
    task.result = result
    task.kind = result.kind || task.kind
    task.warning = result.warning || ''
    task.finishedAt = Date.now()
    batchDone += 1
    batchBytesDone += task.size
    task.loaded = 0
    batchLinks.push(task.id)
    const host = hostById(task.host)
    gallery.put({
      id: task.id,
      fileName: task.name,
      url: result.url,
      thumb: result.thumb || '',
      host: task.host,
      hostName: host?.name || task.host,
      size: result.size || task.size,
      ext: result.ext || '',
      kind: result.kind || task.kind,
      mime: result.type || '',
      createdAt: Date.now(),
    })
  } catch (error) {
    task.status = 'error'
    task.error = error.message || 'Upload failed'
    task.finishedAt = Date.now()
    batchFailed += 1
    batchBytesDone += task.size
    task.loaded = 0
  }
  schedule()
  if (tasks.some(t => t.status === 'queued')) pump()
  else if (!tasks.some(t => t.status === 'uploading')) finishBatch()
}

async function finishBatch() {
  bus.emit('progress', 0)
  const ok = batchLinks.map(id => tasks.find(t => t.id === id)).filter(Boolean)
  if (ok.length && settings.get('autoCopy')) {
    const text = ok.map(linkFor).join('\n')
    if (await copyText(text)) toast.success(ok.length > 1 ? `${ok.length} links copied to clipboard` : 'Link copied to clipboard')
    else toast.success(`${ok.length} uploaded`)
  } else if (ok.length) toast.success(`${ok.length} uploaded`)
  if (batchFailed) toast.error(`${batchFailed} upload${batchFailed > 1 ? 's' : ''} failed`)
  if (settings.get('notify') && 'Notification' in window && Notification.permission === 'granted') {
    new Notification('Upload complete', { body: `${ok.length} uploaded, ${batchFailed} failed` })
  }
  batchLinks = []
  schedule()
}

async function readClipboard() {
  if (!navigator.clipboard?.read) {
    toast.warning('Your browser does not allow reading images from the clipboard. Use Ctrl+V instead.')
    return
  }
  try {
    const items = await navigator.clipboard.read()
    const files = []
    for (const item of items) {
      const type = item.types.find(t => t.startsWith('image/'))
      if (type) {
        const blob = await item.getType(type)
        files.push(new File([blob], `clipboard-${Date.now()}.${type.split('/')[1] || 'png'}`, { type }))
      }
    }
    if (!files.length) return toast.warning('No picture found in the clipboard')
    addFiles(files)
  } catch {
    toast.error('Clipboard access was denied')
  }
}

async function urlDialog() {
  let initial = ''
  try {
    const clip = await navigator.clipboard.readText()
    if (isUrl(clip.trim())) initial = clip.trim()
  } catch {
    initial = ''
  }
  const value = await promptBox({
    title: 'Please enter URL(s)',
    placeholder: 'Starts with http:// or https://\nEach URL on a separate line for multiple uploads',
    value: initial,
    multiLine: true,
    confirmText: 'Upload',
  })
  if (value == null) return
  const valid = []
  const invalid = []
  for (const line of value.split('\n')) {
    const url = line.trim()
    if (!url) continue
    if (isUrl(url)) valid.push(url)
    else invalid.push(url)
  }
  if (invalid.length) {
    toast.error(invalid.length === 1 ? `Please enter a valid URL: ${invalid[0]}` : `Invalid URLs found: ${invalid.slice(0, 3).join(', ')}${invalid.length > 3 ? '...' : ''}`)
  }
  if (!valid.length) return
  if (valid.length > 1) toast.info(`Uploading ${valid.length} URLs...`)
  addUrls(valid)
}

function switchHost(id) {
  settings.set({ host: id })
}

export function mount(root) {
  pageRoot = root
  renderAll()
  const cleanups = []
  const listen = (target, type, fn) => {
    target.addEventListener(type, fn)
    cleanups.push(() => target.removeEventListener(type, fn))
  }
  let pressTimer
  let pressed = false

  cleanups.push(
    delegate(root, 'click', '#upload-area', (event, el) => {
      if (event.target.closest('input')) return
      $('#file-input', root).click()
    }),
  )
  listen(root, 'keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.id === 'upload-area') {
      event.preventDefault()
      $('#file-input', root).click()
    }
  })
  listen(root, 'change', event => {
    if (event.target.id === 'file-input') {
      addFiles(event.target.files)
      event.target.value = ''
    }
  })
  const setDrag = on => {
    const area = $('#upload-area', root)
    if (!area) return
    area.dataset.drag = on ? 'true' : 'false'
    $('#upload-title', root).textContent = on ? 'Release mouse to upload' : 'Drag file to here, or click to upload'
  }
  listen(root, 'dragover', event => {
    event.preventDefault()
    setDrag(true)
  })
  listen(root, 'dragleave', event => {
    if (!event.relatedTarget || !root.contains(event.relatedTarget)) setDrag(false)
  })
  listen(root, 'drop', event => {
    event.preventDefault()
    setDrag(false)
    const dt = event.dataTransfer
    if (dt?.files?.length) return addFiles(dt.files)
    const text = dt?.getData('text/uri-list') || dt?.getData('text/plain') || ''
    const url = text.split('\n').map(s => s.trim()).find(isUrl)
    if (url) addUrls([url])
    else toast.error('Please drag a valid picture file or URL here')
  })
  const onPaste = event => {
    const files = [...(event.clipboardData?.files || [])]
    if (files.length && !['INPUT', 'TEXTAREA'].includes(event.target.tagName)) {
      event.preventDefault()
      addFiles(files)
    }
  }
  document.addEventListener('paste', onPaste)

  cleanups.push(
    delegate(root, 'click', '#provider-btn', () => {
      location.hash = `#/picbeds/${currentHost()?.id || ''}`
    }),
    delegate(root, 'click', '#switcher-btn', (_, el) => {
      openPicker({
        anchor: el,
        hosts: getHostsSync() || [],
        current: currentHost()?.id,
        onSelect: id => {
          const host = hostById(id)
          switchHost(id)
          toast.success(`Switched to ${host?.name || id}`)
          if (host && !hostReady(host)) {
            toast.warning(`${host.name} needs an API key before you can upload`)
          }
        },
      })
    }),
    delegate(root, 'click', '#fav-add', () => {
      const host = currentHost()
      const list = settings.get('favorites') || []
      if (host && !list.includes(host.id) && list.length < MAX_FAVORITES) {
        settings.set({ favorites: [...list, host.id] })
        toast.success('Added to quick switch')
      }
    }),
    delegate(root, 'click', '#thumb-btn', () => {
      const next = !settings.get('thumbnail')
      if (next && getConfigSync() && !getConfigSync().thumbnails) {
        return toast.warning('Thumbnails are unavailable on this server (sharp is not installed)')
      }
      settings.set({ thumbnail: next })
    }),
    delegate(root, 'click', '[data-thumb]', (_, el) => {
      const next = el.dataset.thumb === 'on'
      if (next && getConfigSync() && !getConfigSync().thumbnails) {
        return toast.warning('Thumbnails are unavailable on this server (sharp is not installed)')
      }
      settings.set({ thumbnail: next })
    }),
    delegate(root, 'click', '[data-style]', (_, el) => settings.set({ pasteStyle: el.dataset.style })),
    delegate(root, 'click', '#clip-btn', readClipboard),
    delegate(root, 'click', '#url-btn', urlDialog),
    delegate(root, 'click', '[data-copy]', async (_, el) => {
      const task = tasks.find(t => t.id === el.dataset.copy)
      if (task) {
        if (await copyText(linkFor(task))) toast.success('Copy Success')
        else toast.error('Copy failed')
      }
    }),
    delegate(root, 'click', '[data-retry]', (_, el) => {
      const task = tasks.find(t => t.id === el.dataset.retry)
      if (!task) return
      newBatchIfIdle()
      task.status = 'queued'
      task.error = ''
      task.progress = 0
      batchTotal += 1
      batchFailed = Math.max(0, batchFailed - 1)
      batchBytesTotal += task.size
      schedule()
      pump()
    }),
    delegate(root, 'click', '[data-dismiss]', (_, el) => {
      const idx = tasks.findIndex(t => t.id === el.dataset.dismiss)
      if (idx !== -1) tasks.splice(idx, 1)
      schedule()
    }),
    delegate(root, 'click', '#clear-done', () => {
      for (let i = tasks.length - 1; i >= 0; i -= 1) {
        if (tasks[i].status === 'done' || tasks[i].status === 'error') tasks.splice(i, 1)
      }
      schedule()
    }),
    delegate(root, 'click', '#copy-all', async () => {
      const done = tasks.filter(t => t.status === 'done')
      if (done.length) {
        if (await copyText(done.map(linkFor).join('\n'))) toast.success(`${done.length} link${done.length > 1 ? 's' : ''} copied`)
        else toast.error('Copy failed')
      }
    }),
  )

  cleanups.push(
    delegate(root, 'click', '[data-fav]', (event, el) => {
      if (event.target.closest('[data-fav-remove]')) return
      if (pressed) {
        pressed = false
        return
      }
      switchHost(el.dataset.fav)
    }),
    delegate(root, 'click', '[data-fav-remove]', (event, el) => {
      event.stopPropagation()
      settings.set({ favorites: (settings.get('favorites') || []).filter(id => id !== el.dataset.favRemove) })
    }),
    delegate(root, 'pointerdown', '[data-fav]', (_, el) => {
      pressed = false
      pressTimer = setTimeout(() => {
        pressed = true
        el.querySelector('[data-fav-remove]')?.classList.replace('hidden', 'flex')
      }, 600)
    }),
  )
  const cancelPress = () => clearTimeout(pressTimer)
  listen(root, 'pointerup', cancelPress)
  listen(root, 'pointerleave', cancelPress)

  const off = bus.on('settings', () => {
    if (pageRoot) {
      const scroll = root.firstElementChild?.firstElementChild?.scrollTop || 0
      renderAll()
      const inner = root.firstElementChild?.firstElementChild
      if (inner) inner.scrollTop = scroll
    }
  })
  cleanups.push(off)
  schedule()

  return () => {
    closePicker()
    document.removeEventListener('paste', onPaste)
    clearTimeout(pressTimer)
    for (const fn of cleanups) fn()
    pageRoot = null
  }
}
