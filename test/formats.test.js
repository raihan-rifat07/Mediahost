const test = require('node:test')
const assert = require('node:assert/strict')
const { formatLink, normalizeStyle } = require('../src/core/formats')
const { detect, humanSize } = require('../src/core/image')

const item = { url: 'https://example.com/img1.png', thumb: null, name: 'cat.png' }
const withThumb = { ...item, thumb: 'https://example.com/thumb1.jpg' }

test('plain and url styles return the raw link', () => {
  assert.equal(formatLink(item, 'plain'), 'https://example.com/img1.png')
  assert.equal(formatLink(item, 'url'), 'https://example.com/img1.png')
})

test('bbcode', () => {
  assert.equal(formatLink(item, 'bbcode'), '[img]https://example.com/img1.png[/img]')
  assert.equal(
    formatLink(withThumb, 'ubb'),
    '[url=https://example.com/img1.png][img]https://example.com/thumb1.jpg[/img][/url]',
  )
})

test('html', () => {
  assert.equal(formatLink(item, 'html'), '<img src="https://example.com/img1.png" alt="cat">')
  assert.equal(
    formatLink(withThumb, 'html'),
    '<a href="https://example.com/img1.png"><img src="https://example.com/thumb1.jpg" alt="thumb"></a>',
  )
})

test('markdown', () => {
  assert.equal(formatLink(item, 'markdown'), '![cat](https://example.com/img1.png)')
  assert.equal(
    formatLink(withThumb, 'markdown'),
    '[![thumb](https://example.com/thumb1.jpg)](https://example.com/img1.png)',
  )
})

test('custom template', () => {
  assert.equal(formatLink(item, 'custom', '<$fileName|$url>'), '<cat|https://example.com/img1.png>')
})

test('unknown styles fall back to markdown', () => {
  assert.equal(normalizeStyle('weird'), 'markdown')
})

test('humanSize matches the imgup helper', () => {
  assert.equal(humanSize(0), '0.0 B')
  assert.equal(humanSize(1536), '1.5 KiB')
  assert.equal(humanSize(1234567), '1.2 MiB')
  assert.equal(humanSize(2147483648), '2.0 GiB')
})

test('image detection', () => {
  assert.equal(detect(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(20)])).ext, 'png')
  assert.equal(detect(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(20)])).ext, 'jpg')
  assert.equal(detect(Buffer.from('GIF89a' + '\0'.repeat(20), 'latin1')).ext, 'gif')
  assert.equal(detect(Buffer.from('RIFF\0\0\0\0WEBPVP8 ' + '\0'.repeat(8), 'latin1')).ext, 'webp')
  assert.equal(detect(Buffer.from('not an image at all')), null)
})
