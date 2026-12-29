import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toSaved, newestFirst, savedCount } from '../src/lib/savedPosts.ts'

test('a saved post keeps the picture URL and leaves data: URLs out', () => {
  const s = toSaved({
    id: 'p1', userId: 'u1', title: 'The red door', text: 'I opened a door', mood: 'strange',
    authorName: 'Alicja', authorPhoto: 'data:image/png;base64,xx',
    visual: 'center / cover no-repeat url("https://img.example/a.jpg"), radial-gradient(#000, #111)',
  }, '2026-12-29T04:00:00Z')
  assert.deepEqual(s, {
    id: 'p1', authorId: 'u1', authorName: 'Alicja', title: 'The red door', text: 'I opened a door',
    mood: 'strange', imageUrl: 'https://img.example/a.jpg', savedAt: '2026-12-29T04:00:00Z',
  })
})

test('a post with no picture, no name and a long text', () => {
  const s = toSaved({ id: 'p2', userId: 'u2', title: '', text: 'x'.repeat(300), visual: 'radial-gradient(#000, #111)' })
  assert.equal(s.imageUrl, undefined)
  assert.equal(s.authorName, 'Dreamer')
  assert.equal(s.title, 'A dream')
  assert.equal(s.text.length, 221)
  assert.equal('mood' in s, false)
})

test('newest saved first, and the count', () => {
  const a = toSaved({ id: 'a', userId: 'u', title: 'A', text: '' }, '2026-12-28T10:00:00Z')
  const b = toSaved({ id: 'b', userId: 'u', title: 'B', text: '' }, '2026-12-29T10:00:00Z')
  assert.deepEqual(newestFirst([a, b]).map(s => s.id), ['b', 'a'])
  assert.equal(savedCount(1), '1 saved dream')
  assert.equal(savedCount(0), '0 saved dreams')
})
