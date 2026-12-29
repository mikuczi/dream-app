import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addRecent, findableKeys, fold, personLine, publicCard, rankPeople, removeRecent, RECENT_MAX, searchKey, similarPeople, suggestedPeople, suggestionLine, topThemes } from '../src/lib/people.ts'
import type { Dream } from '../src/types/dream'

const dream = (id: string, transcript: string, visibility: Dream['visibility'], tags: string[] = []) =>
  ({ id, title: '', transcript, tags, visibility, createdAt: '2026-12-01', mood: 'strange' }) as unknown as Dream

test('names fold: no accents, lowercase', () => {
  assert.equal(fold('  Łucja ŻAK '), 'lucja zak')
})

test('findable keys: word beginnings of the name and username only', () => {
  const keys = findableKeys('Marta Kowalska', 'marta_k')
  for (const k of ['m', 'ma', 'marta', 'k', 'kow', 'kowalska', 'marta_k', 'martakowalska']) assert.ok(keys.includes(k), k)
  assert.ok(!keys.some(k => k.includes('@')))
  assert.ok(findableKeys('A'.repeat(200), 'b'.repeat(20)).length <= 120)
  assert.equal(searchKey('@Marta K'), 'marta')
  assert.equal(searchKey('   '), '')
})

test('ranking: username and name starts first, every typed word must match', () => {
  const people = [
    { uid: '1', name: 'Manu Libongo', username: 'manulibongo' },
    { uid: '2', name: 'Marta Kowalska', username: 'marta_k' },
    { uid: '3', name: 'Jan Mazur', username: 'janek' },
    { uid: '4', name: 'Łucja Żak', username: 'lucja' },
  ]
  const ids = (t: string) => rankPeople(people, t).map(p => p.uid)
  assert.deepEqual(ids('ma'), ['1', '2', '3'])
  assert.deepEqual(ids('marta kow'), ['2'])
  assert.deepEqual(ids('zak'), ['4'])
  assert.deepEqual(ids('@manu'), ['1'])
  assert.deepEqual(ids('xyz'), [])
  assert.deepEqual(ids(''), [])
})

test('public card: only dreams shared with everyone, never private or circle ones, no email or birthday', () => {
  const card = publicCard({ name: 'Ada Nowak', username: 'ada', photoURL: 'data:image/png;base64,xx' }, [
    dream('a', 'I was flying over the sea and the water was warm', 'public'),
    dream('b', 'I was chased through a forest at night', 'private'),
    dream('c', 'A fire in my old house', 'circle'),
  ])
  assert.equal(card.dreams, 1)
  assert.ok(card.themes.includes('water') || card.themes.includes('flying'))
  assert.ok(!card.themes.includes('chased') && !card.themes.includes('fire'))
  assert.equal(card.photoURL, null) // a photo kept inside the app never goes on the card
  assert.deepEqual(Object.keys(card).sort(), ['dreams', 'findable', 'name', 'photoURL', 'themes', 'username'])
})

test('personal pictures never count (someone who died, family, an ex)', () => {
  const ids = topThemes([dream('a', 'My grandmother who died came back and we swam in the sea', 'public')])
  assert.ok(!ids.includes('gone'))
})

test('the short line under a name', () => {
  assert.equal(personLine({ dreams: 0 }), 'No shared dreams yet')
  assert.equal(personLine({ dreams: 1, themes: [] }), '1 dream')
  assert.equal(personLine({ dreams: 12, themes: ['water', 'flying', 'house'] }), '12 dreams · water, flying')
})

test('people who dream like you: two pictures in common beat one, nobody without shared dreams', () => {
  const people = [
    { uid: 'a', name: 'A', username: 'a', dreams: 3, themes: ['water', 'house'] },
    { uid: 'b', name: 'B', username: 'b', dreams: 5, themes: ['water'] },
    { uid: 'c', name: 'C', username: 'c', dreams: 0, themes: ['water', 'house'] },
    { uid: 'd', name: 'D', username: 'd', dreams: 2, themes: ['teeth'] },
    { uid: 'me', name: 'Me', username: 'me', dreams: 2, themes: ['water', 'house'] },
  ]
  const ids = similarPeople(['water', 'house', 'flying'], people, new Set(['me'])).map(p => p.uid)
  assert.deepEqual(ids, ['a'])
  // Only one in common anywhere: then one is enough
  assert.deepEqual(similarPeople(['water'], people, new Set(['me'])).map(p => p.uid), ['b', 'a'])
  assert.deepEqual(similarPeople([], people, new Set()), [])
})

test('recent searches: newest first, once each, capped', () => {
  let list = addRecent([], { uid: '1', name: 'A', username: 'a' })
  list = addRecent(list, { uid: '2', name: 'B', username: 'b' })
  list = addRecent(list, { uid: '1', name: 'A', username: 'a' })
  assert.deepEqual(list.map(r => r.uid), ['1', '2'])
  assert.deepEqual(removeRecent(list, '1').map(r => r.uid), ['2'])
  for (let i = 0; i < 30; i++) list = addRecent(list, { uid: `x${i}`, name: 'X', username: 'x' })
  assert.equal(list.length, RECENT_MAX)
})

test('suggested for you: shows people before anything is typed, dreamers like me first, never me or the skipped', () => {
  const people = [
    { uid: 'a', name: 'Ala', username: 'a', dreams: 3, themes: ['water', 'house'] },
    { uid: 'b', name: 'Bo', username: 'b', dreams: 5, themes: ['teeth'] },
    { uid: 'c', name: 'Cy', username: 'c', dreams: 0, themes: [], photoURL: 'x.jpg' },
    { uid: 'd', name: 'Di', username: 'd', dreams: 0, themes: [] },
    { uid: 'me', name: 'Me', username: 'me', dreams: 2, themes: ['water', 'house'] },
    { uid: 'blocked', name: 'X', username: 'x', dreams: 9, themes: ['water', 'house'] },
  ]
  const skip = new Set(['me', 'blocked'])
  assert.deepEqual(suggestedPeople(['water', 'house'], people, skip).map(p => p.uid), ['a', 'b', 'c', 'd'])
  // No dreams of my own yet: still a full list, most shared first, then with a photo
  assert.deepEqual(suggestedPeople([], people, skip).map(p => p.uid), ['b', 'a', 'c', 'd'])
  assert.equal(suggestedPeople([], people, skip, 2).length, 2)
  const [a, , , d] = suggestedPeople(['water', 'house'], people, skip)
  assert.match(suggestionLine(a), /^Also dreams of/)
  assert.equal(suggestionLine(d), 'New on Speak with Dreams')
})
