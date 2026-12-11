const test = require('node:test')
const assert = require('node:assert/strict')
const { detect, describe } = require('../src/core/image')
const { uploadFile } = require('../src/core/upload')
const { formatLink } = require('../src/core/formats')
const { PROVIDERS } = require('../src/core/providers')

const pad = n => Buffer.alloc(n)
const make = (...parts) => Buffer.concat(parts.map(p => (typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p))))

const SAMPLES = {
  mp4: make('\0\0\0\x18ftypisom', pad(32)),
  mov: make('\0\0\0\x14ftypqt  ', pad(32)),
  avif: make('\0\0\0\x1cftypavif', pad(32)),
  heic: make('\0\0\0\x18ftypheic', pad(32)),
  m4a: make('\0\0\0\x18ftypM4A ', pad(32)),
  webm: make([0x1a, 0x45, 0xdf, 0xa3], pad(8), 'webm', pad(32)),
  mkv: make([0x1a, 0x45, 0xdf, 0xa3], pad(8), 'matroska', pad(32)),
  mp3: make('ID3\x03', pad(32)),
  ogg: make('OggS', pad(32)),
  wav: make('RIFF\0\0\0\0WAVEfmt ', pad(16)),
  avi: make('RIFF\0\0\0\0AVI LIST', pad(16)),
  flac: make('fLaC', pad(32)),
  pdf: make('%PDF-1.7', pad(32)),
  zip: make('PK\x03\x04', pad(32)),
  svg: make('<svg xmlns="http://www.w3.org/2000/svg"></svg>', pad(8)),
}

const KINDS = { mp4: 'video', mov: 'video', avif: 'image', heic: 'image', m4a: 'audio', webm: 'video', mkv: 'video', mp3: 'audio', ogg: 'audio', wav: 'audio', avi: 'video', flac: 'audio', pdf: 'file', zip: 'file', svg: 'image' }

test('magic bytes identify video, audio, document and modern image types', () => {
  for (const [ext, buf] of Object.entries(SAMPLES)) {
    const found = detect(buf)
    assert.ok(found, ext)
    assert.equal(found.ext, ext, ext)
    assert.equal(found.kind, KINDS[ext], ext)
  }
})

test('describe falls back to the file name and declared mime', () => {
  const unknown = Buffer.from('just some bytes here!!')
  assert.deepEqual(
    (({ ext, kind, mime }) => ({ ext, kind, mime }))(describe(unknown, 'notes.docx', '')),
    { ext: 'docx', kind: 'file', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  )
  assert.equal(describe(unknown, 'clip', 'video/x-custom').kind, 'video')
  assert.equal(describe(unknown, 'blob', '').ext, 'bin')
})

function recorder(reply) {
  const calls = []
  return {
    calls,
    impl: async (url, init = {}) => {
      calls.push({ url: String(url), init })
      return reply(String(url))
    },
  }
}

const ok = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })

test('catbox keeps the real file name and mime for videos', async () => {
  const { impl, calls } = recorder(() => new Response('https://files.catbox.moe/abc.mp4', { status: 200 }))
  const out = await uploadFile({ hostId: 'catbox', name: 'holiday.mp4', data: SAMPLES.mp4, keys: {}, fetchImpl: impl })
  assert.equal(out.kind, 'video')
  const part = calls[0].init.body.get('fileToUpload')
  assert.equal(part.name, 'holiday.mp4')
  assert.equal(part.type, 'video/mp4')
})

test('imgur sends videos through the video field', async () => {
  const { impl, calls } = recorder(() => ok({ data: { link: 'https://i.imgur.com/abc.mp4' } }))
  await uploadFile({ hostId: 'imgur', name: 'a.mp4', data: SAMPLES.mp4, keys: {}, fetchImpl: impl })
  assert.equal(calls[0].url, 'https://api.imgur.com/3/upload')
  assert.ok(calls[0].init.body.has('video'))
  assert.ok(!calls[0].init.body.has('image'))
})

test('any-file hosts take videos through the same endpoint', async () => {
  const { impl, calls } = recorder(() => ok({ status: 'success', data: { url: 'https://tmpfiles.org/abc/a.mp4' } }))
  const out = await uploadFile({ hostId: 'tmpfiles', name: 'a.mp4', data: SAMPLES.mp4, keys: {}, fetchImpl: impl })
  assert.equal(calls[0].url, 'https://tmpfiles.org/api/v1/upload')
  assert.equal(out.url, 'https://tmpfiles.org/abc/a.mp4')
  assert.equal(out.kind, 'video')
})

test('image only hosts reject videos and documents with a clear 415', async () => {
  const { impl, calls } = recorder(() => ok({}))
  await assert.rejects(
    uploadFile({ hostId: 'imgbb', name: 'a.mp4', data: SAMPLES.mp4, keys: { IMGBB_KEY: 'k' }, fetchImpl: impl }),
    err => err.status === 415 && /only accepts images/.test(err.message),
  )
  await assert.rejects(
    uploadFile({ hostId: 'imgur', name: 'a.pdf', data: SAMPLES.pdf, keys: {}, fetchImpl: impl }),
    err => err.status === 415 && /images and videos/.test(err.message),
  )
  assert.equal(calls.length, 0)
})

test('any-file hosts accept documents, archives and audio', async () => {
  for (const id of PROVIDERS.filter(p => p.accepts === 'any' && p.auth === 'none').map(p => p.id)) {
    if (id === 'gofile') continue
    // Plain-text hosts answer with a bare URL; the rest answer JSON.
    const plainText = ['catbox', 'litterbox', 'tempsh', 'x0at'].includes(id)
    const { impl } = recorder(() => plainText
      ? new Response('https://x.test/a.zip', { status: 200 })
      : new Response(JSON.stringify({ url: 'https://x.test/a.zip', link: 'https://x.test/a', ext: '.zip', file: 'uuid-1', filename: 'uuid-1', files: [{ url: 'https://x.test/a.zip' }], data: { url: 'https://x.test/a.zip' } }), { status: 200 }))
    const out = await uploadFile({ hostId: id, name: 'bundle.zip', data: SAMPLES.zip, keys: {}, fetchImpl: impl })
    assert.equal(out.kind, 'file', id)
  }
})

test('thumbnails are skipped for non images instead of failing the upload', async () => {
  const { impl, calls } = recorder(() => new Response('https://files.catbox.moe/abc.mp4', { status: 200 }))
  const out = await uploadFile({ hostId: 'catbox', name: 'a.mp4', data: SAMPLES.mp4, keys: {}, fetchImpl: impl, thumbnail: true })
  assert.equal(out.thumb, null)
  assert.equal(calls.length, 1)
})

test('link formats adapt to the file kind', () => {
  const v = { url: 'https://x/a.mp4', name: 'clip.mp4', kind: 'video' }
  assert.equal(formatLink(v, 'markdown'), '[clip](https://x/a.mp4)')
  assert.equal(formatLink(v, 'html'), '<video src="https://x/a.mp4" controls playsinline></video>')
  assert.equal(formatLink(v, 'ubb'), '[video]https://x/a.mp4[/video]')
  const a = { url: 'https://x/a.mp3', name: 'song.mp3', kind: 'audio' }
  assert.equal(formatLink(a, 'html'), '<audio src="https://x/a.mp3" controls></audio>')
  const f = { url: 'https://x/a.pdf', name: 'doc.pdf', kind: 'file' }
  assert.equal(formatLink(f, 'html'), '<a href="https://x/a.pdf">doc</a>')
  assert.equal(formatLink(f, 'url'), 'https://x/a.pdf')
  assert.equal(formatLink({ url: 'https://x/a.png', name: 'p.png' }, 'markdown'), '![p](https://x/a.png)')
})
