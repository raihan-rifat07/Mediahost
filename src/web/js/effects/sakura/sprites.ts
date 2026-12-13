/**
 * Vendored from sakura-rain (https://github.com/neetikapaliwal98/sakura-rain).
 * Copyright (c) 2026 neetikapaliwal98. MIT License.
 * Local copy — no npm dependency.
 */
/**
 * Draws one sakura petal onto a small offscreen canvas. Doing this once per
 * colour (instead of every frame, and instead of shipping image files) keeps
 * the package tiny and the animation cheap.
 */
export function makePetalSprite(
  color: string,
  px: number,
  soft: boolean,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = px
  canvas.height = px
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Soft = slightly blurred, used for far-away petals (skipped where unsupported)
  if (soft && 'filter' in ctx) {
    ;(ctx as CanvasRenderingContext2D & { filter: string }).filter = `blur(${(px * 0.03).toFixed(2)}px)`
  }

  const h = px * 0.42 // half height
  const w = px * 0.3 // half width
  ctx.translate(px / 2, px / 2)

  // A sakura petal: rounded, wider at the top, with a small notch at the tip.
  const petal = () => {
    ctx.beginPath()
    ctx.moveTo(0, h)
    ctx.bezierCurveTo(-w * 1.15, h * 0.4, -w * 1.05, -h * 0.9, -w * 0.2, -h)
    ctx.lineTo(0, -h * 0.76)
    ctx.lineTo(w * 0.2, -h)
    ctx.bezierCurveTo(w * 1.05, -h * 0.9, w * 1.15, h * 0.4, 0, h)
    ctx.closePath()
  }

  petal()
  ctx.fillStyle = color
  ctx.fill()

  // lighter towards the notch
  const tip = ctx.createLinearGradient(0, h, 0, -h)
  tip.addColorStop(0, 'rgba(255,255,255,0)')
  tip.addColorStop(1, 'rgba(255,255,255,0.55)')
  petal()
  ctx.fillStyle = tip
  ctx.fill()

  // deeper blush near the base
  const base = ctx.createRadialGradient(0, h * 0.85, 0, 0, h * 0.85, h * 0.9)
  base.addColorStop(0, 'rgba(214,51,108,0.35)')
  base.addColorStop(1, 'rgba(214,51,108,0)')
  petal()
  ctx.fillStyle = base
  ctx.fill()

  // faint centre vein
  ctx.beginPath()
  ctx.moveTo(0, h * 0.9)
  ctx.lineTo(0, -h * 0.45)
  ctx.strokeStyle = 'rgba(190,60,110,0.18)'
  ctx.lineWidth = Math.max(0.5, px * 0.012)
  ctx.stroke()

  return canvas
}
