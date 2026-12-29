import { test } from 'node:test'
import assert from 'node:assert/strict'
import { likedByLine, timeAgo } from '../src/lib/postResponses.ts'

test('liked by: one, two, many', () => {
  assert.equal(likedByLine([]), '')
  assert.equal(likedByLine(['Sofia']), 'Liked by Sofia')
  assert.equal(likedByLine(['you', 'Sofia']), 'Liked by you and Sofia')
  assert.equal(likedByLine(['Sofia', 'Alicja', 'Ana', 'Ola']), 'Liked by Sofia and 3 others')
})

test('comment time', () => {
  const now = Date.parse('2026-12-29T03:00:00Z')
  assert.equal(timeAgo('2026-12-29T02:59:40Z', now), 'Just now')
  assert.equal(timeAgo('2026-12-29T02:45:00Z', now), '15m')
  assert.equal(timeAgo('2026-12-28T23:00:00Z', now), '4h')
  assert.equal(timeAgo('2026-12-26T03:00:00Z', now), '3d')
  assert.equal(timeAgo('2026-11-12T03:00:00Z', now), '12 Nov')
  assert.equal(timeAgo('nonsense', now), '')
})
