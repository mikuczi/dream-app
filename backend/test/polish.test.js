/** Readings and the chat sound Polish when somebody speaks Polish, and the dream books are only quoted from checked entries. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { POLISH_VOICE, isPolish, spoken } from '../polish.js'
import { buildUserMessage, interpretDream } from '../interpret.js'
import { talkToDream } from '../talk.js'
import { LORE, loreBlock, loreFor } from '../schools/lore.js'

test('Polish is heard, with and without Polish letters', () => {
  for (const s of ['Śniło mi się, że spadam z dachu.', 'snilo mi sie ze jestem w domu i nie moge wyjsc', 'Byłam na dworcu.', 'znowu ta matura, siedzę na sali i nie ma długopisu']) assert.ok(isPolish(s), s)
  for (const s of ['I was in Łódź with Małgorzata and we could not find the train that goes home to my mother and her old house by the lake.', 'Ich war im Wald und habe nie den Weg gefunden.', 'Estaba en la casa de mi abuela.', '', undefined, '123']) assert.ok(!isPolish(s), String(s))
  assert.equal(spoken('S', 'I fell.'), 'S')
  assert.ok(spoken('S', 'I fell.', 'Śniło mi się morze').endsWith(POLISH_VOICE))
})

const caught = () => { const seen = []; return { seen, client: { beta: { messages: { create: async r => { seen.push(r); throw new Error('enough') } } } } } }

test('the reading and the chat get the Polish voice only for Polish', async () => {
  for (const [transcript, polish] of [['Śniło mi się, że spadam z dachu.', true], ['I fell off the roof.', false]]) {
    const read = caught(); await interpretDream({ transcript }, read.client).catch(() => {})
    assert.equal(read.seen[0].system.includes(POLISH_VOICE), polish)
    const talk = caught(); await talkToDream({ dream: { transcript, tags: [], readings: [] }, messages: [], start: true }, talk.client).catch(() => {})
    assert.equal(talk.seen[0].system.includes(POLISH_VOICE), polish)
  }
  const later = caught()
  await talkToDream({ dream: { transcript: 'I fell off the roof.', tags: [], readings: [] }, messages: [{ role: 'me', text: 'Nie wiem, to był mój stary dom.' }] }, later.client).catch(() => {})
  assert.ok(later.seen[0].system.includes(POLISH_VOICE))
})

test('dream books: only checked entries for the pictures in this dream, and only where books are quoted', () => {
  assert.match(buildUserMessage({ transcript: 'Wypadły mi zęby i wpadły do wody.', lens: 'symbolic' }), /<lore>[\s\S]*teeth:[\s\S]*water, a river:[\s\S]*<\/lore>\n\n<dream>/)
  assert.match(buildUserMessage({ transcript: 'My teeth fell out.' }), /<lore>/)
  assert.doesNotMatch(buildUserMessage({ transcript: 'My teeth fell out.', lens: 'jungian' }), /<lore>/)
  assert.equal(loreBlock('zzz qqq'), '')
  assert.deepEqual(loreFor('I fell asleep and then a dog barked.').map(e => e.picture), ['a dog'])
  for (const e of LORE) assert.ok(e.picture && e.words.length && e.says.length && e.says.every(([from, what]) => from && what), e.picture)
})
