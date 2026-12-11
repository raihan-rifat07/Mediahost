const test = require('node:test')
const assert = require('node:assert/strict')
const { isPrivateAddress, guardedLookup, fetchRemote } = require('../src/core/http')

test('private and reserved ranges are detected', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '0.0.0.0', '100.64.0.1', '224.0.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '0:0:0:0:0:ffff:7f00:1', '::ffff:a9fe:a9fe', '64:ff9b::a9fe:a9fe', '::ffff:0:7f00:1', '2002:7f00:1::']) {
    assert.equal(isPrivateAddress(ip), true, ip)
  }
  for (const ip of ['8.8.8.8', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111', '::ffff:808:808', '2002:808:808::']) {
    assert.equal(isPrivateAddress(ip), false, ip)
  }
})

test('guarded lookup handles both single and all modes', async () => {
  const call = (host, opts) => new Promise(resolve => guardedLookup(host, opts, (...args) => resolve(args)))
  const [blockedErr] = await call('127.0.0.1', {})
  assert.match(blockedErr.message, /private/)
  const [blockedAllErr] = await call('127.0.0.1', { all: true })
  assert.match(blockedAllErr.message, /private/)
  const [err1, address, family] = await call('93.184.216.34', {})
  assert.equal(err1, null)
  assert.equal(address, '93.184.216.34')
  assert.equal(family, 4)
  const [err2, list] = await call('93.184.216.34', { all: true })
  assert.equal(err2, null)
  assert.equal(list[0].address, '93.184.216.34')
})

test('remote fetch rejects bad schemes and private literals', async () => {
  await assert.rejects(fetchRemote('ftp://example.com/a.png'), /http and https/)
  await assert.rejects(fetchRemote('http://10.0.0.5/a.png'), /private/)
  await assert.rejects(fetchRemote('not a url'), /invalid URL/)
  await assert.rejects(fetchRemote('http://[::ffff:7f00:1]/a.png'), /private/)
})
