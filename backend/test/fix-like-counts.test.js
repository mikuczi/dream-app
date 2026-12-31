import test from 'node:test'
import assert from 'node:assert/strict'
import { FakeFirestore } from '../admin/fakes.js'
import { fixLikeCounts } from '../scripts/fix-like-counts.js'

test('like numbers are counted again from the likes, and only when asked to write', async () => {
  const db = new FakeFirestore()
  await db.doc('feed/a').set({ title: 'A', likeCount: 7, commentCount: 1 })
  await db.doc('feed/a/likes/bo').set({ createdAt: 'x' })
  await db.doc('feed/a/likes/cy').set({ createdAt: 'x' })
  await db.doc('feed/a/comments/c1').set({ text: 'x' })
  await db.doc('feed/b').set({ title: 'B' })

  const wrong = [{ id: 'a', likes: [7, 2], comments: [1, 1] }]
  assert.deepEqual(await fixLikeCounts({ db }), { posts: 2, wrong })
  assert.equal(db.peek('feed/a').likeCount, 7)
  assert.deepEqual(await fixLikeCounts({ db }, true), { posts: 2, wrong })
  assert.deepEqual(db.peek('feed/a'), { title: 'A', likeCount: 2, commentCount: 1 })
  assert.deepEqual(await fixLikeCounts({ db }, true), { posts: 2, wrong: [] })
})
