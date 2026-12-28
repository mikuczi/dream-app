import test from 'node:test'
import assert from 'node:assert/strict'
import { keepDreamImage } from '../keepImage.js'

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
