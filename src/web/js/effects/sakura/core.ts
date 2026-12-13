/**
 * Vendored from sakura-rain (https://github.com/neetikapaliwal98/sakura-rain).
 * Copyright (c) 2026 neetikapaliwal98. MIT License.
 * Local copy — no npm dependency.
 */
import { createPetal, stepPetal, type Petal, type PetalConfig } from './petal'
import { makePetalSprite } from './sprites'
import type { ResolvedOptions, SakuraRainOptions } from './types'

const DEFAULT_COLORS = ['#ffb7c9', '#ff9db8', '#ffc9d8', '#f783ac', '#ffe3ec']

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const finite = (n: unknown, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? n : fallback

function pair(v: [number, number] | undefined, fallback: [number, number]): [number, number] {
  if (!v || v.length < 2) return [...fallback]
  const a = finite(v[0], fallback[0])
  const b = finite(v[1], fallback[1])
  return a <= b ? [a, b] : [b, a]
}

function resolve(o: SakuraRainOptions): ResolvedOptions {
  const size = pair(o.size, [12, 26])
  size[0] = Math.max(1, size[0])
  size[1] = Math.max(size[0], size[1])
  const opacity = pair(o.opacity, [0.55, 0.95])
  return {
    count: Math.round(clamp(finite(o.count, 80), 0, 1000)),
    speed: Math.max(0, finite(o.speed, 1)),
    wind: finite(o.wind, 0.2),
    size,
    colors: o.colors && o.colors.length ? [...o.colors] : [...DEFAULT_COLORS],
    images: o.images ? [...o.images] : [],
    opacity: [clamp(opacity[0], 0, 1), clamp(opacity[1], 0, 1)],
    zIndex: finite(o.zIndex, 9999),
    interactive: o.interactive !== false,
    respectReducedMotion: o.respectReducedMotion !== false,
  }
}

const hasDom = () => typeof window !== 'undefined' && typeof document !== 'undefined'

/**
 * Rains sakura petals on a click-through canvas.
 *
 * ```js
 * const rain = new SakuraRain({ count: 80 })
 * rain.stop()    // hide
 * rain.start()   // show again
 * rain.destroy() // remove for good
 * ```
 *
 * Safe to construct on the server (it does nothing there), so it works in
 * Next.js, Nuxt, Astro, etc. Create it inside an effect / on mount.
 */
export class SakuraRain {
  private opts: ResolvedOptions
  private readonly inert: boolean
  private readonly container: HTMLElement | null = null
  private readonly fullscreen: boolean = true
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null
  private petals: Petal[] = []
  private sharp: CanvasImageSource[] = []
  private soft: CanvasImageSource[] = []
  private custom: HTMLImageElement[] = []
  private spriteKey = ''
  private imageKey = ''

  private width = 0
  private height = 0
  private dpr = 1

  private raf = 0
  private last = 0
  private running = false
  private userStopped = false
  private destroyed = false
  private restorePosition = false

  private gust = 0
  private lastPX: number | null = null
  private lastPT = 0
  private pointerBound = false

  private mql: MediaQueryList | null = null
  private ro: ResizeObserver | null = null

  constructor(options: SakuraRainOptions = {}) {
    this.opts = resolve(options)
    this.inert = !hasDom()
    if (this.inert) return

    this.container = options.container ?? document.body
    this.fullscreen =
      this.container === document.body || this.container === document.documentElement

    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.setAttribute('data-sakura-rain', '')
    const s = canvas.style
    s.position = this.fullscreen ? 'fixed' : 'absolute'
    s.top = '0'
    s.left = '0'
    s.width = '100%'
    s.height = '100%'
    s.pointerEvents = 'none'
    s.zIndex = String(this.opts.zIndex)

    if (!this.fullscreen) {
      // an absolutely positioned canvas needs a positioned parent
      const position = getComputedStyle(this.container).position
      if (!position || position === 'static') {
        this.container.style.position = 'relative'
        this.restorePosition = true
      }
    }
    this.container.appendChild(canvas)
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')

    this.mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    this.mql?.addEventListener?.('change', this.onMotionChange)

    if (this.fullscreen || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', this.onResize)
    } else {
      this.ro = new ResizeObserver(this.onResize)
      this.ro.observe(this.container)
    }

    this.measure()
    this.buildSprites()
    this.loadImages()
    this.seed()
    this.bindPointer()

    if (options.autoStart !== false) this.start()
  }

  /** Number of petals currently alive. */
  get petalCount(): number {
    return this.petals.length
  }

  /** `true` while the animation loop is running. */
  get isRunning(): boolean {
    return this.running
  }

  /** Show the rain (and keep it going). Does nothing if the user prefers reduced motion. */
  start(): void {
    if (this.inert || this.destroyed) return
    this.userStopped = false
    this.begin()
  }

  /** Hide the rain and stop animating. Call `start()` to bring it back. */
  stop(): void {
    if (this.inert || this.destroyed) return
    this.userStopped = true
    this.halt()
  }

  /** Change options on the fly, e.g. from a slider. Unchanged settings cost nothing. */
  update(options: SakuraRainOptions): void {
    if (this.inert || this.destroyed) return
    const next = resolve({ ...this.currentUserOptions(), ...options })
    const prev = this.opts
    this.opts = next

    if (next.zIndex !== prev.zIndex && this.canvas) this.canvas.style.zIndex = String(next.zIndex)

    const sizeChanged = next.size[0] !== prev.size[0] || next.size[1] !== prev.size[1]
    const opacityChanged = next.opacity[0] !== prev.opacity[0] || next.opacity[1] !== prev.opacity[1]
    if (sizeChanged || opacityChanged) {
      this.buildSprites()
      this.seed()
    } else {
      this.buildSprites() // no-op unless colours changed
      this.resizePopulation()
    }
    this.loadImages()

    if (next.interactive !== prev.interactive) {
      if (next.interactive) this.bindPointer()
      else this.unbindPointer()
    }
    if (next.respectReducedMotion !== prev.respectReducedMotion) this.onMotionChange()
  }

  /** Remove the canvas and every listener. The instance can't be reused afterwards. */
  destroy(): void {
    if (this.inert || this.destroyed) return
    this.halt()
    this.destroyed = true
    this.unbindPointer()
    window.removeEventListener('resize', this.onResize)
    this.ro?.disconnect()
    this.mql?.removeEventListener?.('change', this.onMotionChange)
    this.canvas?.remove()
    if (this.restorePosition && this.container) this.container.style.position = ''
    this.canvas = null
    this.ctx = null
    this.petals = []
  }

  // ---------------------------------------------------------------- internals

  /** Options as the user last set them (resolved values are valid input too). */
  private currentUserOptions(): SakuraRainOptions {
    const o = this.opts
    return { ...o, size: [...o.size], opacity: [...o.opacity], colors: [...o.colors], images: [...o.images] }
  }

  private get reduced(): boolean {
    return this.opts.respectReducedMotion && !!this.mql?.matches
  }

  private begin(): void {
    if (this.running || this.destroyed || this.reduced) return
    this.running = true
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  private halt(): void {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.clear()
  }

  private clear(): void {
    this.ctx?.clearRect(0, 0, this.width, this.height)
  }

  private onMotionChange = (): void => {
    if (this.reduced) this.halt()
    else if (!this.userStopped) this.begin()
  }

  private onResize = (): void => {
    this.measure()
  }

  private measure(): void {
    if (!this.canvas || !this.container) return
    const w = this.fullscreen ? window.innerWidth : this.container.clientWidth
    const h = this.fullscreen ? window.innerHeight : this.container.clientHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.width = Math.max(1, w)
    this.height = Math.max(1, h)
    const dprChanged = dpr !== this.dpr
    this.dpr = dpr
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr))
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr))
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (dprChanged && this.petals.length) this.buildSprites(true)
  }

  private get petalConfig(): PetalConfig {
    return { speed: this.opts.speed, size: this.opts.size, opacity: this.opts.opacity }
  }

  private seed(): void {
    this.petals = []
    this.resizePopulation(true)
  }

  /** Add or remove petals so the population matches `count`. */
  private resizePopulation(scatter = true): void {
    const target = this.opts.count
    while (this.petals.length > target) this.petals.pop()
    while (this.petals.length < target) {
      this.petals.push(createPetal(Math.random, this.width, this.height, this.petalConfig, scatter))
    }
  }

  private buildSprites(force = false): void {
    const px = clamp(Math.ceil(this.opts.size[1] * this.dpr * 1.6), 16, 160)
    const key = `${this.opts.colors.join('|')}@${px}`
    if (!force && key === this.spriteKey) return
    this.spriteKey = key
    this.sharp = []
    this.soft = []
    for (const color of this.opts.colors) {
      const a = makePetalSprite(color, px, false)
      const b = makePetalSprite(color, px, true)
      if (a) this.sharp.push(a)
      if (b) this.soft.push(b)
    }
  }

  private loadImages(): void {
    const key = this.opts.images.map((i) => (typeof i === 'string' ? i : i.src)).join('|')
    if (key === this.imageKey) return
    this.imageKey = key
    this.custom = []
    for (const src of this.opts.images) {
      const img = typeof src === 'string' ? new Image() : src
      const ready = () => {
        // ignore results from an outdated list
        if (key === this.imageKey && img.naturalWidth > 0 && !this.custom.includes(img)) {
          this.custom.push(img)
        }
      }
      if (typeof src === 'string') {
        img.decoding = 'async'
        img.onload = ready
        img.src = src
      } else if (img.complete) ready()
      else img.addEventListener('load', ready, { once: true })
    }
  }

  private bindPointer(): void {
    if (this.pointerBound || !this.opts.interactive || this.inert || this.destroyed) return
    window.addEventListener('pointermove', this.onPointerMove, { passive: true })
    this.pointerBound = true
  }

  private unbindPointer(): void {
    if (!this.pointerBound) return
    window.removeEventListener('pointermove', this.onPointerMove)
    this.pointerBound = false
    this.lastPX = null
    this.gust = 0
  }

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now()
    if (this.lastPX !== null) {
      const dt = Math.max(now - this.lastPT, 8) / 1000
      const vx = (e.clientX - this.lastPX) / dt // px per second
      this.gust = clamp(this.gust + vx * 0.00012, -1.2, 1.2)
    }
    this.lastPX = e.clientX
    this.lastPT = now
  }

  private frame = (t: number): void => {
    if (!this.running) return
    const dt = clamp((t - this.last) / 1000, 0, 0.05)
    this.last = t
    this.tick(dt)
    this.raf = requestAnimationFrame(this.frame)
  }

  /** One simulation + draw step. Exposed to tests through a cast. */
  private tick(dt: number): void {
    this.gust *= Math.exp(-dt * 1.6)
    const wind = this.opts.wind + this.gust
    const cfg = this.petalConfig
    for (const p of this.petals) stepPetal(p, dt, wind, this.width, this.height, cfg, Math.random)
    this.draw()
  }

  private draw(): void {
    const ctx = this.ctx
    if (!ctx) return
    ctx.clearRect(0, 0, this.width, this.height)
    const useCustom = this.opts.images.length > 0

    for (const p of this.petals) {
      const list: CanvasImageSource[] = useCustom ? this.custom : p.soft ? this.soft : this.sharp
      const img = list.length ? list[p.sprite % list.length] : undefined
      if (!img) continue

      const iw = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width || 1
      const ih = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height || 1
      const dw = p.size
      const dh = (p.size * ih) / iw
      // |cos| squashes the petal sideways so it seems to turn over in 3D
      const flip = Math.max(0.2, Math.abs(Math.cos(p.flipPhase)))

      ctx.save()
      ctx.globalAlpha = p.alpha * (0.65 + 0.35 * flip)
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.scale(flip, 1)
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh)
      ctx.restore()
    }
  }
}
