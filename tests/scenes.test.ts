import test from 'node:test'
import assert from 'node:assert/strict'
import { pictureCount, scenes } from '../src/lib/scenes.ts'

test('more than three minutes of telling gets more than one picture, never more than three', () => {
  assert.deepEqual([undefined, 0, 44, 180, 181, 360, 361, 400, 3600].map(pictureCount), [1, 1, 1, 1, 2, 2, 3, 3, 3])
})

const long = Array.from({ length: 30 }, (_, i) => `To jest zdanie numer ${i + 1} mojego snu.`).join(' ')

test('every part is whole sentences, in order, and nothing is lost', () => {
  for (const n of [2, 3]) {
    const parts = scenes(long, n)
    assert.equal(parts.length, n)
    assert.equal(parts.join(' '), long)
    for (const p of parts) { assert.ok(p.endsWith('.')); assert.ok(p.startsWith('To ')); assert.ok(p.length > long.length / n / 2) }
  }
})

test('speech without full stops is cut between words', () => {
  const words = Array.from({ length: 200 }, (_, i) => `słowo${i}`).join(' ')
  const parts = scenes(words, 3)
  assert.equal(parts.length, 3)
  assert.equal(parts.join(' '), words)
})

test('a few words over a long silence stay one picture', () => {
  assert.deepEqual(scenes('Byłam w lesie.', 3), ['Byłam w lesie.'])
})

test('the server cuts a shared dream the same way as the app', async () => {
  const server = await import('../backend/postPictures.js' as string) as { scenes: typeof scenes }
  const long = 'I stood in a kitchen that was full of water up to my knees and it was warm. Then my grandmother opened the door and the water ran down the stairs! At the end I was outside and the whole house was floating away over the fields.'
  for (const text of [long, long.replace(/[.!]/g, ''), 'Short.', `${long} ${long}`]) {
    for (const n of [1, 2, 3]) assert.deepEqual(server.scenes(text, n), scenes(text, n))
  }
})
