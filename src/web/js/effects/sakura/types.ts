/**
 * Vendored from sakura-rain (https://github.com/neetikapaliwal98/sakura-rain).
 * Copyright (c) 2026 neetikapaliwal98. MIT License.
 * Local copy — no npm dependency.
 */
export interface SakuraRainOptions {
  /** How many petals are on screen at once. Default `80`. */
  count?: number
  /** Overall speed multiplier (fall, sway, spin). `1` is a gentle drift, `0` freezes. Default `1`. */
  speed?: number
  /** Constant sideways wind. `-1` blows left, `1` blows right, `0` is calm. Default `0.2`. */
  wind?: number
  /** Smallest and largest petal size in CSS pixels. Default `[12, 26]`. */
  size?: [number, number]
  /** CSS colors used for the built-in petals. Default: a soft pink palette. */
  colors?: string[]
  /**
   * Use your own images instead of the built-in petals (URLs or loaded `<img>` elements).
   * Your logo, a pet, a heart — anything. Transparent PNG/WebP/SVG works best.
   */
  images?: Array<string | HTMLImageElement>
  /** Lowest and highest petal opacity (`0`–`1`). Default `[0.55, 0.95]`. */
  opacity?: [number, number]
  /** `z-index` of the canvas. Default `9999`. */
  zIndex?: number
  /**
   * Element to rain inside. Defaults to `document.body`, which covers the whole
   * viewport. A custom element must be a normal block with a size; it is made
   * `position: relative` if it is static.
   */
  container?: HTMLElement
  /** Let the mouse/finger stir the wind. Default `true`. */
  interactive?: boolean
  /** Stay off for people who set "reduce motion" in their OS. Default `true`. */
  respectReducedMotion?: boolean
  /** Start immediately. Set `false` and call `.start()` yourself. Default `true`. */
  autoStart?: boolean
}

export interface ResolvedOptions {
  count: number
  speed: number
  wind: number
  size: [number, number]
  colors: string[]
  images: Array<string | HTMLImageElement>
  opacity: [number, number]
  zIndex: number
  interactive: boolean
  respectReducedMotion: boolean
}
