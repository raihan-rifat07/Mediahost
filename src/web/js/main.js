import { $, delegate, bus, esc } from './ui/dom.js'
import { icon } from './ui/icons.js'
import { initTooltips } from './ui/tooltip.js'
import { toast, syncToastTheme } from './ui/toast.js'
import { animatePageIn, animateShell } from './ui/motion.js'
import { settings } from './store.js'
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

const THEMES = [
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'system', label: 'System', icon: 'monitor' },
]

const NAV_BASE =
  'flex h-10 w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-md text-left text-sm font-medium whitespace-nowrap transition-colors duration-fast ease-apple focus-visible:focus-ring'

let unmountPage = null
let renderToken = 0
let mql
let mode = null
let appConfig = null
let lastScroll = new WeakMap()

function applyTheme() {
  const choice = settings.get('theme')
  const dark = choice === 'dark' || (choice === 'system' && mql.matches)

  const root = document.documentElement

  root.classList.remove('light', 'dark')
  root.classList.add(dark ? 'dark' : 'light')
  root.setAttribute('data-theme', dark ? 'dark' : 'light')

  syncToastTheme()

  const meta = document.querySelector('meta[name="theme-color"]')

  if (meta) {
    meta.setAttribute('content', dark ? '#000000' : '#ffffff')
  }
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
  const collapsed = settings.get('navCollapsed')

  const items = DESKTOP_NAV.map(item => {
    if (item.id === 'spacer') {
      return '<div class="min-h-4 flex-1" aria-hidden="true"></div>'
    }

    const isActive = item.id === active

    const state = isActive
      ? 'bg-accent text-white shadow-sm'
      : 'text-secondary hover:bg-accent/10 hover:text-main'

    return `<button type="button" data-nav="${item.id}" ${
      collapsed
        ? `data-tip="${esc(item.label)}" data-tip-placement="right" aria-label="${esc(item.label)}"`
        : ''
    } ${
      isActive ? 'aria-current="page"' : ''
    } class="${NAV_BASE} ${collapsed ? 'justify-center' : 'px-3'} ${state}">
      ${icon(item.icon, 18, 'shrink-0')}
      ${
        collapsed
          ? ''
          : `<span class="min-w-0 flex-1 truncate">${item.label}</span>`
      }
    </button>`
  }).join('')

  const current = settings.get('theme')
  const currentTheme = THEMES.find(t => t.id === current) || THEMES[0]

  const themeControl = collapsed
    ? `<button type="button" data-theme-cycle data-tip="Theme: ${current}" data-tip-placement="right" aria-label="Toggle theme" class="flex size-10 cursor-pointer items-center justify-center rounded-md text-secondary transition-colors duration-fast ease-apple hover:bg-accent/10 hover:text-main focus-visible:focus-ring">${icon(currentTheme.icon, 18)}</button>`
    : `<div role="radiogroup" aria-label="Theme" class="flex h-10 w-full min-w-0 flex-1 items-center gap-0.5 rounded-lg border border-border-secondary p-1">
      ${THEMES.map(
        t =>
          `<button type="button" role="radio" aria-checked="${t.id === current}" aria-label="${t.label}" data-tip="${t.label}" data-theme="${t.id}" class="flex h-full min-w-0 flex-1 cursor-pointer items-center justify-center rounded-md transition-[color,background-color,box-shadow] duration-fast ease-apple focus-visible:focus-ring ${
            t.id === current
              ? 'bg-bg-tertiary text-accent shadow-sm'
              : 'text-tertiary hover:bg-bg-tertiary/60 hover:text-main'
          }">${icon(t.icon, 16, 'shrink-0')}</button>`,
      ).join('')}
    </div>`

  return `<nav aria-label="Main navigation" class="flex shrink-0 flex-col overflow-hidden border-r border-border-secondary bg-bg-secondary transition-[width] duration-medium ease-apple ${
    collapsed ? 'w-[60px]' : 'w-[176px]'
  }">
    <div class="flex h-[52px] shrink-0 items-center gap-2 px-2 ${
      collapsed ? 'justify-center' : 'justify-between pl-4'
    }">
      ${
        collapsed
          ? ''
          : `<div class="flex min-w-0 items-center gap-1.5"><span class="truncate text-base font-bold tracking-tight text-main">MediaHost</span></div>`
      }
      <button type="button" data-collapse data-tip="${
        collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'
      }" data-tip-placement="${
        collapsed ? 'right' : 'bottom'
      }" aria-label="${
        collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'
      }" aria-expanded="${!collapsed}" class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-secondary transition-colors duration-fast ease-apple hover:bg-accent/10 hover:text-main focus-visible:focus-ring">
        ${icon(collapsed ? 'panelLeftOpen' : 'panelLeftClose', 18)}
      </button>
    </div>

    <div class="no-scrollbar flex min-h-0 flex-1 scroll-py-4 flex-col gap-0.5 overflow-y-auto scroll-fade-y p-2">
      ${items}
    </div>

    <div class="flex shrink-0 gap-1 border-t border-border-secondary p-2 ${
      collapsed ? 'flex-col items-center' : 'items-center'
    }">
      <div class="${collapsed ? '' : 'min-w-0 flex-1'}">
        ${themeControl}
      </div>
    </div>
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

function desktopTitleBar() {
  return `<div class="fixed inset-x-0 top-0 z-1000 h-[32px] border-b border-b-border/40 bg-bg-secondary">
    <div class="flex h-full items-center justify-between gap-3 px-4">
      <div class="flex items-center gap-2 text-accent">
        <img src="/assets/logo.png" width="24" height="24" alt="" class="pointer-events-none select-none" />
        <span class="text-xs font-semibold text-secondary">MediaHost</span>
      </div>

      <div id="title-progress" class="hidden flex-1 items-center justify-center">
        <div class="flex w-full max-w-[600px] min-w-[100px] items-center gap-2">
          <div class="h-[14px] w-full flex-1 overflow-hidden rounded-sm bg-border">
            <div id="title-progress-bar" class="h-full rounded-sm bg-success transition-all duration-300 ease-in-out" style="width:0%"></div>
          </div>
          <span id="title-progress-text" class="min-w-[35px] text-[11px] text-secondary">0%</span>
        </div>
      </div>

      <div class="ml-auto flex items-center gap-2" id="title-actions"></div>
    </div>
  </div>`
}

function mobileTopBar(active) {
  const current = settings.get('theme')
  const next = THEMES.find(t => t.id === current) || THEMES[0]

  return `<header class="mobile-topbar">
    <img src="/assets/logo.png" width="36" height="36" alt="" class="pointer-events-none shrink-0 select-none" />

    <div class="min-w-0 flex-1">
      <div id="mobile-title" class="truncate text-[17px] leading-tight font-bold tracking-tight text-main">
        ${TITLES[active]}
      </div>
    </div>

    <div class="flex items-center gap-1" id="title-actions">
      <button type="button" data-theme-cycle aria-label="Theme: ${current}" class="flex size-10 cursor-pointer items-center justify-center rounded-full text-secondary transition-colors duration-fast ease-apple active:bg-accent/10">
        ${icon(next.icon, 20)}
      </button>
    </div>

    <div class="mobile-topbar__progress" id="mobile-progress"></div>
  </header>`
}

function renderTitleActions() {
  const box = $('#title-actions')

  if (!box || !appConfig?.authRequired) return

  const lock = `<button type="button" data-lock data-tip="Lock" data-tip-placement="bottom" aria-label="Lock" class="${
    mode === 'mobile'
      ? 'flex size-10 items-center justify-center rounded-full text-secondary active:bg-danger/10'
      : 'flex h-[20px] w-[28px] items-center justify-center rounded-sm text-secondary hover:bg-danger/85 hover:text-white'
  } cursor-pointer border-0 bg-transparent transition-all duration-fast ease-standard">
    ${icon('lock', mode === 'mobile' ? 20 : 14)}
  </button>`

  box.insertAdjacentHTML('afterbegin', lock)
}

function updateProgress(pct) {
  const visible = pct > 0 && pct < 100

  const wrap = $('#title-progress')

  if (wrap) {
    wrap.classList.toggle('hidden', !visible)
    wrap.classList.toggle('flex', visible)

    const bar = $('#title-progress-bar')
    const text = $('#title-progress-text')

    if (bar) bar.style.width = `${pct}%`
    if (text) text.textContent = `${Math.round(pct)}%`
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

  app.innerHTML =
    mode === 'mobile'
      ? `<div id="main" class="app-mobile relative flex overflow-hidden bg-bg">
          ${mobileTopBar(active)}
          <main id="page-root" class="relative z-1 no-scrollbar h-full min-w-0 flex-1 overflow-auto bg-bg-secondary"></main>
          <div id="nav-slot" class="contents"></div>
        </div>`
      : `<div id="main" class="app-desktop relative flex overflow-hidden bg-bg">
          ${desktopTitleBar()}
          <div id="nav-slot" class="contents"></div>
          <main id="page-root" class="relative z-1 no-scrollbar h-full flex-1 overflow-auto bg-bg-secondary"></main>
        </div>`

  refreshNav()
  renderTitleActions()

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

  delegate(app, 'click', '[data-collapse]', () => {
    settings.set({
      navCollapsed: !settings.get('navCollapsed'),
    })
  })

  delegate(app, 'click', '[data-theme]', (_, el) => {
    settings.set({
      theme: el.dataset.theme,
    })
  })

  delegate(app, 'click', '[data-theme-cycle]', () => {
    const order = ['light', 'dark', 'system']

    settings.set({
      theme: order[
        (order.indexOf(settings.get('theme')) + 1) % order.length
      ],
    })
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

  bus.on('settings', () => {
    applyTheme()
    applyEffect(settings.get('fxEffect'), settings.get('fxDensity'))
    refreshNav()

    const cycle = $('.mobile-topbar [data-theme-cycle]')

    if (cycle) {
      const current = settings.get('theme')
      const theme = THEMES.find(t => t.id === current) || THEMES[0]

      cycle.innerHTML = icon(theme.icon, 20)
      cycle.setAttribute('aria-label', `Theme: ${current}`)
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
