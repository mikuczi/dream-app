import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findMatches, closeness, comparable, matchLine } from '../src/lib/matches.ts'
import type { FeedPost } from '../src/types/dream.ts'

const post = (p: Partial<FeedPost> & { id: string; authorId: string; transcript: string }): FeedPost => ({
  authorName: `${p.authorId} Example`, dreamId: p.id, title: 'A dream', tags: [], visibility: 'public', inStory: false, createdAt: '2026-12-27T07:00:00Z', ...p,
})

const MINE = { id: 'd1', title: 'The flooded house', transcript: 'I was in my grandmother’s house and water kept rising up the stairs. I carried plates up.', tags: ['water', 'house', 'stairs'], mood: 'anxious' as const }

const WALL: FeedPost[] = [
  post({ id: 'p1', authorId: 'ada', transcript: 'The kitchen of the house I grew up in was full of water up to my knees.', tags: ['water', 'house', 'stairs'], mood: 'anxious' }),
  post({ id: 'p2', authorId: 'jan', transcript: 'Horses ran through the car park at work.', tags: ['horses'] }),
  post({ id: 'p3', authorId: 'ines', transcript: 'A flood in an old house, I swam to the attic.', visibility: 'circle' }),
  post({ id: 'p4', authorId: 'me', transcript: 'Water in my house again.' }),
  post({ id: 'p5', authorId: 'blocked', transcript: 'Water filled the house and the stairs.' }),
  post({ id: 'p6', authorId: 'quiet', transcript: 'Water filled the house and the stairs.', noMatch: true }),
  post({ id: 'p7', authorId: 'tomek', transcript: 'The sea came into an old house and I swam room to room.', tags: ['sea', 'house'] }),
  post({ id: 'p8', authorId: 'ada', transcript: 'Water again, in a house.', createdAt: '2026-12-20T07:00:00Z' }),
  post({ id: 'p9', authorId: 'hid', transcript: 'Water filled the house and the stairs.', visibility: 'hidden' as FeedPost['visibility'] }),
]

test('only other people’s public dreams that let themselves be matched, never blocked people', () => {
  const found = findMatches(MINE, WALL, { me: 'me', blocked: new Set(['blocked']) })
  const who = found.map(m => m.post.authorId)
  assert.deepEqual(who.sort(), ['ada', 'tomek'])
  for (const left of ['jan', 'ines', 'me', 'blocked', 'quiet', 'hid']) assert.ok(!who.includes(left), left)
})

test('one card per person: their closest dream', () => {
  const found = findMatches(MINE, WALL, { me: 'me', blocked: new Set() })
  const ada = found.filter(m => m.post.authorId === 'ada')
  assert.equal(ada.length, 1)
  assert.equal(ada[0].post.id, 'p1')
  assert.equal(found[0].post.id, 'p1') // closest first
})

test('the reason names what you both dreamt', () => {
  const [m] = findMatches(MINE, WALL, { me: 'me', blocked: new Set() })
  assert.deepEqual(m.shared, ['water', 'house'])
  assert.deepEqual(m.sharedTags, ['stairs'])
  assert.equal(matchLine(m), 'ada dreamt of water, a house and stairs too.')
})

test('one word in common is a coincidence, not a match', () => {
  assert.equal(closeness({ text: 'I was late for the bus', tags: [] }, post({ id: 'x', authorId: 'y', transcript: 'A bus full of horses.' })), null)
})

test('personal pictures never make a match', () => {
  assert.deepEqual(comparable('my grandfather who passed away was naked in the room', []), [])
  assert.equal(closeness({ text: 'my mother who passed away', tags: [] }, post({ id: 'x', authorId: 'y', transcript: 'my father who passed away' })), null)
})
