import test from 'node:test'
import assert from 'node:assert/strict'
import { shouldCut } from '../src/lib/voicePieces.ts'

test('a phrase is cut in the pause after it, not in the middle of a word', () => {
  assert.equal(shouldCut({ age: 1500, quiet: 100, spoke: true }), null)
  assert.equal(shouldCut({ age: 1500, quiet: 400, spoke: true }), 'send')
  assert.equal(shouldCut({ age: 600, quiet: 400, spoke: true }), null) // too short to be worth sending
})

test('somebody who talks without pausing still sees words', () => {
  assert.equal(shouldCut({ age: 4000, quiet: 60, spoke: true }), null)
  assert.equal(shouldCut({ age: 4000, quiet: 200, spoke: true }), 'send') // a short breath is enough by now
  assert.equal(shouldCut({ age: 7100, quiet: 0, spoke: true }), 'send')
})

test('silence is never sent', () => {
  assert.equal(shouldCut({ age: 2000, quiet: 2000, spoke: false }), null)
  assert.equal(shouldCut({ age: 3100, quiet: 3100, spoke: false }), 'drop')
})
