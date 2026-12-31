import { test } from 'node:test'
import assert from 'node:assert/strict'
import { voiceParts } from '../src/lib/dreamVoice.ts'

test('only parts with real sound are kept with the dream', () => {
  const sound = new Blob([new Uint8Array(4000)], { type: 'audio/webm' })
  const click = new Blob([new Uint8Array(40)], { type: 'audio/webm' })
  assert.deepEqual(voiceParts([{ audio: sound }, { audio: click }, {}]), [sound])
  assert.deepEqual(voiceParts([{}]), [])
})
