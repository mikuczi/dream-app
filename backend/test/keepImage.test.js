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
