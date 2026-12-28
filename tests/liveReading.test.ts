/** A reading shown while it is written: the words arrive in pieces cut anywhere. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addWords, eventReader, type LiveReading } from '../src/lib/liveReading.ts'

const events = [
  { supportNote: 'Please talk to someone.' },
  { framework: 'jungian', more: 'You step into ' }, { framework: 'jungian', more: 'a red boat.\n\nThen' },
  { framework: 'freudian', more: 'The café 🌊' },
]
const sent = events.map(e => `data: ${JSON.stringify(e)}\n\n`).join('')

test('the same words come out, however the text is cut', () => {
  for (const size of [1, 3, 17, sent.length]) {
    const read = eventReader()
    let live: LiveReading | undefined
    for (let i = 0; i < sent.length; i += size) for (const e of read(sent.slice(i, i + size))) live = addWords(live, e)
    assert.deepEqual(live, {
      supportNote: 'Please talk to someone.',
      lenses: { jungian: 'You step into a red boat.\n\nThen', freudian: 'The café 🌊' },
    }, `pieces of ${size}`)
  }
})

test('when the reading starts over, the words so far are gone', () => {
  const live = addWords(undefined, { framework: 'symbolic', more: 'Boats' })
  assert.equal(addWords(live, { again: true }), undefined)
})
