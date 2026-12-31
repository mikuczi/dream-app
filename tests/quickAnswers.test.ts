import test from 'node:test'
import assert from 'node:assert/strict'
import { quickAnswers } from '../src/lib/quickAnswers.ts'

const YES = ['Tak', 'Nie', 'Nie wiem']
const ask = (text: string, answers?: string[]) => quickAnswers({ text, answers })

test('a yes-or-no question gets yes and no, in its own language', () => {
  assert.deepEqual(ask('Wygląda na to, że sen odsyła cię z powrotem. Czy wśród tych ludzi na dole mogła być ona?'), YES)
  assert.deepEqual(ask('To jest ciekawe. A czy znasz to miejsce?'), YES)
  assert.deepEqual(ask('The firstborn always gets handed the keys. Did you ever live in that house?'), ['Yes', 'No', 'Not sure'])
  assert.deepEqual(ask('Das ist deine alte Schule. Hast du sie lange nicht gesehen?'), ['Ja', 'Nein', 'Weiß nicht'])
})

test('an open question or a choice does not', () => {
  assert.deepEqual(ask('Bo to jeszcze nie twój czas. Czyja śmierć była tydzień wcześniej: twoja we śnie czy kogoś bliskiego?'), [])
  assert.deepEqual(ask('Czym pachniało to miejsce, które się pojawiło?'), [])
  assert.deepEqual(ask('Czy to było rano, czy wieczorem, jak się obudziło niebo?'), [])
  assert.deepEqual(ask('Was it your house or the one in the dream?'), [])
  assert.deepEqual(ask('Who was that person to you?'), [])
  assert.deepEqual(ask('Czy to ona? Powiedz mi, jak się nazywa.'), []) // the question isn't the last thing said
  assert.deepEqual(ask(''), [])
})

test('answers from the reader come first', () => {
  assert.deepEqual(ask('Czyja to była śmierć: twoja czy kogoś bliskiego?', ['Moja', 'Kogoś bliskiego']), ['Moja', 'Kogoś bliskiego'])
})
