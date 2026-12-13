/** Theme catalogue: eleven looks (System + ten fixed).
 * `dark` decides the light/dark shell; `surface` feeds the theme-color meta. */

export const THEMES = [
  { id: 'system', label: 'System', description: 'Follows the device: light or dark', dark: null, surface: '' },
  { id: 'daylight', label: 'Daylight', description: 'Clean white with blue accents', dark: false, surface: '#FFFFFF' },
  { id: 'graphite', label: 'Graphite', description: 'Neutral dark for long sessions', dark: true, surface: '#000000' },
  { id: 'ocean', label: 'Ocean', description: 'Deep navy with cyan accents', dark: true, surface: '#0B1724' },
  { id: 'amoled', label: 'AMOLED', description: 'True black, violet accent', dark: true, surface: '#000000' },
  { id: 'sepia', label: 'Sepia', description: 'Warm paper, easy on the eyes', dark: false, surface: '#F6EEDF' },
  { id: 'forest', label: 'Forest', description: 'Deep green with fresh mint', dark: true, surface: '#0F1A14' },
  { id: 'sakura', label: 'Sakura', description: 'Soft blossom pink, rose accent', dark: false, surface: '#FFF7F9' },
  { id: 'sunset', label: 'Sunset', description: 'Dark plum with glowing coral', dark: true, surface: '#1A1018' },
  { id: 'lavender', label: 'Lavender', description: 'Airy lilac with royal purple', dark: false, surface: '#FAF8FF' },
  { id: 'neon', label: 'Neon', description: 'Midnight with electric lime', dark: true, surface: '#0B0B12' },
]

const BY_ID = new Map(THEMES.map(t => [t.id, t]))

/** Old stored values map onto the new catalogue. */
const LEGACY = { light: 'daylight', dark: 'graphite' }

export function themeById(id) {
  return BY_ID.get(LEGACY[id] || id) || BY_ID.get('system')
}

/** Resolve a stored choice to the concrete theme + dark flag. */
export function resolveTheme(choice, prefersDark) {
  const entry = themeById(choice)
  if (entry.id === 'system') {
    return prefersDark ? { ...BY_ID.get('graphite'), resolved: 'graphite' } : { ...BY_ID.get('daylight'), resolved: 'daylight' }
  }
  return { ...entry, resolved: entry.id }
}

export function applyTheme(choice, prefersDark) {
  const theme = resolveTheme(choice, prefersDark)
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(theme.dark ? 'dark' : 'light')
  root.setAttribute('data-theme', theme.dark ? 'dark' : 'light')
  root.setAttribute('data-dtheme', theme.resolved)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme.surface || (theme.dark ? '#000000' : '#ffffff'))
  return theme
}
