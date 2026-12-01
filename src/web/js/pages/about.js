
import { delegate, esc, copyText, formatSize } from '../ui/dom.js'
import { icon } from '../ui/icons.js'
import { button } from '../ui/components.js'
import { toast } from '../ui/toast.js'
import { loadConfig, getConfigSync } from '../api.js'

const ENDPOINTS = [
  ['GET', '/api/health', 'Liveness probe'],
  ['GET', '/api/config', 'Server limits and capabilities'],
  ['GET', '/api/hosts', 'List all upload targets'],
  ['POST', '/api/upload', 'Upload files (multipart, raw body or JSON)'],
  ['POST', '/api/upload-url', 'Upload from remote URLs'],
]

function rows(config) {
  return [
    ['Platform', config.platform],
    ['Node.js', config.node],
    ['Max upload size', formatSize(config.maxUploadBytes)],
    ['Concurrent jobs', String(config.jobs)],
    ['Thumbnails', config.thumbnails ? 'Available (sharp)' : 'Unavailable'],
    ['Access token', config.authRequired ? 'Required' : 'Not required'],
    ['Browser keys', config.allowClientKeys ? 'Allowed' : 'Disabled'],
    ['PicBeds', String(config.hostCount)],
    ['Default PicBed', config.defaultHost],
    ['Origin', location.origin],
  ]
}

function curl(origin, config) {
  const auth = config.authRequired ? ' \\\n  -H "Authorization: Bearer $TOKEN"' : ''
  return `curl -X POST "${origin}/api/upload?host=catbox&format=markdown"${auth} \\\n  -F "file=@photo.png"`
}

function view(config) {
  const info = rows(config)
  const origin = location.origin
  const sample = curl(origin, config)
  const link = (hash, iconName, title, text) =>
    `<a href="${hash}" class="flex items-start gap-3 rounded-lg border border-border bg-bg-secondary p-4 text-main no-underline shadow-sm transition-all duration-fast ease-apple hover:-translate-y-px hover:border-accent hover:bg-accent/10"><span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">${icon(iconName, 18)}</span><span class="min-w-0"><span class="block text-sm font-semibold">${title}</span><span class="block text-xs text-secondary">${text}</span></span></a>`

  return `<main class="h-full overflow-auto bg-bg-tertiary text-main" aria-labelledby="about-title">
    <div class="mx-auto flex min-h-full w-full max-w-[640px] flex-col gap-4 px-6 pt-7 pb-8 max-[420px]:px-4">
      <header class="mb-1 flex items-center gap-5 max-[420px]:gap-4">
        <img src="/assets/logo.png" alt="MediaHost" width="96" height="96" class="shrink-0 max-[420px]:h-[72px] max-[420px]:w-[72px]" />
        <div class="min-w-0">
          <div class="mb-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h1 id="about-title" class="m-0 text-[28px] leading-tight font-[650] tracking-[-0.5px]">MediaHost</h1>
          </div>
          <p class="m-0 text-sm leading-relaxed text-secondary">A self-hosted image hosting gateway with ${config.hostCount} upload targets, a drag-and-drop gallery and a simple HTTP API.</p>
        </div>
      </header>

      <section class="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-bg-secondary p-4 shadow-sm" aria-live="polite">
        <div class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg bg-success/10 text-success" aria-hidden="true">${icon('checkCircle', 18)}</div>
        <div class="min-w-[180px] flex-1">
          <h2 class="m-0 text-sm font-semibold">Server is online</h2>
          <p class="m-0 mt-0.5 text-xs leading-relaxed text-secondary">MediaHost is running on ${esc(config.platform)} with ${config.hostCount} upload targets ready to configure.</p>
        </div>
        ${button({ type: 'secondary', iconName: 'refresh', text: 'Check again', attrs: 'data-recheck' })}
      </section>

      <section class="rounded-lg border border-border bg-bg-secondary p-4 shadow-sm">
        <div class="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 class="m-0 text-sm font-semibold">System information</h2>
            <p class="m-0 mt-0.5 text-xs text-secondary">Copy this when reporting an issue.</p>
          </div>
          ${button({ type: 'secondary', iconName: 'copy', text: 'Copy', cls: 'shrink-0 px-3! py-1.5!', attrs: 'data-copy-info' })}
        </div>
        <dl class="m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2 rounded-md bg-bg-tertiary px-3.5 py-3 text-[13px]">${info.map(([k, v]) => `<dt class="text-secondary">${esc(k)}</dt><dd class="m-0 wrap-anywhere tabular-nums select-text">${esc(v)}</dd>`).join('')}</dl>
      </section>

      <nav aria-label="Resources" class="grid grid-cols-2 gap-3 max-[460px]:grid-cols-1">
        ${link('#/upload', 'upload', 'Upload', 'Drop files and get links')}
        ${link('#/gallery', 'images', 'Gallery', 'Browse everything you uploaded')}
        ${link('#/picbeds', 'database', 'PicBed', 'Configure upload targets')}
        ${link('#/settings', 'settings', 'Settings', 'Formats, security and backup')}
      </nav>

      <section class="rounded-lg border border-border bg-bg-secondary p-4 shadow-sm">
        <div class="mb-3 flex items-center gap-2">${icon('terminal', 16, 'text-accent')}<h2 class="m-0 text-sm font-semibold">API reference</h2></div>
        <div class="flex flex-col overflow-hidden rounded-md border border-border-secondary">${ENDPOINTS.map(([m, p, d]) => `<div class="flex items-center gap-3 border-b border-border-secondary px-3 py-2 text-[13px] last:border-b-0"><span class="w-[44px] shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-bold ${m === 'GET' ? 'bg-success/10 text-success' : 'bg-accent/10 text-accent'}">${m}</span><code class="shrink-0 font-['SF_Mono',Monaco,Consolas,monospace] text-xs">${p}</code><span class="min-w-0 truncate text-xs text-secondary max-sm:hidden">${d}</span></div>`).join('')}</div>
        <div class="mt-3 flex items-start gap-2">
          <pre class="m-0 min-w-0 flex-1 overflow-auto rounded-md bg-bg-tertiary p-3 font-['SF_Mono',Monaco,Consolas,monospace] text-xs leading-relaxed select-text">${esc(sample)}</pre>
          ${button({ type: 'secondary', iconName: 'copy', cls: 'px-3! py-2!', attrs: 'data-copy-curl', tip: 'Copy' })}
        </div>
      </section>

      <section class="rounded-lg border border-border bg-bg-secondary p-4 shadow-sm">
        <h2 class="m-0 mb-2 text-sm font-semibold">Credits</h2>
        <p class="m-0 text-xs leading-relaxed text-secondary">The interface follows the design of PicList by Kuingsmile and the upload targets are ported from imgup by deadnews. Both projects are MIT licensed.</p>
      </section>
    </div>
  </main>`
}

export async function mount(root) {
  const draw = () => {
    root.innerHTML = view(getConfigSync())
  }

  draw()

  const cleanups = []

  cleanups.push(
    delegate(root, 'click', '[data-copy-info]', async () => {
      const text = rows(getConfigSync()).map(([k, v]) => `${k}: ${v}`).join('\n')
      if (await copyText(text)) toast.success('Copied')
      else toast.error('Copy failed')
    }),

    delegate(root, 'click', '[data-copy-curl]', async () => {
      if (await copyText(curl(location.origin, getConfigSync()))) toast.success('Copied')
      else toast.error('Copy failed')
    }),

    delegate(root, 'click', '[data-recheck]', async () => {
      try {
        await loadConfig(true)
        draw()
        toast.success('Server is online')
      } catch (error) {
        toast.error(error.message)
      }
    }),
  )

  return () => {
    for (const fn of cleanups) fn()
  }
}
