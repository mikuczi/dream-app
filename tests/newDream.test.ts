import test from 'node:test'
import assert from 'node:assert/strict'
import { newDream, titleFromReading } from '../src/lib/newDream.ts'

test('a new dream starts with a first guess, and its reading names it', () => {
  const dream = newDream('A test. I walked through a garden and a door of light stood open.')
  assert.equal(dream.title, 'The Exam I Never Took')
  assert.deepEqual(titleFromReading(dream, ' The Open Door '), { title: 'The Open Door', quickTitle: false })
})

test('a title somebody chose stays, and so does an older dream\'s', () => {
  assert.equal(titleFromReading({ quickTitle: false }, 'The Open Door'), null) // typed, or named by an earlier reading
  assert.equal(titleFromReading({}, 'The Open Door'), null) // saved before readings named dreams
})

test('a reading without a title changes nothing', () => {
  assert.equal(titleFromReading({ quickTitle: true }, '  '), null)
})
