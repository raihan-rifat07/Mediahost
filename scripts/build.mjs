import { compile } from 'tailwindcss'
import { build as bundle, transform } from 'esbuild'
import { createRequire } from 'node:module'
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
  mkdirSync,
  rmSync,
} from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)

const require = createRequire(import.meta.url)
const twDir = path.dirname(
  require.resolve('tailwindcss/package.json')
)

const webDir = path.join(root, 'src/web')
const outDir = path.join(root, 'public/assets')

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    const stat = statSync(full)

    if (stat.isDirectory()) {
      walk(full, files)
    } else if (/\.(html|js)$/.test(name)) {
      files.push(full)
    }
  }

  return files
}

async function loadStylesheet(id, base) {
  let file

  if (id === 'tailwindcss') {
    file = path.join(twDir, 'index.css')
  } else if (id.startsWith('tailwindcss/')) {
    file = path.join(twDir, id.slice('tailwindcss/'.length))

    if (!path.extname(file)) {
      file += '.css'
    }
  } else {
    file = path.resolve(base, id)
  }

  return {
    path: file,
    base: path.dirname(file),
    content: readFileSync(file, 'utf8'),
  }
}

const hash = text =>
  crypto.createHash('sha1')
    .update(text)
    .digest('hex')
    .slice(0, 10)

const candidates = new Set()

for (const file of walk(webDir)) {
  const content = readFileSync(file, 'utf8')

  for (
    const token of content.match(/[^\s"'`]+/g) || []
  ) {
    candidates.add(token)
  }
}

const entry = path.join(webDir, 'app.css')

const compiler = await compile(
  readFileSync(entry, 'utf8'),
  {
    base: webDir,
    loadStylesheet,
  }
)

const rawCss = compiler
  .build([...candidates])
  .replace(/\/\*[\s\S]*?\*\//g, '')

const css = (
  await transform(rawCss, {
    loader: 'css',
    minify: true,
    target: 'chrome100',
  })
).code

const result = await bundle({
  entryPoints: [
    path.join(webDir, 'js/main.js'),
  ],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2021',
  legalComments: 'none',
  write: false,
})

if (!result.outputFiles?.length) {
  throw new Error('JavaScript bundle was not generated.')
}

const js = result.outputFiles[0].text

mkdirSync(outDir, { recursive: true })

// Remove only previous generated application bundles.
for (const name of readdirSync(outDir)) {
  if (
    /^app\.[0-9a-f]{10}\.(css|js)$/.test(name) ||
    name === 'app.css'
  ) {
    rmSync(path.join(outDir, name), {
      force: true,
    })
  }
}

const cssName = `app.${hash(css)}.css`
const jsName = `app.${hash(js)}.js`

writeFileSync(
  path.join(outDir, cssName),
  css
)

writeFileSync(
  path.join(outDir, jsName),
  js
)

const templatePath = path.join(
  webDir,
  'index.template.html'
)

const html = readFileSync(
  templatePath,
  'utf8'
)
  .replaceAll('__CSS__', cssName)
  .replaceAll('__JS__', jsName)

if (
  html.includes('__CSS__') ||
  html.includes('__JS__')
) {
  throw new Error('HTML asset placeholders were not replaced.')
}

writeFileSync(
  path.join(root, 'public/index.html'),
  html
)

const kb = text =>
  `${(Buffer.byteLength(text) / 1024).toFixed(1)} KiB`

console.log('Frontend build completed successfully.')
console.log(`CSS: ${cssName} (${kb(css)})`)
console.log(`JS:  ${jsName} (${kb(js)})`)
console.log(`Tailwind candidates: ${candidates.size}`)
