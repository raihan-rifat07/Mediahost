import { mountToaster, toast as gooeyToast } from 'gooey-toast'

let mounted = false

function ensureToaster() {
  if (mounted) return

  mountToaster({
    position: 'top-center',
    offset: {
      top: 44,
      left: 12,
      right: 12,
    },
    options: {
      duration: 3000,
      timeoutIndicator: true,
      roundness: 18,
      fill: 'var(--color-surface-elevated)',
      autopilot: true,
    },
  })

  mounted = true
}

function show(type, message, duration) {
  ensureToaster()

  const titles = {
    success: 'Success',
    error: 'Error',
    warning: 'Warning',
    info: 'Information',
  }

  return gooeyToast[type]({
    title: titles[type],
    description: String(message ?? ''),
    duration,
    timeoutIndicator: true,
    position: 'top-center',
    roundness: 18,
    fill: 'var(--color-surface-elevated)',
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
    ensureToaster()
    return gooeyToast.dismiss(id)
  },

  clear: position => {
    ensureToaster()
    return gooeyToast.clear(position)
  },
}
