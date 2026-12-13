import { SakuraRain } from './sakura/core'
import { snowGlobe } from './snow/index'

export type EffectKind = 'off' | 'sakura' | 'snow'

export const EFFECT_OPTIONS: { value: EffectKind; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'sakura', label: 'Sakura rain' },
  { value: 'snow', label: 'Snowdust' },
]

type Running = { destroy(): void }

let current: Running | null = null

/**
 * One effect at a time. Default off. Never starts when the OS asks for
 * reduced motion. The canvas is click-through (pointer-events: none).
 */
export function applyEffect(effect: EffectKind, density: number): void {
  current?.destroy()
  current = null
  if (effect === 'off') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const count = Math.min(100, Math.max(20, Math.round(density) || 60))
  current = effect === 'sakura' ? new SakuraRain({ count }) : snowGlobe({ count })
}
