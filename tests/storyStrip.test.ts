import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildStoryStrip, canSeeStory } from '../src/lib/storyStrip.ts'
import type { FeedPost } from '../src/types/dream'

const now = Date.parse('2026-12-28T19:00:00Z')
const story = (over: Partial<FeedPost>): FeedPost => ({
  id: 'p1', authorId: 'sheep', authorName: 'Sheep', dreamId: 'p1', title: 'Sheep', transcript: '', mood: 'calm', tags: [],
  visibility: 'public', inStory: true, createdAt: '2026-12-28T18:00:00Z', storyExpiresAt: '2026-12-29T18:00:00Z',
  ...over,
} as FeedPost)
const opts = (over: Partial<Parameters<typeof canSeeStory>[1]> = {}) => ({
  me: 'miki', following: new Set<string>(), circle: new Set<string>(), blocked: new Set<string>(), now, ...over,
})

test('a follower sees a circle story of the person they follow', () => {
  assert.equal(canSeeStory(story({ visibility: 'circle' }), opts({ following: new Set(['sheep']) })), true)
})

test('a circle story stays hidden from someone who neither follows nor has them in the circle', () => {
  assert.equal(canSeeStory(story({ visibility: 'circle' }), opts()), false)
})

test('public stories show to everyone, expired and non-story posts to nobody', () => {
  assert.equal(canSeeStory(story({}), opts()), true)
  assert.equal(canSeeStory(story({ storyExpiresAt: '2026-12-28T18:59:00Z' }), opts()), false)
  assert.equal(canSeeStory(story({ inStory: false }), opts()), false)
})

test('blocked people stay out even when followed', () => {
  assert.equal(canSeeStory(story({ visibility: 'circle' }), opts({ following: new Set(['sheep']), blocked: new Set(['sheep']) })), false)
})

test('people you follow come first in the strip', () => {
  const strip = buildStoryStrip([
    story({ id: 'a', authorId: 'stranger', createdAt: '2026-12-28T18:50:00Z' }),
    story({ id: 'b', authorId: 'sheep', visibility: 'circle', createdAt: '2026-12-28T18:10:00Z' }),
  ], opts({ following: new Set(['sheep']) }))
  assert.deepEqual(strip.map(a => a.uid), ['sheep', 'stranger'])
})
