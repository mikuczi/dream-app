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
  me: 'miki', following: new Set<string>(), blocked: new Set<string>(), now, ...over,
})

test('a follower sees the stories somebody shares with everyone', () => {
  assert.equal(canSeeStory(story({}), opts({ following: new Set(['sheep']) })), true)
})

test('a circle story is for that circle and for followers, not for strangers', () => {
  assert.equal(canSeeStory(story({ visibility: 'circle', audience: ['miki', 'ola'] }), opts()), true)
  assert.equal(canSeeStory(story({ visibility: 'circle', audience: ['ola'] }), opts({ following: new Set(['sheep']) })), true)
  assert.equal(canSeeStory(story({ visibility: 'circle', audience: ['ola'] }), opts()), false)
  assert.equal(canSeeStory(story({ visibility: 'circle' }), opts({ following: new Set(['somebody else']) })), false)
  assert.equal(canSeeStory(story({ visibility: 'circle', storyExpiresAt: '2026-12-28T18:59:00Z' }), opts({ following: new Set(['sheep']) })), false)
})

test('public stories show to everyone, expired and non-story posts to nobody', () => {
  assert.equal(canSeeStory(story({}), opts()), true)
  assert.equal(canSeeStory(story({ storyExpiresAt: '2026-12-28T18:59:00Z' }), opts()), false)
  assert.equal(canSeeStory(story({ inStory: false }), opts()), false)
})

test('blocked people stay out even when followed', () => {
  assert.equal(canSeeStory(story({}), opts({ following: new Set(['sheep']), blocked: new Set(['sheep']) })), false)
})

test('people you follow come first in the strip', () => {
  const strip = buildStoryStrip([
    story({ id: 'a', authorId: 'stranger', createdAt: '2026-12-28T18:50:00Z' }),
    story({ id: 'b', authorId: 'sheep', createdAt: '2026-12-28T18:10:00Z' }),
  ], opts({ following: new Set(['sheep']) }))
  assert.deepEqual(strip.map(a => a.uid), ['sheep', 'stranger'])
})

test('people without a story show up with the dreams they shared with everyone', () => {
  const strip = buildStoryStrip([story({ id: 'live' })], opts(), [
    story({ id: 'live-old', inStory: false, createdAt: '2026-12-20T18:00:00Z' }),
    story({ id: 'w1', authorId: 'nora', inStory: false, createdAt: '2026-12-26T18:00:00Z' }),
    story({ id: 'w2', authorId: 'nora', inStory: false, createdAt: '2026-12-27T18:00:00Z' }),
  ])
  assert.deepEqual(strip.map(a => [a.uid, a.posts.map(p => p.id)]), [['sheep', ['live']], ['nora', ['w1', 'w2']]])
})

test('a dream shared only with a circle, hidden, my own or from a blocked person never becomes a story', () => {
  const wall = [
    story({ id: '1', authorId: 'a', inStory: false, visibility: 'circle' }),
    story({ id: '2', authorId: 'b', inStory: false, visibility: 'hidden' as FeedPost['visibility'] }),
    story({ id: '3', authorId: 'miki', inStory: false }),
    story({ id: '4', authorId: 'c', inStory: false }),
  ]
  assert.deepEqual(buildStoryStrip([], opts({ blocked: new Set(['c']), following: new Set(['a']), circle: new Set(['a']) }), wall), [])
})

test('order: people I follow, people who follow me, everybody else', () => {
  const strip = buildStoryStrip([story({ id: 'x', authorId: 'stranger' })], opts({ following: new Set(['friend']), followers: new Set(['fan']) }), [
    story({ id: 'y', authorId: 'fan', inStory: false }), story({ id: 'z', authorId: 'friend', inStory: false, createdAt: '2026-12-01T18:00:00Z' }),
  ])
  assert.deepEqual(strip.map(a => a.uid), ['friend', 'fan', 'stranger'])
})

test('at most five shared dreams per person, the newest ones', () => {
  const wall = Array.from({ length: 8 }, (_, i) => story({ id: `d${i}`, authorId: 'nora', inStory: false, createdAt: `2026-12-1${i}T10:00:00Z` }))
  assert.deepEqual(buildStoryStrip([], opts(), wall)[0].posts.map(p => p.id), ['d3', 'd4', 'd5', 'd6', 'd7'])
})
