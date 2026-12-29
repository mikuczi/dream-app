import { test } from 'node:test'
import assert from 'node:assert/strict'
import { factsFromWords, statedBirthOrder, confirmLine, sayDate } from '../src/lib/dreamerProfile.ts'
import { reminderCalendar, firstMorning, reminderLink } from '../api/_lib/reminderCalendar.js'

const TODAY = new Date('2026-12-29T12:00:00Z')

test('facts already said in "tell me about yourself" are picked up', () => {
  const f = factsFromWords('I’m Miki, I design apps in Lisbon. I was born on 21 May 1994, at night. I’m the eldest of three. I often dream about falling.', TODAY)
  assert.equal(f.dob, '1994-05-21')
  assert.equal(f.bornWhen, 'night')
  assert.equal(f.birthOrder, 'eldest')
  assert.deepEqual(f.themes, ['falling'])
})

test('a sibling is not the speaker: "my older brother" says nothing about their own birth order', () => {
  assert.equal(statedBirthOrder('I live with my older brother and our dog.'), null)
  assert.equal(statedBirthOrder('I am an only child.'), 'only')
  assert.equal(statedBirthOrder('Jestem najmłodsza w rodzinie.'), 'youngest')
  assert.deepEqual(factsFromWords('I moved to Berlin on 3 March 2020 and I fly a lot for work.', TODAY), {})
})

test('a known answer is checked, not asked again', () => {
  assert.equal(confirmLine('birthOrder', { birthOrder: 'eldest' }), 'You’re the firstborn, right?')
  assert.equal(confirmLine('bornWhen', { bornWhen: 'night' }), 'You were born at night, right?')
  assert.equal(confirmLine('birthday', {}, '1994-05-21'), 'You were born on 21 May 1994, right?')
  assert.equal(confirmLine('birthOrder', {}), null)
  assert.equal(confirmLine('about', { about: 'x' }), null)
  assert.equal(sayDate('2001-12-03'), '3 December 2001')
})

test('the morning question goes into the calendar at the chosen minute', () => {
  const now = new Date(2026, 11, 29, 9, 0)
  assert.equal(firstMorning('07:30', now), '20261230T073000') // 7:30 has passed today: tomorrow
  assert.equal(firstMorning('10:15', now), '20261229T101500')
  const ics = reminderCalendar('06:45', 'few-days', now)
  assert.match(ics, /DTSTART:20261230T064500\r\n/)
  assert.match(ics, /DTEND:20261230T065000\r\n/)
  assert.match(ics, /RRULE:FREQ=DAILY;INTERVAL=3\r\n/)
  assert.match(ics, /TRIGGER:PT0S/)
  assert.match(reminderCalendar('07:30', 'daily', now), /RRULE:FREQ=DAILY\r\n/)
  assert.match(reminderCalendar('10:58', 'daily', now), /DTEND:20261229T110300/)
  assert.equal(reminderLink('07:30', 'daily'), '/api/reminder?t=07%3A30&f=daily')
})
