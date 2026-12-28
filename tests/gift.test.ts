import test from 'node:test'
import assert from 'node:assert/strict'
import { giftFrom, giftWords, nightsLeft } from '../src/lib/gift.ts'

const NOW = Date.parse('2026-12-29T12:00:00Z'), DAY = 864e5
const at = (days: number) => new Date(NOW + days * DAY).toISOString()
const answer = (gift: object | null, readingsADay: number | null = 5) => ({ tier: 'premium', readingsADay, gift })

test('no news, or an answer that makes no sense, shows nothing', () => {
  for (const a of [null, undefined, {}, answer(null), answer({ id: 1, tier: 'premium' }), answer({ id: 'a', tier: 'premium', until: at(-1) }), answer({ id: 'a', tier: 'premium', until: null }, null)]) {
    assert.equal(giftFrom(a, NOW), null)
  }
})

test('for a month: how many nights, until when, and what they can do', () => {
  const gift = giftFrom(answer({ id: 'a', tier: 'premium', until: at(31) }), NOW)!
  const words = giftWords(gift, [{ createdAt: at(-1) }, { createdAt: at(-90) }], 30, NOW)
  assert.equal(words.time?.headline, 'Open for 31 nights.')
  assert.equal(words.time?.until, 'Until 29 January.')
  assert.deepEqual(words.things.map(t => t.what), ['5 readings a day', 'Patterns from every dream'])
  assert.equal(words.things[1].more, 'All 2 of them, not only the last 30 days.')
})

test('patterns make no promise about older dreams that aren’t there', () => {
  const gift = giftFrom(answer({ id: 'a', tier: 'premium', until: at(7) }), NOW)!
  assert.equal(giftWords(gift, [{ createdAt: at(-1) }], 30, NOW).things[1].more, 'However far back they go, not only the last 30 days.')
})

test('a tester has no limits, and a gift without an end says so', () => {
  const words = giftWords(giftFrom(answer({ id: 'b', tier: 'tester', until: null }, 5), NOW)!, [], 30, NOW)
  assert.equal(words.time, null)
  assert.equal(words.after, 'There’s no end date.')
  assert.equal(words.things.length, 3)
})

test('a year, the last night, and the name of the plan nowhere', () => {
  const words = (days: number) => giftWords({ id: 'c', tier: 'premium', until: at(days), readingsADay: 5 }, [], 30, NOW)
  assert.equal(words(365).time?.headline, 'Open until 29 December 2027.')
  assert.equal(words(0.3).time?.headline, 'Open for one night.')
  assert.equal(nightsLeft(at(6.9), NOW), 7)
  assert.doesNotMatch(JSON.stringify([words(31), words(365)]), /premium|plan\b|€/i)
})
