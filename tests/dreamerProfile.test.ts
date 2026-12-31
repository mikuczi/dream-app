import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  signOf, parseBirthday, parseBornWhen, parseBirthOrder, parseThemes, localFollowUp,
  portraitLights, portraitDone, portraitReading, forReading, cleanProfile, remarkAfter, ORACLE_STEPS, addNotes, MAX_NOTES,
} from '../src/lib/dreamerProfile.ts'

const TODAY = new Date('2026-12-29T12:00:00Z')

test('sun signs, including the edges and capricorn across the new year', () => {
  assert.equal(signOf('1994-05-21'), 'gemini')
  assert.equal(signOf('1994-05-20'), 'taurus')
  assert.equal(signOf('1994-06-20'), 'gemini')
  assert.equal(signOf('1990-12-25'), 'capricorn')
  assert.equal(signOf('1990-01-05'), 'capricorn')
  assert.equal(signOf('1990-01-20'), 'aquarius')
  assert.equal(signOf('1990-03-10'), 'pisces')
  assert.equal(signOf('1990-03-21'), 'aries')
  assert.equal(signOf(''), null)
  assert.equal(signOf('21 May'), null)
})

test('a birthday from speech, in English, Polish and as numbers', () => {
  assert.equal(parseBirthday('21 May 1994', TODAY), '1994-05-21')
  assert.equal(parseBirthday('I was born on May 21st, 1994', TODAY), '1994-05-21')
  assert.equal(parseBirthday('the 3rd of January 2001', TODAY), '2001-01-03')
  assert.equal(parseBirthday('21 maja 1994', TODAY), '1994-05-21')
  assert.equal(parseBirthday('21.05.1994', TODAY), '1994-05-21')
  assert.equal(parseBirthday('05/21/1994', TODAY), '1994-05-21')
  assert.equal(parseBirthday('1994-05-21', TODAY), '1994-05-21')
  assert.equal(parseBirthday('21.05.94', TODAY), '1994-05-21')
})

test('a spoken birthday in English: ordinals and years said as words', () => {
  const said: [string, string][] = [
    ['twelfth of March 1990', '1990-03-12'],
    ['the twelfth of March nineteen ninety', '1990-03-12'],
    ['March twelfth nineteen ninety', '1990-03-12'],
    ['March twelve nineteen ninety', '1990-03-12'],
    ['12th of March 90', '1990-03-12'],
    ['the twenty first of May nineteen ninety four', '1994-05-21'],
    ['second of June two thousand and one', '2001-06-02'],
    ['I may have been born on 12 March 1990', '1990-03-12'],
    ['March 12, 1990.', '1990-03-12'],
  ]
  for (const [s, iso] of said) assert.equal(parseBirthday(s, TODAY), iso, s)
})

test('a spoken birthday in Polish: every month form, ordinals and years as words', () => {
  const said: [string, string][] = [
    ['12 marca 1990', '1990-03-12'],
    ['12 marca 1990 roku', '1990-03-12'],
    ['12-go marca 1990', '1990-03-12'],
    ['12 marzec 1990', '1990-03-12'],
    ['dwunasty marca dziewięćdziesiątego', '1990-03-12'],
    ['dwunastego marca tysiąc dziewięćset dziewięćdziesiątego roku', '1990-03-12'],
    ['dwudziestego pierwszego maja tysiąc dziewięćset dziewięćdziesiątego czwartego', '1994-05-21'],
    ['trzydziestego pierwszego grudnia dwa tysiące piątego', '2005-12-31'],
    ['pierwszego stycznia dwutysięcznego', '2000-01-01'],
    ['urodziłem się w piątek 12 marca 1990', '1990-03-12'],
    ['15 października 1988', '1988-10-15'],
    ['3 września 2001', '2001-09-03'],
    ['dwunasty trzeci tysiąc dziewięćset dziewięćdziesiąt', '1990-03-12'],
    ['12 3 1990', '1990-03-12'],
  ]
  for (const [s, iso] of said) assert.equal(parseBirthday(s, TODAY), iso, s)
})

test('no birthday when it is impossible, in the future, or missing a part', () => {
  assert.equal(parseBirthday('12 marca', TODAY), null)
  assert.equal(parseBirthday('I was born in 1990 and have two sisters', TODAY), null)
  assert.equal(parseBirthday('trzydziestego pierwszego lutego 1990', TODAY), null)
  assert.equal(parseBirthday('31 February 1994', TODAY), null)
  assert.equal(parseBirthday('1 January 2030', TODAY), null)
  assert.equal(parseBirthday('sometime in May', TODAY), null)
  assert.equal(parseBirthday('', TODAY), null)
})

test('morning or night, from words and from a clock time', () => {
  assert.equal(parseBornWhen('in the morning'), 'morning')
  assert.equal(parseBornWhen('rano'), 'morning')
  assert.equal(parseBornWhen('late at night'), 'night')
  assert.equal(parseBornWhen('wieczorem'), 'evening')
  assert.equal(parseBornWhen('at 4 in the morning'), 'night')
  assert.equal(parseBornWhen('7:40 am'), 'morning')
  assert.equal(parseBornWhen('7:40 pm'), 'evening')
  assert.equal(parseBornWhen('15:20'), 'afternoon')
  assert.equal(parseBornWhen('around 11 at night'), 'night')
  assert.equal(parseBornWhen('I don’t know'), 'unknown')
  assert.equal(parseBornWhen('no idea'), 'unknown')
  assert.equal(parseBornWhen('hmm'), null)
})

test('birth order', () => {
  assert.equal(parseBirthOrder('I’m the first'), 'eldest')
  assert.equal(parseBirthOrder('the oldest of three'), 'eldest')
  assert.equal(parseBirthOrder('only child'), 'only')
  assert.equal(parseBirthOrder('jestem jedynakiem'), 'only')
  assert.equal(parseBirthOrder('the middle one'), 'middle')
  assert.equal(parseBirthOrder('second of three'), 'middle')
  assert.equal(parseBirthOrder('second of two'), 'youngest')
  assert.equal(parseBirthOrder('the third child'), 'youngest')
  assert.equal(parseBirthOrder('najmłodszy'), 'youngest')
  assert.equal(parseBirthOrder('pierwszy'), 'eldest')
  assert.equal(parseBirthOrder('why do you ask'), null)
})

test('typical dreams named in an answer', () => {
  assert.deepEqual(parseThemes('I am always being chased and then I fall'), ['chased', 'falling'])
  assert.deepEqual(parseThemes('my teeth crumble, and the sea'), ['teeth', 'water'])
  assert.deepEqual(parseThemes('nothing like that'), [])
})

test('a follow-up that fits what they said', () => {
  assert.match(localFollowUp('I live with my dog in Warsaw'), /animal/)
  assert.match(localFollowUp('I run a small startup'), /Work/)
  assert.match(localFollowUp('mam żonę i dwójkę dzieci'), /person next to you/)
  assert.match(localFollowUp('I like jazz'), /fall asleep/)
})

test('the portrait lights up one answer at a time', () => {
  assert.equal(portraitDone({}), 0)
  const lights = portraitLights({ bornWhen: 'night', birthOrder: 'eldest' }, '1994-05-21')
  assert.deepEqual(lights.filter(l => l.lit).map(l => l.id), ['sign', 'bornWhen', 'birthOrder'])
  assert.equal(lights[0].value, 'Gemini')
  assert.equal(lights[0].glyph, '♊')
  assert.equal(lights[1].glyph, '☾')
  const full = { about: 'Designer in Warsaw', bornWhen: 'night', birthOrder: 'eldest', onMind: 'moving flats', recurring: 'a lift that goes sideways', lens: 'jungian' } as const
  assert.equal(portraitDone(full, '1994-05-21'), 1)
})

test('the reveal reads like a fortune teller and uses every answer', () => {
  const r = portraitReading({ bornWhen: 'night', birthOrder: 'eldest', onMind: 'whether to leave my job', lens: 'freudian' }, '1994-05-21')
  assert.equal(r.headline, 'Gemini, born at night, the firstborn.')
  assert.match(r.lines[0], /two minds/)
  assert.match(r.lines[0], /doubles/)
  assert.match(r.lines.join(' '), /firstborn/)
  assert.match(r.lines.join(' '), /leave my job/)
  assert.match(r.lines.join(' '), /Freud/)
  assert.equal(portraitReading({}).headline, 'Here’s what I see.')
})

test('a reading gets a short copy: the sign, never the birthday', () => {
  const sent = forReading({ about: 'x'.repeat(2000), bornWhen: 'unknown', birthOrder: 'middle', themes: ['flying', 'bogus' as never], more: { q: 'Work?', a: 'Always' } }, '1994-05-21')
  assert.equal(sent?.sign, 'gemini')
  assert.equal(sent?.bornWhen, undefined)
  assert.equal(sent?.birthOrder, 'middle')
  assert.ok((sent?.about ?? '').length <= 600)
  assert.deepEqual(sent?.themes, ['flying'])
  assert.equal(sent?.more, 'Work? Always')
  assert.ok(!JSON.stringify(sent).includes('1994'))
  assert.equal(forReading(undefined), undefined)
  assert.equal(forReading({}), undefined)
})

test('a stored profile keeps only known values', () => {
  const p = cleanProfile({ about: '  hi  ', bornWhen: 'noon', birthOrder: 'eldest', themes: ['water', 'water', 'x'], lens: 'tarot', more: { q: 'q', a: '' }, extra: 1 })
  assert.deepEqual(p, { about: 'hi', birthOrder: 'eldest', themes: ['water'] })
  assert.deepEqual(cleanProfile(null), {})
})

test('the reader answers back: the sign, birth order and dreams in its words', () => {
  assert.match(remarkAfter('birthday', {}, '1994-05-21'), /^Gemini\. Two of you/)
  assert.match(remarkAfter('birthday', {}, ''), /night will tell/)
  assert.match(remarkAfter('birthOrder', { birthOrder: 'eldest' }), /firstborn/)
  assert.match(remarkAfter('bornWhen', { bornWhen: 'night' }), /night chart/)
  assert.match(remarkAfter('themes', { themes: ['teeth', 'water'] }), /^Teeth/)
  assert.match(remarkAfter('lens', { lens: 'neuroscience' }), /sleep science/)
})

test('every question says which school asks it', () => {
  for (const s of ORACLE_STEPS) assert.ok(s.why.length > 30, s.id)
  assert.deepEqual(ORACLE_STEPS.map(s => s.id), ['about', 'more', 'birthday', 'bornWhen', 'birthOrder', 'onMind', 'recurring', 'themes', 'lens'])
})

test('what the dream chat learns goes into the portrait: no repeats, capped, the newest sent to readings', () => {
  const p = addNotes({ birthOrder: 'eldest' }, ['Has a younger brother abroad', 'x', ' Runs a design studio '])
  assert.deepEqual(p.notes, ['Has a younger brother abroad', 'Runs a design studio'])
  assert.equal(p.birthOrder, 'eldest')
  const same = addNotes(p, ['has a younger brother abroad'])
  assert.equal(same, p, 'nothing new: the same profile, so nothing is saved')
  let many = {}
  for (let i = 0; i < MAX_NOTES + 5; i++) many = addNotes(many, [`Fact number ${i}`])
  assert.equal(many.notes.length, MAX_NOTES)
  assert.equal(many.notes.at(-1), `Fact number ${MAX_NOTES + 4}`)
  const sent = forReading(many)
  assert.equal(sent.notes.length, 16)
  assert.equal(sent.notes.at(-1), `Fact number ${MAX_NOTES + 4}`)
  assert.deepEqual(cleanProfile({ notes: ['ok fact', 3, ''] }).notes, ['ok fact'])
})

// ── 31 Dec 2026: answers already given are not asked again ──
import { firstOpenStep, factsFromWords, ORACLE_STEPS as STEPS31 } from '../src/lib/dreamerProfile.ts'
const AT31 = new Date('2026-12-31T12:00:00Z')
test('a birthday said in two sentences, or as a year first in Polish, is heard', () => {
  assert.equal(factsFromWords('I was born on the 12th of March. In 1990.', AT31).dob, '1990-03-12')
  assert.equal(factsFromWords('Jestem z 1990 roku, 12 marca.', AT31).dob, '1990-03-12')
})
test('brothers and sisters older or younger than me give the birth order', () => {
  assert.equal(factsFromWords('I’ve got one sister who is older than me.', AT31).birthOrder, 'youngest')
  assert.equal(factsFromWords('My sister is younger than me', AT31).birthOrder, 'eldest')
  assert.equal(factsFromWords('Mam siostrę, jest starsza ode mnie.', AT31).birthOrder, 'youngest')
})
test('questions already answered are skipped, open ones are asked', () => {
  const at = (id: string) => STEPS31.findIndex(s => s.id === id)
  assert.equal(firstOpenStep(at('birthday'), {}, ''), at('birthday'))
  assert.equal(firstOpenStep(at('birthday'), { birthOrder: 'eldest' }, '1990-03-12'), at('bornWhen'))
  assert.equal(firstOpenStep(at('birthday'), { bornWhen: 'night', birthOrder: 'eldest' }, '1990-03-12'), at('onMind'))
  assert.equal(firstOpenStep(at('lens'), { lens: 'jungian' }, ''), -1)
})
