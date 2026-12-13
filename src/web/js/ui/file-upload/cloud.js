/**
 * The glossy upload cloud, ported from FileUploadWeb's Cloud.tsx.
 *
 * Pearl body, an accent liquid that rises inside it (clipped by the cloud
 * outline), and a glyph drawn twice — accent above the liquid, white where
 * the liquid covers it — so it always reads. Everything that moves is
 * reached through data-part attributes and set imperatively by setCloud().
 *
 * Geometry (from layout.ts): three overlapping circles on a flat base make
 * the silhouette; the paths below are the precomputed result.
 */
export const CLOUD_W = 170
export const CLOUD_H = 112
export const CLOUD_PATH =
  'M42 110 A30 30 0 1 1 42.05 50 A42 42 0 0 1 124.79 42.01 A34 34 0 0 1 124 110 Z'
export const CLOUD_RIM =
  'M12 80 A30 30 0 0 1 42.05 50 A42 42 0 0 1 124.79 42.01 A34 34 0 0 1 158 76'
export const ARROW_SHAFT = 'M85 85 L85 50'
export const ARROW_HEAD = 'M71.5 63 L85 49.5 L98.5 63'
export const CHECK = 'M68.5 68 L80 79.5 L102 56.5'

const CLOUD_BOTTOM = 110
const CLOUD_TOP = 10

/** Liquid surface height (cloud-local y) for a fill of 0–1. */
export const liquidY = fill =>
  CLOUD_BOTTOM + 3 - fill * (CLOUD_BOTTOM - CLOUD_TOP + 9)

/** The cloud SVG. `uid` must be unique per instance (clip-path ids). */
export function cloudHtml(uid) {
  const id = s => `${uid}-${s}`
  const url = s => `url(#${id(s)})`
  const y0 = liquidY(0)
  const flat = `M-6 ${y0} L176 ${y0} L176 130 L-6 130 Z`
  const glyph = (stroke) => `
    <g fill="none" stroke="${stroke}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round">
      <path data-part="arrow" d="${ARROW_SHAFT}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0" />
      <path data-part="arrow" d="${ARROW_HEAD}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0" />
      <path data-part="check" d="${CHECK}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" />
    </g>`

  return `<svg class="fuw-cloud__svg" width="${CLOUD_W}" height="${CLOUD_H}" viewBox="0 0 ${CLOUD_W} ${CLOUD_H}" overflow="visible" aria-hidden="true" style="display:block">
    <defs>
      <clipPath id="${id('clip')}"><path d="${CLOUD_PATH}" /></clipPath>
      <clipPath id="${id('above')}"><rect data-part="glyph-above" x="-10" y="-10" width="${CLOUD_W + 20}" height="${y0 + 10}" /></clipPath>
      <clipPath id="${id('below')}"><rect data-part="glyph-below" x="-10" y="${y0}" width="${CLOUD_W + 20}" height="140" /></clipPath>
      <linearGradient id="${id('body')}" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" style="stop-color:var(--fuw-cloud-top)" />
        <stop offset="0.55" style="stop-color:var(--fuw-cloud-mid)" />
        <stop offset="1" style="stop-color:var(--fuw-cloud-bottom)" />
      </linearGradient>
      <linearGradient id="${id('liquid')}" x1="0" y1="8" x2="0" y2="${CLOUD_H}" gradientUnits="userSpaceOnUse">
        <stop offset="0" style="stop-color:var(--fuw-liq-top)" />
        <stop offset="0.5" style="stop-color:var(--fuw-liq)" />
        <stop offset="1" style="stop-color:var(--fuw-liq-bottom)" />
      </linearGradient>
      <radialGradient id="${id('shade')}" cx="0.36" cy="0.18" r="1.02">
        <stop offset="0.42" stop-color="#0a1446" stop-opacity="0" />
        <stop offset="1" stop-color="#0a1446" stop-opacity="0.34" />
      </radialGradient>
      <linearGradient id="${id('sheen')}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.78" />
        <stop offset="1" stop-color="#ffffff" stop-opacity="0" />
      </linearGradient>
      <radialGradient id="${id('spec')}">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.95" />
        <stop offset="1" stop-color="#ffffff" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="${id('rim')}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="1" />
        <stop offset="0.75" stop-color="#ffffff" stop-opacity="0" />
      </linearGradient>
      <filter id="${id('soft')}" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.2" />
      </filter>
    </defs>

    <g clip-path="${url('clip')}">
      <rect x="-6" y="-6" width="${CLOUD_W + 12}" height="${CLOUD_H + 12}" fill="${url('body')}" />
      <path data-part="liquid-body" d="${flat}" fill="${url('liquid')}" />
      <path data-part="liquid-band" d="M-6 ${y0} L176 ${y0}" fill="none" stroke="#ffffff" stroke-opacity="0.24" stroke-width="9" filter="${url('soft')}" transform="translate(0 6)" />
      <path data-part="liquid-line" d="M-6 ${y0} L176 ${y0}" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.6" />
      <rect x="-6" y="-6" width="${CLOUD_W + 12}" height="${CLOUD_H + 12}" fill="${url('shade')}" />
      <path d="${CLOUD_PATH}" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="7" filter="${url('soft')}" />
      <ellipse cx="86" cy="114" rx="64" ry="12" fill="#ffffff" opacity="0.45" filter="${url('soft')}" />
      <ellipse cx="82" cy="26" rx="60" ry="23" fill="${url('sheen')}" opacity="0.85" />
      <ellipse cx="60" cy="33" rx="30" ry="12" fill="${url('spec')}" opacity="0.9" filter="${url('soft')}" transform="rotate(-16 60 33)" />
      <ellipse cx="51" cy="32" rx="10.5" ry="4.6" fill="#ffffff" opacity="0.95" transform="rotate(-26 51 32)" />
      <ellipse cx="129" cy="57" rx="9" ry="3.8" fill="#ffffff" opacity="0.6" transform="rotate(30 129 57)" />
    </g>

    <path d="${CLOUD_PATH}" fill="none" stroke="#141c50" stroke-opacity="0.09" stroke-width="1" />
    <path d="${CLOUD_RIM}" fill="none" stroke="${url('rim')}" stroke-width="2.2" stroke-linecap="round" transform="translate(0 1)" />

    <g data-part="glyph">
      <g clip-path="${url('above')}">${glyph('var(--color-accent)')}</g>
      <g clip-path="${url('below')}" class="fuw-cloud__glyph-white">${glyph('#ffffff')}</g>
    </g>
  </svg>`
}

/**
 * Drive the cloud from the real overall progress.
 * @param {Element} root the cloud wrapper (holds data-part nodes)
 * @param {number} fill 0–1 overall upload fraction
 * @param {boolean} done every file is in — liquid turns green, arrow becomes a check
 */
export function setCloud(root, fill, done) {
  const y = liquidY(fill)
  const body = root.querySelector('[data-part="liquid-body"]')
  const band = root.querySelector('[data-part="liquid-band"]')
  const line = root.querySelector('[data-part="liquid-line"]')
  const above = root.querySelector('[data-part="glyph-above"]')
  const below = root.querySelector('[data-part="glyph-below"]')

  if (body) body.setAttribute('d', `M-6 ${y} Q42 ${y - 3} 85 ${y} Q128 ${y + 3} 176 ${y} L176 130 L-6 130 Z`)
  if (band) band.setAttribute('d', `M-6 ${y} L176 ${y}`)
  if (line) line.setAttribute('d', `M-6 ${y} Q42 ${y - 3} 85 ${y} Q128 ${y + 3} 176 ${y}`)
  if (above) above.setAttribute('height', String(y + 10))
  if (below) {
    below.setAttribute('y', String(y))
    below.setAttribute('height', String(140 - y + 10))
  }
  root.style.setProperty('--fuw-ok', done ? '1' : '0')
  root.classList.toggle('fuw-cloud--done', done)
}
