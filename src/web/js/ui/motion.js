import { animate, stagger } from 'motion'

const prefersReducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)',
)

let pageAnimation = null
let shellAnimation = null

export function animatePageIn(root) {
  if (!root) return

  pageAnimation?.stop()
  pageAnimation = null

  if (prefersReducedMotion.matches) return

  const elements = Array.from(root.children).filter(
    element => element instanceof HTMLElement,
  )

  if (!elements.length) return

  pageAnimation = animate(
    elements,
    {
      opacity: [0, 1],
      y: [10, 0],
    },
    {
      duration: 0.32,
      delay: stagger(0.045),
      ease: [0.22, 1, 0.36, 1],
    },
  )
}

export function animateShell(navSlot) {
  if (!navSlot) return

  shellAnimation?.stop()
  shellAnimation = null

  if (prefersReducedMotion.matches) return

  const nav = navSlot.querySelector('nav')
  if (!nav) return

  shellAnimation = animate(
    nav,
    {
      opacity: [0, 1],
      x: [-6, 0],
    },
    {
      duration: 0.28,
      ease: [0.22, 1, 0.36, 1],
    },
  )
}

export function stopPageAnimation() {
  pageAnimation?.stop()
  pageAnimation = null
}

export function stopShellAnimation() {
  shellAnimation?.stop()
  shellAnimation = null
}
