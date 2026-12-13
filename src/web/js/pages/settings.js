import { $, delegate, esc, downloadBlob, pickFile } from '../ui/dom.js'
import { icon } from '../ui/icons.js'
import { button, pageShell, pageHeader, settingSection, settingCard, switchRow, inputField, selectField } from '../ui/components.js'
import { toast } from '../ui/toast.js'
import { confirmBox } from '../ui/modal.js'
import { settings, gallery, DEFAULTS } from '../store.js'
import { THEMES } from '../ui/themes.js'
import { STYLES } from '../format.js'
import { getHostsSync, getConfigSync } from '../api.js'

const TABS = [
  { id: 'system', label: 'System', icon: 'settings' },
  { id: 'upload', label: 'Upload', icon: 'uploadCloud' },
  { id: 'security', label: 'Security', icon: 'shield' },
  { id: 'data', label: 'Data', icon: 'hardDrive' },
]

let tab = 'system'

const THEME_SWATCHES = {
  system: ['#f7f8fa', '#121417', '#0b1724'],
  daylight: ['#ffffff', '#007aff', '#d6e4ff'],
  graphite: ['#000000', '#0a84ff', '#2a2e35'],
  ocean: ['#0b1724', '#4fc3f7', '#1c3247'],
  amoled: ['#000000', '#bb86fc', '#1a1a1a'],
  sepia: ['#f6eedf', '#8b5a2b', '#e9ddc8'],
  forest: ['#0f1a14', '#7bd88f', '#22332a'],
  sakura: ['#fff7f9', '#c2185b', '#f3e1e6'],
  sunset: ['#1a1018', '#ff8a65', '#33222e'],
  lavender: ['#faf8ff', '#6d4bd8', '#e7e2f2'],
  neon: ['#0b0b12', '#d4ff3a', '#1c1c2a'],
}

function themePicker() {
  const current = settings.get('theme')
  return `<div class="drive-themes">${THEMES.map(t => {
    const sw = THEME_SWATCHES[t.id] || ['#888', '#aaa', '#ccc']
    return `<button type="button" data-theme-pick="${t.id}" aria-pressed="${t.id === current}" class="drive-theme-pick">
      <span class="drive-theme-pick__swatches">${sw.map(c => `<span style="background:${c}"></span>`).join('')}</span>
      <span class="drive-theme-pick__name">${t.label}</span>
      <span class="drive-theme-pick__desc">${t.description}</span>
    </button>`
  }).join('')}</div>`
}

function systemTab() {
  return settingSection({
    iconName: 'palette',
    title: 'Appearance',
    description: 'Choose how MediaHost looks on this device.',
    body:
      settingCard(
        `<div class="flex flex-col gap-3"><div class="text-[0.925rem] font-semibold text-secondary">Theme</div>${themePicker()}</div>`,
      ) +
      settingCard(
        switchRow({ id: 's-notify', title: 'Desktop notifications', description: 'Show a browser notification when an upload batch finishes.', checked: settings.get('notify'), attrs: 'data-setting-bool="notify"' }),
        true,
      ) +
      settingCard(
        switchRow({ id: 's-copy', title: 'Copy links automatically', description: 'Copy the formatted links to the clipboard when uploads complete.', checked: settings.get('autoCopy'), attrs: 'data-setting-bool="autoCopy"' }),
        true,
      ),
  }) +
  settingSection({
    iconName: 'sparkles',
    title: 'Background effects',
    description: 'Falling petals or snow over the whole app. One effect at a time; off by default.',
    body:
      settingCard(
        selectField({
          id: 's-fx',
          title: 'Effect',
          value: settings.get('fxEffect'),
          options: [
            { value: 'off', label: 'Off' },
            { value: 'sakura', label: 'Sakura rain' },
            { value: 'snow', label: 'Snowdust' },
          ],
          attrs: 'data-setting="fxEffect"',
        }),
      ) +
      settingCard(
        `<div class="flex flex-col"><label for="s-fx-density" class="mb-1 flex items-center justify-between text-sm font-semibold text-secondary"><span>Density</span><span id="s-fx-density-val" class="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent tabular-nums">${settings.get('fxDensity')}</span></label><input id="s-fx-density" type="range" min="20" max="100" step="1" value="${settings.get('fxDensity')}" data-fx-density class="mt-2 h-[4px] w-full cursor-pointer appearance-none rounded-[2px] bg-(--color-background-tertiary) outline-none focus-visible:focus-ring [&::-webkit-slider-thumb]:h-[16px] [&::-webkit-slider-thumb]:w-[16px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent" /><p class="m-0 mt-2 text-xs text-secondary">How many petals or snowflakes fall at once (20–100).</p></div>`,
      ),
  })
}

function uploadTab() {
  const hosts = getHostsSync() || []
  const config = getConfigSync()
  return (
    settingSection({
      iconName: 'uploadCloud',
      title: 'Upload Behavior',
      description: 'Defaults used by the Upload page.',
      body:
        settingCard(selectField({ id: 's-host', title: 'Default PicBed', value: settings.get('host'), options: hosts.map(h => ({ value: h.id, label: h.name })), attrs: 'data-setting="host"' })) +
        settingCard(selectField({ id: 's-style', title: 'Output Format', value: settings.get('pasteStyle'), options: STYLES.map(s => ({ value: s.id, label: s.label })), attrs: 'data-setting="pasteStyle"' })) +
        settingCard(
          inputField({
            id: 's-custom',
            title: 'Custom Link Format',
            value: settings.get('customLink'),
            hint: 'Variables: $url, $fileName, $thumb',
            attrs: 'data-setting="customLink"',
          }),
        ) +
        settingCard(
          `<div class="flex flex-col"><label for="s-jobs" class="mb-1 flex items-center justify-between text-sm font-semibold text-secondary"><span>Concurrent Uploads</span><span id="s-jobs-val" class="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent tabular-nums">${settings.get('jobs')}</span></label><input id="s-jobs" type="range" min="1" max="8" step="1" value="${settings.get('jobs')}" data-jobs class="mt-2 h-[4px] w-full cursor-pointer appearance-none rounded-[2px] bg-(--color-background-tertiary) outline-none focus-visible:focus-ring [&::-webkit-slider-thumb]:h-[16px] [&::-webkit-slider-thumb]:w-[16px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent" /><p class="m-0 mt-2 text-xs text-secondary">How many files are sent at the same time.</p></div>`,
        ) +
        settingCard(
          switchRow({
            id: 's-thumb',
            title: 'Upload captioned thumbnails',
            description: config && !config.thumbnails ? 'Unavailable: the server does not have the optional sharp package.' : '300px JPEG with size and format caption, uploaded next to each image.',
            checked: settings.get('thumbnail'),
            attrs: `data-setting-bool="thumbnail" ${config && !config.thumbnails ? 'disabled' : ''}`,
          }),
          true,
        ),
    })
  )
}

function securityTab() {
  const config = getConfigSync()
  return (
    settingSection({
      iconName: 'key',
      title: 'Access Token',
      description: config?.authRequired ? 'This server is protected. The token below is stored in this browser.' : 'This server is open. Set ACCESS_TOKEN on the server to require a token.',
      single: true,
      body:
        settingCard(inputField({ id: 's-token', title: 'Access token', type: 'password', value: settings.get('accessToken'), placeholder: 'Not set', attrs: 'data-setting="accessToken"' })) +
        settingCard(`<div class="flex flex-wrap items-center justify-between gap-3"><div class="min-w-0"><div class="text-[0.925rem] font-semibold text-secondary">Saved host keys</div><div class="text-xs text-secondary">${Object.keys(settings.get('hostKeys') || {}).length} value(s) stored in this browser</div></div>${button({ type: 'danger', iconName: 'trash', text: 'Remove all saved keys', attrs: 'data-clear-keys' })}</div>`),
    }) +
    settingSection({
      iconName: 'shield',
      title: 'How credentials are handled',
      single: true,
      body: settingCard(
        `<ul class="m-0 flex list-none flex-col gap-2 p-0 text-sm text-secondary">
          <li class="flex gap-2">${icon('check', 16, 'mt-0.5 shrink-0 text-success')}<span>Keys saved in the browser never leave it except when you upload to that host, and only the keys of that host are sent.</span></li>
          <li class="flex gap-2">${icon('check', 16, 'mt-0.5 shrink-0 text-success')}<span>Server environment variables are used when the browser has no key of its own.</span></li>
          <li class="flex gap-2">${icon('check', 16, 'mt-0.5 shrink-0 text-success')}<span>Remote URL uploads are blocked from reaching private and internal network addresses.</span></li>
        </ul>`,
      ),
    })
  )
}

function dataTab() {
  return settingSection({
    iconName: 'hardDrive',
    title: 'Backup and Reset',
    description: 'Settings live in localStorage and the gallery lives in IndexedDB of this browser.',
    body:
      settingCard(`<div class="flex flex-col gap-3"><div class="text-[0.925rem] font-semibold text-secondary">Export</div>${button({ type: 'secondary', iconName: 'download', text: 'Export settings and gallery', attrs: 'data-export' })}</div>`) +
      settingCard(`<div class="flex flex-col gap-3"><div class="text-[0.925rem] font-semibold text-secondary">Import</div>${button({ type: 'secondary', iconName: 'upload', text: 'Import from file', attrs: 'data-import' })}</div>`) +
      settingCard(`<div class="flex flex-col gap-3"><div class="text-[0.925rem] font-semibold text-secondary">Gallery</div>${button({ type: 'danger', iconName: 'trash', text: 'Clear gallery', attrs: 'data-clear-gallery' })}</div>`) +
      settingCard(`<div class="flex flex-col gap-3"><div class="text-[0.925rem] font-semibold text-secondary">Settings</div>${button({ type: 'danger', iconName: 'reset', text: 'Reset all settings', attrs: 'data-reset' })}</div>`),
  })
}

function render(root) {
  const body = { system: systemTab, upload: uploadTab, security: securityTab, data: dataTab }[tab]()
  root.innerHTML = pageShell(
    pageHeader({ iconName: 'settings', title: 'Settings' }) +
      `<div class="drive-card-surface flex w-full items-center justify-between gap-4 px-6 py-2 max-md:grid max-md:grid-cols-4 max-md:gap-1 max-md:p-2">${TABS.map(t => button({ type: 'tab', text: t.label, iconName: t.icon, iconSize: 18, active: tab === t.id, cls: 'max-md:flex-col max-md:gap-1 max-md:px-1! max-md:py-2! max-md:text-xs', attrs: `data-tab="${t.id}"` })).join('')}</div>
      <div class="relative flex h-full w-full flex-1 items-start justify-center overflow-hidden rounded-[24px] border border-border-secondary p-1 shadow-md"><div class="no-scrollbar flex h-full w-full flex-1 flex-col gap-6 overflow-auto p-4 max-md:gap-3 max-md:p-2">${body}</div></div>`,
  )
}

export function mount(root) {
  render(root)
  const cleanups = []
  const on = (type, selector, fn) => cleanups.push(delegate(root, type, selector, fn))
  on('click', '[data-tab]', (_, t) => {
    tab = t.dataset.tab
    render(root)
  })
  on('click', '[data-theme-pick]', (_, t) => {
    settings.set({ theme: t.dataset.themePick })
    render(root)
    toast.success('Saved')
  })
  on('change', '[data-setting]', (_, t) => {
    const key = t.dataset.setting
    settings.set({ [key]: t.value.trim ? t.value.trim() : t.value })
    if (key === 'theme' || key === 'host' || key === 'pasteStyle') toast.success('Saved')
  })
  on('input', '[data-setting="customLink"]', (_, t) => settings.set({ customLink: t.value }))
  on('change', '[data-setting-bool]', async (_, t) => {
    const key = t.dataset.settingBool
    if (key === 'notify' && t.checked && 'Notification' in window && Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        t.checked = false
        return toast.warning('Notification permission was not granted')
      }
    }
    settings.set({ [key]: t.checked })
  })
  on('input', '[data-jobs]', (_, t) => {
    $('#s-jobs-val', root).textContent = t.value
  })
  on('change', '[data-jobs]', (_, t) => settings.set({ jobs: Number(t.value) }))
  on('input', '[data-fx-density]', (_, t) => {
    $('#s-fx-density-val', root).textContent = t.value
  })
  on('change', '[data-fx-density]', (_, t) => settings.set({ fxDensity: Number(t.value) }))
  on('click', '[data-toggle-password]', (_, t) => {
    const input = $(`#${t.dataset.togglePassword}`, root)
    const show = input.type === 'password'
    input.type = show ? 'text' : 'password'
    t.innerHTML = icon(show ? 'eyeOff' : 'eye', 16)
  })
  on('click', '[data-clear-keys]', async () => {
    if (await confirmBox({ title: 'Remove saved keys', message: 'All host keys stored in this browser will be removed.', confirmText: 'Remove', danger: true })) {
      settings.set({ hostKeys: {} })
      render(root)
      toast.success('Removed')
    }
  })
  on('click', '[data-export]', async () => {
    const items = await gallery.all()
    downloadBlob(`pichost-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'pichost', version: 1, settings: settings.all, gallery: items }, null, 2))
  })
  on('click', '[data-import]', async () => {
    const file = await pickFile('application/json,.json')
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (data.app !== 'pichost') throw new Error('not a PicHost backup')
      if (data.settings) settings.set({ ...DEFAULTS, ...data.settings })
      if (Array.isArray(data.gallery)) await gallery.put(data.gallery.filter(i => i && i.id && i.url))
      render(root)
      toast.success('Import complete')
    } catch (error) {
      toast.error(`Import failed: ${error.message}`)
    }
  })
  on('click', '[data-clear-gallery]', async () => {
    if (await confirmBox({ title: 'Clear gallery', message: 'Every image in the gallery will be removed from this browser. Files on the picbeds are not deleted.', confirmText: 'Clear', danger: true })) {
      await gallery.clear()
      toast.success('Gallery cleared')
    }
  })
  on('click', '[data-reset]', async () => {
    if (await confirmBox({ title: 'Reset all settings', message: 'Preferences, favorites, saved keys and the access token will be reset.', confirmText: 'Reset', danger: true })) {
      settings.reset()
      render(root)
      toast.success('Settings reset')
    }
  })
  return () => {
    for (const fn of cleanups) fn()
  }
}
