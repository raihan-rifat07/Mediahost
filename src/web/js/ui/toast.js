// Sileo toasts (vanilla port, loaded from /vendor/sileo-toast.js).
// Same public API as before, so every existing call site keeps working.
// Sileo defaults every toast's id to 'sileo-default' (second toast would
// update the first instead of stacking), so each toast gets a unique id.
// The pill fill is intentionally NOT overridden: sileo inverts the theme
// (light app -> dark pill, dark app -> light pill) and the description
// text colour is written for that inverted fill.

let mounted = false
let counter = 0

function themeNow() {
  return document.documentElement.dataset.theme === 'dark'
    ? 'dark'
    : 'light'
}

function ensureToaster() {
  if (mounted) return true

  if (typeof window === 'undefined' || !window.sileo) {
    console.error('sileo failed to load from /vendor/sileo-toast.js')

    return false
  }

  window.sileo.init({
    position: 'top-center',
    theme: themeNow(),
    offset: { top: 44, left: 12, right: 12 },
    duration: 3000,
    autopilot: true,
    options: { roundness: 18 },
  })

  mounted = true

  return true
}

export function syncToastTheme() {
  if (mounted && window.sileo) {
    window.sileo.init({ theme: themeNow() })
  }
}

function show(type, message, duration) {
  if (!ensureToaster()) return null

  const titles = {
    success: 'Success',
    error: 'Error',
    warning: 'Warning',
    info: 'Information',
  }

  counter += 1

  return window.sileo[type]({
    title: titles[type],
    description: String(message ?? ''),
    duration,
    id: `sileo-${Date.now().toString(36)}-${counter}`,
  })
}

export const toast = {
  success: (message, duration = 3000) =>
    show('success', message, duration),

  error: (message, duration = 5000) =>
    show('error', message, duration),

  warning: (message, duration = 4000) =>
    show('warning', message, duration),

  info: (message, duration = 3000) =>
    show('info', message, duration),

  dismiss: id => {
    if (!ensureToaster()) return
    return window.sileo.dismiss(id)
  },

  clear: position => {
    if (!ensureToaster()) return
    return window.sileo.clear(position)
  },
}
