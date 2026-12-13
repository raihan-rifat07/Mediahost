import { $, delegate, bus, esc } from './ui/dom.js'
import { icon } from './ui/icons.js'
import { initTooltips } from './ui/tooltip.js'
import { toast, syncToastTheme } from './ui/toast.js'
import { animatePageIn, animateShell } from './ui/motion.js'
import { settings, gallery } from './store.js'
import { applyTheme as applyThemeModule, themeById } from './ui/themes.js'
import { applyEffect } from './effects/manager.ts'
import { loadConfig, loadHosts, ApiError } from './api.js'
import { isMobile } from './kind.js'

const ROUTES = {
  upload: () => import('./pages/upload.js'),
  gallery: () => import('./pages/gallery.js'),
  picbeds: () => import('./pages/picbeds.js'),
  settings: () => import('./pages/settings.js'),
  about: () => import('./pages/about.js'),
}

const TITLES = {
  upload: 'Upload',
  gallery: 'Gallery',
  picbeds: 'PicBed',
  settings: 'Settings',
  about: 'About',
}

const DESKTOP_NAV = [
  { id: 'upload', label: 'Upload', icon: 'upload' },
  { id: 'gallery', label: 'Gallery', icon: 'images' },
  { id: 'picbeds', label: 'PicBed', icon: 'database' },
  { id: 'spacer' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
  { id: 'about', label: 'About', icon: 'info' },
]

const MOBILE_NAV = [
  { id: 'gallery', label: 'Gallery', icon: 'images' },
  { id: 'picbeds', label: 'PicBed', icon: 'database' },
  { id: 'upload', label: 'Upload', icon: 'uploadCloud', fab: true },
  { id: 'settings', label: 'Settings', icon: 'settings' },
  { id: 'about', label: 'About', icon: 'info' },
]

let unmountPage = null
let renderToken = 0
let mql
let mode = null
let appConfig = null
let lastScroll = new WeakMap()

const THEME_CYCLE = ['system', 'daylight', 'graphite']

function applyTheme() {
  applyThemeModule(settings.get('theme'), mql.matches)
  syncToastTheme()
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '')
  const [path, query = ''] = raw.split('?')
  const [name = 'upload', ...rest] = path.split('/').filter(Boolean)

  return {
    name: ROUTES[name] ? name : 'upload',
    params: rest,
    query: new URLSearchParams(query),
  }
}

function desktopNavHtml(active) {
  const current = themeById(settings.get('theme'))

  const items = DESKTOP_NAV.map(item => {
    if (item.id === 'spacer') {
      return '<div class="drive-rail__spacer" aria-hidden="true"></div>'
    }

    const isActive = item.id === active

    return `<button type="button" data-nav="${item.id}" ${
      isActive ? 'aria-current="page"' : ''
    } class="drive-rail__item">
      ${icon(item.icon, 22, 'shrink-0')}
      <span>${item.label}</span>
    </button>`
  }).join('')

  return `<nav aria-label="Main navigation" class="drive-rail">
    <div class="drive-rail__logo"><img src="/assets/logo.png" width="34" height="34" alt="MediaHost" class="pointer-events-none select-none" /></div>
    ${items}
    <button type="button" data-theme-cycle data-tip="Theme: ${current.label}" data-tip-placement="right" aria-label="Theme: ${current.label}" class="drive-rail__theme">${icon(current.dark ? 'moon' : 'sun', 20, 'shrink-0')}<span>Theme</span></button>
  </nav>`
}

function mobileNavHtml(active) {
  const items = MOBILE_NAV.map(item => {
    const current = item.id === active ? ' aria-current="page"' : ''

    if (item.fab) {
      return `<button type="button" data-nav="${item.id}" data-fab aria-label="${item.label}"${current} class="floating-nav__fab">
        ${icon(item.icon, 26, '', 2.2)}
      </button>`
    }

    return `<button type="button" data-nav="${item.id}" aria-label="${item.label}"${current} class="floating-nav__item">
      ${icon(item.icon, 21, '', item.id === active ? 2.4 : 2)}
      <span>${item.label}</span>
    </button>`
  }).join('')

  return `<nav class="floating-nav" aria-label="Main navigation" data-hidden="false">
    <div class="floating-nav__bar">${items}</div>
  </nav>`
}

function floatingHeaderHtml() {
  return `<header class="drive-header">
    <div class="drive-header__brand"><img src="/assets/logo.png" width="26" height="26" alt="" class="pointer-events-none select-none" /><span>MediaHost</span></div>
    <div class="drive-header__sync"><span class="dot"></span><span id="sync-pill-text">Saved locally</span></div>
    <div class="drive-header__spacer"></div>
    <div class="flex items-center gap-2" id="title-actions"></div>
    <button type="button" data-nav="upload" data-header-upload class="drive-header__upload">${icon('upload', 16)}Upload</button>
    <div class="drive-header__progress" id="title-progress" style="display:none"><div id="title-progress-bar" style="width:0%"></div></div>
  </header>`
}

function updateSyncPill() {
  const el = $('#sync-pill-text')
  if (!el) return
  gallery.all().then(list => {
    el.textContent = list.length ? `Saved locally · ${list.length} image${list.length === 1 ? '' : 's'}` : 'Saved locally'
  }).catch(() => {
    el.textContent = 'Saved locally'
  })
}

function mobileTopBar(active) {
  const current = themeById(settings.get('theme'))

  return `<header class="drive-mobilebar">
    <img src="/assets/logo.png" width="30" height="30" alt="" class="pointer-events-none shrink-0 select-none" />
    <div id="mobile-title" class="drive-mobilebar__title">${TITLES[active]}</div>
    <button type="button" data-theme-cycle aria-label="Theme: ${current.label}" class="drive-mobilebar__theme">${icon(current.dark ? 'moon' : 'sun', 20)}</button>
    <div class="drive-mobilebar__progress" id="mobile-progress" style="width:0"></div>
  </header>`
}

function renderTitleActions() {
  const box = $('#title-actions')

  if (!box || !appConfig?.authRequired) return

  const lock = `<button type="button" data-lock data-tip="Lock" data-tip-placement="bottom" aria-label="Lock" class="flex size-10 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-secondary transition-colors duration-fast ease-apple hover:bg-danger/10 hover:text-danger">${icon('lock', 18)}</button>`

  box.insertAdjacentHTML('afterbegin', lock)
}

function updateProgress(pct) {
  const visible = pct > 0 && pct < 100

  const wrap = $('#title-progress')

  if (wrap) {
    wrap.style.display = visible ? '' : 'none'
    $('#title-progress-bar').style.width = `${pct}%`
  }

  const bar = $('#mobile-progress')

  if (bar) {
    bar.style.width = visible ? `${pct}%` : '0'
  }
}

function refreshNav() {
  const active = parseHash().name
  const slot = $('#nav-slot')

  if (!slot) return

  slot.innerHTML =
    mode === 'mobile'
      ? mobileNavHtml(active)
      : desktopNavHtml(active)

  const title = $('#mobile-title')

  if (title) {
    title.textContent = TITLES[active]
  }
}

function renderShell() {
  const app = $('#app')
  const active = parseHash().name

  mode = isMobile() ? 'mobile' : 'desktop'

  if (mode === 'mobile') {
    app.innerHTML = `<div id="main" class="app-mobile drive-shell relative flex overflow-hidden bg-bg">${mobileTopBar(active)}<main id="page-root" class="relative z-1 no-scrollbar h-full min-w-0 flex-1 overflow-auto bg-bg-secondary"></main><div id="nav-slot" class="contents"></div></div>`
  } else {
    app.innerHTML = `<div id="main" class="app-desktop drive-shell relative flex overflow-hidden bg-bg"><div id="nav-slot" class="contents"></div><div class="flex min-w-0 flex-1 flex-col overflow-hidden"><div id="header-slot"></div><main id="page-root" class="relative z-1 no-scrollbar h-full min-w-0 flex-1 overflow-auto bg-bg-secondary"></main></div></div>`
    $('#header-slot').innerHTML = floatingHeaderHtml()
  }

  refreshNav()
  renderTitleActions()
  updateSyncPill()

  animateShell($('#nav-slot'))
}

async function showPage() {
  const token = ++renderToken
  const { name, params, query } = parseHash()
  const root = $('#page-root')

  if (!root) return

  if (unmountPage) {
    try {
      unmountPage()
    } catch {
      unmountPage = null
    }

    unmountPage = null
  }

  root.innerHTML = ''

  try {
    const mod = await ROUTES[name]()

    if (token !== renderToken) return

    unmountPage = (await mod.mount(root, { params, query })) || null

    if (token !== renderToken) return

    animatePageIn(root)

    refreshNav()
    updateSyncPill()

    const nav = $('.floating-nav')

    if (nav) {
      nav.dataset.hidden = 'false'
    }
  } catch (error) {
    if (token !== renderToken) return

    console.error('Page loading failed:', error)

    root.innerHTML = `
      <div class="flex min-h-full items-center justify-center p-6 text-center">
        <div>
          <h2 class="mb-2 text-lg font-semibold text-main">Unable to load page</h2>
          <p class="m-0 text-sm text-secondary">${esc(error.message)}</p>
        </div>
      </div>
    `

    toast.error(error.message || 'Unable to load page')
  }
}

function bindShell() {
  const app = $('#app')

  delegate(app, 'click', '[data-nav]', (_, el) => {
    const id = el.dataset.nav

    if (
      id === 'upload' &&
      el.hasAttribute('data-fab') &&
      parseHash().name === 'upload'
    ) {
      const input = $('#file-input')

      if (input) {
        return input.click()
      }
    }

    location.hash = `#/${id}`
  })

  delegate(app, 'click', '[data-theme-cycle]', () => {
    const current = settings.get('theme')
    const idx = THEME_CYCLE.indexOf(current)
    settings.set({ theme: THEME_CYCLE[(idx + 1) % THEME_CYCLE.length] })
  })

  delegate(app, 'click', '[data-header-upload]', () => {
    if (parseHash().name === 'upload') {
      const input = $('#file-input')
      if (input) return input.click()
    }
    location.hash = '#/upload'
  })

  delegate(app, 'click', '[data-lock]', () => {
    settings.set({
      accessToken: '',
    })

    location.reload()
  })

  document.addEventListener(
    'scroll',
    event => {
      if (mode !== 'mobile') return

      const target = event.target

      if (!(target instanceof Element) || !target.closest('#page-root')) {
        return
      }

      const nav = $('.floating-nav')

      if (!nav) return

      const top = target.scrollTop
      const prev = lastScroll.get(target) ?? top

      if (top - prev > 10 && top > 90) {
        nav.dataset.hidden = 'true'
      } else if (prev - top > 6 || top < 60) {
        nav.dataset.hidden = 'false'
      }

      lastScroll.set(target, top)
    },
    true,
  )
}

function gate() {
  return new Promise(resolve => {
    const app = $('#app')

    app.innerHTML = `
      <div class="flex min-h-dvh w-full items-center justify-center bg-bg-secondary p-4">
        <form id="gate-form" class="w-full max-w-[26rem] rounded-2xl border border-border bg-surface-elevated p-8 shadow-xl max-sm:p-6">
          <div class="mb-6 flex items-center gap-4">
            <img src="/assets/logo.png" width="64" height="64" alt="" />

            <div>
              <h1 class="m-0 text-xl font-semibold text-main">MediaHost</h1>
              <p class="m-0 text-sm text-secondary">This server requires an access token</p>
            </div>
          </div>

          <label for="gate-token" class="mb-1 block text-sm font-semibold text-secondary">
            Access token
          </label>

          <input id="gate-token" type="password" autocomplete="current-password" class="box-border w-full rounded-md border border-border bg-bg-tertiary p-3 text-base text-main focus:border-accent focus-visible:focus-ring" />

          <p id="gate-error" class="m-0 mt-2 hidden text-xs text-danger"></p>

          <button type="submit" class="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-accent px-4 py-3 text-sm font-semibold text-white transition-all duration-fast ease-apple hover:bg-accent-hover">
            ${icon('lock', 16)}
            Unlock
          </button>
        </form>
      </div>
    `

    const input = $('#gate-token')

    input.focus()

    $('#gate-form').addEventListener('submit', async event => {
      event.preventDefault()

      settings.set({
        accessToken: input.value.trim(),
      })

      try {
        await loadHosts(true)
        resolve()
      } catch (error) {
        const box = $('#gate-error')

        box.textContent =
          error instanceof ApiError && error.status === 401
            ? 'That token was not accepted.'
            : error.message

        box.classList.remove('hidden')

        settings.set({
          accessToken: '',
        })
      }
    })
  })
}

async function boot() {
  mql = window.matchMedia('(prefers-color-scheme: dark)')

  mql.addEventListener('change', applyTheme)

  applyTheme()
  applyEffect(settings.get('fxEffect'), settings.get('fxDensity'))
  initTooltips()

  try {
    appConfig = await loadConfig()
  } catch (error) {
    $('#app').innerHTML = `
      <div class="flex min-h-dvh items-center justify-center p-6 text-center text-main">
        <div>
          <h1 class="mb-2 text-xl font-semibold">Cannot reach the MediaHost API</h1>
          <p class="m-0 text-sm text-secondary">${esc(error.message)}</p>
        </div>
      </div>
    `

    return
  }

  const needsGate = appConfig.authRequired

  if (needsGate && settings.get('accessToken')) {
    try {
      await loadHosts(true)
    } catch {
      await gate()
    }
  } else if (needsGate) {
    await gate()
  } else {
    await loadHosts()
  }

  renderShell()
  bindShell()

  bus.on('progress', updateProgress)
  bus.on('gallery', updateSyncPill)

  bus.on('settings', () => {
    applyTheme()
    applyEffect(settings.get('fxEffect'), settings.get('fxDensity'))
    refreshNav()
    updateSyncPill()

    const cycle = $('.drive-mobilebar [data-theme-cycle]')

    if (cycle) {
      const currentTheme = themeById(settings.get('theme'))

      cycle.innerHTML = icon(currentTheme.dark ? 'moon' : 'sun', 20)
      cycle.setAttribute('aria-label', `Theme: ${currentTheme.label}`)
    }
  })

  window.addEventListener('hashchange', showPage)

  window.matchMedia('(max-width: 767px)').addEventListener('change', async () => {
    renderShell()
    await showPage()
  })

  if (!location.hash) {
    location.hash = '#/upload'
  }

  await showPage()

  window.addEventListener('unhandledrejection', event => {
    if (event.reason instanceof ApiError) {
      toast.error(event.reason.message)
    }
  })
}

boot()
