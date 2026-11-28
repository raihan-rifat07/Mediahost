
import { esc } from './dom.js'
import { icon } from './icons.js'

const ICONS = {
  success: 'checkCircle',
  error: 'xCircle',
  warning: 'alert',
  info: 'info',
}

const COLOR = {
  success: 'var(--color-success)',
  error: 'var(--color-danger)',
  warning: 'var(--color-warning)',
  info: 'var(--color-accent)',
}

const DEFAULT_DURATION = {
  success: 3000,
  error: 5000,
  warning: 4000,
  info: 3000,
}

const STYLE_ID = 'mediahost-gooey-toast-styles'

let host

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return

  const style = document.createElement('style')
  style.id = STYLE_ID

  style.textContent = `
    .gooey-toast-host {
      position: fixed;
      top: calc(44px + env(safe-area-inset-top, 0px));
      left: 50%;
      transform: translateX(-50%);
      z-index: 10000;

      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;

      width: min(420px, calc(100vw - 28px));
      max-height: calc(100dvh - 80px);

      overflow-x: hidden;
      overflow-y: auto;
      padding: 4px 5px 12px;

      pointer-events: none;
      scrollbar-width: none;
    }

    .gooey-toast-host::-webkit-scrollbar {
      display: none;
    }

    .gooey-toast {
      --toast-color: var(--color-accent);

      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;

      width: 100%;
      min-height: 64px;
      padding: 12px 14px;
      overflow: hidden;

      pointer-events: auto;

      color: var(--color-text-primary);
      background: var(--color-surface-elevated);

      border: 1px solid var(--color-border);
      border-radius: 18px;

      box-shadow: var(--shadow-lg);

      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);

      opacity: 0;
      transform: translateY(-22px) scale(.88);
      transform-origin: top center;
      filter: blur(7px);

      transition:
        transform 520ms cubic-bezier(.16, 1.36, .35, 1),
        opacity 240ms ease,
        filter 420ms ease,
        border-radius 420ms cubic-bezier(.2, .8, .2, 1);

      will-change: transform, opacity, filter;
    }

    .gooey-toast::before {
      content: "";
      position: absolute;
      inset: 0 auto 0 0;

      width: 4px;
      background: var(--toast-color);
      opacity: .95;
    }

    .gooey-toast.is-visible {
      opacity: 1;
      transform: translateY(0) scale(1);
      filter: blur(0);
      border-radius: 16px;
    }

    .gooey-toast.is-leaving {
      opacity: 0;
      transform: translateY(-18px) scale(.82);
      filter: blur(8px);
      border-radius: 28px;
      pointer-events: none;

      transition:
        transform 340ms cubic-bezier(.4, 0, .8, .2),
        opacity 240ms ease,
        filter 280ms ease,
        border-radius 300ms ease;
    }

    .gooey-toast-icon {
      display: grid;
      place-items: center;

      flex: 0 0 38px;
      width: 38px;
      height: 38px;

      color: var(--toast-color);

      background: color-mix(
        in srgb,
        var(--toast-color) 12%,
        transparent
      );

      border-radius: 13px;

      animation:
        gooey-toast-icon-in 550ms cubic-bezier(.16, 1.4, .3, 1) both;
    }

    .gooey-toast-content {
      flex: 1;
      min-width: 0;

      color: var(--color-text-primary);

      font-size: 13px;
      font-weight: 550;
      line-height: 1.5;

      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }

    .gooey-toast-close {
      display: grid;
      place-items: center;

      flex: 0 0 30px;
      width: 30px;
      height: 30px;
      padding: 0;

      color: var(--color-text-secondary);
      background: transparent;

      border: 0;
      border-radius: 10px;

      cursor: pointer;

      transition:
        background 160ms ease,
        color 160ms ease,
        transform 160ms ease;
    }

    .gooey-toast-close:hover {
      color: var(--toast-color);

      background: color-mix(
        in srgb,
        var(--toast-color) 12%,
        transparent
      );

      transform: scale(1.08);
    }

    .gooey-toast-close:active {
      transform: scale(.9);
    }

    .gooey-toast-progress {
      position: absolute;
      bottom: 0;
      left: 0;

      height: 2px;
      width: 100%;

      background: var(--toast-color);
      opacity: .55;

      transform-origin: left;
      animation: gooey-toast-progress linear forwards;
    }

    @keyframes gooey-toast-icon-in {
      0% {
        transform: scale(.45) rotate(-18deg);
      }

      65% {
        transform: scale(1.14) rotate(5deg);
      }

      100% {
        transform: scale(1) rotate(0);
      }
    }

    @keyframes gooey-toast-progress {
      from {
        transform: scaleX(1);
      }

      to {
        transform: scaleX(0);
      }
    }

    @media (max-width: 480px) {
      .gooey-toast-host {
        top: calc(12px + env(safe-area-inset-top, 0px));
        width: calc(100vw - 24px);
        gap: 8px;
      }

      .gooey-toast {
        min-height: 60px;
        padding: 10px 12px;
        border-radius: 15px;
      }

      .gooey-toast-icon {
        flex-basis: 35px;
        width: 35px;
        height: 35px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .gooey-toast,
      .gooey-toast *,
      .gooey-toast::before {
        animation-duration: .01ms !important;
        transition-duration: .01ms !important;
      }
    }
  `

  document.head.appendChild(style)
}

function ensureHost() {
  if (host?.isConnected) return host

  injectStyles()

  host = document.createElement('div')
  host.className = 'gooey-toast-host'

  host.setAttribute('aria-live', 'polite')
  host.setAttribute('aria-relevant', 'additions')
  host.setAttribute('aria-atomic', 'false')

  document.body.appendChild(host)

  return host
}

function show(type, message, duration = DEFAULT_DURATION[type]) {
  const container = ensureHost()
  const node = document.createElement('div')

  const safeDuration = Math.max(0, Number(duration) || 0)
  const color = COLOR[type] || COLOR.info

  node.className = 'gooey-toast'
  node.style.setProperty('--toast-color', color)

  node.setAttribute(
    'role',
    type === 'error' ? 'alert' : 'status'
  )

  node.innerHTML = `
    <div class="gooey-toast-icon">
      ${icon(ICONS[type] || ICONS.info, 19)}
    </div>

    <div class="gooey-toast-content">${esc(message)}</div>

    <button
      type="button"
      aria-label="Close notification"
      class="gooey-toast-close"
    >
      ${icon('x', 16)}
    </button>

    <div class="gooey-toast-progress"></div>
  `

  container.appendChild(node)

  const progress = node.querySelector('.gooey-toast-progress')

  progress.style.animationDuration = `${safeDuration}ms`

  let timer = null
  let remaining = safeDuration
  let startedAt = 0
  let closed = false

  function close() {
    if (closed) return

    closed = true

    clearTimeout(timer)
    timer = null

    node.classList.remove('is-visible')
    node.classList.add('is-leaving')

    node.addEventListener(
      'transitionend',
      (event) => {
        if (event.target === node) {
          node.remove()
        }
      },
      { once: true }
    )

    setTimeout(() => node.remove(), 450)
  }

  function startTimer() {
    if (closed) return

    if (remaining <= 0) {
      close()
      return
    }

    startedAt = Date.now()

    timer = setTimeout(close, remaining)
  }

  function pauseTimer() {
    if (closed || timer === null) return

    clearTimeout(timer)
    timer = null

    remaining = Math.max(
      0,
      remaining - (Date.now() - startedAt)
    )

    progress.style.animationPlayState = 'paused'
  }

  function resumeTimer() {
    if (closed || timer !== null) return

    progress.style.animationPlayState = 'running'

    startTimer()
  }

  node
    .querySelector('.gooey-toast-close')
    .addEventListener('click', close)

  node.addEventListener('mouseenter', pauseTimer)
  node.addEventListener('mouseleave', resumeTimer)

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!closed) {
        node.classList.add('is-visible')
      }
    })
  })

  startTimer()

  return { close }
}

export const toast = {
  success: (message, duration = DEFAULT_DURATION.success) =>
    show('success', message, duration),

  error: (message, duration = DEFAULT_DURATION.error) =>
    show('error', message, duration),

  warning: (message, duration = DEFAULT_DURATION.warning) =>
    show('warning', message, duration),

  info: (message, duration = DEFAULT_DURATION.info) =>
    show('info', message, duration),
}
