import test from 'node:test'
import assert from 'node:assert/strict'
import { newDream, titleFromReading, generateTitle, tidyTitle, betterQuickTitle, needsTitle } from '../src/lib/newDream.ts'

const GTA = 'Śniło mi się że grałem w GTA ale zamiast samochodu były samoloty i latałem nad Warszawą'

test('a new dream starts with a first guess, and its reading names it', () => {
  const dream = newDream('A test. I walked through a garden and a door of light stood open.')
  assert.equal(dream.title, 'A test')
  assert.equal(dream.quickTitle, true)
  assert.deepEqual(titleFromReading(dream, ' The Open Door '), { title: 'The Open Door', quickTitle: false })
})

test('the first guess skips "I dreamt that", keeps the first thing that happened, in sentence case', () => {
  assert.equal(generateTitle(GTA), 'Grałem w GTA')
  assert.equal(generateTitle('Dzisiaj w nocy śniło mi się, że żyłem na dnie oceanu'), 'Żyłem na dnie oceanu')
  assert.equal(generateTitle('Miałam dziwny sen, w którym moja babcia piekła chleb'), 'Moja babcia piekła chleb')
  assert.equal(generateTitle('So last night I had a weird dream about my teeth falling out'), 'My teeth falling out')
  assert.equal(generateTitle('I dreamt that I was flying over London with my old dog and then fell'), 'I was flying over London')
  assert.equal(generateTitle(''), 'Untitled dream')
})

test('a Polish title from the reader is not Every Word Capitalised, names keep their capital', () => {
  assert.equal(tidyTitle('Samolotem Nad Warszawą', GTA), 'Samolotem nad Warszawą')
  assert.equal(tidyTitle('Gra W GTA Na Niebie', GTA), 'Gra w GTA na niebie')
  assert.equal(tidyTitle('"Śniło mi się: Samoloty nad Warszawą"', GTA), 'Samoloty nad Warszawą')
  assert.equal(tidyTitle('The Open Door', 'I walked through a garden'), 'The Open Door')
  assert.deepEqual(titleFromReading({ quickTitle: true, transcript: GTA }, 'Samolotem Nad Warszawą'), { title: 'Samolotem nad Warszawą', quickTitle: false })
})

test('old first guesses get the new one, titles somebody typed or a reader wrote stay', () => {
  assert.equal(betterQuickTitle({ title: 'Śniło Grałem Zamiast Samochodu', quickTitle: true, transcript: GTA }), 'Grałem w GTA')
  assert.equal(betterQuickTitle({ title: 'Rising Above', quickTitle: true, transcript: 'I was flying over the city' }), 'I was flying over the city')
  assert.equal(betterQuickTitle({ title: 'Śniło Grałem Zamiast Samochodu', quickTitle: false, transcript: GTA }), null)
  assert.equal(betterQuickTitle({ title: 'Samolotem nad Warszawą', quickTitle: true, transcript: GTA }), null)
  assert.equal(betterQuickTitle({ title: 'Śniło Grałem Zamiast Samochodu', transcript: GTA }), null)
})

test('a title somebody chose stays, and so does an older dream\'s', () => {
  assert.equal(titleFromReading({ quickTitle: false }, 'The Open Door'), null) // typed, or named by an earlier reading
  assert.equal(titleFromReading({}, 'The Open Door'), null) // saved before readings named dreams
})

test('a reading without a title changes nothing', () => {
  assert.equal(titleFromReading({ quickTitle: true }, '  '), null)
})

test('a dream still called by its opening words asks for a title, a chosen one never does', () => {
  const dream = newDream(GTA)
  assert.ok(needsTitle(dream))
  assert.ok(needsTitle({ ...dream, quickTitle: undefined }), 'older dreams, saved before guesses were marked')
  assert.ok(!needsTitle({ ...dream, title: 'Samoloty nad Warszawą', quickTitle: false }))
  assert.ok(!needsTitle({ ...dream, title: 'Mój tytuł', quickTitle: undefined }), 'somebody typed it')
  assert.ok(!needsTitle(newDream('Morze i niebo')), 'nothing to name in three words')
})
