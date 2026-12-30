import { test } from 'node:test'
import assert from 'node:assert/strict'
import { factsFromWords, statedBirthOrder, confirmLine, sayDate, fillFacts, cleanProfile } from '../src/lib/dreamerProfile.ts'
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

test('a spoken intro, the way people really say it, answers the later questions (English)', () => {
  const f = factsFromWords('So I am 32 I live in Warsaw with my girlfriend I am oldest of my siblings I was born 3rd October 94 at 4 in the morning and I keep dreaming that I am falling', TODAY)
  assert.equal(f.dob, '1994-10-03')
  assert.equal(f.birthOrder, 'eldest')
  assert.equal(f.bornAt, '04:00')
  assert.equal(f.bornWhen, 'morning')
  assert.equal(f.recurring, 'I keep dreaming that I am falling')
  assert.equal(statedBirthOrder('I have two younger brothers.'), 'eldest')
  assert.equal(statedBirthOrder('I have an older sister and a younger brother.'), 'middle')
  assert.equal(statedBirthOrder('I’m the oldest out of three kids.'), 'eldest')
  assert.equal(statedBirthOrder('I’m the second of three.'), 'middle')
  assert.equal(statedBirthOrder('I’m the youngest of four.'), 'youngest')
  assert.equal(statedBirthOrder('I don’t have any siblings.'), 'only')
  assert.equal(factsFromWords('I was born on 3 October 1994 in Gdańsk and moved to London at 21.', TODAY).bornAt, undefined)
  assert.equal(factsFromWords('I was born on 3 October 1994 in Gdańsk.', TODAY).bornPlace, 'Gdańsk')
})

test('a spoken intro in Polish answers the later questions', () => {
  const f = factsFromWords('Mam na imię Kasia, jestem drugim dzieckiem z trójki, urodziłam się w Krakowie 12 marca 1998 roku o 6 rano. Ciągle śni mi się, że spadam.', TODAY)
  assert.equal(f.dob, '1998-03-12')
  assert.equal(f.birthOrder, 'middle')
  assert.equal(f.bornAt, '06:00')
  assert.equal(f.bornWhen, 'morning')
  assert.equal(f.bornPlace, 'Krakowie')
  assert.equal(f.recurring, 'Ciągle śni mi się, że spadam.')
  assert.equal(statedBirthOrder('Z rodzeństwa jestem najstarsza.'), 'eldest')
  assert.equal(statedBirthOrder('mam dwóch młodszych braci'), 'eldest')
  assert.equal(statedBirthOrder('Nie mam rodzeństwa.'), 'only')
  assert.equal(factsFromWords('urodziłem się 3 października 1994 o 23:40', TODAY).bornAt, '23:40')
})

test('someone else’s place in the family is not theirs', () => {
  assert.equal(statedBirthOrder('My sister is the oldest of us and I’m a designer.'), null)
  assert.equal(statedBirthOrder('Moja siostra jest najstarsza z rodzeństwa.'), null)
})

test('what was said fills only open questions, and is kept', () => {
  assert.deepEqual(fillFacts({ birthOrder: 'youngest' }, { birthOrder: 'eldest', bornWhen: 'night', bornAt: '23:40' }), { birthOrder: 'youngest', bornWhen: 'night', bornAt: '23:40' })
  assert.deepEqual(cleanProfile({ bornAt: '23:40', bornPlace: 'Gdańsk' }), { bornAt: '23:40', bornPlace: 'Gdańsk' })
  assert.deepEqual(cleanProfile({ bornAt: '25:00' }), {})
  assert.equal(confirmLine('bornWhen', { bornWhen: 'night', bornAt: '23:40' }), 'You were born at 23:40, at night, right?')
  assert.equal(confirmLine('birthday', { bornPlace: 'Gdańsk' }, '1994-10-03'), 'You were born on 3 October 1994 in Gdańsk, right?')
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
