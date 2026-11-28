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

    if (statSync(full).isDirectory()) {
      walk(full, files)
    } else if (/\.(html|js)$/.test(name)) {
      files.push(full)
    }
  }

  return files
}

/**
 * Resolve Tailwind and external package stylesheets.
 * Supports:
 * - tailwindcss
 * - gooey-toast
 * - @uppy/core
 * - @uppy/dashboard
 * - tippy.js
 * - relative CSS imports
 */
async function loadStylesheet(id, base) {
  let file

  if (id === 'tailwindcss') {
    file = path.join(twDir, 'index.css')
  } else if (id.startsWith('tailwindcss/')) {
    file = path.join(
      twDir,
      id.slice('tailwindcss/'.length)
    )

    if (!path.extname(file)) {
      file += '.css'
    }
  } else if (
    id.startsWith('.') ||
    path.isAbsolute(id)
  ) {
    file = path.resolve(base, id)
  } else {
    try {
      file = require.resolve(id, {
        paths: [base, root],
      })
    } catch (error) {
      throw new Error(
        `Unable to resolve stylesheet "${id}". ` +
        `Make sure the package is installed. ` +
        `Original error: ${error.message}`
      )
    }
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

// Collect Tailwind class candidates.
const candidates = new Set()

for (const file of walk(webDir)) {
  const content = readFileSync(file, 'utf8')

  for (
    const token of content.match(/[^\s"'`]+/g) || []
  ) {
    candidates.add(token)
  }
}

// Compile Tailwind and external CSS imports.
const compiler = await compile(
  readFileSync(
    path.join(webDir, 'app.css'),
    'utf8'
  ),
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

// Bundle application JavaScript.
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
  throw new Error(
    'JavaScript bundle was not generated.'
  )
}

const js = result.outputFiles[0].text

// Prepare output directory.
mkdirSync(outDir, {
  recursive: true,
})

// Remove previous generated assets.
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

// Generate hashed asset names.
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

// Update HTML template.
const template = readFileSync(
  path.join(webDir, 'index.template.html'),
  'utf8'
)

const html = template
  .replaceAll('__CSS__', cssName)
  .replaceAll('__JS__', jsName)

if (
  html.includes('__CSS__') ||
  html.includes('__JS__')
) {
  throw new Error(
    'HTML asset placeholders were not replaced.'
  )
}

writeFileSync(
  path.join(root, 'public/index.html'),
  html
)

const kb = text =>
  `${(Buffer.byteLength(text) / 1024).toFixed(1)} KiB`

console.log('')
console.log('MediaHost build completed successfully.')
console.log(`CSS: ${cssName} (${kb(css)})`)
console.log(`JS:  ${jsName} (${kb(js)})`)
console.log(`Tailwind candidates: ${candidates.size}`)
console.log('')
