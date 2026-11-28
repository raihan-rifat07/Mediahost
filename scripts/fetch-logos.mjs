import { createRequire } from 'node:module'
import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const { PROVIDERS } = require('../src/core/providers')
const outDir = path.join(root, 'public/assets/hosts')
mkdirSync(outDir, { recursive: true })

const force = process.argv.includes('--force')
const sources = domain => [
  `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
  `https://icons.duckduckgo.com/ip3/${domain}.ico`,
]

async function download(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'pichost-logo-fetch' }, signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const type = res.headers.get('content-type') || ''
  if (!type.startsWith('image/')) throw new Error(`unexpected type ${type}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 200) throw new Error('icon too small')
  return buf
}

let ok = 0
for (const provider of PROVIDERS) {
  const file = path.join(outDir, `${provider.id}.png`)
  if (existsSync(file) && !force) {
    ok += 1
    continue
  }
  const domain = new URL(provider.site).host
  let saved = false
  for (const source of sources(domain)) {
    try {
      writeFileSync(file, await download(source))
      saved = true
      break
    } catch (error) {
      void error
    }
  }
  console.log(`${saved ? 'saved ' : 'failed'} ${provider.id} (${domain})`)
  if (saved) ok += 1
}
console.log(`${ok}/${PROVIDERS.length} logos ready in public/assets/hosts`)
