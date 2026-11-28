
import { animate, stagger } from 'motion'

const prefersReducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches

export function animateIn(
  elements,
  {
    duration = 0.4,
    delay = 0,
    y = 16,
  } = {}
) {
  if (prefersReducedMotion) return

  return animate(
    elements,
    {
      opacity: [0, 1],
      y: [y, 0],
    },
    {
      duration,
      delay: typeof delay === 'number'
        ? delay
        : stagger(0.06),
      ease: 'ease-out',
    }
  )
}

export function animatePress(element) {
  if (prefersReducedMotion || !element) return

  return animate(
    element,
    { scale: [1, 0.96, 1] },
    {
      duration: 0.22,
      ease: 'ease-out',
    }
  )
}

export function animateFade(element) {
  if (prefersReducedMotion || !element) return

  return animate(
    element,
    { opacity: [0, 1] },
    { duration: 0.3 }
  )
}
