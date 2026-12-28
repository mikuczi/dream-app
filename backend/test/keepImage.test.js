import test from 'node:test'
import assert from 'node:assert/strict'
import { forgetDreamImages, keepDreamImage } from '../keepImage.js'

const answer = (type, bytes = 'abc', status = 200) => async () => new Response(bytes, { status, headers: { 'content-type': type } })

test('keeps the picture under the person and dream, with a link nobody can guess', async () => {
  let call
  const putImpl = async (path, body, options) => { call = { path, body, options }; return { url: 'https://store/x.png' } }
  assert.equal(await keepDreamImage('https://h/x', 'u1', 'd1', { fetchImpl: answer('image/png'), putImpl }), 'https://store/x.png')
  assert.equal(call.path, 'dream-images/u1/d1.png')
  assert.equal(call.body.toString(), 'abc')
  assert.equal(call.options.addRandomSuffix, true)
  assert.equal(call.options.contentType, 'image/png')
})

test('does not keep failed downloads, empty files or things that are not pictures', async () => {
  const putImpl = async () => assert.fail('should not upload')
  await assert.rejects(keepDreamImage('u', 'a', 'b', { fetchImpl: answer('image/png', 'x', 404), putImpl }), /download 404/)
  await assert.rejects(keepDreamImage('u', 'a', 'b', { fetchImpl: answer('text/html'), putImpl }), /not a picture/)
  await assert.rejects(keepDreamImage('u', 'a', 'b', { fetchImpl: answer('image/png', ''), putImpl }), /picture size 0/)
})

test('a deleted dream takes its own picture along, not one whose id only starts the same', async () => {
  const gone = []
  const all = ['d1.png', 'd1-Xy12.png', 'd12-Xy12.png', 'd1-extra/other.png'].map(n => ({ pathname: `dream-images/u1/${n}`, url: n }))
  const listImpl = async ({ prefix }) => ({ blobs: all.filter(b => b.pathname.startsWith(prefix)), hasMore: false })
  const delImpl = async urls => { gone.push(...urls) }
  assert.equal(await forgetDreamImages('u1', 'd1', { listImpl, delImpl }), 2)
  assert.deepEqual(gone, ['d1.png', 'd1-Xy12.png'])
})

test('a deleted account takes all its pictures, page by page, and nobody else’s', async () => {
  const gone = []
  const listImpl = async ({ prefix, cursor }) => {
    assert.equal(prefix, 'dream-images/u1/')
    return cursor ? { blobs: [{ pathname: `${prefix}b.png`, url: 'b' }], hasMore: false } : { blobs: [{ pathname: `${prefix}a.png`, url: 'a' }], hasMore: true, cursor: 'next' }
  }
  assert.equal(await forgetDreamImages('u1', undefined, { listImpl, delImpl: async urls => { gone.push(...urls) } }), 2)
  assert.deepEqual(gone, ['a', 'b'])
  await assert.rejects(forgetDreamImages('', undefined, { listImpl, delImpl: async () => {} }), /whose/)
})

test('a big picture is kept twice: for a whole phone screen, and small for lists', async () => {
  const { default: sharp } = await import('sharp')
  // Soft noise, so it doesn't pack down to nothing the way one flat colour would
  const came = await sharp({ create: { width: 1600, height: 2000, channels: 3, background: '#223', noise: { type: 'gaussian', mean: 90, sigma: 12 } } }).png().toBuffer()
  const kept = []
  const putImpl = async (path, body, options) => { kept.push({ path, body, options }); return { url: `https://store/${path}` } }
  const url = await keepDreamImage('https://h/x', 'u1', 'd1', { fetchImpl: answer('image/png', came), putImpl })
  const [big, small] = kept
  assert.match(url, /^https:\/\/store\/dream-images\/u1\/d1-[\w-]{24}\.big\.webp$/, 'nobody can guess it')
  assert.equal(url, `https://store/${big.path}`)
  assert.equal(small.path, big.path.replace('.big.', '.small.'))
  assert.ok(kept.every(k => k.options.contentType === 'image/webp' && k.options.addRandomSuffix === false && k.options.access === 'public'))
  const size = async b => { const m = await sharp(b.body).metadata(); return [m.width, m.height, m.format] }
  assert.deepEqual(await size(big), [1320, 1650, 'webp'])
  assert.deepEqual(await size(small), [480, 600, 'webp'])
  assert.ok(big.body.length < came.length / 5 && small.body.length < big.body.length / 4)

  // Both go when the dream is deleted
  const gone = []
  const listImpl = async ({ prefix }) => ({ blobs: kept.map(k => ({ pathname: k.path, url: k.path })).filter(b => b.pathname.startsWith(prefix)), hasMore: false })
  assert.equal(await forgetDreamImages('u1', 'd1', { listImpl, delImpl: async urls => { gone.push(...urls) } }), 2)
})
