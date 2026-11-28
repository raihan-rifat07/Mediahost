import { $, delegate, esc, copyText } from '../ui/dom.js'
import { icon } from '../ui/icons.js'
import { button, pageShell, pageHeader, inputField, hostAvatar, emptyState, acceptsBadge } from '../ui/components.js'
import { toast } from '../ui/toast.js'
import { settings, setHostKey } from '../store.js'
import { getHostsSync, hostReady, uploadFile } from '../api.js'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'none', label: 'No key' },
  { id: 'keyed', label: 'Key required' },
  { id: 'ready', label: 'Ready' },
]

const TEST_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAATElEQVRo3u3PQQkAAAgEsMtteS+Cb2GwAktmfxMQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQuBSP7ZFauxS+uAAAAABJRU5ErkJggg=='

function authBadge(host) {
  if (host.auth === 'none') return '<span class="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">No key</span>'
  if (host.auth === 'optional') return '<span class="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">Key optional</span>'
  return '<span class="rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">Key required</span>'
}

function statusBadge(host) {
  const keys = settings.get('hostKeys') || {}
  const own = host.keys.some(k => keys[k.env])
  if (host.auth === 'none') return ''
  if (own) return '<span class="inline-flex items-center gap-1 text-[11px] font-medium text-success">' + icon('check', 12, '', 3) + 'Configured in browser</span>'
  if (host.serverConfigured && host.auth === 'required') return '<span class="inline-flex items-center gap-1 text-[11px] font-medium text-success">' + icon('server', 12) + 'Configured on server</span>'
  if (host.auth === 'required') return '<span class="inline-flex items-center gap-1 text-[11px] font-medium text-warning">' + icon('key', 12) + 'Not configured</span>'
  return ''
}

function listView(root, state) {
  const hosts = getHostsSync() || []
  const q = state.q.trim().toLowerCase()
  const list = hosts.filter(h => {
    if (q && !h.name.toLowerCase().includes(q) && !h.id.includes(q)) return false
    if (state.filter === 'none') return h.auth === 'none'
    if (state.filter === 'keyed') return h.auth !== 'none'
    if (state.filter === 'ready') return hostReady(h)
    return true
  })
  const current = settings.get('host')
  const cards = list
    .map(
      h => `<div class="group flex min-w-0 flex-col gap-3 rounded-xl border bg-bg-secondary p-4 shadow-sm transition-all duration-fast ease-apple hover:-translate-y-px hover:border-accent/60 hover:shadow-md ${h.id === current ? 'border-accent ring-2 ring-accent/30' : 'border-border'}">
        <div class="flex items-center gap-3">
          ${hostAvatar(h, 40)}
          <div class="min-w-0 flex-1"><div class="flex items-center gap-2"><span class="truncate text-sm font-semibold text-main">${esc(h.name)}</span>${h.id === current ? '<span class="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white">Default</span>' : ''}</div><div class="truncate text-xs text-secondary">${esc(h.site.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</div></div>
        </div>
        <div class="flex flex-wrap items-center gap-2">${authBadge(h)}${acceptsBadge(h)}${statusBadge(h)}</div>
        <div class="truncate rounded-md bg-bg-tertiary px-2.5 py-1.5 font-['SF_Mono',Monaco,Consolas,monospace] text-[11px] text-secondary" title="${esc(h.example)}">${esc(h.example)}</div>
        <div class="mt-auto flex gap-2">
          ${button({ type: 'secondary', iconName: 'settings', text: 'Configure', cls: 'flex-1 px-3! py-1.5!', attrs: `data-config="${h.id}"` })}
          ${button({ iconName: 'check', text: h.id === current ? 'Default' : 'Use', cls: 'px-3! py-1.5!', disabled: h.id === current, attrs: `data-use="${h.id}"` })}
        </div>
      </div>`,
    )
    .join('')
  const tabs = FILTERS.map(f => button({ type: 'tab', text: f.label, active: state.filter === f.id, attrs: `data-filter="${f.id}"`, cls: 'h-full px-3! py-0!' })).join('')
  root.innerHTML = pageShell(
    pageHeader({ iconName: 'database', title: 'PicBed', subtitle: `${hosts.length} upload targets · ${hosts.filter(hostReady).length} ready` }) +
      `<div class="flex w-full flex-wrap items-center gap-3 rounded-2xl border border-border-secondary px-4 py-3 shadow-md">
        <div class="relative flex min-w-[200px] flex-1 items-center">${icon('search', 16, 'pointer-events-none absolute left-3 text-secondary')}<input data-q value="${esc(state.q)}" type="search" placeholder="Filter PicBeds" aria-label="Filter PicBeds" class="h-[36px] w-full rounded-lg border border-border bg-bg-secondary pr-3 pl-9 text-sm text-main transition-all duration-fast ease-apple placeholder:text-secondary focus:border-accent focus:outline-none focus-visible:focus-ring" /></div>
        <div class="no-scrollbar-x flex h-[36px] items-center gap-0.5 rounded-lg border border-border-secondary p-0.5 max-md:w-full" role="group" aria-label="Filter">${tabs}</div>
      </div>
      <section class="no-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-auto rounded-2xl border border-border-secondary p-4 shadow-md">${
        list.length
          ? `<div class="grid gap-4" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${cards}</div>`
          : emptyState({ iconName: 'searchX', title: 'No matching PicBeds', text: 'Try another search term or filter.' })
      }</section>`,
  )
  const input = $('[data-q]', root)
  if (state.focus) {
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
  }
}

function detailView(root, host, state) {
  const keys = settings.get('hostKeys') || {}
  const fields = host.keys
    .map(k =>
      inputField({
        id: `key-${k.env}`,
        title: k.label,
        type: k.secret ? 'password' : 'text',
        value: keys[k.env] || '',
        placeholder: host.serverConfigured && !keys[k.env] ? 'Using the server value' : k.optional ? 'Optional' : 'Required',
        required: !k.optional,
        hint: k.env,
        attrs: `data-env="${k.env}"`,
      }),
    )
    .join('')
  const noKeys = !host.keys.length
  const result = state.test
    ? state.test.error
      ? `<div class="flex items-start gap-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-sm text-danger">${icon('xCircle', 18, 'mt-0.5 shrink-0')}<span class="min-w-0 wrap-anywhere">${esc(state.test.error)}</span></div>`
      : `<div class="flex items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-3 text-sm text-main">${icon('checkCircle', 18, 'shrink-0 text-success')}<div class="min-w-0 flex-1"><div class="font-semibold">Upload succeeded in ${state.test.ms} ms</div><a href="${esc(state.test.url)}" target="_blank" rel="noopener noreferrer" class="block truncate text-xs text-accent">${esc(state.test.url)}</a></div></div>`
    : ''
  root.innerHTML = pageShell(
    pageHeader({
      iconName: 'cloud',
      title: host.name,
      subtitle: host.auth === 'none' ? 'No API key required' : host.auth === 'optional' ? 'API key optional' : 'API key required',
      actions:
        button({ type: 'secondary', iconName: 'arrowLeft', text: 'All PicBeds', attrs: 'data-back' }) +
        button({ type: 'secondary', iconName: 'external', text: 'View Doc', attrs: 'data-doc' }) +
        button({ iconName: 'check', text: settings.get('host') === host.id ? 'Default' : 'Set as default', disabled: settings.get('host') === host.id, attrs: 'data-default' }),
    }) +
      `<div class="relative flex w-full flex-1 overflow-hidden rounded-2xl border border-border-secondary shadow-md"><div class="no-scrollbar flex h-full w-full flex-col gap-4 overflow-auto p-6">
        <div class="flex items-center gap-4">${hostAvatar(host, 56)}<div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><span class="text-lg font-semibold text-main">${esc(host.name)}</span>${acceptsBadge(host)}</div><div class="truncate font-['SF_Mono',Monaco,Consolas,monospace] text-xs text-secondary">${esc(host.example)}</div></div></div>
        ${host.serverConfigured && host.auth !== 'none' ? `<div class="flex items-start gap-3 rounded-lg border border-accent/30 bg-accent/10 p-3 text-sm text-main">${icon('server', 18, 'mt-0.5 shrink-0 text-accent')}<span>The server already has credentials for this host. Leave the fields empty to use them, or enter your own to override.</span></div>` : ''}
        ${noKeys ? `<div class="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-main">${icon('badgeCheck', 18, 'mt-0.5 shrink-0 text-success')}<span>${esc(host.name)} works without any credentials. You can start uploading right away.</span></div>` : `<div class="grid grid-cols-2 gap-4 max-md:grid-cols-1">${fields}</div>`}
        <p class="m-0 flex items-start gap-2 text-xs text-secondary">${icon('lock', 14, 'mt-0.5 shrink-0')}<span>Keys you enter are kept in this browser only and sent to your PicHost server with each upload to this host. Server operators can set the same values as environment variables.</span></p>
        ${result}
        <div class="flex flex-wrap items-center gap-3 rounded-xl border border-border-secondary bg-bg-secondary/90 p-3 shadow-md backdrop-blur-md">
          ${button({ type: 'secondary', iconName: 'reset', text: 'Clear', disabled: noKeys, attrs: 'data-clear' })}
          ${button({ type: 'secondary', iconName: 'zap', text: 'Save & test upload', loading: state.testing, attrs: 'data-test' })}
          <span class="ml-auto"></span>
          ${button({ iconName: 'check', text: 'Confirm', disabled: noKeys, attrs: 'data-save' })}
        </div>
      </div></div>`,
  )
}

function readForm(root, host) {
  const out = {}
  for (const k of host.keys) out[k.env] = ($(`#key-${k.env}`, root)?.value || '').trim()
  return out
}

function saveForm(root, host) {
  const values = readForm(root, host)
  for (const [env, value] of Object.entries(values)) setHostKey(env, value)
}

export function mount(root, { params }) {
  const state = { q: '', filter: 'all', focus: false, test: null, testing: false }
  const hostId = params[0]
  const cleanups = []
  const draw = () => {
    const host = hostId ? (getHostsSync() || []).find(h => h.id === hostId) : null
    if (hostId && !host) {
      location.hash = '#/picbeds'
      return
    }
    if (host) detailView(root, host, state)
    else listView(root, state)
  }
  draw()
  const on = (type, selector, fn) => cleanups.push(delegate(root, type, selector, fn))
  const host = () => (getHostsSync() || []).find(h => h.id === hostId)

  on('input', '[data-q]', (_, t) => {
    state.q = t.value
    state.focus = true
    draw()
  })
  on('click', '[data-filter]', (_, t) => {
    state.filter = t.dataset.filter
    state.focus = false
    draw()
  })
  on('click', '[data-config]', (_, t) => {
    location.hash = `#/picbeds/${t.dataset.config}`
  })
  on('click', '[data-use]', (_, t) => {
    settings.set({ host: t.dataset.use })
    const h = (getHostsSync() || []).find(x => x.id === t.dataset.use)
    toast.success(`Switched to ${h?.name || t.dataset.use}`)
    state.focus = false
    draw()
  })
  on('click', '[data-back]', () => {
    location.hash = '#/picbeds'
  })
  on('click', '[data-doc]', () => {
    const h = host()
    if (h) window.open(h.site, '_blank', 'noopener,noreferrer')
  })
  on('click', '[data-default]', () => {
    settings.set({ host: hostId })
    toast.success(`Switched to ${host().name}`)
    draw()
  })
  on('click', '[data-toggle-password]', (_, t) => {
    const input = $(`#${t.dataset.togglePassword}`, root)
    const show = input.type === 'password'
    input.type = show ? 'text' : 'password'
    t.innerHTML = icon(show ? 'eyeOff' : 'eye', 16)
    t.setAttribute('aria-label', show ? 'Hide password' : 'Show password')
  })
  on('click', '[data-clear]', () => {
    const h = host()
    for (const k of h.keys) setHostKey(k.env, '')
    state.test = null
    draw()
    toast.success('Cleared')
  })
  on('click', '[data-save]', () => {
    saveForm(root, host())
    toast.success('Saved')
    draw()
  })
  on('click', '[data-test]', async () => {
    const h = host()
    saveForm(root, h)
    if (!hostReady(h)) {
      state.test = { error: 'Please fill in the required fields first.' }
      return draw()
    }
    state.testing = true
    state.test = null
    draw()
    const started = performance.now()
    try {
      const bytes = Uint8Array.from(atob(TEST_PNG), c => c.charCodeAt(0))
      const file = new File([bytes], 'pichost-test.png', { type: 'image/png' })
      const out = await uploadFile({ file, host: h.id, thumbnail: false })
      state.test = { url: out.url, ms: Math.round(performance.now() - started) }
    } catch (error) {
      state.test = { error: error.message }
    }
    state.testing = false
    draw()
  })
  on('click', '[data-copy-env]', async (_, t) => {
    if (await copyText(t.dataset.copyEnv)) toast.success('Copy Success')
  })
  return () => {
    for (const fn of cleanups) fn()
  }
}
