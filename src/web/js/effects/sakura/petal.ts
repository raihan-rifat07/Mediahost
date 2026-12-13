/**
 * Vendored from sakura-rain (https://github.com/neetikapaliwal98/sakura-rain).
 * Copyright (c) 2026 neetikapaliwal98. MIT License.
 * Local copy — no npm dependency.
 */
/** Pure petal physics — no DOM here, so it is easy to test. */

export type Rng = () => number

export interface PetalConfig {
  speed: number
  size: readonly [number, number]
  opacity: readonly [number, number]
}

export interface Petal {
  x: number
  y: number
  /** drawn width in CSS px */
  size: number
  /** 0 = far away, 1 = close to the camera */
  depth: number
  /** fall speed in px/s at speed = 1 */
  fall: number
  /** sideways wobble in px/s */
  sway: number
  swayPhase: number
  swaySpeed: number
  rot: number
  rotSpeed: number
  /** drives the "turning over" squash so petals look 3D */
  flipPhase: number
  flipSpeed: number
  alpha: number
  /** far petals use the blurred sprite */
  soft: boolean
  /** index into the sprite list (taken modulo its length) */
  sprite: number
}

const TAU = Math.PI * 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function createPetal(
  rng: Rng,
  width: number,
  height: number,
  cfg: PetalConfig,
  scatter: boolean,
): Petal {
  const depth = rng()
  const near = 0.6 + 0.4 * depth
  const size = lerp(cfg.size[0], cfg.size[1], rng()) * near
  return {
    x: lerp(-0.05, 1.05, rng()) * width,
    // scatter: fill the whole screen at start; otherwise queue up above the top edge
    y: scatter ? rng() * height : -size - rng() * height * 0.35,
    size,
    depth,
    fall: (42 + rng() * 58) * near,
    sway: 14 + rng() * 30,
    swayPhase: rng() * TAU,
    swaySpeed: 0.6 + rng() * 1.2,
    rot: rng() * TAU,
    rotSpeed: (rng() - 0.5) * 2.2,
    flipPhase: rng() * TAU,
    flipSpeed: 1.2 + rng() * 2.4,
    alpha: lerp(cfg.opacity[0], cfg.opacity[1], depth * 0.7 + rng() * 0.3),
    soft: depth < 0.3,
    sprite: Math.floor(rng() * 1e6),
  }
}

/**
 * Advance one petal by `dt` seconds. `wind` is already the final wind
 * (calm wind + mouse gust). Petals that leave the bottom are recycled at the
 * top; sideways exits wrap around.
 */
export function stepPetal(
  p: Petal,
  dt: number,
  wind: number,
  width: number,
  height: number,
  cfg: PetalConfig,
  rng: Rng,
): void {
  const k = dt * cfg.speed
  p.swayPhase += p.swaySpeed * k
  p.flipPhase += p.flipSpeed * k
  p.rot += p.rotSpeed * k

  const drag = 0.6 + 0.4 * p.depth
  const vx = wind * 120 * drag + Math.sin(p.swayPhase) * p.sway
  p.x += vx * k
  p.y += p.fall * k

  const margin = p.size * 2
  if (p.y - margin > height) {
    Object.assign(p, createPetal(rng, width, height, cfg, false))
    return
  }
  if (p.x < -margin) p.x = width + margin
  else if (p.x > width + margin) p.x = -margin
}
