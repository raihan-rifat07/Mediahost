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
  existsSync,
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
 * Resolve package root without relying on CSS subpath exports.
 */
function resolvePackageRoot(packageName, base) {
  const searchPaths = [base, root]

  try {
    const packageJson = require.resolve(
      `${packageName}/package.json`,
      { paths: searchPaths }
    )

    return path.dirname(packageJson)
  } catch {}

  try {
    const entry = require.resolve(
      packageName,
      { paths: searchPaths }
    )

    let current = path.dirname(entry)

    while (current !== path.dirname(current)) {
      const packageJson = path.join(
        current,
        'package.json'
      )

      if (existsSync(packageJson)) {
        const data = JSON.parse(
          readFileSync(packageJson, 'utf8')
        )

        if (data.name === packageName) {
          return current
        }
      }

      current = path.dirname(current)
    }
  } catch {}

  throw new Error(
    `Unable to find installed package "${packageName}". ` +
    `Install it using npm install ${packageName}.`
  )
}

/**
 * Resolve CSS imports from node_modules.
 */
function resolvePackageStylesheet(id, base) {
  const parts = id.split('/')

  const packageName = id.startsWith('@')
    ? parts.slice(0, 2).join('/')
    : parts[0]

  const subpath = id
    .slice(packageName.length)
    .replace(/^\/+/, '')

  const packageRoot = resolvePackageRoot(
    packageName,
    base
  )

  const candidates = []

  if (subpath) {
    const requested = path.resolve(
      packageRoot,
      subpath
    )

    candidates.push(requested)

    if (!path.extname(requested)) {
      candidates.push(`${requested}.css`)
      candidates.push(path.join(requested, 'index.css'))
    }
  } else {
    candidates.push(
      path.join(packageRoot, 'style.css'),
      path.join(packageRoot, 'styles.css'),
      path.join(packageRoot, 'dist/style.css'),
      path.join(packageRoot, 'dist/styles.css')
    )
  }

  for (const candidate of candidates) {
    if (
      candidate.startsWith(packageRoot + path.sep) &&
      existsSync(candidate) &&
      statSync(candidate).isFile()
    ) {
      return candidate
    }
  }

  throw new Error(
    `CSS file "${id}" was not found inside package "${packageName}". ` +
    `Checked: ${candidates.join(', ')}`
  )
}

/**
 * Tailwind CSS stylesheet loader.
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
    file = resolvePackageStylesheet(id, base)
  }

  if (
    !existsSync(file) ||
    !statSync(file).isFile()
  ) {
    throw new Error(
      `Stylesheet does not exist: ${file}`
    )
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

console.log('Building MediaHost frontend...')
console.log('Resolving CSS dependencies...')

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

console.log('CSS compilation completed.')
console.log('Bundling JavaScript...')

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
