import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localSplit, splitIntro, introDreamKey } from '../src/lib/introSplit.ts'
import { factsFromWords } from '../src/lib/dreamerProfile.ts'

const TODAY = new Date('2026-12-30T12:00:00Z')

test('English: a dream and facts about them, the dream alone goes to the journal', () => {
  const said = 'I was born on the 3rd of October 1994 and I am the oldest of my siblings. Last night I dreamt that I was swimming in a dark lake and my grandmother was calling me from the shore. I work as a designer in Berlin.'
  const { dreams } = localSplit(said)
  assert.deepEqual(dreams, ['Last night I dreamt that I was swimming in a dark lake and my grandmother was calling me from the shore.'])
  assert.ok(!/born|oldest|designer/i.test(dreams[0]))
  // The facts still fill in the later questions
  const facts = factsFromWords(said, TODAY)
  assert.equal(facts.dob, '1994-10-03')
  assert.equal(facts.birthOrder, 'eldest')
})

test('English: the facts come after the dream in the same sentence', () => {
  const { dreams } = localSplit('So I had a strange dream where my teeth were falling out on a train to Paris, and I am the youngest of three.')
  assert.deepEqual(dreams, ['I had a strange dream where my teeth were falling out on a train to Paris.'])
})

test('English: only facts, no dream is made up', () => {
  for (const said of [
    'I was born at night in Gdańsk, I am the eldest of three and I work in a bakery.',
    'I dream a lot but I never remember them. I am an only child.',
    'I keep dreaming that I am falling. I was born on 21 May 1994.',
    'My dream is to visit Japan one day. I live in Warsaw.',
    'I often have nightmares about water.',
  ]) assert.deepEqual(localSplit(said).dreams, [], said)
})

test('English: only a dream', () => {
  const { dreams } = localSplit('I dreamed that a white horse walked into my kitchen and asked me for the time.')
  assert.deepEqual(dreams, ['I dreamed that a white horse walked into my kitchen and asked me for the time.'])
})

test('Polish: a dream and facts about them, the dream alone goes to the journal', () => {
  const said = 'Urodziłam się 12 marca 1990 w Krakowie i jestem najstarsza z rodzeństwa. Dziś w nocy śniło mi się, że latałam nad Warszawą i nie mogłam wylądować. Pracuję jako nauczycielka.'
  const { dreams } = localSplit(said)
  assert.deepEqual(dreams, ['Dziś w nocy śniło mi się, że latałam nad Warszawą i nie mogłam wylądować.'])
  const facts = factsFromWords(said, TODAY)
  assert.equal(facts.dob, '1990-03-12')
  assert.equal(facts.birthOrder, 'eldest')
})

test('Polish: only facts, no dream is made up', () => {
  for (const said of [
    'Urodziłem się w nocy, jestem jedynakiem i mieszkam w Gdańsku.',
    'Często śni mi się, że spadam. Mam 30 lat.',
    'Ciągle mi się śni ten sam sen o wodzie.',
    'Marzę o podróży do Japonii.',
  ]) assert.deepEqual(localSplit(said).dreams, [], said)
})

test('Polish: only a dream', () => {
  const { dreams } = localSplit('Miałem dziwny sen, w którym mój pies mówił po angielsku i prowadził autobus.')
  assert.deepEqual(dreams, ['Miałem dziwny sen, w którym mój pies mówił po angielsku i prowadził autobus.'])
})

test('two dreams told are two dreams', () => {
  const { dreams } = localSplit('Last night I dreamt that the sea came into my room. And a week ago I had a dream about a red door at the end of a long corridor.')
  assert.equal(dreams.length, 2)
})

test('without the server the careful rules split it, never throwing', async () => {
  const split = await splitIntro('Śniło mi się, że gubię klucze w ogromnym hotelu i nikt mnie nie słyszy. Jestem najmłodsza.', 500)
  assert.equal(split.by, 'rules')
  assert.deepEqual(split.dreams, ['Śniło mi się, że gubię klucze w ogromnym hotelu i nikt mnie nie słyszy.'])
  assert.deepEqual((await splitIntro('   ')).dreams, [])
})

test('the same dream told again has the same key, another dream another one', () => {
  assert.equal(introDreamKey('Śniło mi się, że latam.'), introDreamKey('śniło mi się że latam'))
  assert.notEqual(introDreamKey('I dreamt of a red door.'), introDreamKey('I dreamt of a blue door.'))
})

test('a dream told once is not read as the dreams that keep coming to them', () => {
  assert.equal(factsFromWords('Last night I dreamt that I was swimming in a dark lake and my grandmother was calling me.', TODAY).themes, undefined)
  assert.equal(factsFromWords('Dziś w nocy śniło mi się, że spadałam z dachu do wody.', TODAY).themes, undefined)
  // Said as what they often dream, it still counts
  assert.deepEqual(factsFromWords('I often dream about falling.', TODAY).themes, ['falling'])
})
