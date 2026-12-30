import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nightsInARow, monthOfNights, weekdayNames, topSymbols, nightsFinding, nightFacts } from '../src/lib/nights.ts'
import type { Dream } from '../src/types/dream.ts'

// Wednesday 30 December 2026, in the morning
const NOW = new Date(2026, 11, 30, 9, 0)
let made = 0
function dream(daysAgo: number, more: Partial<Dream> = {}): Dream {
  made++
  return {
    id: `n${made}`, createdAt: new Date(2026, 11, 30 - daysAgo, 7, 30).toISOString(), title: `Dream ${made}`, transcript: 'A long table.',
    lucid: false, clarity: 3, recurring: false, tags: [], sleepQuality: 3, visibility: 'private', inStory: false, inFeed: false, ...more,
  }
}

test('nights in a row count up to today, or up to yesterday while this morning is still empty', () => {
  assert.equal(nightsInARow([], NOW), 0)
  assert.equal(nightsInARow([dream(0), dream(1), dream(2), dream(4)], NOW), 3)
  assert.equal(nightsInARow([dream(1), dream(2)], NOW), 2)
  assert.equal(nightsInARow([dream(2), dream(3)], NOW), 0)
  assert.equal(nightsInARow([dream(0), dream(0), dream(1)], NOW), 2)
})

test('a month is whole weeks from Monday, with each night’s dreams in its day', () => {
  const a = dream(0), b = dream(0), c = dream(9), old = dream(40)
  const weeks = monthOfNights([a, b, c, old], 2026, 11, NOW)
  assert.ok(weeks.every(w => w.length === 7))
  // 1 December 2026 is a Tuesday: one empty cell before it
  assert.equal(weeks[0][0].out, true)
  assert.equal(weeks[0][1].date.getDate(), 1)
  const days = weeks.flat().filter(n => !n.out)
  assert.equal(days.length, 31)
  const day = (n: number) => days.find(x => x.date.getDate() === n)!
  assert.deepEqual(day(30).dreams.map(d => d.id).sort(), [a.id, b.id].sort())
  assert.equal(day(30).today, true)
  assert.equal(day(21).dreams[0].id, c.id)
  assert.equal(day(31).ahead, true)
  assert.equal(days.filter(n => n.dreams.length).length, 2)
  // November holds the old one and nothing from December
  assert.equal(monthOfNights([a, b, c, old], 2026, 10, NOW).flat().filter(n => n.dreams.length).length, 1)
})

test('weekday names start on Monday', () => {
  assert.deepEqual(weekdayNames('en-GB'), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  assert.equal(weekdayNames('pl-PL').length, 7)
})

test('top symbols are the words themselves, most often first', () => {
  const top = topSymbols([dream(0, { tags: ['Bear', 'stairs'] }), dream(1, { tags: ['bear', 'key'] }), dream(2, { tags: ['bear', 'stairs', 'stairs'] }), dream(3, { tags: ['lamp'] })], 3)
  assert.deepEqual(top, [{ word: 'bear', n: 3 }, { word: 'stairs', n: 2 }, { word: 'key', n: 1 }])
  assert.deepEqual(topSymbols([dream(0)]), [])
})

test('the finding is one sentence about the nights', () => {
  assert.equal(nightsFinding([], NOW), '')
  assert.equal(nightsFinding([dream(0), dream(1), dream(2), dream(3)], NOW), '4 nights in a row.')
  assert.equal(nightsFinding([dream(0), dream(3), dream(8)], NOW), 'You remembered 3 of the last 14 nights.')
  assert.equal(nightsFinding([dream(5)], NOW), 'One night remembered in the last two weeks.')
  assert.equal(nightsFinding([dream(20)], NOW), 'It has been quiet for 20 nights.')
  // Four Mondays (28, 21, 14, 7 December) and two other days
  assert.equal(nightsFinding([dream(2), dream(9), dream(16), dream(23), dream(5), dream(11)], NOW), 'You remember most on Mondays.')
})

test('facts leave out every number that is nothing', () => {
  assert.deepEqual(nightFacts([], NOW), [])
  assert.deepEqual(nightFacts([dream(5)], NOW), ['1 dream'])
  assert.deepEqual(nightFacts([dream(0, { lucid: true }), dream(1), dream(6)], NOW), ['3 dreams', '2 nights in a row', '1 lucid'])
})

test('private dreams count like any other', () => {
  assert.equal(nightsInARow([dream(0, { visibility: 'private' }), dream(1, { visibility: 'public' })], NOW), 2)
  assert.deepEqual(nightFacts([dream(0, { visibility: 'private' })], NOW), ['1 dream'])
})
