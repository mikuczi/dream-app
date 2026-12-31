import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildWrapped, cardsFor, longestStreak, personalityOf, posterIsUp } from '../src/lib/wrapped.ts'
import type { Dream } from '../src/types/dream.ts'

const NOW = new Date('2026-12-28T12:00:00')
let n = 0
function dream(over: Partial<Dream> & { createdAt: string }): Dream {
  n++
  return { id: `d${n}`, title: `Dream ${n}`, transcript: 'I was somewhere', lucid: false, clarity: 3, recurring: false,
    tags: [], sleepQuality: 3, visibility: 'private', inStory: false, inFeed: false, ...over }
}

test('no dreams: one card, nothing invented', () => {
  const w = buildWrapped([], NOW)
  assert.equal(w.dreams, 0)
  assert.equal(w.words, 0)
  assert.equal(w.longest, null)
  assert.deepEqual(w.themes, [])
  assert.deepEqual(cardsFor(w), ['intro'])
})

test('one dream: short sequence ending in the summary', () => {
  const w = buildWrapped([dream({ createdAt: '2026-03-02T06:40:00', transcript: 'The water came up to the second floor of the house' })], NOW)
  assert.equal(w.dreams, 1)
  assert.equal(w.nights, 1)
  assert.equal(w.words, 11)
  assert.equal(w.minutes, 1)
  assert.equal(w.busiestMonth, null)
  assert.equal(w.recurring, null)
  const cards = cardsFor(w)
  assert.equal(cards[0], 'intro')
  assert.equal(cards.at(-1), 'summary')
  assert.ok(!cards.includes('type'), 'no personality from one dream')
  assert.ok(!cards.includes('streak'))
})

test('counts this year only, and skips failed or empty dreams', () => {
  const w = buildWrapped([
    dream({ createdAt: '2025-12-30T07:00:00', transcript: 'last year' }),
    dream({ createdAt: '2026-01-05T07:00:00', transcript: 'one two three' }),
    dream({ createdAt: '2026-01-06T07:00:00', transcript: '', status: 'transcribing' }),
    dream({ createdAt: '2026-01-07T07:00:00', transcript: 'broken', status: 'failed' }),
  ], NOW)
  assert.equal(w.year, 2026)
  assert.equal(w.dreams, 1)
  assert.equal(w.words, 3)
})

test('an empty year falls back to all dreams', () => {
  const w = buildWrapped([dream({ createdAt: '2025-05-01T07:00:00' })], NOW)
  assert.equal(w.year, null)
  assert.equal(w.dreams, 1)
})

test('themes, recurring, moods, people and places come from the dreams', () => {
  const ds = [
    dream({ createdAt: '2026-02-01T07:00:00', transcript: 'I was swimming in a lake, my mother waved', mood: 'peaceful', tags: ['Mother', 'Lake'] }),
    dream({ createdAt: '2026-02-02T07:00:00', transcript: 'The sea was inside the kitchen', mood: 'strange', tags: ['Kitchen', 'Sea'] }),
    dream({ createdAt: '2026-02-03T07:00:00', transcript: 'A flood again, and a dog on the roof', mood: 'anxious', tags: ['Dog', 'Rooftop', 'Mother'] }),
    dream({ createdAt: '2026-05-10T07:00:00', transcript: 'I could fly over the city', mood: 'joyful', lucid: true, recurring: true }),
  ]
  const w = buildWrapped(ds, NOW)
  assert.equal(w.themes[0].item.id, 'water')
  assert.equal(w.themes[0].count, 3)
  assert.deepEqual(w.recurring && { id: w.recurring.theme?.id, n: w.recurring.dreams }, { id: 'water', n: 3 })
  assert.equal(w.withMood, 4)
  assert.equal(w.people[0].item, 'Mother')
  assert.equal(w.people[0].count, 2)
  assert.ok(w.places.some(p => p.item === 'Lake'))
  assert.equal(w.bestStreak, 3)
  assert.equal(w.lucid, 1)
  assert.deepEqual(w.busiestMonth, { month: 'February', dreams: 3 })
  assert.equal(w.personality.id, 'water')
  assert.equal(w.clearest, null, 'every dream on the default clarity: no clearest-dream claim')
  assert.deepEqual(cardsFor(w), ['intro', 'count', 'words', 'themes', 'cast', 'moods', 'again', 'streak', 'type', 'summary'])
})

test('personal themes never make it onto a wrapped card', () => {
  const w = buildWrapped([
    dream({ createdAt: '2026-04-01T07:00:00', transcript: 'My grandmother who died was in the garden' }),
    dream({ createdAt: '2026-04-02T07:00:00', transcript: 'My late grandmother again, she passed away last year' }),
  ], NOW)
  assert.ok(!w.themes.some(t => t.item.personal))
})

test('longest streak counts calendar days, not dreams', () => {
  assert.equal(longestStreak([]), 0)
  assert.equal(longestStreak(['2026-01-01T07:00:00', '2026-01-01T23:00:00']), 1)
  assert.equal(longestStreak(['2026-01-01T07:00:00', '2026-01-02T07:00:00', '2026-01-04T07:00:00', '2026-01-05T07:00:00', '2026-01-06T07:00:00']), 3)
  assert.equal(longestStreak(['2026-02-28T07:00:00', '2026-03-01T07:00:00']), 2)
})

test('dream personality: lucid wins when a third were lucid, else the top theme, else by count', () => {
  assert.equal(personalityOf({ dreams: 3, lucid: 1, themes: [] }).id, 'lucid')
  assert.equal(personalityOf({ dreams: 2, lucid: 0, themes: [] }).id, 'keeper')
  assert.equal(personalityOf({ dreams: 12, lucid: 0, themes: [] }).id, 'teller')
})

test('own pictures: from real dreams only, never a personal one, and a card once there are two', () => {
  const w = buildWrapped([
    dream({ createdAt: '2026-02-03T07:00:00', transcript: 'A flood again in the street', imageUrl: 'b.jpg' }),
    dream({ createdAt: '2026-02-01T07:00:00', transcript: 'I was swimming in a lake', imageUrl: 'a.jpg' }),
    dream({ createdAt: '2026-04-01T07:00:00', transcript: 'My grandmother who died was in the water', imageUrl: 'private.jpg' }),
    dream({ createdAt: '2026-04-02T07:00:00', transcript: 'The sea', thumbnailUrl: 'stock.jpg' }),
  ], NOW)
  assert.deepEqual(w.pictures.map(p => p.url), ['a.jpg', 'b.jpg'])
  assert.equal(w.themes[0].item.id, 'water')
  assert.equal(w.themes[0].picture, 'b.jpg')
  assert.ok(cardsFor(w).includes('pictures'))
})

test('the lines always hold the longest dream, in the order they were told', () => {
  const ds = Array.from({ length: 20 }, (_, i) => dream({ createdAt: `2026-03-${String(i + 1).padStart(2, '0')}T07:00:00`, transcript: i === 2 ? 'a very long dream about a train' : 'short one' }))
  const w = buildWrapped(ds, NOW)
  assert.equal(w.lines.length, 11)
  assert.deepEqual(w.lines.map(l => l.longest).indexOf(true), 0)
  assert.equal(w.lines.filter(l => l.longest).length, 1)
})

test('January still looks back on the year that ended; February starts the new one', () => {
  const dreams = [dream({ createdAt: '2026-11-02T07:00:00' }), dream({ createdAt: '2026-12-31T07:00:00' }), dream({ createdAt: '2027-01-01T07:00:00' })]
  assert.equal(buildWrapped(dreams, new Date('2027-01-01T08:00:00')).year, 2026)
  assert.equal(buildWrapped(dreams, new Date('2027-01-01T08:00:00')).dreams, 2)
  assert.equal(buildWrapped(dreams, new Date('2027-02-01T08:00:00')).year, 2027)
  assert.equal(buildWrapped(dreams.slice(2), new Date('2027-01-05T08:00:00')).year, 2027, 'somebody who started in January')
})

test('the poster: December and January, until it is closed, then again for the next year', () => {
  const w = { year: 2026, dreams: 4 }
  assert.ok(posterIsUp(w, null, NOW))
  assert.ok(posterIsUp(w, null, new Date('2027-01-20T12:00:00')))
  assert.ok(!posterIsUp(w, '2026', NOW))
  assert.ok(posterIsUp({ year: 2027, dreams: 4 }, '2026', new Date('2027-12-02T12:00:00')))
  assert.ok(!posterIsUp(w, null, new Date('2026-06-02T12:00:00')))
  assert.ok(!posterIsUp({ year: null, dreams: 0 }, null, NOW))
})
